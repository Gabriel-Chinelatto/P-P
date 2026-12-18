// Potinho de motivos: "um motivo pelo qual eu te amo".
// Um potinho só, dos dois: cada motivo novo é um papelzinho que cai lá dentro
// (azul = Gabriel, rosa = Amanda). Com 200 papeizinhos ele fica cheio.

import { db } from '../db.js';
import { esc, fmtData, hojeISO, hash, sortear } from '../util.js';
import { icone, avatar, abrirSheet, comCarregando, toast, celebrar, confirmar } from '../ui.js';
import { cabecalho } from '../colecao.js';
import { ideiaMotivo } from '../motivos-ideias.js';

export const CAPACIDADE = 200;
const COLUNAS = 10;

/** Motivo do dia para mim (estável durante o dia), escolhido entre os já lidos. */
export function motivoDoDia(ctx) {
  const meus = db.lista('motivo').filter((m) => m.data.para === ctx.eu.slug && m.data.lido);
  if (!meus.length) return null;
  meus.sort((a, b) => (a.id < b.id ? -1 : 1));
  return meus[hash(hojeISO() + ctx.eu.slug) % meus.length];
}

export function motivosNovos(ctx) {
  return db.lista('motivo').filter((m) => m.data.para === ctx.eu.slug && !m.data.lido);
}

// Papeizinhos já desenhados (para saber quais são novos e devem cair)
let desenhados = null;
let assinaturaAnterior = '';

function papelHTML(m, i) {
  const h = hash(m.id);
  const linha = Math.floor(i / COLUNAS);
  const col = i % COLUNAS;
  const deslocado = linha % 2 ? 4.2 : 0;
  const x = 9 + col * 7.8 + deslocado + ((h % 5) - 2) * 0.5;
  const y = 2.2 + linha * 4.55 + ((h >> 3) % 3) * 0.35;
  const r = ((h >> 5) % 70) - 35;
  const tom = (h >> 9) % 3;
  const autor = db.slugDe(m) === 'gabriel' ? 'gabriel' : 'amanda';
  return `<span class="papel papel-${autor} tom-${tom}" data-papel="${m.id}" style="left:${Math.min(x, 88)}%;bottom:${y}%;--r:${r}deg"></span>`;
}

/** Faz o papelzinho cair balançando, como uma folha. */
function cair(el, atraso = 0) {
  const r = getComputedStyle(el).getPropertyValue('--r') || '0deg';
  const lado = Math.random() > 0.5 ? 1 : -1;
  const alto = el.closest('.pote-vidro').getBoundingClientRect().height + 140;
  el.animate(
    [
      { transform: `translate(${-30 * lado}px, ${-alto}px) rotate(${-40 * lado}deg)`, opacity: 0 },
      { transform: `translate(${34 * lado}px, ${-alto * 0.78}px) rotate(${30 * lado}deg)`, opacity: 1, offset: 0.18 },
      { transform: `translate(${-28 * lado}px, ${-alto * 0.55}px) rotate(${-24 * lado}deg)`, offset: 0.4 },
      { transform: `translate(${20 * lado}px, ${-alto * 0.32}px) rotate(${18 * lado}deg)`, offset: 0.62 },
      { transform: `translate(${-10 * lado}px, ${-alto * 0.12}px) rotate(${-10 * lado}deg)`, offset: 0.82 },
      { transform: `translate(0, 0) rotate(${r})`, opacity: 1 },
    ],
    { duration: 2100, delay: atraso, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'backwards' }
  );
}

function revelar(m, ctx) {
  const autor = db.slugDe(m);
  abrirSheet({
    titulo: null,
    classe: 'sheet-motivo',
    html: `<div class="motivo-revelado">
      <div class="motivo-papel papel-${autor}">
        <span class="motivo-aspas">“</span>
        <p>${esc(m.data.texto)}</p>
        <span class="motivo-de">${avatar(autor, 'xs')} ${esc(db.nome(autor))} · ${fmtData(new Date(m.created_at), { curto: true })}</span>
      </div>
    </div>`,
  });
  if (!m.data.lido && m.data.para === ctx.eu.slug) {
    celebrar(['💛', '💖', '✨']);
    db.atualizar(m.id, { lido: true, lido_em: new Date().toISOString() }).catch(() => {});
  }
}

export function motivos(el, ctx, { embutido = false } = {}) {
  const todos = db.lista('motivo').sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  const assinatura = todos.map((m) => `${m.id}${m.data.lido ? 1 : 0}`).join('|') + ctx.eu.slug;
  // Nada mudou no potinho: não redesenha (deixa a animação terminar em paz)
  if (assinatura === assinaturaAnterior && el.querySelector('.page-motivos')) return;
  assinaturaAnterior = assinatura;

  const meus = todos.filter((m) => m.data.para === ctx.eu.slug);
  const novos = meus.filter((m) => !m.data.lido);
  const lidos = meus.filter((m) => m.data.lido).sort((a, b) => ((a.data.lido_em || '') < (b.data.lido_em || '') ? 1 : -1));
  const escritos = todos.filter((m) => db.slugDe(m) === ctx.eu.slug).reverse();
  const p = ctx.parceiro;
  const artigo = p.slug === 'amanda' ? 'a' : 'o';
  const nG = todos.filter((m) => db.slugDe(m) === 'gabriel').length;
  const nA = todos.length - nG;
  const cheios = Math.floor(todos.length / CAPACIDADE);
  const noPote = todos.length && todos.length % CAPACIDADE === 0 ? todos.slice(-CAPACIDADE) : todos.slice(cheios * CAPACIDADE);
  const pct = Math.min(100, Math.round((noPote.length / CAPACIDADE) * 100));

  el.innerHTML = `<div class="page page-motivos ${embutido ? 'page-embutida' : ''}">
    ${embutido ? '' : cabecalho({ titulo: 'Potinho de motivos', sub: 'Cada papelzinho é um motivo pra te amar', voltar: true })}

    <section class="card pote-card">
      <div class="pote" aria-label="${todos.length} papeizinhos no potinho">
        <div class="pote-tampa"></div>
        <div class="pote-vidro">${noPote.map(papelHTML).join('')}<span class="pote-brilho"></span></div>
      </div>
      <div class="pote-placar">
        <span class="placar placar-gabriel">${avatar('gabriel', 'xs')}<strong>${nG}</strong><small>${esc(db.nome('gabriel'))}</small></span>
        <span class="placar-total"><strong>${noPote.length}</strong><small>de ${CAPACIDADE}</small></span>
        <span class="placar placar-amanda">${avatar('amanda', 'xs')}<strong>${nA}</strong><small>${esc(db.nome('amanda'))}</small></span>
      </div>
      <div class="pote-barra"><span style="width:${pct}%"></span></div>
      <p class="pote-frase">${
        cheios
          ? `🎉 A gente já encheu ${cheios} ${cheios === 1 ? 'potinho' : 'potinhos'} inteiro${cheios === 1 ? '' : 's'}!`
          : todos.length
            ? `Faltam ${CAPACIDADE - todos.length} papeizinhos pra encher`
            : 'Nosso potinho tá vazio… bora colocar o primeiro?'
      }</p>
      ${meus.length ? `<button type="button" class="btn btn-primario btn-bloco" data-acao="tirar">${novos.length ? `Tirar um motivo d${artigo} ${esc(p.nome)} 💛 <span class="badge-num">${novos.length}</span>` : 'Reler um motivo'}</button>` : ''}
    </section>

    <section class="card escrever-motivo">
      <h3>${icone('editar', 18)} Um motivo pra ${esc(p.nome)}</h3>
      <form data-form-motivo>
        <textarea name="texto" rows="3" maxlength="280" placeholder="${esc(ideiaMotivo(ctx.eu.slug, p.slug))}…" data-ideia-motivo></textarea>
        <button type="button" class="btn-ideia-motivo" data-outra-ideia>💡 Outra ideia</button>
        <button type="submit" class="btn btn-suave btn-bloco">Colocar no potinho 🫙</button>
      </form>
    </section>

    ${lidos.length ? `<h3 class="grupo-titulo">Motivos que eu já tirei</h3><div class="lista">${lidos.map((m) => `<article class="card motivo-lido papel-${db.slugDe(m)}" data-motivo="${m.id}" role="button" tabindex="0"><span class="motivo-aspas-mini">“</span><p>${esc(m.data.texto)}</p></article>`).join('')}</div>` : ''}

    ${escritos.length ? `<details class="card escritos-card"><summary>Os que eu escrevi (${escritos.length}) ${icone('seta', 16)}</summary><div class="lista lista-compacta">${escritos.map((m) => `<div class="escrito-linha"><p>${esc(m.data.texto)}</p><span>${m.data.lido ? '✅ lido' : '🫙 no potinho'}</span><button type="button" class="btn-icone btn-mini" data-apagar="${m.id}" aria-label="Apagar">${icone('lixo', 16)}</button></div>`).join('')}</div></details>` : ''}
  </div>`;

  // Animação: papeizinhos novos caem no potinho
  const chaveVisto = `pp-pote-${ctx.eu.slug}`;
  const visto = localStorage.getItem(chaveVisto) || '';
  const caindo = desenhados ? noPote.filter((m) => !desenhados.has(m.id)) : noPote.filter((m) => visto && m.created_at > visto).slice(-12);
  caindo.forEach((m, i) => {
    const elp = el.querySelector(`[data-papel="${m.id}"]`);
    if (elp) cair(elp, i * 260);
  });
  desenhados = new Set(noPote.map((m) => m.id));
  localStorage.setItem(chaveVisto, new Date().toISOString());
  if (!visto) localStorage.setItem(chaveVisto, new Date().toISOString());

  el.onclick = (e) => {
    if (e.target.closest('[data-outra-ideia]')) {
      const t = el.querySelector('[data-ideia-motivo]');
      const atual = t.placeholder.replace(/…$/, '');
      t.placeholder = `${ideiaMotivo(ctx.eu.slug, p.slug, atual)}…`;
      t.classList.remove('trocou');
      void t.offsetWidth;
      t.classList.add('trocou');
      return;
    }
    if (e.target.closest('[data-acao="tirar"]')) {
      const m = novos.length ? sortear(novos) : sortear(meus);
      revelar(m, ctx);
      return;
    }
    const lido = e.target.closest('[data-motivo]');
    if (lido) {
      const m = db.item(lido.dataset.motivo);
      if (m) revelar(m, ctx);
      return;
    }
    const ap = e.target.closest('[data-apagar]');
    if (ap) {
      confirmar('Esse papelzinho vai sair do potinho.', { titulo: 'Apagar motivo?', ok: 'Apagar', perigo: true }).then((ok) => {
        if (ok) comCarregando(null, () => db.remover(ap.dataset.apagar));
      });
    }
  };

  el.onsubmit = (e) => {
    if (!e.target.matches('[data-form-motivo]')) return;
    e.preventDefault();
    const t = e.target.elements.texto.value.trim();
    if (!t) return toast('Escreve um motivo primeiro', 'erro');
    comCarregando(e.target.querySelector('button'), async () => {
      e.target.elements.texto.blur();
      await db.adicionar('motivo', { para: p.slug, texto: t, lido: false });
      toast(`Caiu no potinho! ${p.nome} vai amar 💛`);
    });
  };
}

/** Ao sair da tela, esquece o que estava desenhado (na volta, só caem os novos desde a última visita). */
export function esquecerPote() {
  desenhados = null;
  assinaturaAnterior = '';
}
