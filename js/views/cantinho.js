// "Nosso cantinho": cartinhas, potinho de motivos e pergunta do dia numa tela só.

import { db } from '../db.js';
import { esc } from '../util.js';
import { icone } from '../ui.js';
import { cabecalho, botaoAdd } from '../colecao.js';
import { nomeModulo } from '../nomes.js';
import { cartas, cartasNovas, escreverCarta } from './cartas.js';
import { motivos, motivosNovos, esquecerPote } from './motivos.js';
import { pergunta, estadoPergunta } from './pergunta.js';

export const ABAS_CANTINHO = {
  cartas: { modulo: 'cartas', view: cartas },
  potinho: { modulo: 'motivos', view: motivos },
  pergunta: { modulo: 'pergunta', view: pergunta },
};

let abaAnterior = null;

export function cantinho(el, ctx, sub) {
  const aba = ABAS_CANTINHO[sub] ? sub : 'cartas';
  if (aba !== abaAnterior) esquecerPote();
  const mesmaAba = aba === abaAnterior && el.querySelector('.cantinho-conteudo');
  abaAnterior = aba;
  const nm = nomeModulo('cantinho');
  const nCartas = cartasNovas(ctx).length;
  const nMotivos = motivosNovos(ctx).length;
  const m = nomeModulo(ABAS_CANTINHO[aba].modulo);

  if (!mesmaAba) {
    el.innerHTML = `<div class="page page-cantinho">
      ${cabecalho({ titulo: esc(nm.titulo), sub: esc(m.subMeu || m.sub), acao: aba === 'cartas' ? botaoAdd('escrever', 'Escrever cartinha') : '' })}
      <nav class="segmentado segmentado-cantinho" aria-label="Partes do cantinho">
        ${Object.entries(ABAS_CANTINHO)
          .map(([k, a]) => {
            const n = k === 'cartas' ? nCartas : k === 'potinho' ? nMotivos : 0;
            const nmA = nomeModulo(a.modulo);
            return `<a href="#/cantinho/${k}" class="${k === aba ? 'ativo' : ''}" data-pergunta-ponto="${k === 'pergunta' ? '1' : ''}"><span>${nmA.emoji}</span><span>${esc(nmA.titulo.replace(/ do dia| de motivos/i, ''))}</span>${n ? `<span class="seg-badge">${n}</span>` : ''}</a>`;
          })
          .join('')}
      </nav>
      <div class="cantinho-conteudo"></div>
    </div>`;
    el.querySelector('.page-cantinho').addEventListener('click', (e) => {
      if (e.target.closest('.topo [data-acao="escrever"]')) escreverCarta(ctx);
    });
    estadoPergunta(ctx).then((s) => {
      const a = el.querySelector('[data-pergunta-ponto="1"]');
      if (a && !s.respondi) a.insertAdjacentHTML('beforeend', `<span class="seg-badge">${s.parceiroRespondeu ? '👀' : '1'}</span>`);
    });
  } else {
    // Atualiza só os contadores
    el.querySelectorAll('.segmentado-cantinho a').forEach((a) => {
      const k = a.getAttribute('href').split('/').pop();
      const n = k === 'cartas' ? nCartas : k === 'potinho' ? nMotivos : null;
      if (n === null) return;
      a.querySelector('.seg-badge')?.remove();
      if (n) a.insertAdjacentHTML('beforeend', `<span class="seg-badge">${n}</span>`);
    });
  }
  const conteudo = el.querySelector('.cantinho-conteudo');
  ABAS_CANTINHO[aba].view(conteudo, ctx, { embutido: true });
}

