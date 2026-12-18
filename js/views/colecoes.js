// Módulos de coleção: Hobbies, Um dia a gente vai…, Memórias, Filmes e séries, Lugares e Receitas.

import { db } from '../db.js';
import { esc, fmtData, hojeISO, dataLocal, MESES, fmtDinheiro, normalizar } from '../util.js';
import { icone, avatar, estrelas, abrirSheet, toast, celebrar, abrirFormulario, vibrar, confirmar, hidratarFotos } from '../ui.js';
import { criarColecao, chip, thumb, linhaDetalhe, blocoTexto } from '../colecao.js';
import { IDEIAS_HOBBIES } from '../dados.js';
import { LIMEIRA } from '../limeira.js';
import { cartaoCinema, abrirCinema } from '../cinema.js';
import { abrirChatXuxu } from '../xuxu.js';
import { pontos, completarCoordenadas, corrigirCoordenadas, lerCoordenadas, blocoTempos, preencherTempos, imgLogo } from '../lugares-extra.js';

const PESSOAS = ['gabriel', 'amanda'];
const opcaoDe = (lista, v) => lista.find((o) => String(o.v) === String(v));
const rotuloOpcao = (lista, v) => {
  const o = opcaoDe(lista, v);
  return o ? `${o.e ? o.e + ' ' : ''}${esc(o.l)}` : '';
};

function notasHTML(notas, tam = 13) {
  if (!notas) return '';
  const partes = PESSOAS.filter((p) => notas[p]).map((p) => `<span class="nota-pessoa">${avatar(p, 'xs')}${estrelas(notas[p], tam)}</span>`);
  return partes.length ? `<div class="notas-linha">${partes.join('')}</div>` : '';
}

function notasDetalhe(notas) {
  if (!notas || !PESSOAS.some((p) => notas[p])) return '';
  return `<div class="det-bloco"><span class="det-rotulo">Avaliação</span>${PESSOAS.filter((p) => notas[p])
    .map((p) => `<div class="nota-det">${avatar(p, 'sm')}<span>${esc(db.nome(p))}</span>${estrelas(notas[p], 18)}</div>`)
    .join('')}</div>`;
}

const media = (notas) => {
  const v = PESSOAS.map((p) => notas?.[p]).filter(Boolean);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
};

export const CUSTOS = [
  { v: 0, l: 'Grátis', e: '🆓' },
  { v: 1, l: 'Baixo', e: '💸' },
  { v: 2, l: 'Médio', e: '💰' },
];
export const ONDE = [
  { v: 'casa', l: 'Em casa', e: '🏠' },
  { v: 'fora', l: 'Fora', e: '🌳' },
];
const deQuem = () => [
  { v: 'nosso', l: 'Nosso', e: '💞' },
  { v: 'gabriel', l: `Do ${db.nome('gabriel')}` },
  { v: 'amanda', l: `Da ${db.nome('amanda')}` },
];
const deQuemTexto = (v) => (v === 'nosso' || !v ? '💞 Nosso' : `${v === 'amanda' ? 'Da' : 'Do'} ${esc(db.nome(v))}`);

// ================================================================ HOBBIES
export const STATUS_HOBBY = [
  { v: 'quero', l: 'Quero experimentar', c: 'Quero', e: '🌱' },
  { v: 'fazendo', l: 'Fazendo', c: 'Fazendo', e: '🔥' },
  { v: 'feito', l: 'Já experimentamos', c: 'Já fizemos', e: '✅' },
  { v: 'pausado', l: 'Pausado', c: 'Pausado', e: '💤' },
];
const REPETIR = [
  { v: 'sim', l: 'Com certeza', e: '🔁' },
  { v: 'talvez', l: 'Talvez', e: '🤔' },
  { v: 'nao', l: 'Não', e: '🙅' },
];

const TEMAS_HOBBY = { fe: '🙏 Pra viver nossa fé juntos', casa: '🏠 Em casa', fora: '🌳 Fora de casa', outro: '✨ Outros' };
const ORDEM_TEMA = ['fe', 'casa', 'fora', 'outro'];
// Hobbies antigos sem a marca "fe": reconhece pelo banco de ideias
const IDEIAS_FE = new Set(IDEIAS_HOBBIES.filter((i) => i[4]).map((i) => i[0].toLowerCase()));
function temaHobby(it) {
  const d = it.data;
  if (d.fe || IDEIAS_FE.has((d.nome || '').toLowerCase())) return 'fe';
  return d.onde === 'casa' || d.onde === 'fora' ? d.onde : 'outro';
}

export const hobbies = criarColecao({
  kind: 'hobby',
  modulo: 'hobbies',
  titulo: 'Hobbies',
  singular: 'hobby',
  sub: (t) => (t.length ? `${t.length} ${t.length === 1 ? 'hobby' : 'hobbies'} · ${t.filter((i) => i.data.status === 'feito').length} já experimentados` : 'O que a gente quer viver junto'),
  tituloDe: (it) => it.data.nome,
  emojiDe: (it) => it.data.emoji || opcaoDe(STATUS_HOBBY, it.data.status)?.e || '✨',
  padrao: () => ({ status: 'quero', onde: 'casa', custo: 1, fe: false }),
  campos: () => [
    { nome: 'nome', tipo: 'texto', rotulo: 'Hobby', placeholder: 'Ex.: Pintura em tela', obrigatorio: true, max: 80 },
    { nome: 'emoji', tipo: 'texto', rotulo: 'Emoji', dica: 'opcional', placeholder: '🎨', max: 8 },
    { nome: 'status', tipo: 'escolha', rotulo: 'Status', opcoes: STATUS_HOBBY, grade: true },
    { nome: 'custo', tipo: 'escolha', rotulo: 'Custo', opcoes: CUSTOS },
    { nome: 'onde', tipo: 'escolha', rotulo: 'Onde', opcoes: ONDE },
    { nome: 'fe', tipo: 'interruptor', rotulo: 'Pra viver nossa fé juntos 🙏', dica: 'fica no grupo da fé' },
    { nome: 'notas', tipo: 'area', rotulo: 'Notas', placeholder: 'Materiais, links, onde fazer…', linhas: 3 },
    { nome: 'avaliacao', tipo: 'notas', rotulo: 'Avaliação de cada um', pessoas: PESSOAS, mostrarSe: (v) => v.status === 'feito' || v.status === 'pausado' || v.status === 'fazendo' },
    { nome: 'repetir', tipo: 'escolha', rotulo: 'Vamos repetir?', opcoes: REPETIR, nulo: true, mostrarSe: (v) => v.status === 'feito' },
    { nome: 'fotos', tipo: 'fotos', rotulo: 'Fotos' },
  ],
  filtros: [
    { v: 'todos', l: 'Todos' },
    ...STATUS_HOBBY.map((s) => ({ v: s.v, l: `${s.e} ${s.c}`, fn: (it) => it.data.status === s.v })),
  ],
  // Divididos por tema, igual ao banco de ideias
  agrupar: (it) => TEMAS_HOBBY[temaHobby(it)],
  ordenar: (a, b) => {
    const ordem = { fazendo: 0, quero: 1, feito: 2, pausado: 3 };
    return (
      ORDEM_TEMA.indexOf(temaHobby(a)) - ORDEM_TEMA.indexOf(temaHobby(b)) ||
      (ordem[a.data.status] ?? 9) - (ordem[b.data.status] ?? 9) ||
      (a.created_at < b.created_at ? 1 : -1)
    );
  },
  card: (it) => {
    const d = it.data;
    const st = opcaoDe(STATUS_HOBBY, d.status);
    const autor = db.slugDe(it);
    return `${thumb(it, d.emoji || st?.e || '✨', `st-${d.status}`)}
      <div class="item-corpo">
        <h3 class="item-titulo">${esc(d.nome)}</h3>
        <div class="item-meta">
          ${st ? chip(`${st.e} ${st.c}`, `chip-st-${d.status}`) : ''}
          ${d.custo != null ? chip(rotuloOpcao(CUSTOS, d.custo)) : ''}
        </div>
        ${notasHTML(d.avaliacao)}
        ${autor ? `<span class="item-autor">${avatar(autor, 'xs')}por ${esc(db.nome(autor))}</span>` : ''}
      </div>
      ${icone('seta', 18)}`;
  },
  detalhe: (it) => {
    const d = it.data;
    return `
      <div class="status-trocar">${STATUS_HOBBY.map((s) => `<button type="button" class="opcao ${d.status === s.v ? 'ativa' : ''}" data-acao-status="${s.v}"><span class="opcao-e">${s.e}</span><span>${s.c}</span></button>`).join('')}</div>
      ${linhaDetalhe('Tema', esc(TEMAS_HOBBY[temaHobby(it)]))}
      ${linhaDetalhe('Custo', rotuloOpcao(CUSTOS, d.custo))}
      ${linhaDetalhe('Onde', rotuloOpcao(ONDE, d.onde))}
      ${linhaDetalhe('Repetir?', rotuloOpcao(REPETIR, d.repetir))}
      ${notasDetalhe(d.avaliacao)}
      ${blocoTexto('Notas', d.notas)}`;
  },
  extraTopo: (ctx, todos) => {
    const nomes = new Set(todos.map((t) => (t.data.nome || '').toLowerCase()));
    const restantes = IDEIAS_HOBBIES.filter((i) => !nomes.has(i[0].toLowerCase())).length;
    return restantes
      ? `<button type="button" class="card card-ideias" data-acao="ideias">
          <span class="card-ideias-emojis">🙏🎨🥾</span>
          <span class="card-ideias-texto"><strong>Banco de ideias</strong><small>${restantes} ideias pra gente experimentar</small></span>
          ${icone('seta', 18)}
        </button>`
      : '';
  },
  aoClicar: (e) => {
    if (e.target.closest('[data-acao="ideias"]')) {
      abrirIdeias();
      return true;
    }
    return false;
  },
  vazio: { emoji: '🎨', titulo: 'Nenhum hobby ainda', texto: 'Bora começar pelo banco de ideias ou colocar um nosso?', botao: 'Adicionar hobby' },
  msgAdicionado: 'Coloquei na nossa lista 🌱',
});

// Troca rápida de status dentro do detalhe
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-acao-status]');
  if (!b) return;
  const sheet = b.closest('.sheet');
  const id = sheet?.dataset.itemId;
  if (!id) return;
  const novo = b.dataset.acaoStatus;
  b.parentElement.querySelectorAll('.opcao').forEach((o) => o.classList.toggle('ativa', o === b));
  vibrar();
  try {
    await db.atualizar(id, { status: novo });
    if (novo === 'feito') {
      celebrar();
      toast('Experimentamos! Bora dar uma nota? ⭐');
    } else toast('Status atualizado');
  } catch (err) {
    toast(err.message, 'erro');
  }
});

function abrirIdeias() {
  const hobbyDe = (nome) => db.lista('hobby').find((t) => (t.data.nome || '').toLowerCase() === nome.toLowerCase());
  const botao = (i) => {
    const tem = Boolean(hobbyDe(i[0]));
    return `<button type="button" class="ideia ${tem ? 'adicionada' : ''}" data-ideia="${esc(i[0])}" aria-pressed="${tem}">
      <span class="ideia-e">${i[1]}</span><span class="ideia-n">${esc(i[0])}</span>
      <span class="ideia-add">${tem ? icone('check', 16) : icone('add', 16)}</span></button>`;
  };
  const grupos = [
    ['🙏 Pra viver nossa fé juntos', (i) => i[4]],
    ['🏠 Em casa', (i) => !i[4] && i[2] === 'casa'],
    ['🌳 Fora de casa', (i) => !i[4] && i[2] === 'fora'],
  ];
  const desenhar = () =>
    grupos.map(([titulo, fn]) => `<h3 class="grupo-titulo">${titulo}</h3><div class="ideias-grade">${IDEIAS_HOBBIES.filter(fn).map(botao).join('')}</div>`).join('');
  abrirSheet({
    titulo: 'Banco de ideias',
    html: `<p class="texto-2">Toca pra colocar na nossa lista como <strong>🌱 Quero experimentar</strong>. Tocou sem querer? Toca de novo que sai.</p><div class="ideias">${desenhar()}</div>`,
    aoAbrir: (sheet) => {
      sheet.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-ideia]');
        if (!b || b.dataset.ocupado) return;
        const i = IDEIAS_HOBBIES.find((x) => x[0] === b.dataset.ideia);
        const existente = hobbyDe(i[0]);
        b.dataset.ocupado = '1';
        vibrar();
        try {
          if (existente) {
            const mexido = existente.data.status !== 'quero' || existente.data.fotos?.length || existente.data.notas;
            if (mexido && !(await confirmar(`"${i[0]}" já tem coisa nossa (status, fotos ou notas). Tirar mesmo assim?`, { titulo: 'Tirar da lista?', ok: 'Tirar', perigo: true }))) return;
            await db.remover(existente.id);
            toast(`Tirei ${i[0]} da lista`);
          } else {
            await db.adicionar('hobby', { nome: i[0], emoji: i[1], onde: i[2], custo: i[3], status: 'quero', fe: Boolean(i[4]) });
            toast(`${i[1]} ${i[0]} tá na nossa lista`);
          }
          b.outerHTML = botao(i);
        } catch (err) {
          toast(err.message, 'erro');
        } finally {
          delete b.dataset.ocupado;
        }
      });
    },
  });
}

// ================================================================ UM DIA A GENTE VAI…
export const CATEGORIAS_SONHO = [
  { v: 'viagem', l: 'Viagem', e: '✈️' },
  { v: 'experiencia', l: 'Experiência', e: '🎟️' },
  { v: 'aventura', l: 'Aventura', e: '🧗' },
  { v: 'show', l: 'Show / evento', e: '🎤' },
  { v: 'casa', l: 'Nossa casa', e: '🏡' },
  { v: 'outro', l: 'Outro', e: '✨' },
];

export const sonhos = criarColecao({
  kind: 'sonho',
  modulo: 'sonhos',
  titulo: 'Um dia a gente vai…',
  singular: 'sonho',
  tituloNovo: 'Um dia a gente vai…',
  sub: (t) => (t.length ? `${t.filter((i) => !i.data.feito).length} sonhando · ${t.filter((i) => i.data.feito).length} realizados` : 'Tudo o que a gente ainda vai viver junto'),
  tituloDe: (it) => it.data.titulo,
  emojiDe: (it) => opcaoDe(CATEGORIAS_SONHO, it.data.categoria)?.e || '✨',
  padrao: () => ({ categoria: 'viagem', feito: false }),
  campos: () => [
    { nome: 'titulo', tipo: 'texto', rotulo: 'O quê?', placeholder: 'Ex.: Ver a aurora boreal', obrigatorio: true, max: 100 },
    { nome: 'categoria', tipo: 'escolha', rotulo: 'Tipo', opcoes: CATEGORIAS_SONHO, grade: true },
    { nome: 'quando', tipo: 'texto', rotulo: 'Quando?', dica: 'opcional', placeholder: 'Ex.: Férias de julho, antes dos 30…', max: 60 },
    { nome: 'custo', tipo: 'numero', rotulo: 'Quanto deve custar', dica: 'opcional' },
    { nome: 'notas', tipo: 'area', rotulo: 'Detalhes', placeholder: 'Ideias, links, roteiro…', linhas: 3 },
    { nome: 'feito', tipo: 'interruptor', rotulo: 'Já realizamos 🎉' },
    { nome: 'feito_em', tipo: 'data', rotulo: 'Quando realizamos', mostrarSe: (v) => v.feito },
    { nome: 'fotos', tipo: 'fotos', rotulo: 'Fotos', mostrarSe: (v) => v.feito },
  ],
  filtros: [
    { v: 'sonhando', l: '💭 Sonhando', fn: (it) => !it.data.feito },
    { v: 'feitos', l: '🎉 Realizados', fn: (it) => it.data.feito },
    { v: 'todos', l: 'Todos' },
  ],
  classeCard: (it) => (it.data.feito ? 'feito' : ''),
  card: (it) => {
    const d = it.data;
    const cat = opcaoDe(CATEGORIAS_SONHO, d.categoria);
    return `${thumb(it, cat?.e || '✨', `cat-${d.categoria}`)}
      <div class="item-corpo">
        <h3 class="item-titulo">${esc(d.titulo)}</h3>
        <div class="item-meta">
          ${d.feito ? chip(`🎉 ${d.feito_em ? fmtData(d.feito_em, { curto: true }) : 'Realizado'}`, 'chip-ok') : cat ? chip(esc(cat.l)) : ''}
          ${!d.feito && d.quando ? chip(`🗓️ ${esc(d.quando)}`) : ''}
        </div>
      </div>
      ${d.feito ? `<span class="marca-feito">${icone('check', 18)}</span>` : `<button type="button" class="btn-check" data-rapido="feito" aria-label="Marcar como realizado">${icone('check', 18)}</button>`}`;
  },
  acaoRapida: async (it, acao) => {
    if (acao === 'feito') await realizarSonho(it);
  },
  detalhe: (it) => {
    const d = it.data;
    return `
      ${linhaDetalhe('Tipo', rotuloOpcao(CATEGORIAS_SONHO, d.categoria))}
      ${linhaDetalhe('Quando', esc(d.quando || ''))}
      ${linhaDetalhe('Custo estimado', d.custo ? fmtDinheiro(d.custo) : '')}
      ${d.feito ? linhaDetalhe('Realizado em', d.feito_em ? fmtData(d.feito_em) : 'Sim 🎉') : ''}
      ${blocoTexto('Detalhes', d.notas)}`;
  },
  acoes: (it) =>
    it.data.feito
      ? [{ rotulo: 'Guardar como memória', icone: 'memorias', fn: async (i) => virarMemoria(i) }]
      : [{ rotulo: 'Realizamos! 🎉', classe: 'btn-primario', fn: async (i) => realizarSonho(i) }],
  vazio: { emoji: '🌍', titulo: 'Nossa lista de sonhos tá vazia', texto: 'Viagens, experiências, a nossa casa… anota aqui tudo o que a gente quer viver.', botao: 'Adicionar sonho' },
  msgAdicionado: 'Anotado. Um dia a gente vai 💫',
});

async function realizarSonho(it) {
  await db.atualizar(it.id, { feito: true, feito_em: it.data.feito_em || hojeISO() });
  celebrar(['🎉', '💛', '✨', '🥳']);
  toast('Realizado! 🎉');
  setTimeout(() => virarMemoria(db.item(it.id) || it, true), 700);
}

function virarMemoria(it, perguntar = false) {
  const valores = {
    titulo: it.data.titulo,
    data: it.data.feito_em || hojeISO(),
    fotos: [...(it.data.fotos || [])],
    texto: it.data.notas || '',
  };
  memorias.novo(null, valores);
  if (perguntar) toast('Bora guardar esse dia no nosso calendário? 📸');
}

// ================================================================ MEMÓRIAS (linha do tempo)
const HUMORES = [
  { v: '🥰', l: 'Apaixonados', e: '🥰' },
  { v: '😂', l: 'Rimos muito', e: '😂' },
  { v: '🤩', l: 'Incrível', e: '🤩' },
  { v: '😌', l: 'Tranquilo', e: '😌' },
  { v: '🥹', l: 'Emocionante', e: '🥹' },
];

export const memorias = criarColecao({
  kind: 'memoria',
  modulo: 'calendario',
  titulo: 'Memórias',
  singular: 'memória',
  tituloNovo: 'Nova memória',
  sub: (t) => (t.length ? `${t.length} ${t.length === 1 ? 'momento guardado' : 'momentos guardados'}` : 'A linha do tempo de vocês'),
  tituloDe: (it) => it.data.titulo,
  emojiDe: (it) => it.data.humor || '',
  padrao: () => ({ data: hojeISO() }),
  campos: () => [
    { nome: 'titulo', tipo: 'texto', rotulo: 'Título', placeholder: 'Ex.: Nosso primeiro piquenique', obrigatorio: true, max: 100 },
    { nome: 'data', tipo: 'data', rotulo: 'Data', obrigatorio: true },
    { nome: 'fotos', tipo: 'fotos', rotulo: 'Fotos' },
    { nome: 'local', tipo: 'texto', rotulo: 'Onde', dica: 'opcional', placeholder: 'Ex.: Parque Cidade', max: 80 },
    { nome: 'humor', tipo: 'escolha', rotulo: 'Como foi', opcoes: HUMORES, nulo: true },
    { nome: 'texto', tipo: 'area', rotulo: 'O que aconteceu', placeholder: 'Como foi esse dia…', linhas: 4 },
    { nome: 'frase', tipo: 'texto', rotulo: 'Frase do dia', dica: 'opcional', placeholder: 'Algo que um de nós falou e não dá pra esquecer', max: 140 },
  ],
  ordenar: (a, b) => (a.data.data < b.data.data ? 1 : a.data.data > b.data.data ? -1 : a.created_at < b.created_at ? 1 : -1),
  agrupar: (it) => {
    const d = dataLocal(it.data.data);
    return d ? `${MESES[d.getMonth()][0].toUpperCase()}${MESES[d.getMonth()].slice(1)} de ${d.getFullYear()}` : 'Sem data';
  },
  layout: 'linha-tempo',
  card: (it) => {
    const d = it.data;
    const capa = d.fotos?.[0];
    return `${capa ? `<div class="memoria-capa"><img data-foto="${esc(capa)}" alt="" loading="lazy">${d.fotos.length > 1 ? `<span class="memoria-qtd">+${d.fotos.length - 1}</span>` : ''}</div>` : ''}
      <div class="memoria-corpo">
        <div class="memoria-data"><span>${fmtData(d.data, { curto: true })}</span>${d.humor ? `<span class="memoria-humor">${d.humor}</span>` : ''}</div>
        <h3 class="item-titulo">${esc(d.titulo)}</h3>
        ${d.local ? `<p class="item-sub">${icone('local', 14)} ${esc(d.local)}</p>` : ''}
        ${d.frase ? `<p class="memoria-frase">“${esc(d.frase)}”</p>` : d.texto ? `<p class="memoria-texto">${esc(d.texto)}</p>` : ''}
      </div>`;
  },
  classeCard: (it) => `memoria-card ${it.data.fotos?.length ? 'com-foto' : ''}`,
  detalhe: (it) => {
    const d = it.data;
    return `
      <p class="detalhe-sub">${icone('calendario', 16)} ${fmtData(d.data)}${d.local ? ` · ${icone('local', 16)} ${esc(d.local)}` : ''}</p>
      ${d.frase ? `<blockquote class="frase-destaque">“${esc(d.frase)}”</blockquote>` : ''}
      ${blocoTexto('O que aconteceu', d.texto)}`;
  },
  vazio: { emoji: '📸', titulo: 'Nenhuma memória ainda', texto: 'Cada rolê nosso vira um cartão com foto, data e uma frase pra nunca esquecer.', botao: 'Guardar memória' },
  msgAdicionado: 'Guardei no nosso calendário 📸',
});

// ================================================================ FILMES E SÉRIES
const TIPOS_FILME = [
  { v: 'filme', l: 'Filme', e: '🎬' },
  { v: 'serie', l: 'Série', e: '📺' },
  { v: 'doc', l: 'Documentário', e: '🎥' },
  { v: 'anime', l: 'Anime / desenho', e: '🍥' },
];
const STATUS_FILME = [
  { v: 'quero', l: 'Quero ver', e: '🍿' },
  { v: 'vendo', l: 'Assistindo', e: '▶️' },
  { v: 'visto', l: 'Vimos', e: '✅' },
];

export const filmes = criarColecao({
  kind: 'filme',
  modulo: 'filmes',
  titulo: 'Filmes e séries',
  singular: 'título',
  tituloNovo: 'Novo filme ou série',
  sub: (t) => (t.length ? `${t.filter((i) => i.data.status === 'visto').length} vistos · ${t.filter((i) => i.data.status !== 'visto').length} na fila` : 'Nossa fila da pipoca'),
  tituloDe: (it) => it.data.titulo,
  emojiDe: (it) => opcaoDe(TIPOS_FILME, it.data.tipo)?.e || '🎬',
  padrao: () => ({ tipo: 'filme', status: 'quero' }),
  extraTopo: () => cartaoCinema(),
  aoClicar: (e) => {
    if (e.target.closest('[data-acao="cinema"]')) {
      abrirCinema();
      return true;
    }
    return false;
  },
  campos: () => [
    { nome: 'titulo', tipo: 'texto', rotulo: 'Título', obrigatorio: true, max: 100 },
    { nome: 'tipo', tipo: 'escolha', rotulo: 'Tipo', opcoes: TIPOS_FILME, grade: true },
    { nome: 'status', tipo: 'escolha', rotulo: 'Status', opcoes: STATUS_FILME },
    { nome: 'onde', tipo: 'texto', rotulo: 'Onde assistir', dica: 'opcional', placeholder: 'Netflix, Prime, Angel, cinema…', max: 40 },
    { nome: 'indicado', tipo: 'escolha', rotulo: 'Quem indicou', opcoes: deQuem().map((o) => (o.v === 'nosso' ? { ...o, l: 'Os dois' } : o)), nulo: true },
    { nome: 'notas', tipo: 'notas', rotulo: 'Nota de cada um', pessoas: PESSOAS, mostrarSe: (v) => v.status === 'visto' },
    { nome: 'comentario', tipo: 'area', rotulo: 'Comentários', linhas: 3 },
  ],
  filtros: [
    { v: 'fila', l: '🍿 Na fila', fn: (it) => it.data.status !== 'visto' },
    { v: 'vistos', l: '✅ Vimos', fn: (it) => it.data.status === 'visto' },
    { v: 'top', l: '⭐ Favoritos', fn: (it) => media(it.data.notas) >= 4.5 },
  ],
  ordenar: (a, b) => {
    const o = { vendo: 0, quero: 1, visto: 2 };
    return (o[a.data.status] ?? 9) - (o[b.data.status] ?? 9) || media(b.data.notas) - media(a.data.notas) || (a.created_at < b.created_at ? 1 : -1);
  },
  card: (it) => {
    const d = it.data;
    const tipo = opcaoDe(TIPOS_FILME, d.tipo);
    const st = opcaoDe(STATUS_FILME, d.status);
    return `<div class="thumb thumb-emoji tipo-${d.tipo}">${tipo?.e || '🎬'}</div>
      <div class="item-corpo">
        <h3 class="item-titulo">${esc(d.titulo)}</h3>
        <div class="item-meta">${st ? chip(`${st.e} ${st.l}`, `chip-f-${d.status}`) : ''}${d.onde ? chip(esc(d.onde)) : ''}</div>
        ${notasHTML(d.notas)}
      </div>
      ${d.status !== 'visto' ? `<button type="button" class="btn-check" data-rapido="visto" aria-label="Marcar como visto">${icone('check', 18)}</button>` : icone('seta', 18)}`;
  },
  acaoRapida: async (it, acao, ctx) => {
    if (acao !== 'visto') return;
    await db.atualizar(it.id, { status: 'visto' });
    toast('Vimos! Bora dar nota ⭐');
    setTimeout(() => filmes.editar(db.item(it.id), ctx), 400);
  },
  detalhe: (it) => {
    const d = it.data;
    return `
      ${linhaDetalhe('Tipo', rotuloOpcao(TIPOS_FILME, d.tipo))}
      ${linhaDetalhe('Status', rotuloOpcao(STATUS_FILME, d.status))}
      ${linhaDetalhe('Onde', esc(d.onde || ''))}
      ${linhaDetalhe('Indicado por', d.indicado ? (d.indicado === 'nosso' ? 'Os dois' : esc(db.nome(d.indicado))) : '')}
      ${notasDetalhe(d.notas)}
      ${blocoTexto('Comentários', d.comentario)}`;
  },
  vazio: { emoji: '🍿', titulo: 'A fila está vazia', texto: 'Anota os filmes e séries que a gente quer ver junto, e depois cada um dá sua nota.', botao: 'Adicionar título' },
});

// ================================================================ NOSSOS LUGARES (Limeira, com mapa)
export const TIPOS_LUGAR = [
  { v: 'restaurante', l: 'Restaurante', e: '🍽️' },
  { v: 'pizzaria', l: 'Pizzaria', e: '🍕' },
  { v: 'japones', l: 'Japonês', e: '🍣' },
  { v: 'churrascaria', l: 'Churrascaria', e: '🥩' },
  { v: 'lanche', l: 'Lanche', e: '🍔' },
  { v: 'pastel', l: 'Pastel / salgado', e: '🥟' },
  { v: 'acai', l: 'Açaí', e: '🍇' },
  { v: 'sorvete', l: 'Sorvete', e: '🍦' },
  { v: 'doce', l: 'Doceria', e: '🧁' },
  { v: 'cafe', l: 'Café', e: '☕' },
  { v: 'padaria', l: 'Padaria', e: '🥐' },
  { v: 'passeio', l: 'Passeio', e: '🌳' },
  { v: 'igreja', l: 'Igreja', e: '⛪' },
  { v: 'outro', l: 'Outro', e: '📍' },
];
// O preço é decisão nossa (por pessoa). Nunca vem preenchido sozinho.
const PRECO = [
  { v: 1, l: 'Até R$ 35', e: '$' },
  { v: 2, l: 'R$ 35 a 80', e: '$$' },
  { v: 3, l: 'Mais de R$ 80', e: '$$$' },
];
const precoCurto = (v) => PRECO.find((p) => p.v === Number(v))?.e || '';
const VOLTARIA = [
  { v: 'sim', l: 'Voltaria', e: '💯' },
  { v: 'talvez', l: 'Talvez', e: '🤔' },
  { v: 'nao', l: 'Não', e: '👎' },
];
const CENTRO = { lat: -22.5647, lon: -47.4017 };
const CAIXA_LIMEIRA = [-47.48, -22.68, -47.25, -22.45]; // oeste, sul, leste, norte

/** Converte o tipo do OpenStreetMap no nosso tipo de lugar. */
function tipoOSM(v = '') {
  if (/pizza/.test(v)) return 'pizzaria';
  if (/sushi|japanese/.test(v)) return 'japones';
  if (/ice_cream/.test(v)) return 'sorvete';
  if (/bakery/.test(v)) return 'padaria';
  if (/confectionery|pastry|chocolate/.test(v)) return 'doce';
  if (/cafe|coffee/.test(v)) return 'cafe';
  if (/fast_food|burger/.test(v)) return 'lanche';
  if (/restaurant|food_court/.test(v)) return 'restaurante';
  if (/place_of_worship|church/.test(v)) return 'igreja';
  if (/park|garden|cinema|theatre|mall|museum|attraction|viewpoint|square|zoo/.test(v)) return 'passeio';
  return 'outro';
}

const emojiTipo = (t) => opcaoDe(TIPOS_LUGAR, t)?.e || '📍';
const limparInsta = (v = '') =>
  String(v)
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '');

/** Lugar da nossa lista de Limeira → dados de um item "lugar". */
function deSugestao(s) {
  return {
    nome: s.n,
    tipo: s.t,
    endereco: `${s.e ? s.e + (s.b ? ' - ' + s.b : '') : s.b || ''}${s.e || s.b ? ', ' : ''}Limeira - SP`,
    bairro: s.b || null,
    lat: s.la ?? null,
    lon: s.lo ?? null,
    instagram: s.ig ? limparInsta(s.ig) : '',
  };
}

/** Busca só em Limeira: primeiro na nossa lista da cidade, depois no mapa aberto (Photon/OSM). */
export async function buscarEmLimeira(termo) {
  const partes = normalizar(termo).split(/\s+/).filter(Boolean);
  const locais = LIMEIRA.filter((s) => {
    const alvo = normalizar(`${s.n} ${s.b || ''} ${opcaoDe(TIPOS_LUGAR, s.t)?.l || ''}`);
    return partes.every((p) => alvo.includes(p));
  })
    .sort((a, b) => (normalizar(a.n).startsWith(partes[0]) ? -1 : 0) - (normalizar(b.n).startsWith(partes[0]) ? -1 : 0))
    .slice(0, 8)
    .map((s) => ({ ...deSugestao(s), emoji: emojiTipo(s.t) }));
  let remotos = [];
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(termo + ' Limeira')}&limit=12&lat=${CENTRO.lat}&lon=${CENTRO.lon}&bbox=${CAIXA_LIMEIRA.join(',')}`;
    const j = await (await fetch(url)).json();
    remotos = (j.features || [])
      .filter((f) => {
        const p = f.properties || {};
        const [lon, lat] = f.geometry?.coordinates || [];
        const dentro = lon > CAIXA_LIMEIRA[0] && lon < CAIXA_LIMEIRA[2] && lat > CAIXA_LIMEIRA[1] && lat < CAIXA_LIMEIRA[3];
        return p.name && dentro && (!p.city || /limeira/i.test(p.city) || /limeira/i.test(p.county || ''));
      })
      .map((f) => {
        const p = f.properties;
        const [lon, lat] = f.geometry.coordinates;
        const rua = [p.street, p.housenumber].filter(Boolean).join(', ');
        const bairro = p.district || p.locality || null;
        const tipo = tipoOSM(`${p.osm_key}:${p.osm_value}`);
        return { nome: p.name, tipo, endereco: `${[rua, bairro].filter(Boolean).join(' - ')}${rua || bairro ? ', ' : ''}Limeira - SP`, bairro, lat, lon, instagram: '', emoji: emojiTipo(tipo) };
      });
  } catch {
    remotos = [];
  }
  const vistos = new Set(locais.map((l) => normalizar(l.nome)));
  return [...locais, ...remotos.filter((r) => !vistos.has(normalizar(r.nome)) && vistos.add(normalizar(r.nome)))].slice(0, 10);
}

// ---------- como chegar (Waze, Google Maps, Apple Mapas)
function rotas(d) {
  const tem = d.lat != null && d.lon != null;
  const q = encodeURIComponent(`${d.nome}, ${d.endereco || 'Limeira - SP'}`);
  return {
    waze: tem ? `https://waze.com/ul?ll=${d.lat},${d.lon}&navigate=yes` : `https://waze.com/ul?q=${q}&navigate=yes`,
    google: tem ? `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lon}` : `https://www.google.com/maps/dir/?api=1&destination=${q}`,
    apple: tem ? `https://maps.apple.com/?daddr=${d.lat},${d.lon}&q=${encodeURIComponent(d.nome)}` : `https://maps.apple.com/?daddr=${q}`,
  };
}

// Só o Waze (é o que a gente usa)
function botoesRota(d) {
  return `<a class="btn-waze" href="${esc(rotas(d).waze)}" target="_blank" rel="noopener"><span class="waze-logo">W</span><span>Ir com o Waze</span>${icone('seta', 18)}</a>`;
}

/** Carinha do lugar no cartão: foto nossa, senão o logo (Instagram/site), senão o emoji do tipo. */
function thumbLugar(it) {
  const d = it.data;
  if (d.fotos?.[0]) return thumb(it, '');
  return `<div class="thumb thumb-emoji thumb-logo tipo-${esc(d.tipo)}">${imgLogo(d, emojiTipo(d.tipo), 'logo-img')}</div>`;
}

// ---------- mapa (Leaflet, carregado só quando precisa)
let leaflet = null;
function carregarLeaflet() {
  if (leaflet) return leaflet;
  leaflet = new Promise((ok, erro) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.append(css);
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    s.onload = () => ok(window.L);
    s.onerror = () => {
      leaflet = null;
      erro(new Error('Não consegui abrir o mapa. Confere a internet?'));
    };
    document.head.append(s);
  });
  return leaflet;
}

/** Pino com a carinha do lugar (foto/logo/emoji) e o nome embaixo, no estilo do Google Maps. */
function pino(L, it, classe) {
  const d = it.data;
  const foto = d.fotos?.[0];
  const dentro = foto ? `<img data-foto="${esc(foto)}" alt="">` : imgLogo(d, emojiTipo(d.tipo), '');
  return L.divIcon({
    className: 'pin2-caixa',
    html: `<div class="pin2 ${classe}"><div class="pin2-bolha">${dentro}</div><span class="pin2-ponta"></span><span class="pin2-nome">${esc(d.nome)}</span></div>`,
    iconSize: [44, 54],
    iconAnchor: [22, 52],
  });
}

function pinoPonto(L, p) {
  return L.divIcon({
    className: 'pin2-caixa',
    html: `<div class="pin2 pin2-ref pin2-${p.id}"><div class="pin2-bolha"><span>${p.emoji}</span></div><span class="pin2-ponta"></span><span class="pin2-nome">${esc(p.nome)}</span></div>`,
    iconSize: [44, 54],
    iconAnchor: [22, 52],
  });
}

/** Painel rápido ao tocar num lugar do mapa: tempo da casa de cada um, Waze e detalhes. */
function abrirComoChegar(it, detalhe) {
  const d = it.data;
  abrirSheet({
    titulo: `${emojiTipo(d.tipo)} ${esc(d.nome)}`,
    classe: 'sheet-pequeno',
    html: `${d.endereco ? `<p class="texto-2 chegar-end">${icone('local', 15)} ${esc(d.endereco)}</p>` : ''}
      <div class="item-meta chegar-meta">${d.status === 'fomos' ? chip('✅ Fomos', 'chip-ok') : chip('📌 Quero ir')}${d.preco ? chip(precoCurto(d.preco)) : ''}${d.voltaria ? chip(rotuloOpcao(VOLTARIA, d.voltaria)) : ''}</div>
      ${blocoTempos(it)}
      ${botoesRota(d)}
      <button type="button" class="btn btn-suave btn-bloco" data-ver-detalhe>Ver tudo sobre o lugar</button>`,
    aoAbrir: (sheet, fechar) => {
      preencherTempos(sheet, it);
      sheet.querySelector('[data-ver-detalhe]').addEventListener('click', () => {
        fechar();
        setTimeout(() => detalhe(db.item(it.id) || it), 250);
      });
    },
  });
}

/** Lugares no mesmo endereço (ex.: dois no Pátio) ficam um do lado do outro, não um em cima do outro. */
function espalhar(lista) {
  const porPonto = new Map();
  for (const it of lista) {
    const k = `${Number(it.data.lat).toFixed(4)},${Number(it.data.lon).toFixed(4)}`;
    if (!porPonto.has(k)) porPonto.set(k, []);
    porPonto.get(k).push(it);
  }
  const r = new Map();
  for (const grupo of porPonto.values()) {
    grupo.forEach((it, i) => {
      const n = grupo.length;
      const ang = (2 * Math.PI * i) / n;
      const raio = n > 1 ? 0.00035 : 0;
      r.set(it.id, [Number(it.data.lat) + raio * Math.sin(ang), Number(it.data.lon) + raio * Math.cos(ang) * 1.1]);
    });
  }
  return r;
}

// Um mapa por vez: ao redesenhar, o anterior é desmontado e a posição/zoom continuam onde estavam
let mapaAtual = null;
let vistaMapa = null;

async function desenharMapa(container, lista, ctx, { detalhe }) {
  const comPino = lista.filter((it) => it.data.lat != null && it.data.lon != null);
  const semPino = lista.filter((it) => it.data.lat == null || it.data.lon == null);
  const ps = pontos();
  container.innerHTML = `<div class="mapa-caixa">
    <div class="mapa ${document.documentElement.dataset.theme === 'dark' ? 'mapa-escuro' : ''}" data-mapa><p class="mapa-carregando">Abrindo o mapa de Limeira…</p></div>
    <p class="mapa-legenda"><span><i class="leg leg-quero"></i>Quero ir</span><span><i class="leg leg-fomos"></i>Fomos</span>${semPino.length ? `<span class="texto-2" data-sem-pino>📍 Achando ${semPino.length} no mapa…</span>` : ''}</p></div>`;
  let L;
  try {
    L = await carregarLeaflet();
  } catch (e) {
    container.querySelector('[data-mapa]').innerHTML = `<p class="mapa-carregando">${esc(e.message)}</p>`;
    return;
  }
  const alvo = container.querySelector('[data-mapa]');
  if (!alvo || !alvo.isConnected) return;
  alvo.innerHTML = '';
  const escuro = document.documentElement.dataset.theme === 'dark';
  if (mapaAtual) {
    try {
      mapaAtual.stop();
      // Só guarda onde estava se a gente mexeu no mapa; senão enquadra tudo de novo
      vistaMapa = mapaAtual._ppMexeu ? { centro: mapaAtual.getCenter(), zoom: mapaAtual.getZoom() } : null;
      mapaAtual.off();
      mapaAtual.remove();
    } catch {
      /* mapa antigo já saiu da tela */
    }
  }
  const mapa = L.map(alvo, { zoomControl: false, attributionControl: true }).setView([CENTRO.lat, CENTRO.lon], 13);
  mapaAtual = mapa;
  // Esri "World Street Map" (grátis, sem chave): colorido, com ruas, parques e nomes, parecido com o Google.
  // No tema escuro, o mesmo mapa ganha um filtro noturno (CSS .mapa-escuro).
  void escuro;
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    maxNativeZoom: 19,
    attribution: '© Esri, OpenStreetMap',
  }).addTo(mapa);
  // Nome dos lugares só aparece com o mapa mais perto (igual ao Google)
  const nomes = () => alvo.classList.toggle('mapa-perto', mapa.getZoom() >= 14);
  mapa.on('zoomend', nomes);

  const posicoes = espalhar(comPino);
  const pontosMapa = [];
  const marcar = (it) => {
    const d = it.data;
    const pos = posicoes.get(it.id) || [d.lat, d.lon];
    const m = L.marker(pos, { icon: pino(L, it, d.status === 'fomos' ? 'pin2-fomos' : 'pin2-quero'), riseOnHover: true }).addTo(mapa);
    m.on('click', () => abrirComoChegar(db.item(it.id) || it, detalhe));
    hidratarFotos(m.getElement() || document.createElement('div'));
    pontosMapa.push(pos);
  };
  comPino.forEach(marcar);
  for (const p of Object.values(ps)) {
    L.marker([p.lat, p.lon], { icon: pinoPonto(L, p), zIndexOffset: -100, interactive: false }).addTo(mapa);
  }
  // Lugares sem pino: procura o endereço (aos poucos) e vai colocando no mapa
  corrigirCoordenadas(comPino); // pinos antigos no lugar errado (ex.: meio da rua em vez do shopping)
  if (semPino.length) {
    const aviso = container.querySelector('[data-sem-pino]');
    completarCoordenadas(semPino).then((achados) => {
      // Se achou algum, a tela redesenha sozinha com os pinos novos
      if (aviso?.isConnected && !achados) aviso.textContent = `${semPino.length} sem endereço no mapa`;
    });
  }
  if (!comPino.length && !semPino.length) {
    const aviso = document.createElement('div');
    aviso.className = 'mapa-vazio';
    aviso.innerHTML = '<strong>Nosso mapa ainda tá vazio</strong><span>Os lugares que a gente salvar aparecem aqui.</span>';
    alvo.append(aviso);
  }
  const enquadrar = [...pontosMapa, ...Object.values(ps).map((p) => [p.lat, p.lon])];
  const posicionar = () => {
    if (vistaMapa) mapa.setView(vistaMapa.centro, vistaMapa.zoom, { animate: false });
    else if (enquadrar.length > 1) mapa.fitBounds(enquadrar, { padding: [48, 48], maxZoom: 15, animate: false });
    else if (enquadrar.length === 1) mapa.setView(enquadrar[0], 15, { animate: false });
    nomes();
  };
  posicionar();
  mapa._ppMexeu = !!vistaMapa;
  mapa.on('dragstart', () => (mapa._ppMexeu = true));
  alvo.addEventListener('wheel', () => (mapa._ppMexeu = true), { passive: true });
  alvo.addEventListener('touchstart', (e) => e.touches.length > 1 && (mapa._ppMexeu = true), { passive: true });
  // A caixa do mapa só ganha o tamanho certo depois de aparecer: enquadra de novo
  setTimeout(() => {
    if (mapaAtual !== mapa) return;
    mapa.invalidateSize();
    if (!mapa._ppMexeu) posicionar();
  }, 250);
}

// ---------- sugestões: todos os lugares de comer de Limeira, com filtros
const filtroSug = { tipo: 'todos', preco: 'todos', bairro: '', texto: '' };

function abrirSugestoesLimeira(ctx) {
  const doNome = (nome) => db.lista('lugar').find((l) => normalizar(l.data.nome || '') === normalizar(nome));
  const tiposPresentes = TIPOS_LUGAR.filter((t) => LIMEIRA.some((s) => s.t === t.v));
  const bairros = [...new Set(LIMEIRA.map((s) => s.b).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const filtrados = () => {
    const partes = normalizar(filtroSug.texto).split(/\s+/).filter(Boolean);
    return LIMEIRA.filter(
      (s) =>
        (filtroSug.tipo === 'todos' || s.t === filtroSug.tipo) &&
        (filtroSug.preco === 'todos' || (filtroSug.preco === 'sem' ? !s.p : s.p === Number(filtroSug.preco))) &&
        (!filtroSug.bairro || s.b === filtroSug.bairro) &&
        partes.every((p) => normalizar(`${s.n} ${s.b || ''}`).includes(p))
    ).sort((a, b) => a.n.localeCompare(b.n, 'pt-BR'));
  };

  const linha = (s) => {
    const tem = doNome(s.n);
    return `<div class="sug-linha ${tem ? 'adicionada' : ''}">
      <span class="sug-e">${emojiTipo(s.t)}</span>
      <span class="sug-t"><strong>${esc(s.n)}</strong><small>${esc([opcaoDe(TIPOS_LUGAR, s.t)?.l, s.b].filter(Boolean).join(' · '))}${s.p ? ` · ref. ${precoCurto(s.p)}` : ''}${s.ig ? ' · 📷' : ''}</small></span>
      <button type="button" class="sug-add" data-sug="${esc(s.n)}" aria-label="${tem ? 'Tirar da nossa lista' : 'Colocar na nossa lista'}">${tem ? icone('check', 18) : icone('add', 18)}</button>
    </div>`;
  };

  const chips = (nome, opcoes, atual) =>
    `<div class="chips-rolagem" data-filtro-sug="${nome}">${opcoes.map((o) => `<button type="button" class="chip-filtro ${String(atual) === String(o.v) ? 'ativo' : ''}" data-v="${esc(o.v)}">${o.l}</button>`).join('')}</div>`;

  abrirSheet({
    titulo: 'Sugestões de Limeira',
    classe: 'sheet-sugestoes',
    html: `<p class="texto-2">${LIMEIRA.length} lugares da nossa cidade. Toca no <strong>+</strong> pra colocar na nossa lista (a gente escolhe o preço na hora).</p>
      <label class="busca-sug">${icone('busca', 18)}<input type="search" placeholder="Buscar pelo nome ou bairro" value="${esc(filtroSug.texto)}" data-busca-sug autocomplete="off"></label>
      ${chips('tipo', [{ v: 'todos', l: 'Tudo' }, ...tiposPresentes.map((t) => ({ v: t.v, l: `${t.e} ${t.l}` }))], filtroSug.tipo)}
      ${chips('preco', [{ v: 'todos', l: 'Qualquer preço' }, ...PRECO.map((p) => ({ v: p.v, l: `${p.e} ${p.l}` })), { v: 'sem', l: 'Sem referência' }], filtroSug.preco)}
      <label class="campo campo-bairro"><select data-bairro-sug><option value="">Todos os bairros</option>${bairros.map((b) => `<option ${b === filtroSug.bairro ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>
      <p class="sug-contagem" data-contagem></p>
      <div class="sug-lista" data-lista-sug></div>
      <p class="texto-2 pequeno sug-nota">O preço "ref." é só o que encontrei na internet. O nosso preço é a gente que decide quando salva.</p>`,
    aoAbrir: (sheet, fechar) => {
      const lista = sheet.querySelector('[data-lista-sug]');
      const contagem = sheet.querySelector('[data-contagem]');
      const desenhar = () => {
        const r = filtrados();
        contagem.textContent = `${r.length} ${r.length === 1 ? 'lugar' : 'lugares'}`;
        lista.innerHTML = r.length ? r.map(linha).join('') : '<p class="sugestao-info">Nada com esses filtros 😕</p>';
      };
      desenhar();
      sheet.querySelector('[data-busca-sug]').addEventListener('input', (e) => {
        filtroSug.texto = e.target.value;
        desenhar();
      });
      sheet.querySelector('[data-bairro-sug]').addEventListener('change', (e) => {
        filtroSug.bairro = e.target.value;
        desenhar();
      });
      sheet.addEventListener('click', async (e) => {
        const f = e.target.closest('[data-filtro-sug] [data-v]');
        if (f) {
          const grupo = f.parentElement;
          filtroSug[grupo.dataset.filtroSug] = f.dataset.v;
          grupo.querySelectorAll('.chip-filtro').forEach((c) => c.classList.toggle('ativo', c === f));
          vibrar();
          return desenhar();
        }
        const b = e.target.closest('[data-sug]');
        if (!b || b.dataset.ocupado) return;
        const s = LIMEIRA.find((x) => x.n === b.dataset.sug);
        const tem = doNome(s.n);
        vibrar();
        if (!tem) {
          // Abre o formulário já preenchido: o preço é escolha nossa.
          fechar();
          setTimeout(() => lugares.novo(ctx, { ...deSugestao(s), status: 'quero' }), 250);
          return;
        }
        b.dataset.ocupado = '1';
        try {
          if (tem.data.status === 'fomos' && !(await confirmar('A gente já marcou que foi lá. Tirar mesmo assim?', { titulo: 'Tirar da lista?', ok: 'Tirar', perigo: true }))) return;
          await db.remover(tem.id);
          toast(`Tirei ${s.n} da lista`);
          b.closest('.sug-linha').outerHTML = linha(s);
        } catch (err) {
          toast(err.message, 'erro');
        } finally {
          delete b.dataset.ocupado;
        }
      });
    },
  });
}

// ---------- sorteio de restaurante: só entre os lugares de comer que a gente salvou
const TIPOS_COMER = ['restaurante', 'pizzaria', 'japones', 'churrascaria', 'lanche', 'pastel', 'acai', 'sorvete', 'doce', 'cafe', 'padaria'];
const filtroSorteio = { status: 'todos', preco: 'todos', tipo: 'todos' };
const lugaresDeComer = () => db.lista('lugar').filter((l) => TIPOS_COMER.includes(l.data.tipo));

function abrirSorteioRestaurante(ctx) {
  const tiposNossos = TIPOS_LUGAR.filter((t) => lugaresDeComer().some((l) => l.data.tipo === t.v));
  const candidatos = () =>
    lugaresDeComer().filter(
      (l) =>
        (filtroSorteio.status === 'todos' || (filtroSorteio.status === 'fomos' ? l.data.status === 'fomos' : l.data.status !== 'fomos')) &&
        (filtroSorteio.preco === 'todos' || Number(l.data.preco) <= Number(filtroSorteio.preco)) &&
        (filtroSorteio.tipo === 'todos' || l.data.tipo === filtroSorteio.tipo) &&
        !(filtroSorteio.status === 'fomos' && l.data.voltaria === 'nao')
    );
  const chips = (nome, opcoes) =>
    `<div class="chips-rolagem" data-filtro-sorteio="${nome}">${opcoes.map((o) => `<button type="button" class="chip-filtro ${String(filtroSorteio[nome]) === String(o.v) ? 'ativo' : ''}" data-v="${esc(o.v)}">${o.l}</button>`).join('')}</div>`;

  abrirSheet({
    titulo: '🎲 Sortear um restaurante nosso',
    classe: 'sheet-sorteio',
    html: `<p class="texto-2">Só entre os lugares de comer que a gente salvou. Sem briga de "decide você" 😄</p>
      ${chips('status', [{ v: 'todos', l: 'Todos' }, { v: 'quero', l: '📌 Quero ir' }, { v: 'fomos', l: '✅ Já fomos' }])}
      ${chips('preco', [{ v: 'todos', l: 'Qualquer preço' }, { v: 1, l: 'Até $' }, { v: 2, l: 'Até $$' }])}
      ${tiposNossos.length > 1 ? chips('tipo', [{ v: 'todos', l: 'Qualquer tipo' }, ...tiposNossos.map((t) => ({ v: t.v, l: `${t.e} ${t.l}` }))]) : ''}
      <div class="sorteio-palco" data-palco><div class="sorteio-emoji">🍽️</div><p class="sorteio-nome" data-nome-sorteio></p><p class="texto-2 pequeno" data-qtd-sorteio></p></div>
      <div data-resultado-sorteio></div>
      <button type="button" class="btn btn-primario btn-bloco" data-sortear>🎲 Sortear</button>`,
    aoAbrir: (sheet, fechar) => {
      const palco = sheet.querySelector('[data-palco]');
      const nome = sheet.querySelector('[data-nome-sorteio]');
      const qtd = sheet.querySelector('[data-qtd-sorteio]');
      const res = sheet.querySelector('[data-resultado-sorteio]');
      const botao = sheet.querySelector('[data-sortear]');
      let girando = false;
      const atualizarQtd = () => {
        const n = candidatos().length;
        qtd.textContent = n ? `${n} ${n === 1 ? 'opção' : 'opções'} no sorteio` : 'Nenhum lugar com esses filtros';
        botao.disabled = !n;
      };
      atualizarQtd();
      sheet.addEventListener('click', (e) => {
        const f = e.target.closest('[data-filtro-sorteio] [data-v]');
        if (f && !girando) {
          const grupo = f.parentElement;
          filtroSorteio[grupo.dataset.filtroSorteio] = f.dataset.v;
          grupo.querySelectorAll('.chip-filtro').forEach((c) => c.classList.toggle('ativo', c === f));
          vibrar();
          return atualizarQtd();
        }
        const ver = e.target.closest('[data-ver-sorteado]');
        if (ver) {
          const it = db.item(ver.dataset.verSorteado);
          fechar();
          if (it) setTimeout(() => lugares.detalhe(it, ctx), 250);
          return;
        }
        if (!e.target.closest('[data-sortear]') || girando) return;
        const lista = candidatos();
        if (!lista.length) return toast('Nenhum lugar com esses filtros', 'erro');
        const vencedor = lista[Math.floor(Math.random() * lista.length)];
        girando = true;
        botao.disabled = true;
        res.innerHTML = '';
        palco.classList.remove('venceu');
        palco.classList.add('girando');
        let passo = 0;
        const total = 16 + Math.floor(Math.random() * 6);
        const tick = () => {
          const atual = passo >= total ? vencedor : lista[Math.floor(Math.random() * lista.length)];
          palco.querySelector('.sorteio-emoji').textContent = emojiTipo(atual.data.tipo);
          nome.textContent = atual.data.nome;
          vibrar(8);
          if (passo++ < total) return setTimeout(tick, 50 + passo * passo * 1.1);
          girando = false;
          botao.disabled = false;
          botao.textContent = '🎲 Sortear de novo';
          palco.classList.remove('girando');
          palco.classList.add('venceu');
          celebrar(['🍽️', '💛', '✨']);
          const d = vencedor.data;
          res.innerHTML = `<div class="item-meta sorteio-meta">${d.status === 'fomos' ? chip('✅ Já fomos', 'chip-ok') : chip('📌 Ainda não fomos')}${d.preco ? chip(precoCurto(d.preco)) : ''}${d.bairro ? chip(esc(d.bairro)) : ''}</div>
            ${d.pedir ? `<p class="texto-2 sorteio-pedir">💡 Pedir: ${esc(d.pedir)}</p>` : ''}
            <h3 class="grupo-titulo">Como chegar</h3>${botoesRota(d)}
            <button type="button" class="btn btn-suave btn-bloco" data-ver-sorteado="${esc(vencedor.id)}">Ver tudo sobre o lugar</button>`;
        };
        tick();
      });
    },
  });
}

export const lugares = criarColecao({
  kind: 'lugar',
  modulo: 'lugares',
  titulo: 'Nossos lugares',
  singular: 'lugar',
  tituloNovo: 'Novo lugar',
  sub: (t) => (t.length ? `${t.filter((i) => i.data.status === 'fomos').length} que a gente foi · ${t.filter((i) => i.data.status !== 'fomos').length} pra conhecer` : 'A nossa Limeira no mapa'),
  tituloDe: (it) => it.data.nome,
  emojiDe: (it) => emojiTipo(it.data.tipo),
  padrao: () => ({ tipo: 'restaurante', status: 'quero' }),
  modos: [
    { v: 'lista', l: 'Lista', icone: 'lista' },
    { v: 'mapa', l: 'Mapa', icone: 'mapa' },
  ],
  desenharModo: (modo, container, lista, ctx, fns) => desenharMapa(container, lista, ctx, fns),
  campos: () => [
    {
      nome: 'nome',
      tipo: 'busca-lugar',
      rotulo: 'Lugar',
      dica: 'digita e escolhe: tipo, endereço e Instagram vêm sozinhos',
      placeholder: 'Ex.: nome do restaurante',
      obrigatorio: true,
      max: 80,
      buscar: buscarEmLimeira,
      aoEscolher: (r) => ({ endereco: r.endereco, lat: r.lat, lon: r.lon, tipo: r.tipo, bairro: r.bairro, instagram: r.instagram || '' }),
      extras: ['lat', 'lon', 'bairro'],
    },
    { nome: 'tipo', tipo: 'escolha', rotulo: 'O que é', opcoes: TIPOS_LUGAR, grade: true },
    {
      nome: 'preco',
      tipo: 'escolha',
      rotulo: 'Preço por pessoa',
      dica: 'obrigatório · a gente que decide 💛',
      opcoes: PRECO,
      obrigatorio: true,
    },
    {
      nome: 'status',
      tipo: 'escolha',
      rotulo: 'Status',
      opcoes: [
        { v: 'quero', l: 'Quero ir', e: '📌' },
        { v: 'fomos', l: 'Fomos', e: '✅' },
      ],
    },
    { nome: 'endereco', tipo: 'texto', rotulo: 'Endereço', dica: 'preenche sozinho quando escolhe da busca', max: 160 },
    {
      nome: 'coordenadas',
      tipo: 'texto',
      rotulo: 'Localização exata',
      dica: 'opcional · pro tempo de carro ficar certinho: no Google Maps, segure o dedo no lugar e copie os números',
      placeholder: '-22.5524, -47.4323',
      max: 200,
    },
    { nome: 'instagram', tipo: 'texto', rotulo: 'Instagram', dica: 'opcional · vira a foto do lugar no mapa', placeholder: '@perfil', max: 60 },
    { nome: 'link', tipo: 'link', rotulo: 'Cardápio ou site', dica: 'opcional', placeholder: 'https://' },
    { nome: 'voltaria', tipo: 'escolha', rotulo: 'Voltaríamos?', opcoes: VOLTARIA, nulo: true, mostrarSe: (v) => v.status === 'fomos' },
    { nome: 'notas', tipo: 'notas', rotulo: 'Nota de cada um', pessoas: PESSOAS, mostrarSe: (v) => v.status === 'fomos' },
    { nome: 'pedir', tipo: 'texto', rotulo: 'O que pedir', dica: 'opcional', placeholder: 'Aquilo que vale a pena', max: 120 },
    { nome: 'comentario', tipo: 'area', rotulo: 'Comentários', linhas: 3 },
    { nome: 'fotos', tipo: 'fotos', rotulo: 'Fotos', dica: 'a primeira vira a carinha do lugar na lista e no mapa' },
  ],
  antesDeSalvar: (v, it) => {
    const r = { ...v };
    delete r.coordenadas;
    const c = lerCoordenadas(v.coordenadas);
    if (c) Object.assign(r, { lat: c.lat, lon: c.lon, coord_aprox: false, coord_manual: true });
    else if (it && (v.endereco || '') !== (it.data.endereco || '') && v.lat === it.data.lat && !it.data.coord_manual) {
      // Mudou o endereço na mão: o pino antigo não vale mais, o app procura de novo
      Object.assign(r, { lat: null, lon: null, coord_aprox: null });
    }
    return r;
  },
  aoAbrirDetalhe: (sheet, it) => {
    preencherTempos(sheet, it);
    const inp = sheet.querySelector('[data-foto-lugar]');
    inp?.addEventListener('change', async () => {
      const arq = inp.files?.[0];
      if (!arq) return;
      const caixa = inp.closest('.btn-foto-lugar');
      caixa.classList.add('enviando');
      caixa.querySelector('strong').textContent = 'Colocando a foto…';
      try {
        const ref = await db.enviarFoto(arq, { max: 720, qualidade: 0.82 });
        await db.atualizar(it.id, { fotos: [ref, ...((db.item(it.id) || it).data.fotos || [])] }, { semEvento: true });
        toast('Foto do lugar salva 📷');
        caixa.remove();
      } catch (e) {
        caixa.classList.remove('enviando');
        caixa.querySelector('strong').textContent = 'Pôr a foto do lugar';
        toast(e.message || 'Não deu pra enviar a foto', 'erro');
      }
    });
  },
  filtros: [
    { v: 'quero', l: '📌 Quero ir', fn: (it) => it.data.status !== 'fomos' },
    { v: 'fomos', l: '✅ Fomos', fn: (it) => it.data.status === 'fomos' },
    { v: 'voltaria', l: '💯 Voltaríamos', fn: (it) => it.data.voltaria === 'sim' },
    { v: 'todos', l: 'Todos' },
  ],
  extraTopo: () => `<button type="button" class="card card-ideias" data-acao="sugestoes-limeira">
      <span class="card-ideias-emojis">🍕🍔🍦</span>
      <span class="card-ideias-texto"><strong>Sugestões de Limeira</strong><small>${LIMEIRA.length} lugares, com filtro por tipo, preço e bairro</small></span>
      ${icone('seta', 18)}
    </button>
    ${
      lugaresDeComer().length
        ? `<button type="button" class="card card-ideias card-sorteio" data-acao="sortear-restaurante">
      <span class="card-ideias-emojis">🎲</span>
      <span class="card-ideias-texto"><strong>Sortear um restaurante nosso</strong><small>Entre os ${lugaresDeComer().length} lugares de comer da nossa lista</small></span>
      ${icone('seta', 18)}
    </button>`
        : ''
    }
    <button type="button" class="card card-ideias card-xuxu" data-acao="xuxu-comer">
      <span class="card-ideias-emojis">💬</span>
      <span class="card-ideias-texto"><strong>Onde comer hoje?</strong><small>O Xuxu escolhe com a gente, pela nossa lista</small></span>
      ${icone('seta', 18)}
    </button>`,
  aoClicar: (e, ctx) => {
    if (e.target.closest('[data-acao="xuxu-comer"]')) {
      abrirChatXuxu('Onde a gente pode comer hoje?');
      return true;
    }
    if (e.target.closest('[data-acao="sortear-restaurante"]')) {
      abrirSorteioRestaurante(ctx);
      return true;
    }
    if (e.target.closest('[data-acao="sugestoes-limeira"]')) {
      abrirSugestoesLimeira(ctx);
      return true;
    }
    return false;
  },
  card: (it) => {
    const d = it.data;
    return `${thumbLugar(it)}
      <div class="item-corpo">
        <h3 class="item-titulo">${esc(d.nome)}</h3>
        ${d.endereco ? `<p class="item-sub">${icone('local', 13)} ${esc(d.endereco.replace(/, Limeira - SP$/, ''))}</p>` : ''}
        <div class="item-meta">
          ${d.status === 'fomos' ? chip('✅ Fomos', 'chip-ok') : chip('📌 Quero ir')}
          ${d.preco ? chip(precoCurto(d.preco)) : ''}
          ${d.voltaria ? chip(rotuloOpcao(VOLTARIA, d.voltaria)) : ''}
        </div>
        ${notasHTML(d.notas)}
      </div>
      ${icone('seta', 18)}`;
  },
  detalhe: (it) => {
    const d = it.data;
    const preco = PRECO.find((p) => p.v === Number(d.preco));
    return `
      ${
        d.fotos?.length
          ? ''
          : `<label class="btn-foto-lugar"><input type="file" accept="image/*" hidden data-foto-lugar><span class="bfl-e">📷</span><span><strong>Pôr a foto do lugar</strong><small>Um print do perfil no Instagram ou uma foto de lá. Vira a carinha na lista e no mapa.</small></span></label>`
      }
      ${linhaDetalhe('O que é', rotuloOpcao(TIPOS_LUGAR, d.tipo))}
      ${linhaDetalhe('Status', d.status === 'fomos' ? '✅ Fomos' : '📌 Quero ir')}
      ${linhaDetalhe('Preço', preco ? `${preco.e} · ${esc(preco.l)} por pessoa` : '')}
      ${linhaDetalhe('Endereço', d.endereco ? esc(d.endereco) : '')}
      <h3 class="grupo-titulo">Como chegar</h3>
      ${blocoTempos(it)}
      ${botoesRota(d)}
      ${linhaDetalhe('Cardápio / site', d.link ? `<a href="${esc(d.link)}" target="_blank" rel="noopener">${icone('link', 15)} Abrir</a>` : '')}
      ${linhaDetalhe('Voltaríamos?', rotuloOpcao(VOLTARIA, d.voltaria))}
      ${linhaDetalhe('O que pedir', esc(d.pedir || ''))}
      ${notasDetalhe(d.notas)}
      ${blocoTexto('Comentários', d.comentario)}`;
  },
  acoes: (it) =>
    it.data.status === 'fomos'
      ? []
      : [
          {
            rotulo: 'Fomos! ✅',
            classe: 'btn-primario',
            fn: async (i, ctx) => {
              await db.atualizar(i.id, { status: 'fomos' });
              celebrar(['📍', '💛', '✨']);
              setTimeout(() => lugares.editar(db.item(i.id), ctx), 400);
            },
          },
        ],
  vazio: { emoji: '📍', titulo: 'Nenhum lugar ainda', texto: 'Começa pelas sugestões de Limeira ou busca um lugar. Ele já aparece no nosso mapa!', botao: 'Adicionar lugar' },
  msgAdicionado: 'Coloquei no nosso mapa 📍',
});

// ================================================================ RECEITAS
const TIPOS_RECEITA = [
  { v: 'salgado', l: 'Salgado', e: '🍝' },
  { v: 'doce', l: 'Doce', e: '🧁' },
  { v: 'bebida', l: 'Suco / bebida', e: '🥤' },
  { v: 'lanche', l: 'Lanche', e: '🥪' },
];
const DIFICULDADE = [
  { v: 'facil', l: 'Fácil', e: '🟢' },
  { v: 'media', l: 'Média', e: '🟡' },
  { v: 'dificil', l: 'Desafio', e: '🔴' },
];

export const receitas = criarColecao({
  kind: 'receita',
  modulo: 'receitas',
  titulo: 'Receitas a dois',
  singular: 'receita',
  tituloNovo: 'Nova receita',
  sub: (t) => (t.length ? `${t.filter((i) => i.data.status === 'feita').length} feitas · ${t.filter((i) => i.data.status !== 'feita').length} para testar` : 'Pra gente cozinhar junto'),
  tituloDe: (it) => it.data.nome,
  emojiDe: (it) => opcaoDe(TIPOS_RECEITA, it.data.tipo)?.e || '🍳',
  padrao: () => ({ tipo: 'salgado', dificuldade: 'facil', status: 'quero' }),
  campos: () => [
    { nome: 'nome', tipo: 'texto', rotulo: 'Receita', obrigatorio: true, max: 80 },
    { nome: 'tipo', tipo: 'escolha', rotulo: 'Tipo', opcoes: TIPOS_RECEITA, grade: true },
    { nome: 'dificuldade', tipo: 'escolha', rotulo: 'Dificuldade', opcoes: DIFICULDADE },
    { nome: 'tempo', tipo: 'texto', rotulo: 'Tempo', dica: 'opcional', placeholder: 'Ex.: 40 min', max: 30 },
    {
      nome: 'status',
      tipo: 'escolha',
      rotulo: 'Status',
      opcoes: [
        { v: 'quero', l: 'Quero fazer', e: '📝' },
        { v: 'feita', l: 'Já fizemos', e: '✅' },
      ],
    },
    { nome: 'link', tipo: 'link', rotulo: 'Link da receita', dica: 'opcional', placeholder: 'https://' },
    { nome: 'ingredientes', tipo: 'area', rotulo: 'Ingredientes', placeholder: 'Um por linha', linhas: 4 },
    { nome: 'preparo', tipo: 'area', rotulo: 'Modo de preparo', linhas: 5 },
    { nome: 'notas', tipo: 'notas', rotulo: 'Nota de cada um', pessoas: PESSOAS, mostrarSe: (v) => v.status === 'feita' },
    { nome: 'fotos', tipo: 'fotos', rotulo: 'Fotos' },
  ],
  filtros: [
    { v: 'quero', l: '📝 Para testar', fn: (it) => it.data.status !== 'feita' },
    { v: 'feita', l: '✅ Já fizemos', fn: (it) => it.data.status === 'feita' },
    { v: 'todas', l: 'Todas' },
  ],
  card: (it) => {
    const d = it.data;
    const tipo = opcaoDe(TIPOS_RECEITA, d.tipo);
    const dif = opcaoDe(DIFICULDADE, d.dificuldade);
    return `${thumb(it, tipo?.e || '🍳', `tipo-${d.tipo}`)}
      <div class="item-corpo">
        <h3 class="item-titulo">${esc(d.nome)}</h3>
        <div class="item-meta">${dif ? chip(`${dif.e} ${dif.l}`) : ''}${d.tempo ? chip(`⏱️ ${esc(d.tempo)}`) : ''}${d.status === 'feita' ? chip('✅ Feita', 'chip-ok') : ''}</div>
        ${notasHTML(d.notas)}
      </div>
      ${icone('seta', 18)}`;
  },
  detalhe: (it) => {
    const d = it.data;
    const ingredientes = (d.ingredientes || '').split('\n').map((l) => l.trim()).filter(Boolean);
    return `
      ${linhaDetalhe('Tipo', rotuloOpcao(TIPOS_RECEITA, d.tipo))}
      ${linhaDetalhe('Dificuldade', rotuloOpcao(DIFICULDADE, d.dificuldade))}
      ${linhaDetalhe('Tempo', esc(d.tempo || ''))}
      ${linhaDetalhe('Link', d.link ? `<a href="${esc(d.link)}" target="_blank" rel="noopener">${icone('link', 15)} Abrir receita</a>` : '')}
      ${notasDetalhe(d.notas)}
      ${ingredientes.length ? `<div class="det-bloco"><span class="det-rotulo">Ingredientes</span><ul class="checklist">${ingredientes.map((l) => `<li><label><input type="checkbox"><span>${esc(l)}</span></label></li>`).join('')}</ul></div>` : ''}
      ${blocoTexto('Modo de preparo', d.preparo)}`;
  },
  acoes: (it) =>
    it.data.status === 'feita'
      ? []
      : [
          {
            rotulo: 'Fizemos! ✅',
            classe: 'btn-primario',
            fn: async (i, ctx) => {
              await db.atualizar(i.id, { status: 'feita' });
              celebrar(['🍳', '💛', '✨']);
              setTimeout(() => receitas.editar(db.item(i.id), ctx), 400);
            },
          },
        ],
  vazio: { emoji: '👩‍🍳', titulo: 'Nenhuma receita ainda', texto: 'Guarda aqui as receitas pra gente fazer junto, e depois de provar cada um dá nota.', botao: 'Adicionar receita' },
});

export { media, notasHTML, deQuemTexto, opcaoDe };
