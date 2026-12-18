// Pergunta do dia: muda à meia-noite. No primeiro ano são 365 perguntas, uma por dia.
// Depois de um ano, voltam as que a gente não respondeu junto, até todas terem resposta dos dois.
// Cada um só vê a resposta do outro depois de responder.

import { db } from '../db.js';
import { esc, hojeISO, fmtData, diasEntre, dataLocal } from '../util.js';
import { icone, avatar, comCarregando, celebrar, toast } from '../ui.js';
import { cabecalho } from '../colecao.js';
import { PERGUNTAS } from '../dados.js';
import { chamarXuxu } from '../xuxu.js';

const TOTAL = PERGUNTAS.length; // 365

/** Dia em que a gente começou a responder (fica salvo no casal na primeira vez). */
function comecoDasPerguntas() {
  return db.casal?.dados?.perguntas_desde || hojeISO();
}

/** Número (q) de cada pergunta que os dois já responderam, sem contar as de hoje. */
function respondidasPelosDois(dia) {
  const porQ = new Map();
  for (const r of db.lista('resposta')) {
    if (r.data.q == null || String(r.data.q).startsWith('x-') || (r.data.dia || '') >= dia) continue;
    if (!porQ.has(r.data.q)) porQ.set(r.data.q, new Set());
    porQ.get(r.data.q).add(db.slugDe(r));
  }
  return new Set([...porQ].filter(([, quem]) => quem.size >= 2).map(([q]) => Number(q)));
}

/** Qual pergunta é a de um dia. */
export function perguntaDoDia(dia = hojeISO()) {
  const n = Math.max(0, diasEntre(dataLocal(comecoDasPerguntas()), dataLocal(dia)));
  let q;
  let repescagem = false;
  if (n < TOTAL) q = n;
  else {
    const feitas = respondidasPelosDois(dia);
    const faltam = [];
    for (let i = 0; i < TOTAL; i++) if (!feitas.has(i)) faltam.push(i);
    if (faltam.length) {
      q = faltam[0];
      repescagem = true;
    } else q = (n - TOTAL) % TOTAL;
  }
  return { q, texto: PERGUNTAS[q], dia, numero: n + 1, repescagem };
}

/** Estado da pergunta de hoje (para a tela inicial). */
export async function estadoPergunta(ctx) {
  const p = perguntaDoDia();
  const respostas = db.lista('resposta').filter((r) => r.data.q === p.q);
  const minha = respostas.find((r) => db.slugDe(r) === ctx.eu.slug);
  let parceiroRespondeu = respostas.some((r) => db.slugDe(r) === ctx.parceiro.slug);
  if (!parceiroRespondeu) {
    const quem = await db.quemRespondeu(p.q);
    parceiroRespondeu = quem.includes(ctx.parceiro.slug) || quem.includes(ctx.parceiro.id);
  }
  return { ...p, pergunta: p.texto, respondi: Boolean(minha), parceiroRespondeu };
}

export function bolha(slug, texto, minha) {
  return `<div class="bolha-linha ${minha ? 'minha' : ''}">${avatar(slug, 'sm')}<div class="bolha"><span class="bolha-nome">${esc(db.nome(slug))}</span><p>${esc(texto).replace(/\n/g, '<br>')}</p></div></div>`;
}

export function pergunta(el, ctx, { embutido = false } = {}) {
  if (!db.casal?.dados?.perguntas_desde) db.salvarDadosCasal({ perguntas_desde: hojeISO() }).catch(() => {});
  const hoje = perguntaDoDia();
  const todas = db.lista('resposta');
  const desta = todas.filter((r) => r.data.q === hoje.q);
  const minha = desta.find((r) => db.slugDe(r) === ctx.eu.slug);
  const dele = desta.find((r) => db.slugDe(r) === ctx.parceiro.slug);
  const p = ctx.parceiro;
  const artigo = p.slug === 'amanda' ? 'a' : 'o';
  const pronome = p.slug === 'amanda' ? 'ela' : 'ele';

  // Perguntas extras do Xuxu: ficam no dia em que foram pedidas. Virou o dia, vão pro histórico.
  const diaExtra = (x) => x.data.dia || hojeISO(new Date(x.created_at));
  const extras = db.lista('pergunta_extra');
  const extrasHoje = extras.filter((x) => diaExtra(x) === hoje.dia).reverse(); // a primeira do dia em cima
  const qsHoje = new Set(extrasHoje.map((x) => `x-${x.id}`));
  const respostaDe = (q, slug) => todas.find((r) => r.data.q === q && db.slugDe(r) === slug);

  // Histórico: perguntas anteriores agrupadas (inclusive as extras de outros dias, mesmo sem resposta ainda)
  const porQ = new Map();
  for (const r of todas) {
    const chave = r.data.q ?? `d${r.data.dia}`;
    if (chave === hoje.q || qsHoje.has(chave)) continue;
    if (!porQ.has(chave)) porQ.set(chave, []);
    porQ.get(chave).push(r);
  }
  const extrasPorQ = new Map(extras.map((x) => [`x-${x.id}`, x]));
  for (const [q, x] of extrasPorQ) if (!qsHoje.has(q) && !porQ.has(q)) porQ.set(q, []);
  const historico = [...porQ]
    .map(([q, rs]) => {
      const x = extrasPorQ.get(q);
      const dia = x ? diaExtra(x) : rs.map((r) => r.data.dia || '').sort().pop();
      return { q, rs, dia, extra: x || null };
    })
    .sort((a, b) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : 0))
    .slice(0, 80);
  const doisResponderam = respondidasPelosDois('9999').size;

  const esperando = `<div class="esperando">${avatar(p.slug, 'sm')}<span>Esperando ${esc(p.nome)} responder<span class="pontinhos"><i></i><i></i><i></i></span></span></div>`;
  const formExtra = (x, linhas = 3) => `<form class="responder" data-form-resposta data-q="x-${esc(x.id)}" data-pergunta="${esc(x.data.texto)}" data-dia="${esc(diaExtra(x))}">
      <textarea name="texto" rows="${linhas}" placeholder="Minha resposta…" required></textarea>
      <p class="dica-segredo">${icone('cadeado', 14)} Igual à do dia: a resposta d${artigo} ${esc(p.nome)} só aparece depois da sua.</p>
      <button type="submit" class="btn btn-primario btn-bloco">Responder</button>
    </form>`;
  const podePedir = extrasHoje.every((x) => respostaDe(`x-${x.id}`, ctx.eu.slug) && respostaDe(`x-${x.id}`, p.slug));
  const cardExtra = extrasHoje
    .map((x) => {
      const q = `x-${x.id}`;
      const minhaX = respostaDe(q, ctx.eu.slug);
      const deleX = respostaDe(q, p.slug);
      return `<section class="card pergunta-card pergunta-extra">
        <span class="pergunta-data">✨ Pergunta extra do Xuxu · hoje</span>
        <h2 class="pergunta-texto">${esc(x.data.texto)}</h2>
        ${minhaX ? `<div class="conversa">${bolha(ctx.eu.slug, minhaX.data.texto, true)}${deleX ? bolha(p.slug, deleX.data.texto, false) : esperando}</div>` : formExtra(x)}
      </section>`;
    })
    .join('');
  const botaoExtra = podePedir
    ? `<button type="button" class="card card-ideias card-xuxu" data-acao="pergunta-xuxu"><span class="card-ideias-emojis">✨</span><span class="card-ideias-texto"><strong>Quer mais uma? Pede pro Xuxu</strong><small>Uma pergunta nova, pensada no que a gente vive</small></span>${icone('seta', 18)}</button>`
    : '';

  el.innerHTML = `<div class="page ${embutido ? 'page-embutida' : ''}">
    ${embutido ? '' : cabecalho({ titulo: 'Pergunta do dia', sub: 'Uma por dia, pra gente se conhecer ainda mais', voltar: true })}
    <section class="card pergunta-card">
      <span class="pergunta-data">${icone('pergunta', 16)} ${fmtData(hoje.dia, { curto: true, ano: false })} · ${hoje.repescagem ? 'uma que ficou pra trás' : `nº ${Math.min(hoje.numero, TOTAL)} de ${TOTAL}`}</span>
      <h2 class="pergunta-texto">${esc(hoje.texto)}</h2>
      ${
        minha
          ? `<div class="conversa">
              ${bolha(ctx.eu.slug, minha.data.texto, true)}
              ${dele ? bolha(p.slug, dele.data.texto, false) : `<div class="esperando">${avatar(p.slug, 'sm')}<span>Esperando ${esc(p.nome)} responder<span class="pontinhos"><i></i><i></i><i></i></span></span></div>`}
            </div>`
          : `<form class="responder" data-form-resposta>
              <textarea name="texto" rows="4" placeholder="Minha resposta…" required></textarea>
              <p class="dica-segredo" data-dica>${icone('cadeado', 14)} A resposta d${artigo} ${esc(p.nome)} só aparece depois que você responder.</p>
              <button type="submit" class="btn btn-primario btn-bloco">Responder</button>
            </form>`
      }
      <p class="pergunta-rodape">Muda à meia-noite · ${doisResponderam} de ${TOTAL} respondidas pelos dois</p>
    </section>
    ${cardExtra}
    ${botaoExtra}
    ${
      historico.length
        ? `<h3 class="grupo-titulo">Nossas respostas</h3>
          <div class="lista">${historico
            .map(({ rs, dia, extra: x }) => {
              const eu = rs.find((r) => db.slugDe(r) === ctx.eu.slug);
              const ele = rs.find((r) => db.slugDe(r) === p.slug);
              const texto = x ? x.data.texto : rs[0].data.pergunta || PERGUNTAS[rs[0].data.q] || '';
              const falta = !eu;
              return `<details class="card historico-card${x ? ' historico-extra' : ''}${falta && x ? ' historico-falta' : ''}">
                <summary>${
                  x
                    ? `<span class="historico-col"><span class="historico-data">✨ Pergunta extra · ${fmtData(dia, { curto: true, ano: false })}${falta ? ' · <b>falta você</b>' : ''}</span><span class="historico-q">${esc(texto)}</span></span>`
                    : `<span class="historico-data">${dia ? fmtData(dia, { curto: true }) : ''}</span><span class="historico-q">${esc(texto)}</span>`
                }${icone('seta', 16)}</summary>
                <div class="conversa">
                  ${eu ? bolha(ctx.eu.slug, eu.data.texto, true) : x ? formExtra(x, 3) : `<p class="texto-2 pequeno">Você ainda não respondeu essa. Ela volta depois de um ano 😉</p>`}
                  ${eu ? (ele ? bolha(p.slug, ele.data.texto, false) : `<p class="texto-2 pequeno">${esc(p.nome)} ainda não respondeu essa.</p>`) : ''}
                </div>
              </details>`;
            })
            .join('')}</div>`
        : ''
    }
  </div>`;

  if (!minha) {
    db.quemRespondeu(hoje.q).then((quem) => {
      if (!(quem.includes(p.slug) || quem.includes(p.id))) return;
      const dica = el.querySelector('[data-dica]');
      if (dica) dica.innerHTML = `${icone('sino', 14)} <strong>${esc(p.nome)} já respondeu!</strong> Responde pra ver o que ${pronome} disse 👀`;
    });
  }

  el.onclick = (e) => {
    const b = e.target.closest('[data-acao="pergunta-xuxu"]');
    if (!b) return;
    comCarregando(b, async () => {
      const feitas = [...new Set([...db.lista('pergunta_extra').map((x) => x.data.texto), hoje.texto, ...todas.map((r) => r.data.pergunta).filter(Boolean)])].slice(0, 40);
      const texto = (await chamarXuxu('pergunta', { pedido: `Perguntas que já fizemos (não repita):\n${feitas.map((f) => `- ${f}`).join('\n')}` })).split('\n').find((l) => l.trim()).replace(/^[-*\d.\s"]+|"$/g, '').trim();
      await db.adicionar('pergunta_extra', { texto, dia: hojeISO() });
      celebrar(['✨', '💬', '💛']);
    });
  };

  el.onsubmit = (e) => {
    if (!e.target.matches('[data-form-resposta]')) return;
    e.preventDefault();
    const t = e.target.elements.texto.value.trim();
    if (!t) return toast('Escreve sua resposta primeiro', 'erro');
    const f = e.target.dataset;
    const dados = f.q ? { q: f.q, dia: f.dia, pergunta: f.pergunta, texto: t } : { q: hoje.q, dia: hoje.dia, pergunta: hoje.texto, texto: t };
    // No iPhone o teclado segura a tela; sem isso dava pra responder duas vezes
    e.target.elements.texto.blur();
    if (e.target.dataset.enviando || db.lista('resposta').some((r) => r.data.q === dados.q && db.slugDe(r) === ctx.eu.slug)) return;
    e.target.dataset.enviando = '1';
    const form = e.target;
    comCarregando(form.querySelector('button'), async () => {
      try {
        await db.adicionar('resposta', dados);
      } finally {
        delete form.dataset.enviando;
      }
      await db.recarregar(true); // a resposta do outro só aparece depois que eu respondo
      celebrar(['💬', '💛', '✨']);
    });
  };
}
