// Pergunta do dia: muda à meia-noite. No primeiro ano são 365 perguntas, uma por dia.
// Depois de um ano, voltam as que a gente não respondeu junto, até todas terem resposta dos dois.
// Cada um só vê a resposta do outro depois de responder.

import { db } from '../db.js';
import { esc, hojeISO, fmtData, diasEntre, dataLocal } from '../util.js';
import { icone, avatar, comCarregando, celebrar, toast } from '../ui.js';
import { cabecalho } from '../colecao.js';
import { PERGUNTAS } from '../dados.js';

const TOTAL = PERGUNTAS.length; // 365

/** Dia em que a gente começou a responder (fica salvo no casal na primeira vez). */
function comecoDasPerguntas() {
  return db.casal?.dados?.perguntas_desde || hojeISO();
}

/** Número (q) de cada pergunta que os dois já responderam, sem contar as de hoje. */
function respondidasPelosDois(dia) {
  const porQ = new Map();
  for (const r of db.lista('resposta')) {
    if (r.data.q == null || (r.data.dia || '') >= dia) continue;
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

  // Histórico: perguntas anteriores agrupadas
  const porQ = new Map();
  for (const r of todas) {
    const chave = r.data.q ?? `d${r.data.dia}`;
    if (chave === hoje.q) continue;
    if (!porQ.has(chave)) porQ.set(chave, []);
    porQ.get(chave).push(r);
  }
  const historico = [...porQ.values()]
    .map((rs) => ({ rs, dia: rs.map((r) => r.data.dia || '').sort().pop() }))
    .sort((a, b) => (a.dia < b.dia ? 1 : -1))
    .slice(0, 80);
  const doisResponderam = respondidasPelosDois('9999').size;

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
    ${
      historico.length
        ? `<h3 class="grupo-titulo">Nossas respostas</h3>
          <div class="lista">${historico
            .map(({ rs, dia }) => {
              const eu = rs.find((r) => db.slugDe(r) === ctx.eu.slug);
              const ele = rs.find((r) => db.slugDe(r) === p.slug);
              return `<details class="card historico-card">
                <summary><span class="historico-data">${dia ? fmtData(dia, { curto: true }) : ''}</span><span class="historico-q">${esc(rs[0].data.pergunta || PERGUNTAS[rs[0].data.q] || '')}</span>${icone('seta', 16)}</summary>
                <div class="conversa">
                  ${eu ? bolha(ctx.eu.slug, eu.data.texto, true) : `<p class="texto-2 pequeno">Você ainda não respondeu essa. Ela volta depois de um ano 😉</p>`}
                  ${ele ? bolha(p.slug, ele.data.texto, false) : `<p class="texto-2 pequeno">${esc(p.nome)} ainda não respondeu essa.</p>`}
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

  el.onsubmit = (e) => {
    if (!e.target.matches('[data-form-resposta]')) return;
    e.preventDefault();
    const t = e.target.elements.texto.value.trim();
    if (!t) return toast('Escreve sua resposta primeiro', 'erro');
    comCarregando(e.target.querySelector('button'), async () => {
      await db.adicionar('resposta', { q: hoje.q, dia: hoje.dia, pergunta: hoje.texto, texto: t });
      await db.recarregar(true); // a resposta do outro só aparece depois que eu respondo
      celebrar(['💬', '💛', '✨']);
    });
  };
}
