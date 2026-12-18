// Treino: montar treinos, treinar com cronômetro de descanso, histórico, evolução de carga e meta da semana.
// Itens: "treino" (o plano) e "treino_feito" (cada vez que alguém treinou).
// O treino em andamento fica no aparelho (pp-treino-agora-<slug>) até finalizar, então fechar o app não perde nada.

import { db } from '../db.js';
import { esc, hojeISO, dataLocal, diasEntre, fmtData, MESES, normalizar, pad } from '../util.js';
import { icone, avatar, abrirSheet, toast, comCarregando, vibrar, celebrar, confirmar } from '../ui.js';
import { cabecalho, chip } from '../colecao.js';
import { nomeModulo } from '../nomes.js';
import { GRUPOS, EQUIPAMENTOS, EXERCICIOS, MODELOS, SENSACOES, DESCANSOS, exercicio, padraoDe } from '../treino-dados.js';

const estado = { aba: 'hoje', filtroTreinos: 'meus', filtroHist: 'todos', grupo: 'todos', busca: '' };
const DIAS_C = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const DIAS_N = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const EMOJIS = ['🏋️', '💪', '🦵', '🔥', '🍃', '🏠', '🎯', '🚶', '🏃', '🚴', '🧘', '👫', '🅰️', '🅱️', '🤸', '⚡'];

// ---------------------------------------------------------------- utilidades
const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const fmtKg = (n) => (n ? `${String(Math.round(n * 10) / 10).replace('.', ',')} kg` : '');
const fmtDur = (min) => (min >= 60 ? `${Math.floor(min / 60)}h${pad(min % 60)}` : `${min} min`);
const fmtSeg = (s) => `${Math.floor(s / 60)}:${pad(Math.max(0, s) % 60)}`;
const daSlug = (s) => (s === 'amanda' ? 'da' : 'do');

function segunda(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

/** Treinos que contam para a pessoa: os que ela fez e os que fizeram juntos. */
function feitosDe(slug) {
  return db.lista('treino_feito').filter((i) => db.slugDe(i) === slug || i.data.juntos);
}

function diasDaSemana(slug, ref = new Date()) {
  const ini = segunda(ref);
  const fim = new Date(ini);
  fim.setDate(fim.getDate() + 7);
  const dias = new Set();
  for (const f of feitosDe(slug)) {
    const d = dataLocal(f.data.dia);
    if (d >= ini && d < fim) dias.add((d.getDay() + 6) % 7); // 0 = segunda
  }
  return dias;
}

export function metaDe(slug) {
  return Number(db.casal?.dados?.treino_meta?.[slug]) || 3;
}

/** Semanas seguidas batendo a meta (a semana atual só conta se já bateu). */
function sequencia(slug) {
  const meta = metaDe(slug);
  let n = 0;
  const d = segunda();
  if (diasDaSemana(slug, d).size >= meta) n++;
  for (let i = 0; i < 104; i++) {
    d.setDate(d.getDate() - 7);
    if (diasDaSemana(slug, d).size >= meta) n++;
    else break;
  }
  return n;
}

function volumeDe(exs) {
  let v = 0;
  let series = 0;
  for (const e of exs || [])
    for (const s of e.series || [])
      if (s.ok) {
        series++;
        if ((e.t || 'reps') === 'reps') v += num(s.reps) * num(s.carga);
      }
  return { volume: Math.round(v), series };
}

/** A última vez que a pessoa fez esse exercício (séries feitas). */
function ultimaVez(exId, slug) {
  for (const f of feitosDe(slug)) {
    const e = (f.data.exercicios || []).find((x) => x.id === exId);
    const feitas = e?.series?.filter((s) => s.ok);
    if (feitas?.length) return { dia: f.data.dia, series: feitas, t: e.t };
  }
  return null;
}

function resumoSeries(series, t = 'reps') {
  if (!series?.length) return '';
  if (t === 'min') return series.map((s) => `${num(s.reps)} min${num(s.carga) ? ` · ${String(num(s.carga)).replace('.', ',')} km` : ''}`).join(' + ');
  if (t === 'seg') return `${series.length} × ${num(series[0].reps)}s`;
  const cargas = series.map((s) => num(s.carga)).filter(Boolean);
  const max = cargas.length ? Math.max(...cargas) : 0;
  return `${series.length} × ${series.map((s) => num(s.reps)).join('/')}${max ? ` · ${fmtKg(max)}` : ''}`;
}

/** Evolução da maior carga do exercício, do mais antigo pro mais novo. */
function evolucao(exId, slug) {
  const pts = [];
  for (const f of feitosDe(slug)) {
    const e = (f.data.exercicios || []).find((x) => x.id === exId);
    const cargas = (e?.series || []).filter((s) => s.ok).map((s) => num(s.carga)).filter(Boolean);
    if (cargas.length) pts.push({ dia: f.data.dia, v: Math.max(...cargas) });
  }
  return pts.reverse();
}

function grafico(pts) {
  if (pts.length < 2) return '';
  const w = 300;
  const h = 90;
  const vs = pts.map((p) => p.v);
  const min = Math.min(...vs);
  const max = Math.max(...vs);
  const xy = pts.map((p, i) => [8 + (i * (w - 16)) / (pts.length - 1), h - 12 - ((p.v - min) / (max - min || 1)) * (h - 28)]);
  const linha = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return `<svg class="tr-grafico" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    <path d="${linha} L${xy.at(-1)[0]},${h} L${xy[0][0]},${h} Z" class="tr-graf-area"/>
    <path d="${linha}" class="tr-graf-linha"/>
    ${xy.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5"/>`).join('')}
  </svg>
  <div class="tr-graf-legenda"><span>${fmtData(pts[0].dia, { curto: true, ano: false })} · ${fmtKg(pts[0].v)}</span><span>${fmtData(pts.at(-1).dia, { curto: true, ano: false })} · ${fmtKg(pts.at(-1).v)}</span></div>`;
}

function meusPlanos(ctx) {
  return db.lista('treino').filter((t) => t.data.dono === ctx.eu.slug || t.data.dono === 'juntos');
}

// ---------------------------------------------------------------- treino em andamento (no aparelho)
const chaveSessao = () => `pp-treino-agora-${db.eu?.slug}`;
export function sessaoAtual() {
  try {
    return JSON.parse(localStorage.getItem(chaveSessao()) || 'null');
  } catch {
    return null;
  }
}
const guardarSessao = (s) => localStorage.setItem(chaveSessao(), JSON.stringify(s));
const apagarSessao = () => localStorage.removeItem(chaveSessao());

function novaSessao(plano, ctx) {
  const d = plano?.data;
  const sessao = {
    treino_id: plano?.id || null,
    nome: d?.nome || 'Treino livre',
    emoji: d?.emoji || '⚡',
    juntos: d?.dono === 'juntos',
    inicio: Date.now(),
    exercicios: (d?.exercicios || []).map((e) => exercicioDaSessao(e, ctx)),
  };
  guardarSessao(sessao);
  return sessao;
}

function exercicioDaSessao(e, ctx) {
  const ult = ultimaVez(e.id, ctx.eu.slug);
  const n = Math.max(1, Number(e.series) || 1);
  const repsPlano = String(e.reps || '').match(/\d+(?:[.,]\d+)?/)?.[0] || '';
  return {
    id: e.id,
    nome: e.nome,
    g: e.g,
    t: e.t || 'reps',
    descanso: e.descanso ?? 60,
    obs: e.obs || '',
    meta: e.reps || '',
    series: Array.from({ length: n }, (_, i) => {
      const u = ult?.series?.[Math.min(i, ult.series.length - 1)];
      return { reps: u?.reps || repsPlano, carga: u?.carga ?? e.carga ?? '', ok: false };
    }),
  };
}

export function comecar(plano, ctx) {
  const atual = sessaoAtual();
  if (atual) {
    return confirmar(`Você já tem "${atual.nome}" em andamento. Quer descartar e começar outro?`, { titulo: 'Treino em andamento', ok: 'Começar outro', perigo: true }).then((ok) => {
      if (!ok) return abrirSessao(ctx);
      apagarSessao();
      novaSessao(plano, ctx);
      abrirSessao(ctx);
    });
  }
  novaSessao(plano, ctx);
  abrirSessao(ctx);
}

// ---------------------------------------------------------------- tela
export function treino(el, ctx) {
  const nm = nomeModulo('treino');
  const sessao = sessaoAtual();
  el.innerHTML = `<div class="page page-treino">
    ${cabecalho({ titulo: esc(nm.titulo), sub: esc(nm.sub), voltar: true })}
    ${sessao ? `<button type="button" class="card tr-andamento" data-continuar><span class="tr-andamento-e">${sessao.emoji}</span><span><strong>${esc(sessao.nome)} em andamento</strong><small>Começou há ${Math.max(1, Math.round((Date.now() - sessao.inicio) / 60000))} min · toque pra continuar</small></span>${icone('seta', 18)}</button>` : ''}
    <div class="segmentado tr-abas">
      ${[['hoje', 'Hoje'], ['treinos', 'Treinos'], ['historico', 'Histórico'], ['exercicios', 'Exercícios']].map(([k, l]) => `<button type="button" class="${estado.aba === k ? 'ativo' : ''}" data-aba="${k}">${l}</button>`).join('')}
    </div>
    <div data-conteudo>${{ hoje: abaHoje, treinos: abaTreinos, historico: abaHistorico, exercicios: abaExercicios }[estado.aba](ctx)}</div>
  </div>`;

  el.onclick = (e) => {
    const a = e.target.closest('[data-aba]');
    if (a) {
      estado.aba = a.dataset.aba;
      vibrar(6);
      return treino(el, ctx);
    }
    if (e.target.closest('[data-continuar]')) return abrirSessao(ctx);
    if (e.target.closest('[data-meta]')) return abrirMeta(ctx);
    if (e.target.closest('[data-livre]')) return comecar(null, ctx);
    if (e.target.closest('[data-montar]')) return montarTreino(ctx);
    if (e.target.closest('[data-modelos]')) return abrirModelos(ctx);
    if (e.target.closest('[data-ver-treinos]')) {
      estado.aba = 'treinos';
      return treino(el, ctx);
    }
    const ft = e.target.closest('[data-filtro-treinos]');
    if (ft) {
      estado.filtroTreinos = ft.dataset.filtroTreinos;
      return treino(el, ctx);
    }
    const fh = e.target.closest('[data-filtro-hist]');
    if (fh) {
      estado.filtroHist = fh.dataset.filtroHist;
      return treino(el, ctx);
    }
    const g = e.target.closest('[data-grupo]');
    if (g) {
      estado.grupo = g.dataset.grupo;
      return treino(el, ctx);
    }
    const forca = e.target.closest('[data-forca]');
    if (forca) return mandarForca(forca.dataset.forca, forca, ctx);
    const ini = e.target.closest('[data-comecar]');
    if (ini) return comecar(db.item(ini.dataset.comecar), ctx);
    const pl = e.target.closest('[data-plano]');
    if (pl) return abrirPlano(db.item(pl.dataset.plano), ctx);
    const f = e.target.closest('[data-feito]');
    if (f) return abrirFeito(db.item(f.dataset.feito), ctx);
    const ex = e.target.closest('[data-exercicio]');
    if (ex) return abrirExercicio(ex.dataset.exercicio, ctx);
  };

  const busca = el.querySelector('[data-busca-ex]');
  busca?.addEventListener('input', () => {
    estado.busca = busca.value;
    el.querySelector('[data-lista-ex]').innerHTML = listaExercicios(ctx);
  });
}

// ---------------------------------------------------------------- aba Hoje
function linhaSemana(slug, ctx) {
  const dias = diasDaSemana(slug);
  const hoje = (new Date().getDay() + 6) % 7;
  const meta = metaDe(slug);
  const ok = dias.size >= meta;
  return `<div class="tr-semana-linha">
    <span class="tr-semana-quem">${avatar(slug, 'sm')}<span>${slug === ctx.eu.slug ? 'Você' : esc(db.nome(slug))}<small class="${ok ? 'ok' : ''}">${dias.size}/${meta}${ok ? ' ✓' : ''}</small></span></span>
    <span class="tr-dias">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<i class="${dias.has(i) ? 'feito' : ''} ${i === hoje ? 'hoje' : ''}">${dias.has(i) ? icone('check', 13) : DIAS_C[(i + 1) % 7]}</i>`).join('')}</span>
  </div>`;
}

function abaHoje(ctx) {
  const { eu, parceiro: p } = ctx;
  const diaHoje = new Date().getDay();
  const paraHoje = meusPlanos(ctx).filter((t) => (t.data.dias || []).includes(diaHoje));
  const seq = sequencia(eu.slug);
  const doMes = feitosDe(eu.slug).filter((f) => String(f.data.dia).startsWith(hojeISO().slice(0, 7)));
  const minutos = doMes.reduce((s, f) => s + (f.data.duracao_min || 0), 0);
  const recentes = db.lista('treino_feito').slice(0, 6);
  const treineiHoje = feitosDe(eu.slug).some((f) => f.data.dia === hojeISO());

  return `
    <section class="card tr-semana">
      <div class="tr-semana-cab"><strong>Esta semana</strong><button type="button" class="btn-link" data-meta>Meta: ${metaDe(eu.slug)}×/semana ${icone('editar', 13)}</button></div>
      ${linhaSemana(eu.slug, ctx)}
      ${linhaSemana(p.slug, ctx)}
    </section>

    <div class="vs-placar tr-placar">
      <div><strong>${seq}</strong><small>${seq === 1 ? 'semana batendo a meta' : 'semanas seguidas na meta'}</small></div>
      <div><strong>${doMes.length}</strong><small>treinos em ${MESES[new Date().getMonth()]}</small></div>
      <div><strong>${minutos >= 60 ? `${Math.floor(minutos / 60)}h` : minutos}</strong><small>${minutos >= 60 ? `e ${minutos % 60} min no mês` : minutos === 1 ? 'minuto no mês' : 'minutos no mês'}</small></div>
    </div>

    <h3 class="grupo-titulo">${treineiHoje ? 'Hoje já teve treino 💪' : 'Pra hoje'}</h3>
    ${
      paraHoje.length
        ? `<div class="lista">${paraHoje.map((t) => cartaoPlano(t, ctx)).join('')}</div>`
        : `<div class="card tr-nada-hoje"><p>${meusPlanos(ctx).length ? `Nenhum treino marcado pra ${DIAS_N[diaHoje].toLowerCase()}.` : 'Vocês ainda não montaram nenhum treino.'}</p>
            <div class="botoes-linha">${meusPlanos(ctx).length ? '<button type="button" class="btn btn-suave" data-ver-treinos>Escolher um</button>' : '<button type="button" class="btn btn-suave" data-modelos>📋 Modelos</button>'}<button type="button" class="btn btn-primario" data-livre>⚡ Treino livre</button></div></div>`
    }

    <h3 class="grupo-titulo">O que rolou</h3>
    ${recentes.length ? `<div class="lista">${recentes.map((f) => cartaoFeito(f, ctx)).join('')}</div>` : `<p class="texto-2 centro pequeno">Quando um de vocês treinar, aparece aqui pro outro mandar força 💪</p>`}`;
}

function abrirMeta(ctx) {
  const atual = metaDe(ctx.eu.slug);
  abrirSheet({
    titulo: 'Minha meta da semana',
    classe: 'sheet-pequeno',
    html: `<p class="texto-2 pequeno">Quantos dias por semana você quer treinar? Ninguém precisa ser atleta: constância vale mais 💛</p>
      <div class="tr-meta-opcoes">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" class="${n === atual ? 'ativo' : ''}" data-n="${n}">${n}</button>`).join('')}</div>`,
    aoAbrir: (sheet, fechar) => {
      sheet.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-n]');
        if (!b) return;
        vibrar(8);
        await db.salvarDadosCasal({ treino_meta: { ...(db.casal?.dados?.treino_meta || {}), [ctx.eu.slug]: Number(b.dataset.n) } });
        fechar();
        toast(`Meta: ${b.dataset.n}× por semana 💪`);
      });
    },
  });
}

// ---------------------------------------------------------------- cartões
function cartaoPlano(t, ctx) {
  const d = t.data;
  const dono = d.dono === 'juntos' ? '👫 Juntos' : d.dono === ctx.eu.slug ? 'Meu' : `${daSlug(d.dono) === 'da' ? 'Da' : 'Do'} ${esc(db.nome(d.dono))}`;
  const ult = db.lista('treino_feito').find((f) => f.data.treino_id === t.id);
  const dias = (d.dias || []).slice().sort();
  return `<article class="card item-card tr-plano" data-plano="${t.id}" role="button" tabindex="0">
    <div class="thumb thumb-emoji tr-thumb">${esc(d.emoji || '🏋️')}</div>
    <div class="item-corpo">
      <h3 class="item-titulo">${esc(d.nome)}</h3>
      <p class="item-sub">${(d.exercicios || []).length} exercícios${dias.length ? ` · ${dias.map((x) => DIAS_N[x]).join(', ')}` : ''}</p>
      <div class="item-meta">${chip(dono)}${ult ? chip(`última: ${fmtRelativoDia(ult.data.dia)}`) : ''}</div>
    </div>
    ${d.dono === ctx.eu.slug || d.dono === 'juntos' ? `<button type="button" class="tr-play" data-comecar="${t.id}" aria-label="Começar">▶</button>` : ''}
  </article>`;
}

function fmtRelativoDia(dia) {
  const n = diasEntre(dataLocal(dia), new Date());
  return n === 0 ? 'hoje' : n === 1 ? 'ontem' : n < 7 ? `há ${n} dias` : fmtData(dia, { curto: true, ano: false });
}

function cartaoFeito(f, ctx) {
  const d = f.data;
  const autor = db.slugDe(f);
  const meu = autor === ctx.eu.slug;
  const s = SENSACOES.find((x) => x.v === d.sensacao);
  const forcas = Object.keys(d.forca || {}).filter((k) => d.forca[k]);
  const dei = Boolean(d.forca?.[ctx.eu.slug]);
  return `<article class="card item-card tr-feito" data-feito="${f.id}" role="button" tabindex="0">
    <div class="tr-feito-av">${avatar(autor, 'sm')}${d.juntos ? `<span class="tr-feito-av2">${avatar(autor === 'gabriel' ? 'amanda' : 'gabriel', 'sm')}</span>` : ''}</div>
    <div class="item-corpo">
      <h3 class="item-titulo">${esc(d.emoji || '💪')} ${esc(d.nome)}</h3>
      <p class="item-sub">${d.juntos ? 'Juntos' : meu ? 'Você' : esc(db.nome(autor))} · ${fmtRelativoDia(d.dia)} · ${fmtDur(d.duracao_min || 0)}${s ? ` · ${s.e}` : ''}</p>
      ${forcas.length ? `<div class="item-meta">${chip(`💪 ${forcas.map((k) => (k === ctx.eu.slug ? 'você' : esc(db.nome(k)))).join(' e ')} mandou força`, 'chip-ok')}</div>` : ''}
    </div>
    ${!meu && !d.juntos ? `<button type="button" class="tr-forca ${dei ? 'ativo' : ''}" data-forca="${f.id}" aria-label="Mandar força">💪</button>` : ''}
  </article>`;
}

async function mandarForca(id, botao, ctx) {
  const it = db.item(id);
  if (!it) return;
  const ja = Boolean(it.data.forca?.[ctx.eu.slug]);
  vibrar(ja ? 6 : 18);
  await comCarregando(botao, async () => {
    await db.atualizar(id, { forca: { ...(it.data.forca || {}), [ctx.eu.slug]: !ja } });
    if (!ja) {
      celebrar(['💪', '🔥', '💛']);
      toast(`Força mandada pra ${db.nome(db.slugDe(it))} 💪`);
    }
  });
}

// ---------------------------------------------------------------- aba Treinos
function abaTreinos(ctx) {
  const p = ctx.parceiro;
  const todos = db.lista('treino');
  const filtros = [
    ['meus', 'Meus', todos.filter((t) => t.data.dono === ctx.eu.slug)],
    ['juntos', 'Juntos', todos.filter((t) => t.data.dono === 'juntos')],
    ['dele', `${daSlug(p.slug) === 'da' ? 'Da' : 'Do'} ${p.nome}`, todos.filter((t) => t.data.dono === p.slug)],
  ];
  const lista = filtros.find((f) => f[0] === estado.filtroTreinos)?.[2] || [];
  return `
    <div class="tr-criar">
      <button type="button" class="card tr-criar-btn" data-montar><span>🛠️</span><strong>Montar treino</strong><small>Do zero, do seu jeito</small></button>
      <button type="button" class="card tr-criar-btn" data-modelos><span>📋</span><strong>Modelos prontos</strong><small>${MODELOS.length} pra começar</small></button>
    </div>
    <div class="chips-filtro">${filtros.map(([k, l, xs]) => `<button type="button" class="chip-filtro ${estado.filtroTreinos === k ? 'ativo' : ''}" data-filtro-treinos="${k}">${esc(l)} <span class="contagem">${xs.length}</span></button>`).join('')}</div>
    ${lista.length ? `<div class="lista">${lista.map((t) => cartaoPlano(t, ctx)).join('')}</div>` : `<p class="sem-resultado">${estado.filtroTreinos === 'dele' ? `${esc(p.nome)} ainda não montou treino` : 'Nenhum treino aqui ainda'}</p>`}`;
}

function abrirPlano(t, ctx) {
  if (!t) return;
  const d = t.data;
  const podeEditar = d.dono === ctx.eu.slug || d.dono === 'juntos';
  abrirSheet({
    titulo: `${esc(d.emoji || '🏋️')} ${esc(d.nome)}`,
    classe: 'sheet-plano',
    html: `${d.nota ? `<p class="texto-2 pequeno">${esc(d.nota)}</p>` : ''}
      <ol class="tr-plano-lista">${(d.exercicios || [])
        .map((e) => {
          const g = GRUPOS[e.g];
          const ult = ultimaVez(e.id, ctx.eu.slug);
          return `<li><span class="tr-ex-e">${g?.e || '•'}</span><span><strong>${esc(e.nome)}</strong><small>${descreverPlanoEx(e)}${ult ? ` · última: ${resumoSeries(ult.series, ult.t)}` : ''}</small>${e.obs ? `<small class="tr-obs">📝 ${esc(e.obs)}</small>` : ''}</span></li>`;
        })
        .join('')}</ol>
      ${podeEditar ? `<button type="button" class="btn btn-primario btn-bloco" data-comecar-p>▶ Começar agora</button>` : ''}
      <div class="botoes-linha tr-plano-acoes">
        ${podeEditar ? `<button type="button" class="btn btn-suave" data-editar>${icone('editar', 16)} Editar</button>` : ''}
        <button type="button" class="btn btn-suave" data-copiar>📄 ${podeEditar ? 'Duplicar' : 'Copiar pra mim'}</button>
      </div>`,
    aoAbrir: (sheet, fechar) => {
      sheet.addEventListener('click', (e) => {
        if (e.target.closest('[data-comecar-p]')) {
          fechar();
          return setTimeout(() => comecar(t, ctx), 250);
        }
        if (e.target.closest('[data-editar]')) {
          fechar();
          return setTimeout(() => montarTreino(ctx, t), 250);
        }
        if (e.target.closest('[data-copiar]')) {
          fechar();
          const base = structuredClone(d);
          return setTimeout(() => montarTreino(ctx, null, { ...base, nome: podeEditar ? `${d.nome} (cópia)` : d.nome, dono: ctx.eu.slug }), 250);
        }
      });
    },
  });
}

function descreverPlanoEx(e) {
  if (e.t === 'min') return `${e.reps || '?'} min`;
  if (e.t === 'seg') return `${e.series} × ${e.reps || '?'}s${e.descanso ? ` · descanso ${e.descanso}s` : ''}`;
  return `${e.series} × ${esc(e.reps || '?')}${num(e.carga) ? ` · ${fmtKg(num(e.carga))}` : ''}${e.descanso ? ` · descanso ${e.descanso}s` : ''}`;
}

// ---------------------------------------------------------------- modelos prontos
function abrirModelos(ctx) {
  abrirSheet({
    titulo: '📋 Modelos prontos',
    classe: 'sheet-modelos',
    html: `<p class="texto-2 pequeno">Escolha um pra começar. Depois dá pra mudar tudo: exercícios, séries, carga e dias.</p>
      <div class="lista">${MODELOS.map(
        (m, i) => `<button type="button" class="card item-card tr-modelo" data-modelo="${i}">
          <div class="thumb thumb-emoji tr-thumb">${m.emoji}</div>
          <div class="item-corpo"><h3 class="item-titulo">${esc(m.nome)}</h3><p class="item-sub tr-modelo-desc">${esc(m.desc)}</p><div class="item-meta">${chip(`${m.ex.length} exercícios`)}${chip(EQUIPAMENTOS[m.onde] || m.onde)}</div></div>
        </button>`
      ).join('')}</div>`,
    aoAbrir: (sheet, fechar) => {
      sheet.addEventListener('click', (e) => {
        const b = e.target.closest('[data-modelo]');
        if (!b) return;
        const m = MODELOS[Number(b.dataset.modelo)];
        fechar();
        const exercicios = m.ex.map((x) => {
          const e = exercicio(x.id);
          return { id: e.id, nome: e.n, g: e.g, t: e.t, series: x.series, reps: x.reps, carga: '', descanso: x.descanso, obs: '' };
        });
        setTimeout(() => montarTreino(ctx, null, { nome: m.nome, emoji: m.emoji, dono: m.emoji === '👫' ? 'juntos' : ctx.eu.slug, dias: [], exercicios }), 250);
      });
    },
  });
}

// ---------------------------------------------------------------- montar / editar treino
export function montarTreino(ctx, it = null, base = null) {
  const d = structuredClone(it?.data || base || { nome: '', emoji: '🏋️', dono: ctx.eu.slug, dias: [], exercicios: [], nota: '' });
  d.exercicios ||= [];
  d.dias ||= [];
  const dono = (k) => (k === 'juntos' ? '👫 Juntos' : 'Só meu');

  abrirSheet({
    titulo: it ? 'Editar treino' : 'Montar treino',
    classe: 'sheet-montar',
    html: `<div class="form">
      <label class="campo"><span class="campo-rotulo">Nome do treino</span><input type="text" data-nome maxlength="60" placeholder="Ex.: Treino A · Pernas" value="${esc(d.nome)}" autocapitalize="sentences"></label>
      <div class="campo"><span class="campo-rotulo">Ícone</span><div class="tr-emojis" data-emojis>${EMOJIS.map((e) => `<button type="button" class="${e === d.emoji ? 'ativo' : ''}" data-emoji="${e}">${e}</button>`).join('')}</div></div>
      <div class="campo"><span class="campo-rotulo">De quem</span><div class="opcoes" data-donos>${[ctx.eu.slug, 'juntos'].map((k) => `<button type="button" class="opcao ${d.dono === k ? 'ativa' : ''}" data-dono="${k}"><span>${dono(k)}</span></button>`).join('')}</div></div>
      <div class="campo"><span class="campo-rotulo">Dias da semana<small>opcional: aparece em "Pra hoje"</small></span><div class="tr-dias-escolha" data-dias>${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button type="button" class="${d.dias.includes(i) ? 'ativo' : ''}" data-dia="${i}">${DIAS_N[i]}</button>`).join('')}</div></div>
      <div class="campo"><span class="campo-rotulo">Exercícios</span><ul class="tr-montar-lista" data-lista data-sem-arraste></ul>
        <button type="button" class="btn btn-suave btn-bloco" data-add-ex>${icone('add', 18)} Adicionar exercício</button></div>
      <label class="campo"><span class="campo-rotulo">Observação<small>opcional</small></span><textarea rows="2" data-nota maxlength="300" placeholder="Ex.: aquecer 5 min na esteira antes">${esc(d.nota || '')}</textarea></label>
      <div class="form-acoes">
        <button type="button" class="btn btn-primario btn-bloco" data-salvar>${it ? 'Salvar' : 'Criar treino'}</button>
        ${it ? `<button type="button" class="btn btn-texto-perigo btn-bloco" data-excluir>${icone('lixo', 18)} Excluir treino</button>` : ''}
      </div>
    </div>`,
    aoAbrir: (sheet, fechar) => {
      const ul = sheet.querySelector('[data-lista]');
      const desenhar = () => {
        ul.innerHTML = d.exercicios.length
          ? d.exercicios
              .map(
                (e, i) => `<li class="tr-montar-linha" data-i="${i}">
                  <button type="button" class="tr-montar-info" data-editar-ex><span class="tr-ex-e">${GRUPOS[e.g]?.e || '•'}</span><span><strong>${esc(e.nome)}</strong><small>${descreverPlanoEx(e)}</small></span></button>
                  <button type="button" class="ei-btn" data-subir ${i === 0 ? 'disabled' : ''} aria-label="Subir">${icone('cima', 16)}</button>
                  <button type="button" class="ei-btn" data-descer ${i === d.exercicios.length - 1 ? 'disabled' : ''} aria-label="Descer">${icone('baixo', 16)}</button>
                  <button type="button" class="ei-btn tr-tirar" data-tirar aria-label="Tirar">${icone('fechar', 15)}</button>
                </li>`
              )
              .join('')
          : '<li class="tr-montar-vazio">Nenhum exercício ainda</li>';
      };
      desenhar();

      sheet.addEventListener('click', (e) => {
        const em = e.target.closest('[data-emoji]');
        if (em) {
          d.emoji = em.dataset.emoji;
          sheet.querySelectorAll('[data-emoji]').forEach((b) => b.classList.toggle('ativo', b === em));
          return vibrar(5);
        }
        const dn = e.target.closest('[data-dono]');
        if (dn) {
          d.dono = dn.dataset.dono;
          sheet.querySelectorAll('[data-dono]').forEach((b) => b.classList.toggle('ativa', b === dn));
          return vibrar(5);
        }
        const dia = e.target.closest('[data-dia]');
        if (dia) {
          const n = Number(dia.dataset.dia);
          d.dias = d.dias.includes(n) ? d.dias.filter((x) => x !== n) : [...d.dias, n];
          dia.classList.toggle('ativo');
          return vibrar(5);
        }
        if (e.target.closest('[data-add-ex]'))
          return escolherExercicios((novos) => {
            d.exercicios.push(...novos.map((x) => ({ id: x.id, nome: x.n, g: x.g, t: x.t, ...padraoDe(x), carga: '', obs: '' })));
            desenhar();
          });
        const li = e.target.closest('[data-i]');
        if (li) {
          const i = Number(li.dataset.i);
          if (e.target.closest('[data-subir]') && i > 0) [d.exercicios[i - 1], d.exercicios[i]] = [d.exercicios[i], d.exercicios[i - 1]];
          else if (e.target.closest('[data-descer]') && i < d.exercicios.length - 1) [d.exercicios[i + 1], d.exercicios[i]] = [d.exercicios[i], d.exercicios[i + 1]];
          else if (e.target.closest('[data-tirar]')) d.exercicios.splice(i, 1);
          else if (e.target.closest('[data-editar-ex]')) return editarExercicioPlano(d.exercicios[i], desenhar);
          else return;
          vibrar(6);
          return desenhar();
        }
        const salvar = e.target.closest('[data-salvar]');
        if (salvar) {
          d.nome = sheet.querySelector('[data-nome]').value.trim();
          d.nota = sheet.querySelector('[data-nota]').value.trim();
          if (!d.nome) return toast('Dá um nome pro treino 😉', 'erro');
          if (!d.exercicios.length) return toast('Coloca pelo menos um exercício', 'erro');
          return comCarregando(salvar, async () => {
            if (it) await db.atualizar(it.id, d);
            else await db.adicionar('treino', d);
            fechar();
            celebrar(['💪', '🔥', '✨']);
            toast(it ? 'Treino salvo 💪' : 'Treino criado! Bora? 💪');
            estado.aba = 'treinos';
            estado.filtroTreinos = d.dono === 'juntos' ? 'juntos' : 'meus';
          });
        }
        if (e.target.closest('[data-excluir]'))
          return confirmar('O histórico dos treinos já feitos continua guardado.', { titulo: 'Excluir este treino?', ok: 'Excluir', perigo: true }).then(async (ok) => {
            if (!ok) return;
            await db.remover(it.id);
            fechar();
            toast('Treino excluído');
          });
      });
    },
  });
}

function editarExercicioPlano(e, depois) {
  const tipo = e.t || 'reps';
  abrirSheet({
    titulo: esc(e.nome),
    classe: 'sheet-ex-plano',
    html: `<div class="form">
      ${tipo === 'min' ? '' : `<div class="campo"><span class="campo-rotulo">Séries</span><div class="tr-passo" data-passo><button type="button" data-menos>−</button><strong data-series>${e.series}</strong><button type="button" data-mais>+</button></div></div>`}
      <label class="campo"><span class="campo-rotulo">${tipo === 'min' ? 'Minutos' : tipo === 'seg' ? 'Segundos por série' : 'Repetições'}<small>${tipo === 'reps' ? 'ex.: 12 ou 10-12' : ''}</small></span><input type="text" data-reps inputmode="${tipo === 'reps' ? 'text' : 'numeric'}" maxlength="10" value="${esc(e.reps || '')}"></label>
      ${tipo === 'reps' ? `<label class="campo"><span class="campo-rotulo">Carga (kg)<small>opcional</small></span><input type="text" data-carga inputmode="decimal" maxlength="6" value="${esc(e.carga ?? '')}" placeholder="0"></label>` : ''}
      ${tipo === 'min' ? '' : `<div class="campo"><span class="campo-rotulo">Descanso entre séries</span><div class="opcoes opcoes-grade" data-descansos>${DESCANSOS.map((s) => `<button type="button" class="opcao ${Number(e.descanso) === s ? 'ativa' : ''}" data-s="${s}"><span>${fmtDescanso(s)}</span></button>`).join('')}</div></div>`}
      <label class="campo"><span class="campo-rotulo">Anotação<small>opcional</small></span><input type="text" data-obs maxlength="120" value="${esc(e.obs || '')}" placeholder="Ex.: banco na posição 4"></label>
      <button type="button" class="btn btn-primario btn-bloco" data-ok>Pronto</button>
    </div>`,
    aoAbrir: (sheet, fechar) => {
      sheet.addEventListener('click', (ev) => {
        const s = sheet.querySelector('[data-series]');
        if (ev.target.closest('[data-menos]')) return (s.textContent = Math.max(1, Number(s.textContent) - 1)), vibrar(5);
        if (ev.target.closest('[data-mais]')) return (s.textContent = Math.min(12, Number(s.textContent) + 1)), vibrar(5);
        const ds = ev.target.closest('[data-s]');
        if (ds) {
          sheet.querySelectorAll('[data-s]').forEach((b) => b.classList.toggle('ativa', b === ds));
          return vibrar(5);
        }
        if (ev.target.closest('[data-ok]')) {
          if (s) e.series = Number(s.textContent);
          e.reps = sheet.querySelector('[data-reps]').value.trim();
          const c = sheet.querySelector('[data-carga]');
          if (c) e.carga = c.value.trim().replace('.', ',');
          const at = sheet.querySelector('[data-s].ativa');
          if (at) e.descanso = Number(at.dataset.s);
          e.obs = sheet.querySelector('[data-obs]').value.trim();
          fechar();
          depois();
        }
      });
    },
  });
}

// ---------------------------------------------------------------- escolher exercícios (biblioteca)
function escolherExercicios(aoEscolher) {
  const marcados = new Map();
  let grupo = 'todos';
  let busca = '';
  abrirSheet({
    titulo: 'Escolher exercícios',
    classe: 'sheet-escolher-ex',
    html: `<label class="busca">${icone('busca', 18)}<input type="search" data-busca placeholder="Procurar exercício" autocomplete="off"></label>
      <div class="chips-filtro" data-grupos>${[['todos', 'Todos', '✨'], ...Object.entries(GRUPOS).map(([k, g]) => [k, g.n, g.e])].map(([k, l, e]) => `<button type="button" class="chip-filtro ${k === grupo ? 'ativo' : ''}" data-g="${k}">${e} ${l}</button>`).join('')}</div>
      <div class="tr-escolha-lista" data-lista></div>
      <div class="tr-escolha-pe"><button type="button" class="btn btn-primario btn-bloco" data-confirmar disabled>Escolha os exercícios</button></div>`,
    aoAbrir: (sheet, fechar) => {
      const lista = sheet.querySelector('[data-lista]');
      const btn = sheet.querySelector('[data-confirmar]');
      const desenhar = () => {
        const q = normalizar(busca);
        const xs = EXERCICIOS.filter((x) => (grupo === 'todos' || x.g === grupo) && (!q || normalizar(x.n).includes(q)));
        lista.innerHTML =
          xs.map((x) => `<button type="button" class="tr-escolha ${marcados.has(x.id) ? 'marcado' : ''}" data-id="${x.id}"><span class="tr-ex-e">${GRUPOS[x.g].e}</span><span><strong>${esc(x.n)}</strong><small>${GRUPOS[x.g].n} · ${EQUIPAMENTOS[x.eq]}</small></span><i>${icone('check', 15)}</i></button>`).join('') +
          (busca.trim().length > 2 ? `<button type="button" class="tr-escolha tr-escolha-novo" data-criar><span class="tr-ex-e">➕</span><span><strong>Criar "${esc(busca.trim())}"</strong><small>Exercício que não está na lista</small></span></button>` : '') +
          (!xs.length && busca.trim().length <= 2 ? '<p class="sem-resultado">Nada com esse nome</p>' : '');
        btn.disabled = !marcados.size;
        btn.textContent = marcados.size ? `Adicionar ${marcados.size} ${marcados.size === 1 ? 'exercício' : 'exercícios'}` : 'Escolha os exercícios';
      };
      desenhar();
      sheet.querySelector('[data-busca]').addEventListener('input', (e) => {
        busca = e.target.value;
        desenhar();
      });
      sheet.addEventListener('click', (e) => {
        const g = e.target.closest('[data-g]');
        if (g) {
          grupo = g.dataset.g;
          sheet.querySelectorAll('[data-g]').forEach((b) => b.classList.toggle('ativo', b === g));
          return desenhar();
        }
        const it = e.target.closest('[data-id]');
        if (it) {
          const x = EXERCICIOS.find((y) => y.id === it.dataset.id);
          if (marcados.has(x.id)) marcados.delete(x.id);
          else marcados.set(x.id, x);
          vibrar(5);
          return desenhar();
        }
        if (e.target.closest('[data-criar]')) {
          const nome = busca.trim().slice(0, 60);
          const x = { id: `meu-${normalizar(nome).replace(/[^a-z0-9]+/g, '-')}`, n: nome, g: grupo === 'todos' ? 'outro' : grupo, eq: 'academia', t: grupo === 'cardio' ? 'min' : 'reps' };
          marcados.set(x.id, x);
          busca = '';
          sheet.querySelector('[data-busca]').value = '';
          toast(`"${nome}" escolhido`);
          return desenhar();
        }
        if (e.target.closest('[data-confirmar]') && marcados.size) {
          fechar();
          aoEscolher([...marcados.values()]);
        }
      });
    },
  });
}

// ---------------------------------------------------------------- treinando agora
function bip(vezes = 2) {
  try {
    const a = (bip.ctx ||= new (window.AudioContext || window.webkitAudioContext)());
    a.resume?.();
    for (let i = 0; i < vezes; i++) {
      const t = a.currentTime + i * 0.28;
      const o = a.createOscillator();
      const g = a.createGain();
      o.frequency.value = i === vezes - 1 ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(a.destination);
      o.start(t);
      o.stop(t + 0.25);
    }
  } catch {}
}

/** O iPhone só deixa tocar som depois de um toque: o ✓ libera o bipe do fim do descanso. */
function liberarSom() {
  try {
    bip.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    bip.ctx.resume?.();
  } catch {}
}

function fmtDescanso(s) {
  if (!s) return 'Sem';
  if (s < 60) return `${s}s`;
  return s % 60 ? `${Math.floor(s / 60)}min${s % 60}` : `${s / 60} min`;
}

function abrirSessao(ctx) {
  let s = sessaoAtual();
  if (!s) return;
  let timer = null;
  let contagem = null; // { tipo: 'descanso' | 'serie', fim, total, ei, si }

  const salvar = () => guardarSessao(s);

  const serieHTML = (e, ei, x, si) => {
    const t = e.t || 'reps';
    const campo1 = `<input type="text" inputmode="${t === 'reps' ? 'numeric' : 'numeric'}" data-campo="reps" value="${esc(x.reps ?? '')}" placeholder="${t === 'min' ? 'min' : t === 'seg' ? 'seg' : 'reps'}" maxlength="4">`;
    const campo2 = t === 'seg' ? `<button type="button" class="tr-cron" data-cron aria-label="Cronometrar">▶</button>` : `<input type="text" inputmode="decimal" data-campo="carga" value="${esc(x.carga ?? '')}" placeholder="${t === 'min' ? 'km' : 'kg'}" maxlength="6">`;
    return `<div class="tr-serie ${x.ok ? 'ok' : ''}" data-ei="${ei}" data-si="${si}">
      <span class="tr-serie-n">${si + 1}</span>${campo1}${campo2}
      <button type="button" class="tr-ok" data-ok aria-label="Feita">${icone('check', 18)}</button>
    </div>`;
  };

  const exHTML = (e, ei) => {
    const g = GRUPOS[e.g];
    const info = exercicio(e.id);
    const ult = ultimaVez(e.id, ctx.eu.slug);
    const t = e.t || 'reps';
    const feitas = e.series.filter((x) => x.ok).length;
    return `<section class="tr-run-ex ${feitas === e.series.length && feitas ? 'completo' : ''}" data-ex="${ei}">
      <header><span class="tr-ex-e">${g?.e || '•'}</span><span class="tr-run-nome"><strong>${esc(e.nome)}</strong><small>${e.meta ? `Meta: ${esc(e.meta)}${t === 'seg' ? 's' : t === 'min' ? ' min' : ''} · ` : ''}${ult ? `Última: ${resumoSeries(ult.series, ult.t)}` : 'Primeira vez 🎉'}</small></span>
        <button type="button" class="ei-btn" data-menu-ex aria-label="Opções">⋯</button></header>
      ${info?.dica || e.obs ? `<p class="tr-run-dica">${e.obs ? `📝 ${esc(e.obs)}` : ''}${e.obs && info?.dica ? '<br>' : ''}${info?.dica ? esc(info.dica) : ''}</p>` : ''}
      <div class="tr-serie tr-serie-cab"><span>#</span><span>${t === 'min' ? 'Min' : t === 'seg' ? 'Seg' : 'Reps'}</span><span>${t === 'min' ? 'Km' : t === 'seg' ? '' : 'Kg'}</span><span></span></div>
      ${e.series.map((x, si) => serieHTML(e, ei, x, si)).join('')}
      <button type="button" class="btn-link tr-add-serie" data-add-serie>${icone('add', 15)} Série</button>
    </section>`;
  };

  const { sheet, fechar } = abrirSheet({
    titulo: null,
    classe: 'sheet-sessao',
    html: `<header class="tr-run-topo">
        <div><span class="tr-run-emoji">${esc(s.emoji)}</span><strong>${esc(s.nome)}</strong></div>
        <span class="tr-relogio" data-relogio>0:00</span>
        <button type="button" class="btn btn-primario btn-pequeno" data-finalizar>Finalizar</button>
        <button type="button" class="btn-icone btn-mini" data-minimizar aria-label="Minimizar">${icone('baixo', 18)}</button>
      </header>
      <div class="tr-run-progresso"><i data-progresso></i></div>
      <div data-exs></div>
      <button type="button" class="btn btn-suave btn-bloco" data-add-ex>${icone('add', 18)} Adicionar exercício</button>
      <button type="button" class="btn btn-texto-perigo btn-bloco" data-descartar>Descartar treino</button>
      <div class="tr-contagem" data-contagem hidden>
        <div class="tr-contagem-barra"><i data-cbarra></i></div>
        <span class="tr-contagem-rot" data-crot>Descanso</span>
        <strong data-ctempo>0:00</strong>
        <button type="button" data-cmenos>−15</button><button type="button" data-cmais>+15</button><button type="button" data-cpular>Pular</button>
      </div>`,
    aoFechar: () => {
      clearInterval(timer);
      document.dispatchEvent(new Event('pp-treino')); // a tela mostra "em andamento" (ou some, se finalizou)
    },
  });

  const exs = sheet.querySelector('[data-exs]');
  const desenhar = () => {
    exs.innerHTML = s.exercicios.length ? s.exercicios.map(exHTML).join('') : '<p class="texto-2 centro pequeno tr-run-vazio">Treino livre: adicione os exercícios conforme for fazendo 💪</p>';
    progresso();
  };
  const progresso = () => {
    const total = s.exercicios.reduce((n, e) => n + e.series.length, 0);
    const ok = s.exercicios.reduce((n, e) => n + e.series.filter((x) => x.ok).length, 0);
    sheet.querySelector('[data-progresso]').style.width = `${total ? (ok / total) * 100 : 0}%`;
  };

  const tique = () => {
    sheet.querySelector('[data-relogio]').textContent = fmtSeg(Math.floor((Date.now() - s.inicio) / 1000));
    if (!contagem) return;
    const resta = Math.ceil((contagem.fim - Date.now()) / 1000);
    sheet.querySelector('[data-ctempo]').textContent = fmtSeg(Math.max(0, resta));
    sheet.querySelector('[data-cbarra]').style.width = `${Math.max(0, Math.min(100, (resta / contagem.total) * 100))}%`;
    if (resta <= 0) terminarContagem();
  };

  const iniciarContagem = (tipo, segundos, ei, si) => {
    if (!segundos) return pararContagem();
    contagem = { tipo, fim: Date.now() + segundos * 1000, total: segundos, ei, si };
    const caixa = sheet.querySelector('[data-contagem]');
    caixa.hidden = false;
    caixa.classList.toggle('serie', tipo === 'serie');
    sheet.querySelector('[data-crot]').textContent = tipo === 'serie' ? 'Valendo!' : 'Descanso';
    tique();
  };
  const pararContagem = () => {
    contagem = null;
    sheet.querySelector('[data-contagem]').hidden = true;
  };
  const terminarContagem = () => {
    const c = contagem;
    pararContagem();
    bip(c.tipo === 'serie' ? 3 : 2);
    vibrar([180, 80, 180]);
    if (c.tipo === 'serie') {
      marcar(c.ei, c.si, true);
      toast('Boa! Série feita 💪');
    } else toast('Bora pra próxima série! 💪');
  };

  const marcar = (ei, si, ok) => {
    const e = s.exercicios[ei];
    const x = e.series[si];
    x.ok = ok;
    salvar();
    const linha = exs.querySelector(`.tr-serie[data-ei="${ei}"][data-si="${si}"]`);
    linha?.classList.toggle('ok', ok);
    exs.querySelector(`[data-ex="${ei}"]`)?.classList.toggle('completo', e.series.every((y) => y.ok));
    progresso();
    if (ok) {
      vibrar(15);
      const ultimaDoTreino = s.exercicios.every((y) => y.series.every((z) => z.ok));
      if (ultimaDoTreino) {
        pararContagem();
        celebrar(['💪', '🔥', '✨']);
        toast('Tudo feito! Toque em Finalizar 🎉');
      } else iniciarContagem('descanso', Number(e.descanso) || 0, ei, si);
    }
  };

  sheet.addEventListener('input', (e) => {
    const inp = e.target.closest('[data-campo]');
    if (!inp) return;
    const l = inp.closest('.tr-serie');
    const x = s.exercicios[Number(l.dataset.ei)].series[Number(l.dataset.si)];
    x[inp.dataset.campo] = inp.value.trim();
    salvar();
  });

  sheet.addEventListener('click', (e) => {
    const l = e.target.closest('.tr-serie[data-ei]');
    if (e.target.closest('[data-ok]') && l) {
      liberarSom();
      const ei = Number(l.dataset.ei);
      const si = Number(l.dataset.si);
      return marcar(ei, si, !s.exercicios[ei].series[si].ok);
    }
    if (e.target.closest('[data-cron]') && l) {
      liberarSom();
      const ei = Number(l.dataset.ei);
      const si = Number(l.dataset.si);
      return iniciarContagem('serie', num(s.exercicios[ei].series[si].reps) || 30, ei, si);
    }
    const sec = e.target.closest('[data-ex]');
    if (e.target.closest('[data-add-serie]') && sec) {
      const ex = s.exercicios[Number(sec.dataset.ex)];
      const ult = ex.series.at(-1) || { reps: '', carga: '' };
      ex.series.push({ reps: ult.reps, carga: ult.carga, ok: false });
      salvar();
      vibrar(5);
      return desenhar();
    }
    if (e.target.closest('[data-menu-ex]') && sec) {
      const ei = Number(sec.dataset.ex);
      return confirmar(`Tirar "${s.exercicios[ei].nome}" deste treino de hoje?`, { titulo: 'Tirar exercício', ok: 'Tirar', perigo: true }).then((ok) => {
        if (!ok) return;
        s.exercicios.splice(ei, 1);
        salvar();
        desenhar();
      });
    }
    if (e.target.closest('[data-cmenos]') && contagem) {
      contagem.fim -= 15000;
      return tique();
    }
    if (e.target.closest('[data-cmais]') && contagem) {
      contagem.fim += 15000;
      contagem.total += 15;
      return tique();
    }
    if (e.target.closest('[data-cpular]')) {
      if (contagem?.tipo === 'serie') marcar(contagem.ei, contagem.si, true);
      return pararContagem();
    }
    if (e.target.closest('[data-add-ex]'))
      return escolherExercicios((novos) => {
        for (const x of novos) s.exercicios.push(exercicioDaSessao({ id: x.id, nome: x.n, g: x.g, t: x.t, ...padraoDe(x) }, ctx));
        salvar();
        desenhar();
        setTimeout(() => exs.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
      });
    if (e.target.closest('[data-minimizar]')) {
      fechar();
      return toast('O treino continua rolando. Volta por "em andamento" 💪');
    }
    if (e.target.closest('[data-descartar]'))
      return confirmar('O que você fez hoje não vai ficar salvo.', { titulo: 'Descartar treino?', ok: 'Descartar', perigo: true }).then((ok) => {
        if (!ok) return;
        apagarSessao();
        fechar();
        toast('Treino descartado');
        document.dispatchEvent(new Event('pp-treino'));
      });
    if (e.target.closest('[data-finalizar]')) {
      const { series } = volumeDe(s.exercicios);
      if (!series) return toast('Marque pelo menos uma série feita (o ✓) antes de finalizar 😉', 'erro');
      fechar();
      setTimeout(() => finalizar(s, ctx), 250);
    }
  });

  desenhar();
  timer = setInterval(tique, 500);
  tique();
}

function finalizar(s, ctx) {
  const duracao = Math.max(1, Math.round((Date.now() - s.inicio) / 60000));
  const { volume, series } = volumeDe(s.exercicios);
  let sensacao = 4;
  abrirSheet({
    titulo: 'Treino concluído! 🎉',
    classe: 'sheet-finalizar',
    html: `<div class="vs-placar tr-placar">
        <div><strong>${fmtDur(duracao)}</strong><small>de treino</small></div>
        <div><strong>${series}</strong><small>séries feitas</small></div>
        <div><strong>${volume ? `${volume.toLocaleString('pt-BR')}` : '—'}</strong><small>${volume ? 'kg levantados' : 'peso do corpo'}</small></div>
      </div>
      <div class="form">
        <label class="campo"><span class="campo-rotulo">Duração (minutos)</span><input type="text" inputmode="numeric" data-duracao value="${duracao}" maxlength="3"></label>
        <div class="campo"><span class="campo-rotulo">Como foi?</span><div class="tr-sensacoes">${SENSACOES.map((x) => `<button type="button" class="${x.v === sensacao ? 'ativo' : ''}" data-sens="${x.v}"><span>${x.e}</span><small>${x.l}</small></button>`).join('')}</div></div>
        <label class="campo campo-linha"><span>Treinamos juntos 👫<small>conta pros dois: só um precisa salvar</small></span><input type="checkbox" class="switch" data-juntos ${s.juntos ? 'checked' : ''}></label>
        <label class="campo"><span class="campo-rotulo">Anotação<small>opcional</small></span><textarea rows="2" data-nota maxlength="300" placeholder="Ex.: aumentei a carga no agachamento!"></textarea></label>
        <button type="button" class="btn btn-primario btn-bloco" data-salvar>Salvar treino</button>
        <button type="button" class="btn btn-link" data-voltar-treino>Voltar pro treino</button>
      </div>`,
    aoAbrir: (sheet, fechar) => {
      sheet.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sens]');
        if (b) {
          sensacao = Number(b.dataset.sens);
          sheet.querySelectorAll('[data-sens]').forEach((x) => x.classList.toggle('ativo', x === b));
          return vibrar(6);
        }
        if (e.target.closest('[data-voltar-treino]')) {
          fechar();
          return setTimeout(() => abrirSessao(ctx), 250);
        }
        const salvar = e.target.closest('[data-salvar]');
        if (!salvar) return;
        comCarregando(salvar, async () => {
          const exercicios = s.exercicios
            .map((e) => ({ id: e.id, nome: e.nome, g: e.g, t: e.t, series: e.series.filter((x) => x.ok).map((x) => ({ reps: x.reps, carga: x.carga, ok: true })) }))
            .filter((e) => e.series.length);
          const juntos = sheet.querySelector('[data-juntos]').checked;
          await db.adicionar('treino_feito', {
            treino_id: s.treino_id,
            nome: s.nome,
            emoji: s.emoji,
            dia: hojeISO(new Date(s.inicio)),
            inicio: new Date(s.inicio).toISOString(),
            duracao_min: Math.max(1, Math.min(600, Math.round(num(sheet.querySelector('[data-duracao]').value) || duracao))),
            juntos,
            exercicios,
            sensacao,
            nota: sheet.querySelector('[data-nota]').value.trim(),
            volume,
          });
          // O plano guarda a última carga usada: da próxima vez já vem preenchida
          const plano = s.treino_id && db.item(s.treino_id);
          if (plano) {
            const novos = (plano.data.exercicios || []).map((pe) => {
              const feito = exercicios.find((x) => x.id === pe.id);
              const cargas = feito?.series.map((x) => num(x.carga)).filter(Boolean);
              return cargas?.length ? { ...pe, carga: String(Math.max(...cargas)).replace('.', ',') } : pe;
            });
            await db.atualizar(plano.id, { exercicios: novos }, { semEvento: true }).catch(() => {});
          }
          apagarSessao();
          fechar();
          celebrar(['💪', '🔥', '🎉', '💛']);
          toast(juntos ? 'Treino a dois salvo! 👫💪' : 'Treino salvo! Orgulho 💪');
          document.dispatchEvent(new Event('pp-treino'));
        });
      });
    },
  });
}

// ---------------------------------------------------------------- aba Histórico
function abaHistorico(ctx) {
  const p = ctx.parceiro;
  const todos = db.lista('treino_feito').slice().sort((a, b) => (a.data.dia < b.data.dia ? 1 : a.data.dia > b.data.dia ? -1 : a.created_at < b.created_at ? 1 : -1));
  const filtros = [
    ['todos', 'Todos', todos],
    ['meus', 'Meus', todos.filter((f) => db.slugDe(f) === ctx.eu.slug || f.data.juntos)],
    ['dele', `${daSlug(p.slug) === 'da' ? 'Da' : 'Do'} ${p.nome}`, todos.filter((f) => db.slugDe(f) === p.slug || f.data.juntos)],
    ['juntos', 'Juntos', todos.filter((f) => f.data.juntos)],
  ];
  const lista = filtros.find((f) => f[0] === estado.filtroHist)?.[2] || todos;
  const porMes = new Map();
  for (const f of lista) {
    const k = String(f.data.dia).slice(0, 7);
    if (!porMes.has(k)) porMes.set(k, []);
    porMes.get(k).push(f);
  }
  return `<div class="chips-filtro">${filtros.map(([k, l, xs]) => `<button type="button" class="chip-filtro ${estado.filtroHist === k ? 'ativo' : ''}" data-filtro-hist="${k}">${esc(l)} <span class="contagem">${xs.length}</span></button>`).join('')}</div>
    ${
      lista.length
        ? [...porMes.entries()]
            .map(([k, xs]) => {
              const [a, m] = k.split('-').map(Number);
              const min = xs.reduce((s, f) => s + (f.data.duracao_min || 0), 0);
              return `<h3 class="grupo-titulo grupo-com-acao"><span>${MESES[m - 1]} ${a !== new Date().getFullYear() ? a : ''}</span><small class="tr-mes-resumo">${xs.length} ${xs.length === 1 ? 'treino' : 'treinos'} · ${fmtDur(min)}</small></h3>
                <div class="lista">${xs.map((f) => cartaoFeito(f, ctx)).join('')}</div>`;
            })
            .join('')
        : `<p class="sem-resultado">Nenhum treino por aqui ainda</p>`
    }`;
}

function abrirFeito(f, ctx) {
  if (!f) return;
  const d = f.data;
  const autor = db.slugDe(f);
  const meu = autor === ctx.eu.slug;
  const s = SENSACOES.find((x) => x.v === d.sensacao);
  abrirSheet({
    titulo: `${esc(d.emoji || '💪')} ${esc(d.nome)}`,
    classe: 'sheet-feito',
    html: `<p class="texto-2 pequeno">${d.juntos ? 'Juntos 👫' : meu ? 'Você' : esc(db.nome(autor))} · ${fmtData(d.dia)}${d.inicio ? ` às ${pad(new Date(d.inicio).getHours())}:${pad(new Date(d.inicio).getMinutes())}` : ''}</p>
      <div class="vs-placar tr-placar">
        <div><strong>${fmtDur(d.duracao_min || 0)}</strong><small>de treino</small></div>
        <div><strong>${volumeDe(d.exercicios).series}</strong><small>séries</small></div>
        <div><strong>${s ? s.e : '—'}</strong><small>${s ? s.l : 'sensação'}</small></div>
      </div>
      ${d.nota ? `<p class="tr-feito-nota">📝 ${esc(d.nota)}</p>` : ''}
      <ol class="tr-plano-lista">${(d.exercicios || []).map((e) => `<li><span class="tr-ex-e">${GRUPOS[e.g]?.e || '•'}</span><span><strong>${esc(e.nome)}</strong><small>${resumoSeries(e.series, e.t)}</small></span></li>`).join('')}</ol>
      ${!meu && !d.juntos ? `<button type="button" class="btn ${d.forca?.[ctx.eu.slug] ? 'btn-suave' : 'btn-primario'} btn-bloco" data-forca-s>💪 ${d.forca?.[ctx.eu.slug] ? 'Você mandou força' : `Mandar força pra ${esc(db.nome(autor))}`}</button>` : ''}
      ${meu ? `<button type="button" class="btn btn-texto-perigo btn-bloco" data-apagar>${icone('lixo', 18)} Apagar do histórico</button>` : ''}`,
    aoAbrir: (sheet, fechar) => {
      sheet.addEventListener('click', (e) => {
        const b = e.target.closest('[data-forca-s]');
        if (b) return mandarForca(f.id, b, ctx).then(() => fechar());
        if (e.target.closest('[data-apagar]'))
          return confirmar('Esse treino sai do histórico e da contagem da semana.', { titulo: 'Apagar treino?', ok: 'Apagar', perigo: true }).then(async (ok) => {
            if (!ok) return;
            await db.remover(f.id);
            fechar();
            toast('Apagado');
          });
      });
    },
  });
}

// ---------------------------------------------------------------- aba Exercícios
function listaExercicios(ctx) {
  const q = normalizar(estado.busca);
  const xs = EXERCICIOS.filter((x) => (estado.grupo === 'todos' || x.g === estado.grupo) && (!q || normalizar(x.n).includes(q)));
  if (!xs.length) return '<p class="sem-resultado">Nada com esse nome</p>';
  return xs
    .map((x) => {
      const ev = x.t === 'reps' ? evolucao(x.id, ctx.eu.slug) : [];
      const rec = ev.length ? Math.max(...ev.map((p) => p.v)) : 0;
      return `<button type="button" class="tr-escolha tr-lib" data-exercicio="${x.id}"><span class="tr-ex-e">${GRUPOS[x.g].e}</span><span><strong>${esc(x.n)}</strong><small>${GRUPOS[x.g].n} · ${EQUIPAMENTOS[x.eq]}${rec ? ` · 🏆 ${fmtKg(rec)}` : ''}</small></span>${icone('seta', 16)}</button>`;
    })
    .join('');
}

function abaExercicios(ctx) {
  return `<label class="busca">${icone('busca', 18)}<input type="search" data-busca-ex placeholder="Procurar exercício" value="${esc(estado.busca)}" autocomplete="off"></label>
    <div class="chips-filtro">${[['todos', 'Todos', '✨'], ...Object.entries(GRUPOS).map(([k, g]) => [k, g.n, g.e])].map(([k, l, e]) => `<button type="button" class="chip-filtro ${k === estado.grupo ? 'ativo' : ''}" data-grupo="${k}">${e} ${l}</button>`).join('')}</div>
    <div class="tr-escolha-lista" data-lista-ex>${listaExercicios(ctx)}</div>`;
}

function abrirExercicio(id, ctx) {
  const x = exercicio(id);
  if (!x) return;
  const pessoas = [ctx.eu.slug, ctx.parceiro.slug];
  abrirSheet({
    titulo: `${GRUPOS[x.g].e} ${esc(x.n)}`,
    classe: 'sheet-exercicio',
    html: `<p class="tr-dica-grande">${esc(x.dica)}</p>
      <div class="item-meta">${chip(GRUPOS[x.g].n)}${chip(EQUIPAMENTOS[x.eq])}</div>
      ${pessoas
        .map((s) => {
          const ult = ultimaVez(x.id, s);
          const ev = x.t === 'reps' ? evolucao(x.id, s) : [];
          const rec = ev.length ? Math.max(...ev.map((p) => p.v)) : 0;
          const quem = s === ctx.eu.slug ? 'Você' : esc(db.nome(s));
          return `<section class="card tr-ex-pessoa"><header>${avatar(s, 'sm')}<strong>${quem}</strong>${rec ? `<span class="tr-recorde">🏆 ${fmtKg(rec)}</span>` : ''}</header>
            ${ult ? `<p class="texto-2 pequeno">Última vez (${fmtRelativoDia(ult.dia)}): ${resumoSeries(ult.series, ult.t)}</p>${grafico(ev)}` : `<p class="texto-2 pequeno">${s === ctx.eu.slug ? 'Você ainda não fez' : 'Ainda não fez'} esse exercício aqui no app.</p>`}
          </section>`;
        })
        .join('')}`,
  });
}

// ---------------------------------------------------------------- para o Início
export function resumoTreinoInicio(ctx) {
  const n = diasDaSemana(ctx.eu.slug).size;
  return `Você: ${n}/${metaDe(ctx.eu.slug)} na semana`;
}
