// Camada de dados do P&P.
// Com o Supabase configurado (config.js), tudo fica na nuvem e sincroniza entre os dois iPhones.
// Sem configuração, roda em "modo demonstração": os dados ficam só neste aparelho.
//
// Tudo o que alguém faz vira também um "evento" (kind 'evento'). É isso que alimenta
// o calendário, o "o que rolou por aqui" e as notificações.

import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { comprimirImagem, blobParaDataURL } from './util.js';

const nuvem = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
// Tipos que o outro só vê em certas condições (as mesmas regras do setup.sql)
const RESTRITOS = new Set(['carta', 'resposta', 'reserva', 'foto_dia']);
const SEM_EVENTO = new Set(['evento', 'reserva']);
const NOMES = { gabriel: 'Gabriel', amanda: 'Amanda' };

// Datas do casal, já cadastradas
export const PADROES = {
  inicio: '2026-09-26',
  aniversario: { amanda: '2007-01-16', gabriel: '2008-03-28' },
};

let sb = null;
let eu = null;
let perfis = [];
let casal = { inicio: null, dados: {} };
let itens = new Map();

// ---------------------------------------------------------------- limpeza de segurança
// Campos curtos (emoji, tipo, status…) vão direto para o HTML em vários lugares.
// Nenhum deles precisa de < > " ' ` &, então tiramos na entrada: assim nada que venha
// do banco consegue virar código na tela do outro.
const CAMPOS_CURTOS = ['emoji', 'humor', 'tipo', 'status', 'categoria', 'de', 'onde', 'dono', 'para', 'quando', 'voltaria', 'repetir', 'dificuldade', 'dia', 'mes', 'q'];
const semHTML = (v) => (typeof v === 'string' ? v.replace(/[<>"'`&]/g, '') : v);
function limparItem(it) {
  if (!it || !it.data || typeof it.data !== 'object') return it;
  for (const c of CAMPOS_CURTOS) if (c in it.data) it.data[c] = semHTML(it.data[c]);
  for (const c of ['preco', 'custo', 'prioridade']) if (c in it.data && it.data[c] != null && !Number.isFinite(Number(it.data[c]))) it.data[c] = null;
  for (const c of ['notas', 'avaliacao'])
    if (it.data[c] && typeof it.data[c] === 'object') for (const k of Object.keys(it.data[c])) it.data[c][k] = Math.max(0, Math.min(5, Number(it.data[c][k]) || 0));
  // Links: só http(s), nada de javascript:
  if ('link' in it.data && it.data.link && !/^https?:\/\//i.test(String(it.data.link).trim())) it.data.link = '';
  // Fotos: só as nossas (caminho do bucket) ou as do modo demonstração
  if (Array.isArray(it.data.fotos)) it.data.fotos = it.data.fotos.filter((f) => typeof f === 'string' && !/^(https?:|javascript:)/i.test(f));
  return it;
}
function limparPerfil(p) {
  if (p) for (const c of ['nome', 'tema', 'slug']) p[c] = semHTML(p[c]);
  return p;
}
let canal = null;
let ultimaCarga = 0;
let carregouUmaVez = false;
let geradorEventos = null;
const eventosConhecidos = new Set();
const ouvintes = new Set();
const ouvintesEvento = new Set();
const cacheUrls = new Map();

const novoId = () =>
  crypto.randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => ((c === 'x' ? Math.random() * 16 : Math.random() * 4 + 8) | 0).toString(16));

const slugPorEmail = (email) => (/amanda/i.test(email) ? 'amanda' : /gabriel/i.test(email) ? 'gabriel' : null);

function avisar() {
  // Eventos novos do outro (para o aviso dentro do app)
  const novos = [];
  for (const it of itens.values()) {
    if (it.kind !== 'evento' || eventosConhecidos.has(it.id)) continue;
    eventosConhecidos.add(it.id);
    if (carregouUmaVez && eu && quemFez(it) !== eu.slug) novos.push(it);
  }
  carregouUmaVez = true;
  for (const f of ouvintes) {
    try {
      f();
    } catch (e) {
      console.error(e);
    }
  }
  if (novos.length) for (const f of ouvintesEvento) f(novos);
}

function quemFez(item) {
  if (!item) return null;
  if (!nuvem) return item.created_by;
  return perfis.find((p) => p.id === item.created_by)?.slug || null;
}

function traduzirErro(e) {
  const msg = e?.message || String(e);
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(msg)) return 'Falta confirmar o e-mail: abre o link que chegou na sua caixa de entrada.';
  if (/already registered|already been registered/i.test(msg)) return 'Esse e-mail já tem conta. É só entrar.';
  if (/Password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/Database error saving new user|só da Amanda e do Gabriel/i.test(msg))
    return 'Esse e-mail não pode entrar. O P&P é só nosso (Amanda e Gabriel) 💛';
  if (/rate limit/i.test(msg)) return 'Muitas tentativas. Espera um minutinho e tenta de novo.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'Sem internet agora. Tenta de novo daqui a pouco.';
  return msg;
}

// ---------------------------------------------------------------- modo demonstração (local)
const CHAVE_LOCAL = 'pp-demo-db';

function usuarioDemo() {
  return sessionStorage.getItem('pp-demo-user') || localStorage.getItem('pp-demo-user');
}

function baseLocal() {
  let b = null;
  try {
    b = JSON.parse(localStorage.getItem(CHAVE_LOCAL));
  } catch {
    b = null;
  }
  if (!b) {
    b = {
      perfis: [
        { id: 'gabriel', slug: 'gabriel', nome: 'Gabriel', tema: 'auto', aniversario: PADROES.aniversario.gabriel, foto: null },
        { id: 'amanda', slug: 'amanda', nome: 'Amanda', tema: 'auto', aniversario: PADROES.aniversario.amanda, foto: null },
      ],
      casal: { inicio: PADROES.inicio, dados: {} },
      itens: [],
    };
    salvarLocal(b);
  }
  // Completa dados de versões antigas da demonstração
  let mudou = false;
  if (!b.casal.inicio) (b.casal.inicio = PADROES.inicio), (mudou = true);
  for (const p of b.perfis) if (!p.aniversario) (p.aniversario = PADROES.aniversario[p.slug]), (mudou = true);
  if (mudou) salvarLocal(b);
  return b;
}

function salvarLocal(b) {
  try {
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify(b));
  } catch {
    throw new Error('O espaço deste aparelho para a demonstração acabou. Apaga algumas fotos.');
  }
}

function chavePergunta(r) {
  return r.data.q != null ? `q${r.data.q}` : `d${r.data.dia}`;
}

function visivelLocal(it, todos) {
  if (it.created_by === eu.id || !RESTRITOS.has(it.kind)) return true;
  if (it.kind === 'carta') return it.data.para === eu.slug && (!it.data.abrir_em || new Date(it.data.abrir_em) <= new Date());
  if (it.kind === 'resposta')
    return todos.some((r) => r.kind === 'resposta' && r.created_by === eu.id && chavePergunta(r) === chavePergunta(it));
  if (it.kind === 'foto_dia') return todos.some((r) => r.kind === 'foto_dia' && r.created_by === eu.id && r.data.dia === it.data.dia);
  return false;
}

function carregarLocal() {
  const b = baseLocal();
  perfis = b.perfis;
  casal = b.casal;
  eu = perfis.find((p) => p.slug === usuarioDemo()) || null;
  itens = new Map();
  if (eu) for (const it of b.itens) if (visivelLocal(it, b.itens)) itens.set(it.id, limparItem(it));
  ultimaCarga = Date.now();
}

function mudarLocal(fn) {
  const b = baseLocal();
  const r = fn(b);
  salvarLocal(b);
  carregarLocal();
  avisar();
  return r;
}

// Outra aba do navegador mudou os dados (útil para testar os dois lados ao mesmo tempo)
window.addEventListener('storage', (e) => {
  if (nuvem || e.key !== CHAVE_LOCAL || !eu) return;
  carregarLocal();
  avisar();
});

// ---------------------------------------------------------------- nuvem (Supabase)
// A sessão fica salva no aparelho e se renova sozinha: entrou uma vez, não pede login de novo.
// Guardamos também uma cópia reserva da sessão. Se a renovação falhar (internet ruim ao abrir,
// iPhone que pausou o app no meio da renovação), o app tenta de novo com a reserva
// em vez de mandar para a tela de login.
const CHAVE_SESSAO = 'pp-sessao';
const CHAVE_RESERVA = 'pp-sessao-reserva';
let saindo = false;

const armazenamento = {
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => {
    // O login nunca pode deixar de ser salvo: se o armazenamento estiver cheio,
    // libera espaço apagando o que é só conforto (conversas do Xuxu e cache) e tenta de novo.
    const gravar = () => {
      localStorage.setItem(k, v);
      if (k === CHAVE_SESSAO) localStorage.setItem(CHAVE_RESERVA, v);
    };
    try {
      gravar();
    } catch {
      for (const c of Object.keys(localStorage)) if (/^pp-(xuxu|retro|demo-db)/.test(c)) localStorage.removeItem(c);
      try {
        gravar();
      } catch (e) {
        console.warn('Não consegui guardar a sessão', e);
      }
    }
  },
  removeItem: (k) => {
    localStorage.removeItem(k);
    if (k === CHAVE_SESSAO && saindo) localStorage.removeItem(CHAVE_RESERVA);
  },
};

const erroDeRede = (e) => /fetch|network|load failed|timeout|offline|5\d\d/i.test(`${e?.message || ''} ${e?.status || ''} ${e?.name || ''}`);

async function sessaoAtual() {
  const { data, error } = await sb.auth.getSession();
  if (data?.session) return data.session;
  const reserva = (() => {
    try {
      return JSON.parse(localStorage.getItem(CHAVE_RESERVA) || 'null');
    } catch {
      return null;
    }
  })();
  if (!reserva?.refresh_token) {
    if (error && erroDeRede(error)) throw new Error('Sem conexão');
    return null;
  }
  // Tem reserva: renova a sessão com ela (até 3 tentativas)
  for (let i = 0; i < 3; i++) {
    const r = await sb.auth.refreshSession({ refresh_token: reserva.refresh_token });
    if (r.data?.session) return r.data.session;
    if (r.error && !erroDeRede(r.error)) {
      localStorage.removeItem(CHAVE_RESERVA);
      return null;
    }
    await new Promise((ok) => setTimeout(ok, 1200 * (i + 1)));
  }
  throw new Error('Sem conexão');
}

// "Recomeçar do zero": quando o casal.dados.reset_em muda, cada aparelho logado
// sai da conta e apaga o que guardou (conversas do Xuxu, avisos vistos…), como num primeiro acesso.
const CHAVE_RESET = 'pp-reset-visto';
const marcarReset = () => {
  const r = casal?.dados?.reset_em;
  if (r) localStorage.setItem(CHAVE_RESET, r);
};
// Depois do primeiro acesso, a tela de login mostra só "Entrar"
export const CHAVE_JA_ENTROU = 'pp-ja-entrou';
const marcarQueEntrou = () => localStorage.setItem(CHAVE_JA_ENTROU, '1');
async function recomecarSePreciso() {
  const r = casal?.dados?.reset_em;
  if (!eu || !r || localStorage.getItem(CHAVE_RESET) === r) return;
  if (canal) await sb.removeChannel(canal).catch(() => {});
  canal = null;
  saindo = true;
  await sb.auth.signOut({ scope: 'local' }).catch(() => {});
  saindo = false;
  for (const k of Object.keys(localStorage)) if (k.startsWith('pp-')) localStorage.removeItem(k);
  sessionStorage.clear();
  localStorage.setItem(CHAVE_RESET, r);
  eu = null;
  itens = new Map();
}

async function carregarNuvem() {
  const sessao = await sessaoAtual();
  const uid = sessao?.user?.id;
  if (!uid) {
    eu = null;
    return;
  }
  const [rPerfis, rCasal] = await Promise.all([sb.from('perfis').select('*'), sb.from('casal').select('*').eq('id', 1).maybeSingle()]);
  if (rPerfis.error) throw rPerfis.error;
  perfis = (rPerfis.data || []).map(limparPerfil);
  eu = perfis.find((p) => p.id === uid) || null;
  if (!eu) throw new Error('A conta entrou, mas ainda não tem perfil. Falta rodar o setup.sql no Supabase antes de criar as contas.');
  casal = rCasal.data || { inicio: null, dados: {} };
  const todos = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await sb.from('items').select('*').order('created_at', { ascending: false }).range(de, de + 999);
    if (error) throw error;
    todos.push(...data);
    if (data.length < 1000) break;
  }
  itens = new Map(todos.map((i) => [i.id, limparItem(i)]));
  ultimaCarga = Date.now();
  assinarTempoReal();
}

function assinarTempoReal() {
  if (canal) return;
  canal = sb
    .channel('pp-mudancas')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, (p) => {
      if (p.eventType === 'DELETE') itens.delete(p.old.id);
      else itens.set(p.new.id, limparItem(p.new));
      avisar();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'casal' }, (p) => {
      if (p.new) casal = p.new;
      avisar();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'perfis' }, (p) => {
      if (!p.new) return;
      limparPerfil(p.new);
      const i = perfis.findIndex((x) => x.id === p.new.id);
      if (i >= 0) perfis[i] = p.new;
      else perfis.push(p.new);
      if (eu && p.new.id === eu.id) eu = p.new;
      avisar();
    })
    .subscribe();
}

// Grava um evento (sem bloquear quem chamou)
async function registrarEvento(acao, kind, antes, depois) {
  if (!geradorEventos || SEM_EVENTO.has(kind)) return;
  let ev = null;
  try {
    ev = geradorEventos(acao, kind, antes, depois);
  } catch (e) {
    console.warn(e);
  }
  if (!ev) return;
  const outro = eu.slug === 'gabriel' ? 'amanda' : 'gabriel';
  const data = { para: outro, ref: depois?.id || null, ref_kind: kind, ...ev };
  try {
    await inserir('evento', data);
  } catch (e) {
    console.warn('evento não registrado', e);
  }
}

async function inserir(kind, data) {
  if (!nuvem) {
    return mudarLocal((b) => {
      const agora = new Date().toISOString();
      const it = { id: novoId(), kind, data, created_by: eu.id, created_at: agora, updated_at: agora };
      b.itens.push(it);
      return it;
    });
  }
  const { data: linha, error } = await sb.from('items').insert({ kind, data }).select().single();
  if (error) throw new Error(traduzirErro(error));
  itens.set(linha.id, limparItem(linha));
  avisar();
  return linha;
}

/** A mesma foto pode estar em dois itens (sonho realizado → memória): só apaga o arquivo se ninguém mais usa. */
function fotoEmUso(ref, excetoId = null) {
  if (perfis.some((p) => p.foto === ref)) return true;
  for (const it of itens.values()) if (it.id !== excetoId && JSON.stringify(it.data).includes(ref)) return true;
  return false;
}

// ---------------------------------------------------------------- API pública
export const db = {
  nuvem,

  get eu() {
    return eu;
  },
  get perfis() {
    return perfis;
  },
  get casal() {
    return casal;
  },

  nome(slug) {
    return perfis.find((p) => p.slug === slug)?.nome || NOMES[slug] || '';
  },

  perfil(slug) {
    return perfis.find((p) => p.slug === slug) || null;
  },

  slugDe: quemFez,

  /** Define a função que transforma ações em eventos (fica em eventos.js). */
  definirGeradorEventos(fn) {
    geradorEventos = fn;
  },

  /** Chamado quando chegam eventos novos feitos pelo outro. */
  aoNovoEvento(fn) {
    ouvintesEvento.add(fn);
    return () => ouvintesEvento.delete(fn);
  },

  async iniciar() {
    if (nuvem) {
      const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm');
      // Um cliente só, mesmo se a primeira tentativa falhar sem internet
      if (!sb) sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: CHAVE_SESSAO, storage: armazenamento },
      });
      // Veio do link "esqueci a senha" do e-mail? O Supabase devolve a sessão no endereço (#access_token…&type=recovery)
      const h = new URLSearchParams(location.hash.replace(/^#\/?/, ''));
      if (h.get('type') === 'recovery' && h.get('access_token') && h.get('refresh_token')) {
        history.replaceState(null, '', location.pathname + location.search);
        const { error } = await sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') });
        if (!error) this.trocandoSenha = true;
      } else if (new URLSearchParams(location.search).get('code')) {
        // Mesmo link, no formato novo (?code=…)
        const code = new URLSearchParams(location.search).get('code');
        history.replaceState(null, '', location.pathname);
        const { error } = await sb.auth.exchangeCodeForSession(code);
        if (!error) this.trocandoSenha = true;
        else this.erroLink = 'Abre o link no mesmo aparelho em que você pediu, ou peça outro em "Esqueci a senha".';
      } else if (h.get('error_code') || h.get('error_description')) {
        history.replaceState(null, '', location.pathname + location.search);
        this.erroLink = /expired|invalid/i.test(h.get('error_description') || '') ? 'Esse link já venceu ou já foi usado. Peça outro em "Esqueci a senha".' : 'Não deu certo com esse link. Peça outro em "Esqueci a senha".';
      }
      await carregarNuvem();
      await recomecarSePreciso();
    } else {
      carregarLocal();
    }
    for (const it of itens.values()) if (it.kind === 'evento') eventosConhecidos.add(it.id);
    carregouUmaVez = true;
    return eu;
  },

  async entrar(email, senha) {
    if (!nuvem) {
      const slug = slugPorEmail(email);
      if (!slug) throw new Error('Esse e-mail não pode entrar. O P&P é só nosso (Amanda e Gabriel) 💛');
      if (!senha) throw new Error('Coloca uma senha (na demonstração, qualquer uma serve).');
      return this.entrarDemo(slug);
    }
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha });
    if (error) throw new Error(traduzirErro(error));
    await carregarNuvem();
    marcarReset();
    marcarQueEntrou();
    for (const it of itens.values()) if (it.kind === 'evento') eventosConhecidos.add(it.id);
    return eu;
  },

  /** Primeiro acesso: se a conta já existe, entra com ela; se não existe, cria. */
  async primeiroAcesso(email, senha) {
    if (!nuvem) {
      await this.entrar(email, senha);
      marcarQueEntrou();
      return { confirmar: false };
    }
    email = email.trim();
    const tentativa = await sb.auth.signInWithPassword({ email, password: senha });
    if (!tentativa.error) {
      await carregarNuvem();
      marcarReset();
      marcarQueEntrou();
      return { confirmar: false };
    }
    if (!/Invalid login credentials/i.test(tentativa.error.message || '')) throw new Error(traduzirErro(tentativa.error));
    // Não entrou: ou a conta ainda não existe (cria agora) ou a senha está errada
    const { data, error } = await sb.auth.signUp({ email, password: senha });
    if (error) {
      if (/already registered|already been registered|already exists/i.test(error.message || '')) throw new Error('Esse e-mail já tem conta, mas a senha não confere. Confira a senha.');
      throw new Error(traduzirErro(error));
    }
    // Com "Confirm email" desligado, o Supabase devolve um usuário falso sem sessão quando o e-mail já existe
    if (!data.session) throw new Error('Esse e-mail já tem conta, mas a senha não confere. Confira a senha.');
    await carregarNuvem();
    marcarReset();
    marcarQueEntrou();
    return { confirmar: false };
  },

  /** "Esqueci a senha": manda um e-mail com o link para criar uma senha nova. */
  async pedirNovaSenha(email) {
    if (!nuvem) throw new Error('No modo de teste qualquer senha serve 😉');
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname });
    if (error) throw new Error(traduzirErro(error));
  },

  /** Grava a senha nova (depois de abrir o link do e-mail, ou nos Ajustes). */
  async trocarSenha(senha) {
    if (!nuvem) return;
    const { error } = await sb.auth.updateUser({ password: senha });
    if (error) throw new Error(/different from the old/i.test(error.message || '') ? 'A senha nova precisa ser diferente da antiga.' : traduzirErro(error));
    this.trocandoSenha = false;
  },

  /** Quanto as fotos ocupam no Storage (bytes). null se não der pra saber. */
  async usoFotos() {
    if (!nuvem) return null;
    const { data, error } = await sb.rpc('uso_fotos');
    if (error) return null;
    return Number(data) || 0;
  },

  async entrarDemo(slug) {
    sessionStorage.setItem('pp-demo-user', slug);
    localStorage.setItem('pp-demo-user', slug);
    carregarLocal();
    for (const it of itens.values()) if (it.kind === 'evento') eventosConhecidos.add(it.id);
    return eu;
  },

  async sair() {
    if (nuvem) {
      if (canal) await sb.removeChannel(canal);
      canal = null;
      saindo = true;
      // 'local': sair neste celular não desconecta o outro aparelho
      await sb.auth.signOut({ scope: 'local' }).catch(() => {});
      localStorage.removeItem(CHAVE_RESERVA);
      saindo = false;
    } else {
      sessionStorage.removeItem('pp-demo-user');
      localStorage.removeItem('pp-demo-user');
    }
    eu = null;
    itens = new Map();
  },

  /** Recarrega tudo (ao voltar para o app depois de um tempo). */
  async recarregar(forcar = false) {
    if (!eu) return;
    if (!forcar && Date.now() - ultimaCarga < 60_000) return;
    try {
      if (nuvem) {
        await carregarNuvem();
        await recomecarSePreciso();
        if (!eu) return location.reload();
      } else carregarLocal();
      avisar();
    } catch (e) {
      console.warn('Falha ao recarregar', e);
    }
  },

  aoMudar(fn) {
    ouvintes.add(fn);
    return () => ouvintes.delete(fn);
  },

  /** Itens de um tipo, mais recentes primeiro. */
  lista(kind) {
    const r = [];
    for (const it of itens.values()) if (it.kind === kind) r.push(it);
    return r.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  },

  item(id) {
    return itens.get(id) || null;
  },

  async adicionar(kind, data) {
    data = { ...data };
    for (const k of Object.keys(data)) if (data[k] && typeof data[k] === 'object' && data[k].__parcial) delete (data[k] = { ...data[k] }).__parcial;
    const it = await inserir(kind, data);
    registrarEvento('criar', kind, null, it);
    return it;
  },

  async atualizar(id, patch, { semEvento = false } = {}) {
    const atual = itens.get(id);
    if (!atual) throw new Error('Isso não existe mais.');
    const antes = structuredClone(atual);
    // Notas parciais (só o que mudou) se juntam com as que já estão salvas
    patch = { ...patch };
    for (const k of Object.keys(patch))
      if (patch[k] && typeof patch[k] === 'object' && patch[k].__parcial) {
        const { __parcial, ...mudou } = patch[k];
        patch[k] = { ...(atual.data[k] || {}), ...mudou };
      }
    const data = { ...atual.data, ...patch };
    let linha;
    if (!nuvem) {
      linha = mudarLocal((b) => {
        const it = b.itens.find((x) => x.id === id);
        it.data = data;
        it.updated_at = new Date().toISOString();
        return it;
      });
    } else {
      const r = await sb.from('items').update({ data }).eq('id', id).select().single();
      if (r.error) throw new Error(traduzirErro(r.error));
      linha = limparItem(r.data);
      itens.set(linha.id, linha);
      avisar();
    }
    if (!semEvento) registrarEvento('editar', atual.kind, antes, linha);
    return linha;
  },

  async remover(id) {
    const atual = itens.get(id);
    const fotos = [...(atual?.data?.fotos || []), atual?.data?.traseira, atual?.data?.frontal].filter((f) => f && !fotoEmUso(f, id));
    if (!nuvem) {
      mudarLocal((b) => {
        b.itens = b.itens.filter((x) => x.id !== id);
      });
      return;
    }
    const { error } = await sb.from('items').delete().eq('id', id);
    if (error) throw new Error(traduzirErro(error));
    itens.delete(id);
    avisar();
    if (fotos.length) sb.storage.from('fotos').remove(fotos).catch(() => {});
  },

  async salvarCasal(patch) {
    const novo = { ...casal, ...patch };
    if (!nuvem) return mudarLocal((b) => Object.assign(b.casal, patch));
    const { data, error } = await sb.from('casal').update({ inicio: novo.inicio || null, dados: novo.dados || {} }).eq('id', 1).select().single();
    if (error) throw new Error(traduzirErro(error));
    casal = data;
    avisar();
  },

  async salvarDadosCasal(patch) {
    return this.salvarCasal({ dados: { ...(casal.dados || {}), ...patch } });
  },

  async salvarPerfil(patch) {
    if (!nuvem) {
      mudarLocal((b) => Object.assign(b.perfis.find((p) => p.id === eu.id), patch));
    } else {
      const { data, error } = await sb.from('perfis').update(patch).eq('id', eu.id).select().single();
      if (error) throw new Error(traduzirErro(error));
      eu = limparPerfil(data);
      perfis = perfis.map((p) => (p.id === data.id ? data : p));
      avisar();
    }
    if (patch.foto) registrarEvento('editar', 'perfil_foto', null, null);
  },

  /** Quem já respondeu uma pergunta (sem revelar a resposta). */
  async quemRespondeu(q) {
    if (!nuvem) {
      const b = baseLocal();
      return b.itens.filter((i) => i.kind === 'resposta' && String(i.data.q) === String(q)).map((i) => i.created_by);
    }
    const { data, error } = await sb.rpc('quem_respondeu', { p_q: String(q) });
    if (error) return [];
    return (data || []).map((r) => (typeof r === 'string' ? r : r.quem_respondeu));
  },

  /** Quem já postou a foto do dia (sem mostrar a foto). */
  async quemPostou(dia) {
    if (!nuvem) {
      const b = baseLocal();
      return b.itens.filter((i) => i.kind === 'foto_dia' && i.data.dia === dia).map((i) => i.created_by);
    }
    const { data, error } = await sb.rpc('quem_postou', { p_dia: dia });
    if (error) return [];
    return (data || []).map((r) => (typeof r === 'string' ? r : r.quem_postou));
  },

  /** Cartinhas para mim ainda trancadas (só a data, nunca o conteúdo). */
  async cartasFechadas() {
    if (!nuvem) {
      const b = baseLocal();
      return b.itens
        .filter((i) => i.kind === 'carta' && i.data.para === eu.slug && i.data.abrir_em && new Date(i.data.abrir_em) > new Date())
        .map((i) => ({ id: i.id, abrir_em: i.data.abrir_em, autor: i.created_by }));
    }
    const { data, error } = await sb.rpc('cartas_fechadas');
    if (error) return [];
    return data || [];
  },

  /** Envia uma foto (já reduzida) e devolve a referência para guardar no item. */
  // 1280 px e 0,76 de qualidade: no celular fica igual, e cada foto pesa ~3x menos que antes (o grátis tem 1 GB)
  async enviarFoto(arquivo, { max = 1280, qualidade = 0.76 } = {}) {
    if (!nuvem) {
      const blob = await comprimirImagem(arquivo, Math.min(max, 900), 0.72);
      return blobParaDataURL(blob);
    }
    const blob = await comprimirImagem(arquivo, max, qualidade);
    const caminho = `${eu.slug}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error } = await sb.storage.from('fotos').upload(caminho, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error) throw new Error(traduzirErro(error));
    return caminho;
  },

  async removerFotos(refs) {
    refs = (refs || []).filter((r) => !fotoEmUso(r));
    if (!nuvem || !refs.length) return;
    await sb.storage.from('fotos').remove(refs).catch(() => {});
  },

  /** Endereços para exibir fotos. */
  async urlsFotos(refs) {
    const r = new Map();
    const faltam = [];
    for (const ref of refs) {
      if (!ref) continue;
      if (/^https?:|^javascript:/i.test(ref)) continue; // só fotos nossas (bucket) ou do modo demonstração
      if (ref.startsWith('data:image/') || ref.startsWith('blob:')) r.set(ref, ref);
      else {
        const c = cacheUrls.get(ref);
        if (c && c.expira > Date.now()) r.set(ref, c.url);
        else faltam.push(ref);
      }
    }
    if (faltam.length && sb) {
      const { data } = await sb.storage.from('fotos').createSignedUrls(faltam, 60 * 60 * 24 * 7);
      for (const s of data || []) {
        if (!s.signedUrl) continue;
        cacheUrls.set(s.path, { url: s.signedUrl, expira: Date.now() + 60 * 60 * 24 * 6 * 1000 });
        r.set(s.path, s.signedUrl);
      }
    }
    return r;
  },

  /** Guarda a inscrição de notificações push deste aparelho. */
  async salvarInscricaoPush(inscricao) {
    if (!nuvem) throw new Error('As notificações no celular funcionam depois que o Supabase estiver ligado.');
    const j = inscricao.toJSON();
    const { error } = await sb.from('push_inscricoes').upsert(
      { perfil_id: eu.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth },
      { onConflict: 'endpoint' }
    );
    if (error) throw new Error(traduzirErro(error));
  },

  /** Token da sessão, para chamar as funções do Supabase (o Xuxu). */
  async token() {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data.session?.access_token || null;
  },

  exportar() {
    return { exportado_em: new Date().toISOString(), perfis, casal, itens: [...itens.values()] };
  },

  /** Só no modo demonstração: troca de pessoa para testar os dois lados. */
  async trocarDemo() {
    const outro = eu.slug === 'gabriel' ? 'amanda' : 'gabriel';
    await this.entrarDemo(outro);
    avisar();
  },

  apagarDemo() {
    localStorage.removeItem(CHAVE_LOCAL);
    carregarLocal();
    avisar();
  },
};
