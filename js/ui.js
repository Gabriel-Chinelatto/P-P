// Componentes de interface: ícones, avisos, painéis (sheets), formulários e fotos.

import { db } from './db.js';
import { esc } from './util.js';

// ---------------------------------------------------------------- ícones (traço 1.8, 24x24)
const ICONES = {
  inicio: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v10.5a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9"/>',
  coracao: '<path d="M12 20.3s-7.4-4.5-9.2-9.1C1.5 7.8 3.7 4.6 7 4.6c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.3 0 5.5 3.2 4.2 6.6-1.8 4.6-9.2 9.1-9.2 9.1z"/>',
  hobbies: '<path d="M12 3.2a8.8 8.8 0 1 0 0 17.6c1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a3.9 3.9 0 0 0 3.9-3.9c0-4.3-4-7.7-8.9-7.7z"/><circle cx="7.6" cy="11.2" r="1.15" fill="currentColor"/><circle cx="10.2" cy="7.3" r="1.15" fill="currentColor"/><circle cx="15" cy="7.6" r="1.15" fill="currentColor"/>',
  roleta: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="8.6" cy="8.6" r="1.25" fill="currentColor" stroke="none"/><circle cx="15.4" cy="15.4" r="1.25" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="15.4" cy="8.6" r="1.25" fill="currentColor" stroke="none"/><circle cx="8.6" cy="15.4" r="1.25" fill="currentColor" stroke="none"/>',
  memorias: '<rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="10.3" r="1.8"/><path d="m20.5 16.5-4.8-4.8L8 19.5"/>',
  mais: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  fechar: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  seta: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  cima: '<path d="m5.5 15 6.5-6.5 6.5 6.5"/>',
  baixo: '<path d="m5.5 9 6.5 6.5L18.5 9"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2L9 5h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.4"/>',
  estrela: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  carta: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m3.6 7.2 8.4 6 8.4-6"/>',
  pergunta: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1.1.9-1.1 1.6v.5"/><circle cx="12" cy="16.9" r=".7" fill="currentColor"/>',
  filme: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7.5 4v16M16.5 4v16M3 9h4.5M3 15h4.5M16.5 9H21M16.5 15H21"/>',
  local: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  presente: '<rect x="3.5" y="8" width="17" height="4.2" rx="1.2"/><path d="M5 12.2v7.3A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7.3M12 8v13"/><path d="M12 8S10.6 3.6 8.1 3.6a2.2 2.2 0 0 0 0 4.4zM12 8s1.4-4.4 3.9-4.4a2.2 2.2 0 0 1 0 4.4z"/>',
  receita: '<path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10M17 21V3c-2.5 1-3.5 4-3.5 7.5 0 1.4.9 2.5 2.3 2.5H17"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  lua: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>',
  sair: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H4"/>',
  lixo: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/>',
  editar: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  cadeado: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  busca: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  sino: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  pote: '<path d="M8 3.5h8M7 6h10"/><path d="M7.5 6C5.5 8 5 10 5 13c0 4.5 2.5 7.5 7 7.5s7-3 7-7.5c0-3-.5-5-2.5-7"/><path d="M12 15.6s-2.5-1.5-2.5-3.1c0-.9.7-1.4 1.4-1.4.5 0 .9.3 1.1.7.2-.4.6-.7 1.1-.7.7 0 1.4.5 1.4 1.4 0 1.6-2.5 3.1-2.5 3.1z"/>',
  sonho: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
  brilho: '<path d="M11 3.5 12.9 9l5.6 2-5.6 2L11 18.5 9.1 13l-5.6-2 5.6-2z"/><path d="M18.5 3v3.5M16.75 4.75h3.5"/>',
  atualizar: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/>',
  baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  compartilhar: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M7 10.5H5.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H17"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  trocar: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  nuvem: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.5 9.6 4.5 4.5 0 0 0 7 18.5z"/>',
  lista: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r="1.1" fill="currentColor"/><circle cx="4.8" cy="12" r="1.1" fill="currentColor"/><circle cx="4.8" cy="17.5" r="1.1" fill="currentColor"/>',
  mapa: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
  agora: '<rect x="3.5" y="5.5" width="13" height="15" rx="3"/><rect x="11" y="3" width="9.5" height="11" rx="2.5" fill="var(--bg, #fff)"/><circle cx="10" cy="14" r="2.6"/>',
  girar: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  olhoFechado: '<path d="M3 3l18 18M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.7M6.6 6.7A15.6 15.6 0 0 0 2.5 12s3.5 6.5 9.5 6.5a9 9 0 0 0 4.4-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/>',
  filtro: '<path d="M4 5h16l-6.2 7.4V19l-3.6-1.8v-4.8z"/>',
  rota: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>',
  telefone: '<path d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4 1.5V19a1.5 1.5 0 0 1-1.5 1.5A16 16 0 0 1 3.5 5.5 1.5 1.5 0 0 1 5 4z"/>',
};

export function icone(nome, tam = 22) {
  return `<svg class="ic" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nome] || ''}</svg>`;
}

export function avatar(slug, tam = 'md') {
  const nome = db.nome(slug) || '?';
  const foto = db.perfil(slug)?.foto;
  const dentro = foto ? `<img data-foto="${esc(foto)}" alt="">` : esc(nome[0] || '?');
  return `<span class="avatar av-${esc(slug)} av-${tam}${foto ? ' com-foto' : ''}" title="${esc(nome)}">${dentro}</span>`;
}

// ---------------------------------------------------------------- avisos rápidos
export function toast(msg, tipo = 'ok') {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = document.createElement('div');
  t.className = `toast toast-${tipo}`;
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.append(t);
  requestAnimationFrame(() => t.classList.add('vis'));
  setTimeout(() => {
    t.classList.remove('vis');
    setTimeout(() => t.remove(), 300);
  }, tipo === 'erro' ? 4200 : 2600);
}

export function vibrar(ms = 12) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* iPhone não vibra pela web, tudo bem */
  }
}

/** Executa uma ação mostrando "carregando" no botão e trata erros. */
export async function comCarregando(botao, fn) {
  if (botao?.disabled) return;
  if (botao) {
    botao.disabled = true;
    botao.classList.add('carregando');
  }
  try {
    return await fn();
  } catch (e) {
    console.error(e);
    toast(e?.message || 'Algo deu errado. Tente de novo.', 'erro');
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.classList.remove('carregando');
    }
  }
}

/** Corações subindo pela tela. */
export function celebrar(emojis = ['💛', '💖', '✨', '💕']) {
  const camada = document.createElement('div');
  camada.className = 'festa';
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('span');
    s.textContent = emojis[i % emojis.length];
    s.style.left = `${Math.random() * 100}%`;
    s.style.animationDelay = `${Math.random() * 0.6}s`;
    s.style.fontSize = `${16 + Math.random() * 18}px`;
    s.style.setProperty('--x', `${(Math.random() - 0.5) * 120}px`);
    camada.append(s);
  }
  document.body.append(camada);
  setTimeout(() => camada.remove(), 2800);
}

// ---------------------------------------------------------------- painéis (sheets)
let pilha = [];

export function abrirSheet({ titulo = null, html = '', classe = '', aoAbrir, aoFechar }) {
  const fundo = document.createElement('div');
  fundo.className = 'sheet-fundo';
  fundo.innerHTML = `
    <div class="sheet ${classe}" role="dialog" aria-modal="true">
      <div class="sheet-alca" aria-hidden="true"></div>
      ${titulo !== null ? `<header class="sheet-cab"><h2>${titulo}</h2><button type="button" class="btn-icone sheet-fechar" aria-label="Fechar">${icone('fechar', 20)}</button></header>` : ''}
      <div class="sheet-corpo">${html}</div>
    </div>`;
  document.body.append(fundo);
  document.documentElement.classList.add('sem-rolagem');
  requestAnimationFrame(() => requestAnimationFrame(() => fundo.classList.add('aberto')));
  const sheet = fundo.querySelector('.sheet');
  let fechado = false;

  const fechar = (valor) => {
    if (fechado) return;
    fechado = true;
    fundo.classList.remove('aberto');
    sheet.style.transform = '';
    pilha = pilha.filter((f) => f !== fechar);
    if (!pilha.length) document.documentElement.classList.remove('sem-rolagem');
    setTimeout(() => fundo.remove(), 320);
    aoFechar?.(valor);
  };

  fundo.addEventListener('click', (e) => {
    if (e.target === fundo) fechar();
  });
  sheet.querySelector('.sheet-fechar')?.addEventListener('click', () => fechar());

  ligarArraste(sheet, fundo, () => fechar());

  pilha.push(fechar);
  aoAbrir?.(sheet, fechar);
  hidratarFotos(sheet);
  return { sheet, fechar };
}

/**
 * Arrastar o painel pra baixo para fechar, igual no iPhone:
 * pela alça e pelo cabeçalho sempre; pelo conteúdo quando ele já está no topo.
 * Fecha se arrastar bastante ou se der um "peteleco" rápido pra baixo.
 */
function ligarArraste(sheet, fundo, fechar) {
  let x0 = 0;
  let y0 = null;
  let dy = 0;
  let t0 = 0;
  let modo = null; // null = decidindo, 'painel' = arrastando, 'nada' = deixa rolar
  const altura = () => sheet.getBoundingClientRect().height || 600;

  // Algum pedaço entre o dedo e o painel ainda pode rolar pra cima? Então é rolagem, não arraste.
  const rolouAlgo = (alvo) => {
    for (let el = alvo; el && el !== sheet; el = el.parentElement) {
      if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight + 1) return true;
    }
    return false;
  };

  sheet.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) return;
    const alvo = e.target;
    if (alvo.closest('input, textarea, select, .leaflet-container, [data-sem-arraste]')) {
      y0 = null;
      return;
    }
    x0 = e.touches[0].clientX;
    y0 = e.touches[0].clientY;
    dy = 0;
    t0 = Date.now();
    const pelaAlca = alvo.closest('.sheet-alca, .sheet-cab');
    modo = pelaAlca ? 'painel' : rolouAlgo(alvo) ? 'nada' : null;
    if (modo === 'painel') sheet.style.transition = 'none';
  }, { passive: true });

  sheet.addEventListener('touchmove', (e) => {
    if (y0 === null || modo === 'nada') return;
    const mx = e.touches[0].clientX - x0;
    const my = e.touches[0].clientY - y0;
    if (modo === null) {
      if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
      // Pra cima ou pro lado: é rolagem normal (listas, carrosséis)
      if (my <= 0 || Math.abs(mx) > Math.abs(my)) {
        modo = 'nada';
        return;
      }
      modo = 'painel';
      sheet.style.transition = 'none';
      y0 = e.touches[0].clientY;
    }
    dy = Math.max(0, e.touches[0].clientY - y0);
    if (e.cancelable) e.preventDefault();
    sheet.style.transform = `translateY(${dy}px)`;
    fundo.style.background = `rgba(0, 0, 0, ${Math.max(0, 0.55 * (1 - dy / altura()))})`;
  }, { passive: false });

  const soltar = () => {
    if (y0 === null) return;
    y0 = null;
    if (modo !== 'painel') return;
    modo = null;
    const vel = dy / Math.max(1, Date.now() - t0);
    sheet.style.transition = '';
    fundo.style.background = '';
    if (dy > Math.min(140, altura() * 0.3) || (dy > 30 && vel > 0.6)) fechar();
    else sheet.style.transform = '';
  };
  sheet.addEventListener('touchend', soltar);
  sheet.addEventListener('touchcancel', soltar);
}

export function fecharSheets() {
  [...pilha].forEach((f) => f());
}

export function haSheetAberto() {
  return pilha.length > 0;
}

export function confirmar(mensagem, { titulo = 'Tem certeza?', ok = 'Confirmar', perigo = false } = {}) {
  return new Promise((resolver) => {
    let resposta = false;
    abrirSheet({
      titulo: esc(titulo),
      classe: 'sheet-pequeno',
      html: `<p class="texto-2">${esc(mensagem)}</p>
        <div class="botoes-linha">
          <button type="button" class="btn btn-suave" data-r="nao">Cancelar</button>
          <button type="button" class="btn ${perigo ? 'btn-perigo' : 'btn-primario'}" data-r="sim">${esc(ok)}</button>
        </div>`,
      aoAbrir: (s, fechar) =>
        s.addEventListener('click', (e) => {
          const b = e.target.closest('[data-r]');
          if (!b) return;
          resposta = b.dataset.r === 'sim';
          fechar();
        }),
      aoFechar: () => resolver(resposta),
    });
  });
}

// ---------------------------------------------------------------- fotos
export function imgFoto(ref, classe = '', ampliar = true) {
  return `<img class="${classe}" data-foto="${esc(ref)}" ${ampliar ? 'data-ampliar' : ''} alt="" loading="lazy" decoding="async">`;
}

export async function hidratarFotos(raiz) {
  const imgs = [...raiz.querySelectorAll('img[data-foto]:not([src])')];
  if (!imgs.length) return;
  try {
    const mapa = await db.urlsFotos([...new Set(imgs.map((i) => i.dataset.foto))]);
    for (const img of imgs) {
      const u = mapa.get(img.dataset.foto);
      if (u) {
        img.onload = () => img.classList.add('carregou');
        img.src = u;
      }
    }
  } catch (e) {
    console.warn(e);
  }
}

export function ampliarFoto(src) {
  const v = document.createElement('div');
  v.className = 'visualizador';
  v.innerHTML = `<img src="${esc(src)}" alt=""><button type="button" class="btn-icone" aria-label="Fechar">${icone('fechar')}</button>`;
  v.addEventListener('click', () => {
    v.classList.remove('aberto');
    setTimeout(() => v.remove(), 250);
  });
  document.body.append(v);
  requestAnimationFrame(() => v.classList.add('aberto'));
}

document.addEventListener('click', (e) => {
  const img = e.target.closest('img[data-ampliar]');
  if (img?.src) {
    e.stopPropagation();
    ampliarFoto(img.src);
  }
});

// ---------------------------------------------------------------- estrelas
export function estrelas(n = 0, tam = 14) {
  n = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
  if (!n) return '';
  let h = '<span class="estrelas" aria-label="' + n + ' de 5">';
  for (let i = 1; i <= 5; i++) h += `<span class="${i <= n ? 'on' : ''}">${icone('estrela', tam)}</span>`;
  return h + '</span>';
}

// ---------------------------------------------------------------- formulário genérico
function rotulo(c) {
  return c.rotulo ? `<span class="campo-rotulo">${esc(c.rotulo)}${c.dica ? `<small>${esc(c.dica)}</small>` : ''}</span>` : '';
}

function campoHTML(c, v) {
  const attrs = `name="${c.nome}" ${c.obrigatorio ? 'required' : ''} ${c.max ? `maxlength="${c.max}"` : ''}`;
  const ph = esc(c.placeholder || '');
  switch (c.tipo) {
    case 'texto':
    case 'link':
      return `<label class="campo">${rotulo(c)}<input type="${c.tipo === 'link' ? 'url' : 'text'}" ${attrs} value="${esc(v ?? '')}" placeholder="${ph}" autocomplete="off" ${c.tipo === 'link' ? 'inputmode="url" autocapitalize="off"' : 'autocapitalize="sentences"'}></label>`;
    case 'area':
      return `<label class="campo">${rotulo(c)}<textarea ${attrs} rows="${c.linhas || 4}" placeholder="${ph}">${esc(v ?? '')}</textarea></label>`;
    case 'data':
      return `<label class="campo">${rotulo(c)}<input type="date" ${attrs} value="${esc(v ?? '')}"></label>`;
    case 'datahora':
      return `<label class="campo">${rotulo(c)}<input type="datetime-local" ${attrs} value="${esc(v ?? '')}"></label>`;
    case 'numero':
      return `<label class="campo">${rotulo(c)}<div class="campo-prefixo"><span>R$</span><input type="text" inputmode="decimal" ${attrs} value="${esc(v ?? '')}" placeholder="${ph || '0,00'}"></div></label>`;
    case 'escolha':
      return `<div class="campo">${rotulo(c)}<div class="opcoes ${c.grade ? 'opcoes-grade' : ''}" data-campo="${c.nome}">${c.opcoes
        .map(
          (o) =>
            `<button type="button" class="opcao ${String(o.v) === String(v) ? 'ativa' : ''}" data-v="${esc(o.v)}">${o.e ? `<span class="opcao-e">${o.e}</span>` : ''}<span>${esc(o.l)}</span></button>`
        )
        .join('')}</div></div>`;
    case 'estrelas':
      return `<div class="campo">${rotulo(c)}${estrelasInput(c.nome, v)}</div>`;
    case 'notas':
      return `<div class="campo">${rotulo(c)}<div class="notas-input">${c.pessoas
        .map((p) => `<div class="nota-linha">${avatar(p, 'sm')}<span>${esc(db.nome(p))}</span>${estrelasInput(`${c.nome}.${p}`, v?.[p])}</div>`)
        .join('')}</div></div>`;
    case 'fotos':
      return `<div class="campo">${rotulo(c)}<div class="fotos-input" data-campo="${c.nome}"><div class="fotos-grade"></div></div></div>`;
    case 'interruptor':
      return `<label class="campo campo-linha"><span>${esc(c.rotulo)}${c.dica ? `<small>${esc(c.dica)}</small>` : ''}</span><input type="checkbox" class="switch" name="${c.nome}" ${v ? 'checked' : ''}></label>`;
    case 'busca-lugar':
      return `<div class="campo campo-busca">${rotulo(c)}<input type="text" ${attrs} value="${esc(v ?? '')}" placeholder="${ph}" autocomplete="off" autocapitalize="words"><div class="sugestoes" hidden></div></div>`;
    case 'html':
      return c.html;
    default:
      return '';
  }
}

function estrelasInput(nome, v) {
  const n = Number(v) || 0;
  return `<div class="estrelas-input" data-campo="${nome}" data-v="${n}">${[1, 2, 3, 4, 5]
    .map((i) => `<button type="button" data-n="${i}" class="${i <= n ? 'on' : ''}" aria-label="${i} estrela${i > 1 ? 's' : ''}">${icone('estrela', 26)}</button>`)
    .join('')}</div>`;
}

/**
 * Abre um formulário num painel.
 * campos: [{ nome, tipo, rotulo, ... }]; mostrarSe(valores) esconde campos dinamicamente.
 * aoSalvar(valores) pode lançar erro; aoExcluir() opcional.
 */
export function abrirFormulario({ titulo, campos, valores = {}, textoSalvar = 'Salvar', aoSalvar, aoExcluir, textoExcluir = 'Excluir' }) {
  const estado = structuredClone(valores);
  const fotosOriginais = new Set();
  const fotosNovas = new Set();
  for (const c of campos) if (c.tipo === 'fotos') (estado[c.nome] || []).forEach((r) => fotosOriginais.add(r));
  let salvou = false;

  const html = `<form class="form" novalidate>
      ${campos.map((c) => `<div class="campo-wrap" data-nome="${c.nome || ''}">${campoHTML(c, estado[c.nome])}</div>`).join('')}
      <div class="form-acoes">
        <button type="submit" class="btn btn-primario btn-bloco">${esc(textoSalvar)}</button>
        ${aoExcluir ? `<button type="button" class="btn btn-texto-perigo btn-bloco" data-excluir>${icone('lixo', 18)} ${esc(textoExcluir)}</button>` : ''}
      </div>
    </form>`;

  return abrirSheet({
    titulo: esc(titulo),
    html,
    classe: 'sheet-form',
    aoFechar: () => {
      if (!salvou && fotosNovas.size) db.removerFotos([...fotosNovas]);
    },
    aoAbrir: (sheet, fechar) => {
      const form = sheet.querySelector('form');

      const lerInputs = () => {
        for (const c of campos) {
          if (!['texto', 'link', 'area', 'data', 'datahora', 'numero', 'interruptor', 'busca-lugar'].includes(c.tipo)) continue;
          const el = form.elements[c.nome];
          if (!el) continue;
          if (c.tipo === 'interruptor') estado[c.nome] = el.checked;
          else if (c.tipo === 'numero') {
            const t = el.value.trim().replace(/\./g, '').replace(',', '.');
            estado[c.nome] = t === '' ? null : Number(t);
          } else estado[c.nome] = el.value.trim();
        }
      };

      const atualizarVisibilidade = () => {
        lerInputs();
        for (const c of campos) {
          if (!c.mostrarSe) continue;
          const w = form.querySelector(`.campo-wrap[data-nome="${c.nome}"]`);
          if (w) w.hidden = !c.mostrarSe(estado);
        }
      };

      // Busca de lugares (autocompletar). c.buscar(termo) → [{nome, endereco, emoji, ...}]
      // c.aoEscolher(resultado) → objeto com os campos a preencher (ex.: endereco, lat, lon, tipo).
      for (const c of campos.filter((x) => x.tipo === 'busca-lugar')) {
        const input = form.elements[c.nome];
        const caixa = input.parentElement.querySelector('.sugestoes');
        let timer = null;
        let resultados = [];
        input.addEventListener('input', () => {
          clearTimeout(timer);
          const termo = input.value.trim();
          if (termo.length < 2) {
            caixa.hidden = true;
            return;
          }
          timer = setTimeout(async () => {
            caixa.hidden = false;
            caixa.innerHTML = '<p class="sugestao-info">Procurando em Limeira…</p>';
            try {
              resultados = await c.buscar(termo);
            } catch {
              resultados = [];
            }
            if (input.value.trim() !== termo) return;
            caixa.innerHTML = resultados.length
              ? resultados
                  .map(
                    (r, i) =>
                      `<button type="button" class="sugestao" data-i="${i}"><span class="sugestao-e">${r.emoji || '📍'}</span><span class="sugestao-t"><strong>${esc(r.nome)}</strong><small>${esc(r.endereco || 'Limeira, SP')}</small></span></button>`
                  )
                  .join('')
              : '<p class="sugestao-info">Não achei em Limeira. Pode escrever do seu jeito 😉</p>';
          }, 350);
        });
        caixa.addEventListener('pointerdown', (e) => e.preventDefault());
        caixa.addEventListener('click', (e) => {
          const b = e.target.closest('[data-i]');
          if (!b) return;
          const r = resultados[Number(b.dataset.i)];
          input.value = r.nome;
          estado[c.nome] = r.nome;
          const extra = c.aoEscolher?.(r) || {};
          Object.assign(estado, extra);
          for (const [k, v] of Object.entries(extra)) {
            const el = form.elements[k];
            if (el && 'value' in el) el.value = v ?? '';
            const grupo = form.querySelector(`.opcoes[data-campo="${k}"]`);
            if (grupo) grupo.querySelectorAll('.opcao').forEach((o) => o.classList.toggle('ativa', o.dataset.v === String(v)));
          }
          caixa.hidden = true;
          vibrar();
          atualizarVisibilidade();
        });
        input.addEventListener('blur', () => setTimeout(() => (caixa.hidden = true), 200));
      }

      // Fotos
      for (const c of campos.filter((x) => x.tipo === 'fotos')) {
        const caixa = form.querySelector(`.fotos-input[data-campo="${c.nome}"] .fotos-grade`);
        const desenhar = () => {
          const lista = estado[c.nome] || [];
          caixa.innerHTML =
            lista.map((r, i) => `<div class="foto-mini">${imgFoto(r, '', false)}<button type="button" class="foto-remover" data-i="${i}" aria-label="Remover foto">${icone('fechar', 14)}</button></div>`).join('') +
            `<label class="foto-add">${icone('camera', 24)}<span>Foto</span><input type="file" accept="image/*" multiple hidden></label>`;
          hidratarFotos(caixa);
        };
        caixa.addEventListener('click', (e) => {
          const b = e.target.closest('.foto-remover');
          if (!b) return;
          const lista = estado[c.nome] || [];
          const [ref] = lista.splice(Number(b.dataset.i), 1);
          estado[c.nome] = lista;
          if (fotosNovas.has(ref)) {
            fotosNovas.delete(ref);
            db.removerFotos([ref]);
          }
          desenhar();
        });
        caixa.addEventListener('change', async (e) => {
          const input = e.target.closest('input[type=file]');
          if (!input?.files?.length) return;
          const arquivos = [...input.files];
          const add = caixa.querySelector('.foto-add');
          add.classList.add('carregando');
          try {
            for (const a of arquivos) {
              const ref = await db.enviarFoto(a);
              fotosNovas.add(ref);
              estado[c.nome] = [...(estado[c.nome] || []), ref];
            }
          } catch (err) {
            toast(err.message || 'Não consegui enviar a foto.', 'erro');
          }
          desenhar();
        });
        desenhar();
      }

      form.addEventListener('click', (e) => {
        const op = e.target.closest('.opcao');
        if (op) {
          const grupo = op.closest('.opcoes');
          const nome = grupo.dataset.campo;
          const c = campos.find((x) => x.nome === nome);
          const ativa = op.classList.contains('ativa');
          grupo.querySelectorAll('.opcao').forEach((o) => o.classList.remove('ativa'));
          if (ativa && c?.nulo) estado[nome] = null;
          else {
            op.classList.add('ativa');
            const v = op.dataset.v;
            estado[nome] = c?.opcoes.find((o) => String(o.v) === v)?.v ?? v;
          }
          vibrar();
          atualizarVisibilidade();
          return;
        }
        const est = e.target.closest('.estrelas-input button');
        if (est) {
          const box = est.parentElement;
          let n = Number(est.dataset.n);
          if (Number(box.dataset.v) === n) n = 0;
          box.dataset.v = n;
          box.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.n) <= n));
          const [nome, sub] = box.dataset.campo.split('.');
          if (sub) estado[nome] = { ...(estado[nome] || {}), [sub]: n || null };
          else estado[nome] = n || null;
          vibrar();
          return;
        }
        if (e.target.closest('[data-excluir]')) {
          confirmar('Essa ação não pode ser desfeita.', { titulo: 'Excluir?', ok: 'Excluir', perigo: true }).then(async (ok) => {
            if (!ok) return;
            await comCarregando(null, async () => {
              await aoExcluir();
              salvou = true;
              fechar();
            });
          });
        }
      });

      form.addEventListener('input', atualizarVisibilidade);
      form.addEventListener('change', atualizarVisibilidade);
      atualizarVisibilidade();

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        lerInputs();
        for (const c of campos) {
          const w = form.querySelector(`.campo-wrap[data-nome="${c.nome}"]`);
          if (c.obrigatorio && !w?.hidden && (estado[c.nome] === '' || estado[c.nome] == null)) {
            toast(`Preencha: ${c.rotulo || c.nome}`, 'erro');
            form.elements[c.nome]?.focus?.();
            return;
          }
        }
        const botao = form.querySelector('[type=submit]');
        comCarregando(botao, async () => {
          const final = {};
          for (const c of campos) {
            if (c.tipo === 'busca-lugar') for (const k of c.extras || []) final[k] = estado[k] ?? null;
            if (!c.nome || c.tipo === 'html') continue;
            const w = form.querySelector(`.campo-wrap[data-nome="${c.nome}"]`);
            // Campo escondido (ex.: notas quando volta pra "Quero ir") guarda o que já tinha: nada some
            final[c.nome] = w?.hidden ? valores[c.nome] ?? null : estado[c.nome] ?? null;
            // Notas: manda só as estrelas que mudaram, pra não desfazer a nota que o outro deu enquanto isso
            if (c.tipo === 'notas' && !w?.hidden && valores[c.nome] && final[c.nome]) {
              const so = {};
              for (const p of c.pessoas) if ((final[c.nome][p] ?? null) !== (valores[c.nome][p] ?? null)) so[p] = final[c.nome][p] ?? null;
              final[c.nome] = { __parcial: true, ...so };
            }
          }
          await aoSalvar(final);
          salvou = true;
          const removidas = [...fotosOriginais].filter((r) => !campos.some((c) => c.tipo === 'fotos' && (final[c.nome] || []).includes(r)));
          if (removidas.length) db.removerFotos(removidas);
          fechar(final);
        });
      });

      const primeiro = form.querySelector('input[type=text]:not([value]), input[type=text][value=""], textarea:empty');
      if (primeiro && !Object.keys(valores).length) setTimeout(() => primeiro.focus({ preventScroll: true }), 350);
    },
  });
}
