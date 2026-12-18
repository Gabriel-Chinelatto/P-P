// Botão "+" do meio da barra: adicionar qualquer coisa sem precisar entrar na tela antes.

import { hojeISO, esc } from './util.js';
import { abrirSheet, vibrar } from './ui.js';
import { hobbies, sonhos, memorias, filmes, lugares, receitas } from './views/colecoes.js';
import { abrirNovaData } from './views/datas.js';
import { escreverCarta } from './views/cartas.js';
import { novoDesejo } from './views/presentes.js';
import { montarTreino } from './views/treino.js';

const OPCOES = [
  { id: 'memoria', emoji: '📸', nome: 'Memória', sub: 'Guardar um momento nosso', abrir: (ctx) => memorias.novo(ctx, { data: hojeISO() }) },
  { id: 'carta', emoji: '💌', nome: 'Cartinha', sub: (ctx) => `Pra ${ctx.parceiro.nome}`, abrir: (ctx) => escreverCarta(ctx) },
  { id: 'motivo', emoji: '🫙', nome: 'Papelzinho', sub: 'No potinho', abrir: () => irEFocar('cantinho/potinho', '[data-ideia-motivo]') },
  { id: 'lugar', emoji: '📍', nome: 'Lugar', sub: 'Pra gente ir', abrir: (ctx) => lugares.novo(ctx) },
  { id: 'filme', emoji: '🍿', nome: 'Filme ou série', sub: 'Na nossa fila', abrir: (ctx) => filmes.novo(ctx) },
  { id: 'hobby', emoji: '🎨', nome: 'Hobby', sub: 'Pra experimentar', abrir: (ctx) => hobbies.novo(ctx) },
  { id: 'sonho', emoji: '🌍', nome: 'Sonho', sub: 'Um dia a gente vai…', abrir: (ctx) => sonhos.novo(ctx) },
  { id: 'receita', emoji: '🍳', nome: 'Receita', sub: 'Pra fazer junto', abrir: (ctx) => receitas.novo(ctx) },
  { id: 'data', emoji: '📅', nome: 'Data especial', sub: 'Com contagem', abrir: () => abrirNovaData() },
  { id: 'presente', emoji: '🎁', nome: 'Desejo', sub: 'Na minha lista', abrir: (ctx) => novoDesejo(ctx) },
  { id: 'treino', emoji: '🛠️', nome: 'Treino', sub: 'Montar um treino', abrir: (ctx) => montarTreino(ctx) },
  { id: 'treinar', emoji: '💪', nome: 'Treinar agora', sub: 'Começar o de hoje', abrir: () => (location.hash = '#/treino') },
];

/** Vai para a tela e coloca o cursor no campo (ex.: o papelzinho do potinho). */
function irEFocar(rota, seletor) {
  location.hash = `#/${rota}`;
  let n = 0;
  const tentar = () => {
    const campo = document.querySelector(`#view ${seletor}`);
    if (campo) {
      campo.scrollIntoView({ block: 'center', behavior: 'smooth' });
      campo.focus({ preventScroll: true });
    } else if (n++ < 20) setTimeout(tentar, 80);
  };
  setTimeout(tentar, 120);
}

export function abrirAdicionar(ctx) {
  vibrar(10);
  abrirSheet({
    titulo: 'Adicionar',
    classe: 'sheet-adicionar',
    html: `<div class="add-grade">${OPCOES.map((o) => {
      const sub = typeof o.sub === 'function' ? o.sub(ctx) : o.sub;
      return `<button type="button" class="add-opcao" data-add="${o.id}"><span class="add-e">${o.emoji}</span><strong>${o.nome}</strong><small>${esc(sub)}</small></button>`;
    }).join('')}</div>`,
    aoAbrir: (sheet, fechar) => {
      sheet.addEventListener('click', (e) => {
        const b = e.target.closest('[data-add]');
        if (!b) return;
        const o = OPCOES.find((x) => x.id === b.dataset.add);
        fechar();
        // espera o painel fechar antes de abrir o formulário
        setTimeout(() => o.abrir(ctx), 260);
      });
    },
  });
}
