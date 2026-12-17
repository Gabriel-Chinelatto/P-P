// Xuxu: o assistente carinhoso do P&P.
// Uma bolinha no canto abre uma conversa nova; a gaveta ao lado guarda o histórico (estilo ChatGPT). Ele conhece tudo o que a gente
// registra no app: o contexto é montado aqui e vai junto em cada pergunta.
// A inteligência vem do Groq, chamada pela função "xuxu" do Supabase (a chave nunca fica no site).

import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { db } from './db.js';
import { esc, fmtData, SEMANA, tempoJuntos, descreverTempo } from './util.js';
import { icone, toast, vibrar } from './ui.js';
import { datasEspeciais } from './views/datas.js';

// ---------------------------------------------------------------- contexto do casal
const TIPO_LUGAR = { restaurante: 'restaurante', pizzaria: 'pizzaria', japones: 'japonês', churrascaria: 'churrascaria', lanche: 'lanche', pastel: 'pastel/salgado', acai: 'açaí', sorvete: 'sorvete', doce: 'doceria', cafe: 'café', padaria: 'padaria', passeio: 'passeio', igreja: 'igreja', outro: 'outro' };
const STATUS_HOBBY = { quero: 'quer experimentar', fazendo: 'fazendo agora', feito: 'já fizeram', pausado: 'pausado' };
const outroDe = (slug) => (slug === 'gabriel' ? 'amanda' : 'gabriel');
const mediaNotas = (n) => {
  const v = Object.values(n || {}).filter(Boolean).map(Number);
  return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : '';
};
const curtaData = (d) => (d ? fmtData(d, { curto: true }) : '');

function bloco(titulo, linhas, max) {
  const l = linhas.filter(Boolean).slice(0, max);
  return l.length ? `${titulo}:\n${l.map((x) => `- ${x}`).join('\n')}` : '';
}

/** Tudo o que o Xuxu precisa saber da gente, em texto curto. */
export function contextoCasal() {
  const agora = new Date();
  const eu = db.eu?.slug || 'gabriel';
  const outro = outroDe(eu);
  const partes = [];
  partes.push(`Agora: ${SEMANA[agora.getDay()]}, ${fmtData(agora)}, ${agora.getHours()}h${String(agora.getMinutes()).padStart(2, '0')}.`);
  partes.push(`Quem está falando com você: ${db.nome(eu)}. A outra pessoa do casal: ${db.nome(outro)}.`);
  const ini = db.casal?.inicio;
  if (ini) partes.push(`Namoram desde ${fmtData(ini)} (${descreverTempo(tempoJuntos(ini))}).`);
  for (const p of db.perfis) if (p.aniversario) partes.push(`Aniversário ${p.slug === 'amanda' ? 'da' : 'do'} ${p.nome}: ${fmtData(p.aniversario)}.`);

  try {
    partes.push(bloco('Próximas datas especiais', datasEspeciais().filter((d) => !d.passou).map((d) => `${d.titulo}: ${d.dias === 0 ? 'hoje' : d.dias === 1 ? 'amanhã' : `em ${d.dias} dias`} (${fmtData(d.data, { curto: true })})`), 6));
  } catch {}

  partes.push(
    bloco(
      'Nossos lugares em Limeira',
      db.lista('lugar').map((l) => {
        const d = l.data;
        const extras = [TIPO_LUGAR[d.tipo] || d.tipo, d.preco ? '$'.repeat(d.preco) : '', d.status === 'fomos' ? 'já fomos' : 'quero ir', d.voltaria === 'sim' ? 'voltaríamos' : d.voltaria === 'nao' ? 'não voltaríamos' : '', mediaNotas(d.notas) ? `nota ${mediaNotas(d.notas)}` : '', d.bairro, d.pedir ? `pedir: ${d.pedir}` : ''].filter(Boolean);
        return `${d.nome} (${extras.join('; ')})`;
      }),
      45
    )
  );
  partes.push(bloco('Hobbies', db.lista('hobby').map((h) => `${h.data.nome} (${STATUS_HOBBY[h.data.status] || h.data.status})`), 30));
  partes.push(bloco('"Um dia a gente vai…"', db.lista('sonho').map((s) => `${s.data.titulo}${s.data.feito ? ' (realizado!)' : ''}`), 20));
  partes.push(bloco('Filmes e séries', db.lista('filme').map((f) => `${f.data.titulo} (${f.data.status === 'visto' ? `vimos${mediaNotas(f.data.notas) ? `, nota ${mediaNotas(f.data.notas)}` : ''}` : f.data.status === 'vendo' ? 'assistindo' : 'na fila'})`), 25));
  partes.push(bloco('Receitas', db.lista('receita').map((r) => `${r.data.nome}${r.data.status === 'feita' ? ' (já fizemos)' : ''}`), 15));
  partes.push(
    bloco(
      'Memórias recentes',
      db
        .lista('memoria')
        .sort((a, b) => ((a.data.data || '') < (b.data.data || '') ? 1 : -1))
        .map((m) => `${curtaData(m.data.data)}: ${m.data.titulo}${m.data.local ? ` (${m.data.local})` : ''}${m.data.frase ? ` — "${m.data.frase}"` : ''}`),
      12
    )
  );
  for (const slug of ['gabriel', 'amanda'])
    partes.push(bloco(`Lista de desejos ${slug === 'amanda' ? 'da' : 'do'} ${db.nome(slug)}`, db.lista('presente').filter((p) => p.data.dono === slug && !p.data.ganhei).map((p) => `${p.data.nome}${p.data.detalhes ? ` (${p.data.detalhes})` : ''}`), 12));
  partes.push(bloco('O que rolou no app (mais recente primeiro)', db.lista('evento').map((e) => `${curtaData(e.created_at)}, ${db.nome(db.slugDe(e))}: ${e.data.texto}`), 15));
  try {
    const cine = JSON.parse(sessionStorage.getItem('pp-cinema') || 'null')?.dados;
    if (cine?.cartaz?.length) partes.push(`Em cartaz no cinema Arcoplex Pátio Limeira: ${cine.cartaz.map((f) => f.titulo).join(', ')}.`);
  } catch {}
  return partes.filter(Boolean).join('\n\n').slice(0, 9000);
}

// ---------------------------------------------------------------- chamar o Xuxu
export async function chamarXuxu(tipo, { mensagens, pedido, contexto } = {}) {
  const ctx = `${contexto || contextoCasal()}`;
  if (!db.nuvem) {
    await new Promise((r) => setTimeout(r, 900));
    return tipo === 'pergunta'
      ? 'Qual foi o momento deste mês em que você mais sentiu que a gente é um time?'
      : 'Aqui no modo demonstração eu ainda não consigo pensar de verdade 😅 Quando o app estiver ligado no Supabase, eu respondo usando tudo o que vocês guardaram aqui 💛';
  }
  const token = await db.token();
  let r;
  try {
    r = await fetch(`${SUPABASE_URL}/functions/v1/xuxu`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token || SUPABASE_ANON_KEY}` },
      body: JSON.stringify({ tipo, mensagens, pedido, contexto: ctx }),
    });
  } catch {
    throw new Error('Sem internet agora. Tenta de novo daqui a pouco 💛');
  }
  const j = await r.json().catch(() => ({}));
  if (r.status === 404) throw new Error('O Xuxu ainda não foi publicado no Supabase (COMO-PUBLICAR, parte 8).');
  if (!r.ok || !j.texto) throw new Error(j.erro || 'O Xuxu cochilou um pouquinho. Tenta de novo 💛');
  return j.texto;
}

/** Markdown bem simples (negrito, itálico, listas) para as respostas. */
export function mdXuxu(texto) {
  const linhas = esc(texto).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|\s)\*(\S.+?)\*(?=\s|$|[.,!?])/g, '$1<em>$2</em>').split('\n');
  let html = '';
  let lista = false;
  for (const l of linhas) {
    const item = l.match(/^\s*(?:[-•*]|\d+[.)️⃣]+)\s+(.*)$/);
    if (item) {
      if (!lista) html += '<ul>';
      lista = true;
      html += `<li>${item[1]}</li>`;
      continue;
    }
    if (lista) html += '</ul>';
    lista = false;
    if (l.trim()) html += `<p>${l.replace(/^#+\s*/, '')}</p>`;
  }
  return html + (lista ? '</ul>' : '');
}

// ---------------------------------------------------------------- as conversas (estilo ChatGPT)
// Cada conversa: { id, titulo, fixada, criada, atualizada, msgs: [{ role, content, t }] }.
// Ficam só neste celular (localStorage), separadas por pessoa.
const chaveConversas = () => `pp-xuxu-conversas-${db.eu?.slug || 'x'}`;

function lerConversas() {
  let lista = [];
  try {
    lista = JSON.parse(localStorage.getItem(chaveConversas()) || '[]');
  } catch {}
  // A conversa única da versão anterior vira a primeira do histórico
  const antiga = `pp-xuxu-${db.eu?.slug || 'x'}`;
  try {
    const msgs = JSON.parse(localStorage.getItem(antiga) || '[]');
    if (msgs.length) {
      const primeira = msgs.find((m) => m.role === 'user');
      lista.push({ id: novoIdConversa(), titulo: tituloBase(primeira?.content || 'Conversa'), fixada: false, criada: msgs[0].t || Date.now(), atualizada: msgs.at(-1).t || Date.now(), msgs });
      localStorage.setItem(chaveConversas(), JSON.stringify(lista));
    }
    localStorage.removeItem(antiga);
  } catch {}
  return lista;
}
const salvarConversas = (l) => {
  const ordenadas = [...l].sort((a, b) => b.atualizada - a.atualizada).slice(0, 80);
  localStorage.setItem(chaveConversas(), JSON.stringify(ordenadas.map((c) => ({ ...c, msgs: c.msgs.slice(-80) }))));
};
const novoIdConversa = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
function tituloBase(texto) {
  const t = String(texto).split('\n').find((l) => l.trim())?.trim().replace(/\s+/g, ' ') || 'Nova conversa';
  return t.length > 42 ? `${t.slice(0, 40).trim()}…` : t;
}
const dataCurta = (t) => {
  const d = new Date(t);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}h${String(d.getMinutes()).padStart(2, '0')}`;
};
/** Título da conversa nova: a primeira pergunta; se já existir uma igual, leva a data junto. */
function tituloUnico(texto, lista, agora) {
  const base = tituloBase(texto);
  return lista.some((c) => c.titulo === base || c.titulo.startsWith(`${base} · `)) ? `${base} · ${dataCurta(agora)}` : base;
}
function quando(t) {
  const d = new Date(t);
  const hoje = new Date();
  const dias = Math.round((new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  if (dias === 0) return 'Hoje';
  if (dias === 1) return 'Ontem';
  if (dias < 7) return 'Últimos 7 dias';
  if (dias < 30) return 'Últimos 30 dias';
  return 'Mais antigas';
}

const ATALHOS = [
  ['💡', 'Planejar um date', 'Planeja um date pra gente? Algo especial, mas sem gastar muito.'],
  ['🍽️', 'Onde comer hoje?', 'Onde a gente pode comer hoje?'],
  ['🏠', 'Ideia pra fazer em casa', 'Me dá uma ideia gostosa pra gente fazer em casa hoje.'],
  ['💬', 'Assunto pra conversar', 'Me dá um assunto gostoso pra gente conversar hoje.'],
];

const AVATAR = '<img class="xuxu-avatar" src="icons/xuxu.png" alt="" draggable="false">';
const IC = {
  gaveta: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>',
  novo: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6"/><path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>',
  mais: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  pin: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/></svg>',
  enviar: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>',
};

// "Pergunta · 17/12 19h05" → [pergunta, data] (a data vai numa linha pequena embaixo)
const partes = (titulo) => {
  const m = String(titulo).match(/^(.*) · (\d\d\/\d\d \d\dh\d\d)$/);
  return m ? [m[1], m[2]] : [titulo, ''];
};

const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function mensagemHTML(m) {
  if (m.role === 'user') return `<div class="xz-linha meu"><div class="xz-balao"><p>${esc(m.content).replace(/\n/g, '<br>')}</p></div></div>`;
  return `<div class="xz-linha xuxu">${AVATAR}<div class="xz-texto">${mdXuxu(m.content)}<span class="xz-hora">${hora(m.t || Date.now())}</span></div></div>`;
}

let aberto = null;

/** Abre o Xuxu sempre numa conversa nova (como o "Novo chat" do ChatGPT). */
export function abrirChatXuxu(pedido = '') {
  if (aberto) {
    aberto.novaConversa();
    if (pedido) aberto.enviar(pedido);
    return;
  }
  const nome = db.eu ? db.nome(db.eu.slug) : '';
  const tela = document.createElement('div');
  tela.className = 'xuxu-chat';
  tela.setAttribute('role', 'dialog');
  tela.setAttribute('aria-label', 'Conversa com o Xuxu');
  tela.innerHTML = `
    <aside class="xz-gaveta" aria-label="Conversas">
      <div class="xz-gaveta-topo">
        <div class="xz-marca">${AVATAR}<strong>Xuxu</strong></div>
        <button type="button" class="btn-icone" data-xz="gaveta" aria-label="Fechar conversas">${IC.gaveta}</button>
      </div>
      <button type="button" class="xz-novo" data-xz="novo">${IC.novo}<span>Nova conversa</span></button>
      <label class="xz-busca">${icone('busca', 17)}<input type="search" placeholder="Buscar conversas" data-xz-busca autocomplete="off"></label>
      <nav class="xz-historico" data-xz-historico></nav>
      <p class="xz-gaveta-rodape">🔒 As conversas ficam só neste celular</p>
    </aside>
    <div class="xz-veu" data-xz="gaveta"></div>
    <section class="xz-principal">
      <header class="xz-topo">
        <button type="button" class="btn-icone" data-xz="gaveta" aria-label="Ver conversas">${IC.gaveta}</button>
        <div class="xz-quem">${AVATAR}<span><strong>Xuxu</strong><small data-xz-status>online</small></span></div>
        <button type="button" class="btn-icone" data-xz="novo" aria-label="Nova conversa">${IC.novo}</button>
        <button type="button" class="btn-icone" data-xz="fechar" aria-label="Fechar">${icone('fechar', 20)}</button>
      </header>
      <div class="xz-mensagens" data-xz-lista></div>
      <form class="xz-barra" data-xz-form>
        <div class="xz-campo">
          <textarea name="msg" rows="1" placeholder="Pergunte ao Xuxu" maxlength="1500" enterkeyhint="send"></textarea>
          <button type="submit" class="xz-enviar" aria-label="Enviar" disabled>${IC.enviar}</button>
        </div>
      </form>
    </section>`;
  document.body.append(tela);
  document.documentElement.classList.add('sem-rolagem');
  requestAnimationFrame(() => tela.classList.add('aberto'));

  const lista = tela.querySelector('[data-xz-lista]');
  const historico = tela.querySelector('[data-xz-historico]');
  const status = tela.querySelector('[data-xz-status]');
  const campo = tela.querySelector('textarea');
  const botaoEnviar = tela.querySelector('.xz-enviar');
  let conversas = lerConversas();
  let atual = null; // null = conversa nova, ainda não salva
  let pensando = false;
  let busca = '';
  let menuDe = null; // id da conversa com o menu ⋯ aberto
  let confirmarExcluir = false;
  let renomeando = null;

  const desenharMensagens = () => {
    const msgs = atual?.msgs || [];
    if (!msgs.length && !pensando) {
      lista.innerHTML = `<div class="xz-boasvindas">
        ${AVATAR}
        <h2>Oi, ${esc(nome)}! 💚</h2>
        <p>Como posso ajudar vocês hoje?</p>
        <div class="xz-sugestoes">${ATALHOS.map(([e, l, p]) => `<button type="button" data-xz-atalho="${esc(p)}"><span>${e}</span>${l}</button>`).join('')}</div>
      </div>`;
      return;
    }
    lista.innerHTML = `${msgs.map(mensagemHTML).join('')}${pensando ? `<div class="xz-linha xuxu">${AVATAR}<div class="xz-texto"><span class="xz-digitando"><i></i><i></i><i></i></span></div></div>` : ''}`;
    lista.scrollTop = lista.scrollHeight;
  };

  const linhaConversa = (c) => {
    const ativa = atual?.id === c.id;
    if (renomeando === c.id)
      return `<div class="xz-conversa ativa"><input class="xz-renomear" data-xz-renomear="${c.id}" value="${esc(c.titulo)}" maxlength="60"></div>`;
    return `<div class="xz-conversa ${ativa ? 'ativa' : ''}" data-xz-abrir="${c.id}">
      <span class="xz-conversa-titulo">${c.fixada ? `<i class="xz-pin">${IC.pin}</i>` : ''}<span>${esc(partes(c.titulo)[0])}${partes(c.titulo)[1] ? `<small>${esc(partes(c.titulo)[1])}</small>` : ''}</span></span>
      <button type="button" class="xz-mais" data-xz-menu="${c.id}" aria-label="Opções da conversa">${IC.mais}</button>
      ${
        menuDe === c.id
          ? `<div class="xz-menu" role="menu">
              <button type="button" data-xz-acao="fixar" data-id="${c.id}">${IC.pin}<span>${c.fixada ? 'Desafixar' : 'Fixar'}</span></button>
              <button type="button" data-xz-acao="renomear" data-id="${c.id}">${icone('editar', 17)}<span>Renomear</span></button>
              <button type="button" class="perigo" data-xz-acao="excluir" data-id="${c.id}">${icone('lixo', 17)}<span>${confirmarExcluir ? 'Toca de novo pra excluir' : 'Excluir'}</span></button>
            </div>`
          : ''
      }
    </div>`;
  };

  const desenharHistorico = () => {
    const termo = busca.trim().toLowerCase();
    const filtradas = conversas
      .filter((c) => !termo || c.titulo.toLowerCase().includes(termo) || c.msgs.some((m) => m.content.toLowerCase().includes(termo)))
      .sort((a, b) => b.atualizada - a.atualizada);
    if (!filtradas.length) {
      historico.innerHTML = `<p class="xz-vazio">${termo ? 'Nenhuma conversa com isso 😕' : 'As conversas com o Xuxu aparecem aqui.'}</p>`;
      return;
    }
    const grupos = [];
    const fixadas = filtradas.filter((c) => c.fixada);
    if (fixadas.length) grupos.push(['Fixadas', fixadas]);
    for (const c of filtradas.filter((c) => !c.fixada)) {
      const g = quando(c.atualizada);
      const achado = grupos.find(([n]) => n === g);
      if (achado) achado[1].push(c);
      else grupos.push([g, [c]]);
    }
    historico.innerHTML = grupos.map(([n, cs]) => `<h3>${n}</h3>${cs.map(linhaConversa).join('')}`).join('');
    const r = historico.querySelector('[data-xz-renomear]');
    if (r) {
      r.focus();
      r.select();
    }
  };

  const abrirGaveta = (abrir = !tela.classList.contains('gaveta-aberta')) => {
    menuDe = null;
    renomeando = null;
    if (abrir) desenharHistorico();
    tela.classList.toggle('gaveta-aberta', abrir);
    if (abrir) campo.blur();
  };

  const novaConversa = () => {
    atual = null;
    abrirGaveta(false);
    desenharMensagens();
  };

  const abrirConversa = (id) => {
    atual = conversas.find((c) => c.id === id) || null;
    abrirGaveta(false);
    desenharMensagens();
  };

  const enviar = async (texto) => {
    texto = String(texto || '').trim();
    if (!texto || pensando) return;
    vibrar(8);
    const agora = Date.now();
    if (!atual) {
      atual = { id: novoIdConversa(), titulo: tituloUnico(texto, conversas, agora), fixada: false, criada: agora, atualizada: agora, msgs: [] };
      conversas.unshift(atual);
    }
    const conversa = atual;
    conversa.msgs.push({ role: 'user', content: texto, t: agora });
    conversa.atualizada = agora;
    salvarConversas(conversas);
    pensando = true;
    status.textContent = 'digitando…';
    desenharMensagens();
    try {
      const resposta = await chamarXuxu('chat', { mensagens: conversa.msgs.slice(-12).map(({ role, content }) => ({ role, content })) });
      conversa.msgs.push({ role: 'assistant', content: resposta, t: Date.now() });
      conversa.atualizada = Date.now();
      salvarConversas(conversas);
    } catch (e) {
      toast(e.message, 'erro');
    } finally {
      pensando = false;
      status.textContent = 'online';
      if (atual === conversa) desenharMensagens();
    }
  };

  const salvarNome = (id, valor) => {
    const c = conversas.find((x) => x.id === id);
    if (c && valor.trim()) c.titulo = valor.trim().slice(0, 60);
    renomeando = null;
    salvarConversas(conversas);
    desenharHistorico();
  };

  // O teclado do iPhone encolhe a tela: acompanha a área visível
  const vv = window.visualViewport;
  const ajustar = () => {
    if (!vv) return;
    tela.style.height = `${vv.height}px`;
    tela.style.top = `${vv.offsetTop}px`;
    lista.scrollTop = lista.scrollHeight;
  };
  vv?.addEventListener('resize', ajustar);
  vv?.addEventListener('scroll', ajustar);
  ajustar();

  const fechar = () => {
    vv?.removeEventListener('resize', ajustar);
    vv?.removeEventListener('scroll', ajustar);
    tela.classList.remove('aberto');
    if (!document.querySelector('.sheet-fundo')) document.documentElement.classList.remove('sem-rolagem');
    setTimeout(() => tela.remove(), 300);
    aberto = null;
  };

  tela.addEventListener('click', (e) => {
    const b = e.target.closest('[data-xz]');
    if (b) {
      if (b.dataset.xz === 'fechar') return fechar();
      if (b.dataset.xz === 'gaveta') return abrirGaveta();
      if (b.dataset.xz === 'novo') return novaConversa();
    }
    const a = e.target.closest('[data-xz-atalho]');
    if (a) return enviar(a.dataset.xzAtalho);

    const acao = e.target.closest('[data-xz-acao]');
    if (acao) {
      const c = conversas.find((x) => x.id === acao.dataset.id);
      if (!c) return;
      if (acao.dataset.xzAcao === 'fixar') {
        c.fixada = !c.fixada;
        menuDe = null;
        salvarConversas(conversas);
        toast(c.fixada ? 'Conversa fixada 📌' : 'Conversa desafixada');
      } else if (acao.dataset.xzAcao === 'renomear') {
        menuDe = null;
        renomeando = c.id;
      } else if (acao.dataset.xzAcao === 'excluir') {
        if (!confirmarExcluir) {
          confirmarExcluir = true;
          return desenharHistorico();
        }
        conversas = conversas.filter((x) => x.id !== c.id);
        if (atual?.id === c.id) {
          atual = null;
          desenharMensagens();
        }
        menuDe = null;
        salvarConversas(conversas);
        toast('Conversa excluída');
      }
      return desenharHistorico();
    }
    const menu = e.target.closest('[data-xz-menu]');
    if (menu) {
      menuDe = menuDe === menu.dataset.xzMenu ? null : menu.dataset.xzMenu;
      confirmarExcluir = false;
      vibrar(6);
      return desenharHistorico();
    }
    if (e.target.closest('[data-xz-renomear]')) return;
    const abrir = e.target.closest('[data-xz-abrir]');
    if (abrir) return abrirConversa(abrir.dataset.xzAbrir);
    if (menuDe && tela.classList.contains('gaveta-aberta')) {
      menuDe = null;
      desenharHistorico();
    }
  });

  historico.addEventListener('keydown', (e) => {
    const r = e.target.closest('[data-xz-renomear]');
    if (!r) return;
    if (e.key === 'Enter') salvarNome(r.dataset.xzRenomear, r.value);
    if (e.key === 'Escape') {
      renomeando = null;
      desenharHistorico();
    }
  });
  historico.addEventListener('focusout', (e) => {
    const r = e.target.closest('[data-xz-renomear]');
    if (r && renomeando) salvarNome(r.dataset.xzRenomear, r.value);
  });
  tela.querySelector('[data-xz-busca]').addEventListener('input', (e) => {
    busca = e.target.value;
    desenharHistorico();
  });

  campo.addEventListener('input', () => {
    campo.style.height = 'auto';
    campo.style.height = `${Math.min(campo.scrollHeight, 140)}px`;
    botaoEnviar.disabled = !campo.value.trim();
  });
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) {
      e.preventDefault();
      tela.querySelector('form').requestSubmit();
    }
  });
  tela.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = campo.value;
    campo.value = '';
    campo.style.height = 'auto';
    botaoEnviar.disabled = true;
    enviar(t);
  });

  aberto = { enviar, fechar, novaConversa };
  desenharMensagens();
  if (pedido) enviar(pedido);
}

/** A bolinha flutuante no canto da tela: abre sempre uma conversa nova. */
export function montarXuxu() {
  if (document.querySelector('.xuxu-bolha')) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'xuxu-bolha';
  b.setAttribute('aria-label', 'Conversar com o Xuxu');
  b.innerHTML = AVATAR;
  b.addEventListener('click', () => abrirChatXuxu());
  document.body.append(b);
}

export function esconderBolhaXuxu(esconder) {
  document.querySelector('.xuxu-bolha')?.classList.toggle('escondida', Boolean(esconder));
}

// ---------------------------------------------------------------- ajudinhas nas outras abas
// Cartinha: "Xuxu me ajuda" escreve (ou continua) o texto no formulário.
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-xuxu-carta]');
  if (!b || b.disabled) return;
  const form = b.closest('form');
  const area = form?.elements.texto;
  if (!area) return;
  const para = db.nome(outroDe(db.eu.slug));
  const rascunho = area.value.trim();
  const titulo = form.elements.titulo?.value.trim();
  const quando = form.elements.quando?.value;
  const pedido = `Cartinha de ${db.nome(db.eu.slug)} para ${para}.${titulo ? ` Título: "${titulo}".` : ''}${quando && form.elements.tipo?.value === 'quando' ? ` É uma carta "abra quando você ${quando === 'outro' ? form.elements.quando_outro?.value || '' : quando}".` : ''}${rascunho ? `\nRascunho até agora:\n${rascunho}` : '\nAinda não escrevi nada.'}`;
  const rotulo = b.innerHTML;
  b.disabled = true;
  b.innerHTML = '<span>O Xuxu está escrevendo…</span>';
  try {
    const texto = await chamarXuxu('carta', { pedido });
    area.value = texto;
    area.dispatchEvent(new Event('input', { bubbles: true }));
    area.focus();
    toast('Pronto! Agora deixa com o seu jeitinho 💌');
  } catch (err) {
    toast(err.message, 'erro');
  } finally {
    b.disabled = false;
    b.innerHTML = rotulo;
  }
});
