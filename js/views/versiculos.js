// Versículos: um por semana para decorar juntos. Toda segunda-feira chega um novo.
// Cada um marca quando decorou (item "versiculo_ok" com a semana). As semanas passadas ficam no histórico.

import { db } from '../db.js';
import { esc, hojeISO, dataLocal, diasEntre, fmtData, MESES_C, normalizar } from '../util.js';
import { icone, avatar, abrirSheet, abrirFormulario, toast, comCarregando, vibrar, celebrar } from '../ui.js';
import { cabecalho, chip } from '../colecao.js';
import { nomeModulo } from '../nomes.js';
import { VERSICULOS } from '../versiculos-lista.js';

const INICIO = '2026-12-14'; // a segunda-feira da primeira semana
const estado = { filtro: 'todos' };

// ---------------------------------------------------------------- semanas
function segunda(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

export function semanaAtual() {
  return hojeISO(segunda());
}

function indice(semana) {
  return Math.max(0, Math.round(diasEntre(dataLocal(INICIO), dataLocal(semana)) / 7));
}

/** O versículo de uma semana: o que vocês trocaram, senão o da lista. */
export function versiculoDa(semana) {
  const trocado = db.casal?.dados?.versiculos?.[semana];
  if (trocado?.ref && trocado?.texto) return { ...trocado, trocado: true };
  return VERSICULOS[indice(semana) % VERSICULOS.length];
}

function semanas() {
  const r = [];
  const atual = dataLocal(semanaAtual());
  for (let d = dataLocal(INICIO); d <= atual; d.setDate(d.getDate() + 7)) r.push(hojeISO(d));
  return r.reverse(); // mais recente primeiro
}

function rotuloSemana(semana) {
  const a = dataLocal(semana);
  const b = new Date(a);
  b.setDate(b.getDate() + 6);
  return a.getMonth() === b.getMonth() ? `${a.getDate()} a ${b.getDate()} ${MESES_C[a.getMonth()]}` : `${a.getDate()} ${MESES_C[a.getMonth()]} a ${b.getDate()} ${MESES_C[b.getMonth()]}`;
}

function marca(semana, slug) {
  return db.lista('versiculo_ok').find((i) => i.data.semana === semana && db.slugDe(i) === slug);
}

function quem(semana) {
  return ['gabriel', 'amanda'].filter((s) => marca(semana, s));
}

async function alternar(semana) {
  const minha = marca(semana, db.eu.slug);
  if (minha) {
    await db.remover(minha.id);
    toast('Desmarcado');
    return;
  }
  const v = versiculoDa(semana);
  await db.adicionar('versiculo_ok', { semana, ref: v.ref });
  vibrar(20);
  celebrar(['📖', '✨', '🙌', '💛']);
  toast(quem(semana).length === 2 ? 'Os dois decoraram! 🙌' : 'Decorado! Guardado no coração 💛');
}

function selos(semana, ctx) {
  const q = quem(semana);
  return [ctx.eu.slug, ctx.parceiro.slug]
    .map((s) => `<span class="vs-selo ${q.includes(s) ? 'ok' : ''}" title="${esc(db.nome(s))}">${avatar(s, 'sm')}<i>${q.includes(s) ? icone('check', 12) : ''}</i></span>`)
    .join('');
}

// ---------------------------------------------------------------- cartão do Início
export function cartaoVersiculo(ctx) {
  const s = semanaAtual();
  const v = versiculoDa(s);
  const q = quem(s);
  const eu = q.includes(ctx.eu.slug);
  const status = q.length === 2 ? 'Os dois decoraram 🙌' : eu ? `Você decorou ✓ · falta ${esc(ctx.parceiro.nome)}` : q.length ? `${esc(ctx.parceiro.nome)} já decorou!` : 'Bora decorar essa semana?';
  return `<button type="button" class="card versiculo-dia" data-ir="versiculos">
    <span class="motivo-dia-rotulo">📖 Versículo da semana</span>
    <p>“${esc(v.texto)}”</p>
    <span class="versiculo-dia-pe"><strong>${esc(v.ref)}</strong><span class="vs-selos">${selos(s, ctx)}</span></span>
    <small class="versiculo-dia-status ${q.length === 2 ? 'ok' : ''}">${status}</small>
  </button>`;
}

// ---------------------------------------------------------------- tela
export function versiculos(el, ctx) {
  const atual = semanaAtual();
  const v = versiculoDa(atual);
  const q = quem(atual);
  const eu = q.includes(ctx.eu.slug);
  const faltam = 7 - ((new Date().getDay() + 6) % 7);
  const passadas = semanas().filter((s) => s !== atual);
  const dosDois = semanas().filter((s) => quem(s).length === 2).length;
  const meus = semanas().filter((s) => marca(s, ctx.eu.slug)).length;
  const lista = passadas.filter((s) => (estado.filtro === 'decorados' ? quem(s).length === 2 : estado.filtro === 'faltam' ? quem(s).length < 2 : true));
  const nm = nomeModulo('versiculos');

  el.innerHTML = `<div class="page page-versiculos">
    ${cabecalho({ titulo: esc(nm.titulo), sub: esc(nm.sub), voltar: true })}

    <section class="card vs-hero">
      <div class="vs-hero-topo"><span>Semana de ${rotuloSemana(atual)}</span><span>${faltam === 1 ? 'Novo amanhã' : `Novo em ${faltam} dias`}</span></div>
      <p class="vs-texto">“${esc(v.texto)}”</p>
      <p class="vs-ref">${esc(v.ref)}${v.tema ? ` ${chip(esc(v.tema), 'chip-tema')}` : ''}${v.trocado ? ` ${chip('trocado por vocês', 'chip-tema')}` : ''}</p>
      <div class="vs-acoes">
        <button type="button" class="btn btn-suave btn-pequeno" data-treinar="${atual}">🧠 Treinar</button>
        <button type="button" class="btn btn-suave btn-pequeno" data-ouvir="${atual}">🔊 Ouvir</button>
        <button type="button" class="btn btn-suave btn-pequeno" data-trocar="${atual}">${icone('editar', 15)} Trocar</button>
      </div>
      <div class="vs-decorou">
        <div class="vs-pessoas">${[ctx.eu.slug, ctx.parceiro.slug]
          .map((s) => `<span class="vs-pessoa ${q.includes(s) ? 'ok' : ''}">${avatar(s, 'sm')}<span>${s === ctx.eu.slug ? 'Você' : esc(db.nome(s))}<small>${q.includes(s) ? 'decorou ✓' : 'ainda não'}</small></span></span>`)
          .join('')}</div>
        <button type="button" class="btn ${eu ? 'btn-suave' : 'btn-primario'} btn-bloco" data-decorei="${atual}">${eu ? `${icone('check', 18)} Decorei (toque pra desmarcar)` : '✅ Já decorei!'}</button>
      </div>
    </section>

    <div class="vs-placar">
      <div><strong>${dosDois}</strong><small>decorados pelos dois</small></div>
      <div><strong>${meus}</strong><small>decorados por você</small></div>
      <div><strong>${semanas().length}</strong><small>${semanas().length === 1 ? 'semana' : 'semanas'}</small></div>
    </div>

    <h3 class="grupo-titulo">Semanas anteriores</h3>
    ${
      passadas.length
        ? `<div class="chips-filtro">${[
            ['todos', 'Todos', passadas.length],
            ['decorados', 'Decorados', passadas.filter((s) => quem(s).length === 2).length],
            ['faltam', 'Faltam', passadas.filter((s) => quem(s).length < 2).length],
          ]
            .map(([k, l, n]) => `<button type="button" class="chip-filtro ${estado.filtro === k ? 'ativo' : ''}" data-filtro="${k}">${l} <span class="contagem">${n}</span></button>`)
            .join('')}</div>
          ${
            lista.length
              ? `<div class="lista">${lista
                  .map((s) => {
                    const x = versiculoDa(s);
                    const n = quem(s).length;
                    return `<button type="button" class="card vs-item ${n === 2 ? 'feito' : ''}" data-semana="${s}">
                      <span class="vs-item-topo"><strong>${esc(x.ref)}</strong><small>${rotuloSemana(s)}</small></span>
                      <span class="vs-item-texto">${esc(x.texto)}</span>
                      <span class="vs-item-pe"><span class="vs-selos">${selos(s, ctx)}</span><small>${n === 2 ? 'Os dois decoraram' : n === 1 ? 'Falta um' : 'Ninguém marcou ainda'}</small></span>
                    </button>`;
                  })
                  .join('')}</div>`
              : `<p class="sem-resultado">${estado.filtro === 'decorados' ? 'Nenhum decorado pelos dois ainda' : 'Tudo decorado! 🙌'}</p>`
          }`
        : `<p class="texto-2 centro pequeno">Toda segunda chega um versículo novo. Os das semanas passadas ficam aqui, com quem decorou cada um 💛</p>`
    }
  </div>`;

  el.onclick = (e) => {
    const f = e.target.closest('[data-filtro]');
    if (f) {
      estado.filtro = f.dataset.filtro;
      return versiculos(el, ctx);
    }
    const d = e.target.closest('[data-decorei]');
    if (d) return comCarregando(d, () => alternar(d.dataset.decorei));
    const t = e.target.closest('[data-treinar]');
    if (t) return abrirTreino(t.dataset.treinar);
    const o = e.target.closest('[data-ouvir]');
    if (o) return ouvir(versiculoDa(o.dataset.ouvir));
    const tr = e.target.closest('[data-trocar]');
    if (tr) return trocar(tr.dataset.trocar);
    const s = e.target.closest('[data-semana]');
    if (s) return abrirSemana(s.dataset.semana, ctx);
  };
}

// ---------------------------------------------------------------- semana passada
function abrirSemana(semana, ctx) {
  const v = versiculoDa(semana);
  const desenhar = (sheet) => {
    const eu = Boolean(marca(semana, ctx.eu.slug));
    sheet.querySelector('[data-corpo]').innerHTML = `
      <p class="vs-texto">“${esc(v.texto)}”</p>
      <p class="vs-ref">${esc(v.ref)}</p>
      <div class="vs-pessoas">${[ctx.eu.slug, ctx.parceiro.slug]
        .map((s) => `<span class="vs-pessoa ${marca(semana, s) ? 'ok' : ''}">${avatar(s, 'sm')}<span>${s === ctx.eu.slug ? 'Você' : esc(db.nome(s))}<small>${marca(semana, s) ? 'decorou ✓' : 'ainda não'}</small></span></span>`)
        .join('')}</div>
      <div class="botoes-linha">
        <button type="button" class="btn btn-suave" data-treinar>🧠 Treinar</button>
        <button type="button" class="btn ${eu ? 'btn-suave' : 'btn-primario'}" data-marcar>${eu ? 'Desmarcar' : '✅ Decorei'}</button>
      </div>`;
  };
  abrirSheet({
    titulo: `Semana de ${rotuloSemana(semana)}`,
    classe: 'sheet-versiculo',
    html: '<div data-corpo></div>',
    aoAbrir: (sheet) => {
      desenhar(sheet);
      sheet.addEventListener('click', (e) => {
        if (e.target.closest('[data-treinar]')) return abrirTreino(semana);
        const m = e.target.closest('[data-marcar]');
        if (m) comCarregando(m, async () => {
          await alternar(semana);
          desenhar(sheet);
        });
      });
    },
  });
}

// ---------------------------------------------------------------- trocar o versículo da semana
function trocar(semana) {
  const v = versiculoDa(semana);
  abrirFormulario({
    titulo: 'Trocar o versículo',
    campos: [
      { nome: 'ref', tipo: 'texto', rotulo: 'Referência', placeholder: 'Ex.: João 3:16', obrigatorio: true, max: 40 },
      { nome: 'texto', tipo: 'area', rotulo: 'Texto', dica: 'na tradução que vocês preferirem', obrigatorio: true, max: 600, linhas: 5 },
    ],
    valores: { ref: v.ref, texto: v.texto },
    aoSalvar: async (x) => {
      const versiculosCasal = { ...(db.casal?.dados?.versiculos || {}), [semana]: { ref: x.ref, texto: x.texto } };
      await db.salvarDadosCasal({ versiculos: versiculosCasal });
      toast('Versículo trocado 📖');
    },
    ...(v.trocado
      ? {
          textoExcluir: 'Voltar ao da lista',
          aoExcluir: async () => {
            const versiculosCasal = { ...(db.casal?.dados?.versiculos || {}) };
            delete versiculosCasal[semana];
            await db.salvarDadosCasal({ versiculos: versiculosCasal });
            toast('Voltou ao da lista');
          },
        }
      : {}),
  });
}

// ---------------------------------------------------------------- ouvir
function ouvir(v) {
  const fala = window.speechSynthesis;
  if (!fala) return toast('Esse aparelho não lê em voz alta 😕', 'erro');
  fala.cancel();
  const u = new SpeechSynthesisUtterance(`${v.ref}. ${v.texto}`);
  u.lang = 'pt-BR';
  u.rate = 0.92;
  const voz = fala.getVoices().find((x) => /pt[-_]BR/i.test(x.lang));
  if (voz) u.voice = voz;
  fala.speak(u);
}

// ---------------------------------------------------------------- treinar
const NIVEIS = [
  { k: 'ler', l: 'Ler' },
  { k: 'facil', l: 'Fácil' },
  { k: 'medio', l: 'Médio' },
  { k: 'dificil', l: 'Difícil' },
  { k: 'iniciais', l: 'Iniciais' },
  { k: 'escrever', l: 'Escrever' },
];

function abrirTreino(semana) {
  const v = versiculoDa(semana);
  const palavras = v.texto.split(/\s+/);
  let nivel = 'facil';
  let semente = 1;
  const escondida = (i) => {
    if (nivel === 'ler') return false;
    if (nivel === 'dificil' || nivel === 'iniciais') return true;
    const p = nivel === 'facil' ? 0.35 : 0.65;
    const x = Math.sin((i + 1) * 9301 + semente * 49297) * 233280;
    return x - Math.floor(x) < p;
  };
  const palavraHTML = (w, i) => {
    if (!escondida(i)) return `<span class="vt-p">${esc(w)}</span>`;
    const m = w.match(/^([«“"(]*)(.*?)([.,;:!?»”")]*)$/) || ['', '', w, ''];
    const miolo = m[2];
    const dica = nivel === 'iniciais' ? esc(miolo.slice(0, 1)) : '';
    return `${esc(m[1])}<button type="button" class="vt-esc" data-i="${i}" style="--n:${Math.max(2, miolo.length)}">${dica}</button>${esc(m[3])}`;
  };

  abrirSheet({
    titulo: `🧠 ${esc(v.ref)}`,
    classe: 'sheet-vtreino',
    html: `<div class="segmentado vt-niveis">${NIVEIS.map((n) => `<button type="button" data-nivel="${n.k}" class="${n.k === nivel ? 'ativo' : ''}">${n.l}</button>`).join('')}</div>
      <p class="texto-2 pequeno vt-dica" data-dica></p>
      <div class="vt-area" data-area></div>
      <div class="botoes-linha" data-botoes>
        <button type="button" class="btn btn-suave" data-embaralhar>${icone('atualizar', 17)} Embaralhar</button>
        <button type="button" class="btn btn-suave" data-revelar>👀 Mostrar tudo</button>
      </div>`,
    aoAbrir: (sheet) => {
      const area = sheet.querySelector('[data-area]');
      const dica = sheet.querySelector('[data-dica]');
      const botoes = sheet.querySelector('[data-botoes]');
      const desenhar = () => {
        sheet.querySelectorAll('[data-nivel]').forEach((b) => b.classList.toggle('ativo', b.dataset.nivel === nivel));
        botoes.hidden = nivel === 'ler' || nivel === 'escrever';
        if (nivel === 'escrever') {
          dica.textContent = 'Escreva de cabeça, sem olhar. Depois confere quanto acertou (pontuação e acentos não contam).';
          area.innerHTML = `<label class="campo"><textarea rows="5" data-escrito placeholder="Comece pelo começo…"></textarea></label>
            <button type="button" class="btn btn-primario btn-bloco" data-conferir>Conferir</button>
            <div data-resultado></div>`;
          return;
        }
        dica.textContent = nivel === 'ler' ? 'Leia em voz alta 3 vezes, devagar. Depois vá subindo o nível.' : 'Fale o versículo inteiro e toque nos espaços pra conferir cada palavra.';
        area.innerHTML = `<p class="vs-texto vt-texto">${palavras.map(palavraHTML).join(' ')}</p><p class="vs-ref">${esc(v.ref)}</p>`;
      };
      sheet.addEventListener('click', (e) => {
        const n = e.target.closest('[data-nivel]');
        if (n) {
          nivel = n.dataset.nivel;
          vibrar(6);
          return desenhar();
        }
        const w = e.target.closest('.vt-esc');
        if (w) {
          const i = Number(w.dataset.i);
          w.outerHTML = `<span class="vt-p vt-revelada">${esc(palavras[i].replace(/^[«“"(]+|[.,;:!?»”")]+$/g, ''))}</span>`;
          vibrar(5);
          return;
        }
        if (e.target.closest('[data-embaralhar]')) {
          semente++;
          return desenhar();
        }
        if (e.target.closest('[data-revelar]')) {
          area.querySelectorAll('.vt-esc').forEach((b) => {
            const i = Number(b.dataset.i);
            b.outerHTML = `<span class="vt-p vt-revelada">${esc(palavras[i].replace(/^[«“"(]+|[.,;:!?»”")]+$/g, ''))}</span>`;
          });
          return;
        }
        if (e.target.closest('[data-conferir]')) {
          const escrito = sheet.querySelector('[data-escrito]').value;
          sheet.querySelector('[data-resultado]').innerHTML = conferir(v.texto, escrito);
        }
      });
      desenhar();
    },
  });
}

/** Compara o que foi escrito com o versículo, palavra por palavra, na ordem. */
function conferir(certo, escrito) {
  const limpar = (s) => normalizar(s).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const a = limpar(certo);
  const b = limpar(escrito);
  if (!b.length) return '<p class="texto-2 pequeno">Escreve alguma coisa primeiro 😉</p>';
  // maior sequência em comum (LCS) para marcar o que faltou
  const m = a.length;
  const n = b.length;
  const t = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const acertou = new Set();
  for (let i = 0, j = 0; i < m && j < n; ) {
    if (a[i] === b[j]) {
      acertou.add(i);
      i++;
      j++;
    } else if (t[i + 1][j] >= t[i][j + 1]) i++;
    else j++;
  }
  const pct = Math.round((acertou.size / m) * 100);
  const extras = Math.max(0, n - acertou.size);
  const originais = certo.split(/\s+/);
  const marcado = originais.map((w, i) => `<span class="${acertou.has(i) ? 'vt-certa' : 'vt-faltou'}">${esc(w)}</span>`).join(' ');
  const frase = pct === 100 ? 'Perfeito! Tá guardado no coração 🙌' : pct >= 85 ? 'Quase lá! Só uns detalhes' : pct >= 50 ? 'Tá vindo! Mais umas vezes e sai' : 'Continua treinando, uma parte de cada vez 💛';
  if (pct === 100) celebrar(['📖', '🙌', '✨']);
  return `<div class="vt-resultado ${pct === 100 ? 'ok' : ''}"><strong>${pct}%</strong><span>${frase}${extras ? ` · ${extras} ${extras === 1 ? 'palavra a mais ou trocada' : 'palavras a mais ou trocadas'}` : ''}</span></div>
    <p class="vt-comparado">${marcado}</p>`;
}
