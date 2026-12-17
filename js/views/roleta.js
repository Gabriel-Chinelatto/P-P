// Roleta "sorteia um rolê": filtros por custo, lugar, tempo e clima.
// Sorteia ideias do app e também da lista de hobbies, sonhos, lugares, filmes e receitas.

import { db } from '../db.js';
import { esc, embaralhar } from '../util.js';
import { icone, toast, celebrar, vibrar, comCarregando } from '../ui.js';
import { cabecalho } from '../colecao.js';
import { IDEIAS_ROLE } from '../dados.js';
import { nomeModulo } from '../nomes.js';

const FILTROS = {
  custo: { rotulo: 'Custo', opcoes: [['qualquer', 'Tanto faz'], [0, '🆓 Grátis'], [1, '💸 R$'], [2, '💰 R$$']] },
  lugar: { rotulo: 'Onde', opcoes: [['qualquer', 'Tanto faz'], ['casa', '🏠 Em casa'], ['fora', '🌳 Fora']] },
  tempo: { rotulo: 'Tempo', opcoes: [['qualquer', 'Tanto faz'], ['rapido', '⚡ Rapidinho'], ['tarde', '🌇 Uma tarde'], ['dia', '☀️ O dia todo']] },
  clima: { rotulo: 'Clima', opcoes: [['qualquer', 'Tanto faz'], ['sol', '☀️ Sol'], ['chuva', '🌧️ Chuva/frio']] },
};

const FONTES = {
  ideias: '✨ Ideias do app',
  hobby: '🎨 Hobbies "quero"',
  sonho: '🌍 Um dia…',
  lugar: '📍 Lugares',
  filme: '🍿 Filmes',
  receita: '🍳 Receitas',
};

const estado = {
  filtros: { custo: 'qualquer', lugar: 'qualquer', tempo: 'qualquer', clima: 'qualquer' },
  fontes: { ideias: true, hobby: true, sonho: true, lugar: true, filme: true, receita: true },
  opcoes: [],
  vencedor: null,
  rotacao: 0,
  girando: false,
  mostrarFiltros: false,
};

const CORES = ['var(--r1)', 'var(--r2)', 'var(--r3)', 'var(--r4)', 'var(--r5)', 'var(--r6)', 'var(--r7)', 'var(--r8)'];

function montarPool() {
  const pool = [];
  if (estado.fontes.ideias)
    for (const [titulo, emoji, custo, lugar, tempo, clima] of IDEIAS_ROLE) pool.push({ titulo, emoji, custo, lugar, tempo, clima, origem: 'ideias' });
  if (estado.fontes.hobby)
    for (const h of db.lista('hobby').filter((h) => h.data.status === 'quero'))
      pool.push({ titulo: h.data.nome, emoji: h.data.emoji || '🎨', custo: h.data.custo ?? null, lugar: h.data.onde || null, origem: 'hobby', id: h.id });
  if (estado.fontes.sonho)
    for (const s of db.lista('sonho').filter((s) => !s.data.feito))
      pool.push({ titulo: s.data.titulo, emoji: { viagem: '✈️', restaurante: '🍽️', show: '🎤', aventura: '🧗', casa: '🏡' }[s.data.categoria] || '🌍', lugar: s.data.categoria === 'casa' ? 'casa' : 'fora', tempo: s.data.categoria === 'viagem' ? 'dia' : null, origem: 'sonho', id: s.id });
  if (estado.fontes.lugar)
    for (const l of db.lista('lugar').filter((l) => l.data.status !== 'fomos'))
      pool.push({ titulo: `Conhecer ${l.data.nome}`, emoji: '📍', custo: l.data.preco ? Math.min(2, l.data.preco) : null, lugar: 'fora', origem: 'lugar', id: l.id });
  if (estado.fontes.filme)
    for (const f of db.lista('filme').filter((f) => f.data.status === 'quero'))
      pool.push({ titulo: `Assistir ${f.data.titulo}`, emoji: f.data.tipo === 'serie' ? '📺' : '🍿', custo: 0, lugar: 'casa', tempo: f.data.tipo === 'serie' ? 'tarde' : 'rapido', origem: 'filme', id: f.id });
  if (estado.fontes.receita)
    for (const r of db.lista('receita').filter((r) => r.data.status !== 'feita'))
      pool.push({ titulo: `Cozinhar ${r.data.nome}`, emoji: '🍳', custo: 1, lugar: 'casa', origem: 'receita', id: r.id });

  const f = estado.filtros;
  return pool.filter((o) => {
    if (f.custo !== 'qualquer' && o.custo != null && o.custo > Number(f.custo)) return false;
    if (f.lugar !== 'qualquer' && o.lugar && o.lugar !== f.lugar) return false;
    if (f.tempo !== 'qualquer' && o.tempo && o.tempo !== f.tempo) return false;
    if (f.clima === 'sol' && o.clima === 'chuva') return false;
    if (f.clima === 'chuva' && o.clima === 'sol') return false;
    return true;
  });
}

function rodaSVG(opcoes) {
  const n = opcoes.length;
  if (!n) return '';
  const R = 150;
  const seg = 360 / n;
  const ponto = (ang, r) => {
    const a = ((ang - 90) * Math.PI) / 180;
    return [R + r * Math.cos(a), R + r * Math.sin(a)];
  };
  let fatias = '';
  opcoes.forEach((o, i) => {
    const ini = i * seg - seg / 2;
    const fim = ini + seg;
    const [x1, y1] = ponto(ini, R);
    const [x2, y2] = ponto(fim, R);
    const [tx, ty] = ponto(i * seg, R * 0.66);
    fatias +=
      n === 1
        ? `<circle cx="${R}" cy="${R}" r="${R}" fill="${CORES[0]}"/>`
        : `<path d="M${R},${R} L${x1.toFixed(2)},${y1.toFixed(2)} A${R},${R} 0 ${seg > 180 ? 1 : 0} 1 ${x2.toFixed(2)},${y2.toFixed(2)} Z" fill="${CORES[i % CORES.length]}"/>`;
    fatias += `<text x="${tx.toFixed(2)}" y="${ty.toFixed(2)}" transform="rotate(${i * seg} ${tx.toFixed(2)} ${ty.toFixed(2)})" text-anchor="middle" dominant-baseline="central" font-size="${n > 8 ? 26 : 32}">${o.emoji}</text>`;
  });
  return `<svg viewBox="0 0 ${R * 2} ${R * 2}" class="roda-svg" aria-hidden="true">${fatias}<circle cx="${R}" cy="${R}" r="${R - 1}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2"/></svg>`;
}

function novasOpcoes() {
  const pool = montarPool();
  estado.opcoes = embaralhar(pool).slice(0, 8);
  estado.vencedor = null;
  return pool.length;
}

function descricaoFonte(o) {
  return { ideias: 'Ideia do app', hobby: 'Da lista de hobbies', sonho: 'Da lista "Um dia a gente vai…"', lugar: 'Da lista de lugares', filme: 'Da fila de filmes', receita: 'Das receitas' }[o.origem];
}

function resultadoHTML(o) {
  if (!o) return '';
  const botoes = [];
  if (o.origem === 'hobby') botoes.push(`<button type="button" class="btn btn-primario" data-r="hobby">Bora! Começar esse hobby 🔥</button>`);
  else botoes.push(`<button type="button" class="btn btn-primario" data-r="bora">Bora! 💛</button>`);
  if (o.origem === 'ideias') botoes.push(`<button type="button" class="btn btn-suave" data-r="salvar">${icone('sonho', 18)}<span>Guardar para depois</span></button>`);
  botoes.push(`<button type="button" class="btn btn-suave" data-r="girar">${icone('atualizar', 18)}<span>Girar de novo</span></button>`);
  return `<section class="card resultado" data-resultado>
    <div class="resultado-emoji">${o.emoji}</div>
    <p class="resultado-fonte">${esc(descricaoFonte(o))}</p>
    <h2 class="resultado-titulo">${esc(o.titulo)}</h2>
    <div class="resultado-botoes">${botoes.join('')}</div>
  </section>`;
}

export function roleta(el) {
  if (!estado.opcoes.length) novasOpcoes();
  const total = montarPool().length;
  const filtrosAtivos = Object.values(estado.filtros).filter((v) => v !== 'qualquer').length;

  el.innerHTML = `<div class="page page-roleta">
    ${cabecalho({ titulo: esc(nomeModulo('roleta').titulo), sub: total ? `${total} ${total === 1 ? 'opção' : 'opções'} com esses filtros` : 'Nenhuma opção com esses filtros' })}

    <button type="button" class="filtros-toggle ${estado.mostrarFiltros ? 'aberto' : ''}" data-acao="filtros">
      ${icone('ajustes', 18)}<span>Filtros${filtrosAtivos ? ` <b class="badge">${filtrosAtivos}</b>` : ''}</span>${icone('seta', 16)}
    </button>
    <div class="filtros-painel" ${estado.mostrarFiltros ? '' : 'hidden'}>
      ${Object.entries(FILTROS)
        .map(
          ([k, f]) => `<div class="filtro-grupo"><span class="filtro-rotulo">${f.rotulo}</span><div class="chips-filtro compacto">${f.opcoes
            .map(([v, l]) => `<button type="button" class="chip-filtro ${String(estado.filtros[k]) === String(v) ? 'ativo' : ''}" data-f="${k}" data-v="${v}">${l}</button>`)
            .join('')}</div></div>`
        )
        .join('')}
      <div class="filtro-grupo"><span class="filtro-rotulo">Sortear de</span><div class="chips-filtro compacto quebra">${Object.entries(FONTES)
        .map(([k, l]) => `<button type="button" class="chip-filtro ${estado.fontes[k] ? 'ativo' : ''}" data-fonte="${k}">${l}</button>`)
        .join('')}</div></div>
    </div>

    ${
      estado.opcoes.length
        ? `<div class="roda-area">
            <div class="ponteiro" aria-hidden="true"></div>
            <div class="roda" style="transform: rotate(${estado.rotacao}deg)">${rodaSVG(estado.opcoes)}</div>
            <button type="button" class="roda-centro" data-acao="girar" aria-label="Girar a roleta">${estado.girando ? '…' : 'Girar'}</button>
          </div>
          <div data-area-resultado>${resultadoHTML(estado.vencedor)}</div>`
        : `<div class="vazio"><div class="vazio-emoji">🤷</div><h3>Nada com esses filtros</h3><p>Afrouxem um filtro ou adicionem hobbies e sonhos nas listas.</p></div>`
    }
  </div>`;

  el.onclick = (e) => {
    if (e.target.closest('[data-acao="filtros"]')) {
      estado.mostrarFiltros = !estado.mostrarFiltros;
      roleta(el);
      return;
    }
    const f = e.target.closest('[data-f]');
    if (f) {
      const k = f.dataset.f;
      const v = f.dataset.v;
      estado.filtros[k] = v === 'qualquer' ? 'qualquer' : isNaN(Number(v)) ? v : Number(v);
      novasOpcoes();
      roleta(el);
      return;
    }
    const fonte = e.target.closest('[data-fonte]');
    if (fonte) {
      estado.fontes[fonte.dataset.fonte] = !estado.fontes[fonte.dataset.fonte];
      novasOpcoes();
      roleta(el);
      return;
    }
    if (e.target.closest('[data-acao="girar"]') || e.target.closest('[data-r="girar"]')) return girar(el);
    const r = e.target.closest('[data-r]');
    if (r && estado.vencedor) {
      const o = estado.vencedor;
      comCarregando(r, async () => {
        if (r.dataset.r === 'salvar') {
          await db.adicionar('sonho', { titulo: o.titulo, categoria: o.lugar === 'casa' ? 'casa' : 'experiencia', feito: false });
          toast('Guardado em "Um dia a gente vai…" 🌍');
        } else if (r.dataset.r === 'hobby') {
          await db.atualizar(o.id, { status: 'fazendo' });
          celebrar(['🔥', '💛', '✨']);
          toast('Hobby agora está em 🔥 Fazendo');
        } else if (r.dataset.r === 'bora') {
          celebrar();
          toast('Divirtam-se! Depois guardem como memória 📸');
        }
      });
    }
  };
}

function girar(el) {
  if (estado.girando) return;
  if (estado.vencedor || !estado.opcoes.length) {
    const qtd = novasOpcoes();
    if (!qtd) return toast('Nenhuma opção com esses filtros', 'erro');
    estado.rotacao = estado.rotacao % 360;
    roleta(el);
  }
  const n = estado.opcoes.length;
  const i = Math.floor(Math.random() * n);
  const seg = 360 / n;
  const jitter = (Math.random() - 0.5) * seg * 0.6;
  const alvo = (((-i * seg + jitter) % 360) + 360) % 360;
  const atual = ((estado.rotacao % 360) + 360) % 360;
  estado.rotacao += 360 * 6 + ((alvo - atual + 360) % 360);
  estado.girando = true;
  vibrar(20);

  const roda = el.querySelector('.roda');
  const centro = el.querySelector('.roda-centro');
  el.querySelector('[data-area-resultado]').innerHTML = '';
  if (centro) centro.textContent = '…';
  roda.classList.add('girando');
  requestAnimationFrame(() => (roda.style.transform = `rotate(${estado.rotacao}deg)`));

  const terminar = () => {
    if (!estado.girando) return;
    estado.girando = false;
    roda.classList.remove('girando');
    estado.vencedor = estado.opcoes[i];
    if (centro) centro.textContent = 'Girar';
    vibrar([10, 40, 10]);
    const area = el.querySelector('[data-area-resultado]');
    if (area) {
      area.innerHTML = resultadoHTML(estado.vencedor);
      area.querySelector('.resultado')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };
  roda.addEventListener('transitionend', terminar, { once: true });
  setTimeout(terminar, 5200);
}
