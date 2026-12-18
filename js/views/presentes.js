// Lista de presentes: cada um deixa ideias do que gostaria de ganhar.
// O outro pode reservar em segredo, e quem é dono da lista nunca vê as reservas.

import { db } from '../db.js';
import { esc, fmtDinheiro } from '../util.js';
import { icone, abrirFormulario, abrirSheet, toast, comCarregando, vibrar, imgFoto } from '../ui.js';
import { chamarXuxu, mdXuxu } from '../xuxu.js';
import { cabecalho, vazio, botaoAdd, chip } from '../colecao.js';
import { nomeModulo } from '../nomes.js';

const estado = { aba: 'minha' };
const PRIORIDADE = [
  { v: 1, l: 'Seria legal', e: '💛' },
  { v: 2, l: 'Quero', e: '💛💛' },
  { v: 3, l: 'Quero muito', e: '💛💛💛' },
];

function campos() {
  return [
    { nome: 'nome', tipo: 'texto', rotulo: 'O que você gostaria de ganhar', obrigatorio: true, max: 100 },
    { nome: 'prioridade', tipo: 'escolha', rotulo: 'Vontade', opcoes: PRIORIDADE },
    { nome: 'preco', tipo: 'numero', rotulo: 'Preço aproximado', dica: 'opcional' },
    { nome: 'fotos', tipo: 'fotos', rotulo: 'Foto', dica: 'opcional: um print ou foto do que você quer' },
    { nome: 'detalhes', tipo: 'texto', rotulo: 'Tamanho, cor, modelo', dica: 'opcional', max: 120 },
    { nome: 'ganhei', tipo: 'interruptor', rotulo: 'Já ganhei 🎁' },
  ];
}

function cartao(it, { dono, reservado }) {
  const d = it.data;
  const pr = PRIORIDADE.find((p) => p.v === d.prioridade);
  return `<article class="card item-card presente ${d.ganhei ? 'feito' : ''} ${reservado ? 'reservado' : ''}" data-presente="${it.id}" role="button" tabindex="0">
    ${d.fotos?.[0] ? `<div class="thumb">${imgFoto(d.fotos[0])}</div>` : `<div class="thumb thumb-emoji tipo-presente">${d.ganhei ? '🎉' : '🎁'}</div>`}
    <div class="item-corpo">
      <h3 class="item-titulo">${esc(d.nome)}</h3>
      <div class="item-meta">
        ${pr ? chip(`${pr.e}`, 'chip-prioridade') : ''}
        ${d.preco ? chip(fmtDinheiro(d.preco)) : ''}
        ${d.ganhei ? chip('🎁 Ganhou', 'chip-ok') : ''}
        ${reservado ? chip('🤫 Você vai dar', 'chip-reserva') : ''}
      </div>
      ${d.detalhes ? `<p class="item-sub">${esc(d.detalhes)}</p>` : ''}
    </div>
    ${d.link ? `<a class="btn-icone btn-mini" href="${esc(d.link)}" target="_blank" rel="noopener" aria-label="Abrir link" data-link>${icone('link', 16)}</a>` : ''}
    ${!dono && !d.ganhei ? `<button type="button" class="btn-reservar ${reservado ? 'ativo' : ''}" data-reservar="${it.id}" aria-label="${reservado ? 'Desfazer reserva' : 'Vou dar esse'}">${reservado ? icone('check', 18) : '🤫'}</button>` : ''}
  </article>`;
}

export function presentes(el, ctx) {
  const todos = db.lista('presente');
  const reservas = db.lista('reserva');
  const reservadoPorMim = (id) => reservas.find((r) => r.data.presente_id === id && db.slugDe(r) === ctx.eu.slug);
  const meus = todos.filter((p) => p.data.dono === ctx.eu.slug);
  const dele = todos.filter((p) => p.data.dono === ctx.parceiro.slug);
  const ordenar = (a, b) => Number(a.data.ganhei || 0) - Number(b.data.ganhei || 0) || (b.data.prioridade || 0) - (a.data.prioridade || 0);
  meus.sort(ordenar);
  dele.sort(ordenar);
  const p = ctx.parceiro;
  const da = p.slug === 'amanda' ? 'da' : 'do';

  el.innerHTML = `<div class="page">
    ${cabecalho({ titulo: esc(nomeModulo('presentes').titulo), sub: esc(nomeModulo('presentes').sub), voltar: true, acao: estado.aba === 'minha' ? botaoAdd() : '' })}
    <div class="segmentado" role="tablist">
      <button type="button" class="${estado.aba === 'minha' ? 'ativo' : ''}" data-aba="minha">Minha lista</button>
      <button type="button" class="${estado.aba === 'dele' ? 'ativo' : ''}" data-aba="dele">Lista ${da} ${esc(p.nome)}</button>
    </div>
    ${
      estado.aba === 'minha'
        ? `${meus.length ? `<div class="lista">${meus.map((it) => cartao(it, { dono: true })).join('')}</div>` : vazio({ emoji: '🎁', titulo: 'Sua lista está vazia', texto: `Anote o que você gostaria de ganhar. ${p.nome} vai ver e pode reservar sem você saber.`, botao: `<button type="button" class="btn btn-primario" data-acao="novo">${icone('add', 18)}<span>Adicionar desejo</span></button>` })}
          <p class="nota-rodape">${icone('cadeado', 14)} Você nunca vê o que ${esc(p.nome)} reservou. A surpresa fica garantida.</p>`
        : `<button type="button" class="card card-ideias card-xuxu" data-acao="ideias-xuxu"><span class="card-ideias-emojis">✨</span><span class="card-ideias-texto"><strong>Ideias do Xuxu pra presentear ${esc(p.nome)}</strong><small>Pela lista, pelos hobbies e pelas datas que estão chegando</small></span>${icone('seta', 18)}</button>
          ${dele.length ? `<div class="lista">${dele.map((it) => cartao(it, { dono: false, reservado: Boolean(reservadoPorMim(it.id)) })).join('')}</div>` : vazio({ emoji: '🎁', titulo: `${p.nome} ainda não colocou nada`, texto: 'Quando tiver ideias na lista, elas aparecem aqui.' })}
          <p class="nota-rodape">🤫 Toque no 🤫 para reservar. ${esc(p.nome)} não fica sabendo.</p>`
    }
  </div>`;

  el.onclick = (e) => {
    const aba = e.target.closest('[data-aba]');
    if (aba) {
      estado.aba = aba.dataset.aba;
      presentes(el, ctx);
      return;
    }
    if (e.target.closest('[data-link], img[data-ampliar]')) return;
    if (e.target.closest('[data-acao="ideias-xuxu"]')) return ideiasXuxu(p);
    if (e.target.closest('[data-acao="novo"]')) return novoDesejo(ctx);
    const rs = e.target.closest('[data-reservar]');
    if (rs) {
      vibrar();
      comCarregando(rs, async () => {
        const r = reservadoPorMim(rs.dataset.reservar);
        if (r) {
          await db.remover(r.id);
          toast('Reserva desfeita');
        } else {
          await db.adicionar('reserva', { presente_id: rs.dataset.reservar });
          toast(`Reservado! ${p.nome} não vai saber 🤫`);
        }
      });
      return;
    }
    const card = e.target.closest('[data-presente]');
    if (card) {
      const it = db.item(card.dataset.presente);
      if (!it) return;
      if (it.data.dono !== ctx.eu.slug) {
        const foto = card.querySelector('img[data-ampliar]');
        if (foto?.src) foto.click();
        else if (it.data.link) window.open(it.data.link, '_blank', 'noopener');
        else toast(it.data.detalhes || 'Toque no 🤫 para reservar');
        return;
      }
      abrirFormulario({
        titulo: 'Editar desejo',
        campos: campos(),
        valores: it.data,
        aoSalvar: async (v) => {
          await db.atualizar(it.id, v);
          toast('Salvo');
        },
        aoExcluir: async () => {
          await db.remover(it.id);
          toast('Removido');
        },
      });
    }
  };
}

/** Formulário de desejo novo (também abre pelo botão "+" da barra). */
export function novoDesejo(ctx) {
  abrirFormulario({
    titulo: 'Novo desejo',
    campos: campos().filter((c) => c.nome !== 'ganhei'),
    valores: { prioridade: 2 },
    textoSalvar: 'Adicionar',
    aoSalvar: async (v) => {
      await db.adicionar('presente', { ...v, dono: ctx.eu.slug, ganhei: false });
      toast('Desejo anotado 🎁');
    },
  });
}

function ideiasXuxu(p) {
  abrirSheet({
    titulo: `✨ Presentes pra ${esc(p.nome)}`,
    html: `<div class="xuxu-resposta" data-ideias><p class="texto-2">O Xuxu está pensando com carinho…</p><span class="rt-pensando escuro"><i></i><i></i><i></i></span></div>
      <p class="texto-2 pequeno">🤫 Fica só com você: ${esc(p.nome)} não vê isso.</p>
      <button type="button" class="btn btn-suave btn-bloco" data-outras>${icone('atualizar', 17)}<span>Outras ideias</span></button>`,
    aoAbrir: (sheet) => {
      const alvo = sheet.querySelector('[data-ideias]');
      const pedir = async () => {
        alvo.innerHTML = '<p class="texto-2">O Xuxu está pensando com carinho…</p><span class="rt-pensando escuro"><i></i><i></i><i></i></span>';
        try {
          const t = await chamarXuxu('presente', { pedido: `Ideias de presente para ${p.nome}, quem vai dar é ${db.nome(db.eu.slug)}. Se pedir de novo, traga ideias diferentes. (pedido ${Date.now() % 1000})` });
          alvo.innerHTML = mdXuxu(t);
        } catch (err) {
          alvo.innerHTML = `<p>${esc(err.message)}</p>`;
        }
      };
      sheet.querySelector('[data-outras]').addEventListener('click', pedir);
      pedir();
    },
  });
}
