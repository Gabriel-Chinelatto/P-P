// Xuxu: o assistente carinhoso do P&P.
// Uma bolinha no canto (como a do WhatsApp) abre a conversa. Ele conhece tudo o que a gente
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

// ---------------------------------------------------------------- a conversa (estilo WhatsApp)
const chaveConversa = () => `pp-xuxu-${db.eu?.slug || 'x'}`;
const lerConversa = () => {
  try {
    return JSON.parse(localStorage.getItem(chaveConversa()) || '[]');
  } catch {
    return [];
  }
};
const salvarConversa = (m) => localStorage.setItem(chaveConversa(), JSON.stringify(m.slice(-60)));

const ATALHOS = [
  ['💡', 'Planejar um date', 'Planeja um date pra gente? Algo especial, mas sem gastar muito.'],
  ['🍽️', 'Onde comer hoje?', 'Onde a gente pode comer hoje?'],
  ['🏠', 'Ideia pra fazer em casa', 'Me dá uma ideia gostosa pra gente fazer em casa hoje.'],
  ['💬', 'Assunto pra conversar', 'Me dá um assunto gostoso pra gente conversar hoje.'],
];

const AVATAR = `<span class="xuxu-avatar" aria-hidden="true"><svg viewBox="0 0 40 40"><defs><linearGradient id="xg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1a27c"/><stop offset=".55" stop-color="#df6f80"/><stop offset="1" stop-color="#a8345a"/></linearGradient></defs><circle cx="20" cy="20" r="20" fill="url(#xg)"/><path d="M20 30.5s-9-5.6-9-12.1A5 5 0 0 1 20 15.6a5 5 0 0 1 9 2.8c0 6.5-9 12.1-9 12.1z" fill="#fff"/><circle cx="16.8" cy="20" r="1.25" fill="#a8345a"/><circle cx="23.2" cy="20" r="1.25" fill="#a8345a"/><path d="M17.6 23.2q2.4 2 4.8 0" stroke="#a8345a" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg></span>`;

const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function balao(m) {
  const meu = m.role === 'user';
  return `<div class="xz-linha ${meu ? 'meu' : ''}"><div class="xz-balao">${meu ? `<p>${esc(m.content).replace(/\n/g, '<br>')}</p>` : mdXuxu(m.content)}<span class="xz-hora">${hora(m.t || Date.now())}${meu ? ' ✓✓' : ''}</span></div></div>`;
}

let aberto = null;

export function abrirChatXuxu(pedido = '') {
  if (aberto) {
    if (pedido) aberto.enviar(pedido);
    return;
  }
  const nome = db.eu ? db.nome(db.eu.slug) : '';
  const tela = document.createElement('div');
  tela.className = 'xuxu-chat';
  tela.setAttribute('role', 'dialog');
  tela.setAttribute('aria-label', 'Conversa com o Xuxu');
  tela.innerHTML = `
    <header class="xz-topo">
      <button type="button" class="btn-icone xz-voltar" data-xz="fechar" aria-label="Fechar">${icone('voltar', 22)}</button>
      ${AVATAR}
      <div class="xz-quem"><strong>Xuxu</strong><small data-xz-status>online · conhece tudo de vocês</small></div>
      <button type="button" class="btn-icone" data-xz="limpar" aria-label="Apagar conversa">${icone('lixo', 20)}</button>
    </header>
    <div class="xz-mensagens" data-xz-lista></div>
    <div class="xz-atalhos" data-xz-atalhos>${ATALHOS.map(([e, l, p]) => `<button type="button" class="chip-filtro" data-xz-atalho="${esc(p)}">${e} ${l}</button>`).join('')}</div>
    <form class="xz-barra" data-xz-form>
      <textarea name="msg" rows="1" placeholder="Mensagem pro Xuxu" maxlength="1500" enterkeyhint="send"></textarea>
      <button type="submit" class="xz-enviar" aria-label="Enviar"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z" fill="currentColor"/></svg></button>
    </form>`;
  document.body.append(tela);
  document.documentElement.classList.add('sem-rolagem');
  requestAnimationFrame(() => tela.classList.add('aberto'));

  const lista = tela.querySelector('[data-xz-lista]');
  const status = tela.querySelector('[data-xz-status]');
  const campo = tela.querySelector('textarea');
  let conversa = lerConversa();
  let pensando = false;

  const desenhar = () => {
    const boasVindas = { role: 'assistant', content: `Oi, ${nome}! 💛 Eu sou o **Xuxu**. Posso planejar um date, escolher onde vocês vão comer hoje ou só conversar um pouquinho. Do que você precisa?`, t: Date.now() };
    lista.innerHTML = `<p class="xz-aviso">🔒 Essa conversa fica só neste celular.</p>${[boasVindas, ...conversa].map(balao).join('')}${pensando ? '<div class="xz-linha"><div class="xz-balao xz-digitando"><i></i><i></i><i></i></div></div>' : ''}`;
    lista.scrollTop = lista.scrollHeight;
  };

  const enviar = async (texto) => {
    texto = String(texto || '').trim();
    if (!texto || pensando) return;
    vibrar(8);
    conversa.push({ role: 'user', content: texto, t: Date.now() });
    salvarConversa(conversa);
    pensando = true;
    status.textContent = 'digitando…';
    desenhar();
    try {
      const resposta = await chamarXuxu('chat', { mensagens: conversa.slice(-12).map(({ role, content }) => ({ role, content })) });
      conversa.push({ role: 'assistant', content: resposta, t: Date.now() });
      salvarConversa(conversa);
    } catch (e) {
      toast(e.message, 'erro');
    } finally {
      pensando = false;
      status.textContent = 'online · conhece tudo de vocês';
      desenhar();
    }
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

  tela.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-xz]');
    if (b?.dataset.xz === 'fechar') return fechar();
    if (b?.dataset.xz === 'limpar') {
      if (!conversa.length) return;
      conversa = [];
      salvarConversa(conversa);
      desenhar();
      return toast('Conversa apagada');
    }
    const a = e.target.closest('[data-xz-atalho]');
    if (a) enviar(a.dataset.xzAtalho);
  });
  campo.addEventListener('input', () => {
    campo.style.height = 'auto';
    campo.style.height = `${Math.min(campo.scrollHeight, 120)}px`;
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
    enviar(t);
  });

  aberto = { enviar, fechar };
  desenhar();
  if (pedido) enviar(pedido);
}

/** A bolinha flutuante no canto da tela. */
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
