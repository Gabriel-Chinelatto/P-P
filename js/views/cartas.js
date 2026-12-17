// Cartinhas com data para abrir e cartas "abra quando…".

import { db } from '../db.js';
import { esc, fmtData, fmtDataHora, diasEntre, pad } from '../util.js';
import { icone, avatar, abrirSheet, abrirFormulario, toast, celebrar } from '../ui.js';
import { cabecalho, vazio, botaoAdd, contextoAtual } from '../colecao.js';
import { registrarAbridor } from '../eventos.js';
import { PRESETS_CARTA } from '../dados.js';

const estado = { aba: 'recebidas' };

function paraLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function descricaoAbertura(d) {
  if (d.tipo === 'quando') return `Abra quando ${d.quando === 'outro' ? d.quando_outro || '…' : d.quando}`;
  return '';
}

/** Cartas para mim que já podem ser abertas e ainda não foram. */
export function cartasNovas(ctx) {
  return db.lista('carta').filter((c) => c.data.para === ctx.eu.slug && !c.data.aberta_em && c.data.tipo !== 'quando');
}

function campos(ctx) {
  return [
    { nome: 'titulo', tipo: 'texto', rotulo: 'Título', dica: 'opcional', placeholder: 'Ex.: Para o nosso aniversário', max: 80 },
    {
      nome: 'tipo',
      tipo: 'escolha',
      rotulo: 'Quando pode abrir',
      opcoes: [
        { v: 'data', l: 'Numa data', e: '📅' },
        { v: 'quando', l: 'Abra quando…', e: '💌' },
      ],
    },
    { nome: 'abrir_em', tipo: 'datahora', rotulo: 'Libera em', dica: 'até lá fica trancada', mostrarSe: (v) => v.tipo === 'data' },
    {
      nome: 'quando',
      tipo: 'escolha',
      rotulo: 'Abra quando…',
      opcoes: [...PRESETS_CARTA.map((p) => ({ v: p, l: p })), { v: 'outro', l: 'outro…' }],
      grade: true,
      mostrarSe: (v) => v.tipo === 'quando',
    },
    { nome: 'quando_outro', tipo: 'texto', rotulo: 'Abra quando…', placeholder: 'Ex.: passar na prova', max: 60, mostrarSe: (v) => v.tipo === 'quando' && v.quando === 'outro' },
    { nome: 'texto', tipo: 'area', rotulo: `Para ${ctx.parceiro.nome}`, placeholder: 'Escreve com o coração…', linhas: 9, obrigatorio: true },
  ];
}

function preparar(v, ctx) {
  const r = { ...v, para: ctx.parceiro.slug };
  if (r.tipo === 'data') {
    r.abrir_em = r.abrir_em ? new Date(r.abrir_em).toISOString() : new Date().toISOString();
    r.quando = null;
    r.quando_outro = null;
  } else {
    r.abrir_em = null;
    if (!r.quando) r.quando = PRESETS_CARTA[0];
  }
  return r;
}

export function escreverCarta(ctx) {
  const amanha = new Date(Date.now() + 864e5);
  amanha.setHours(8, 0, 0, 0);
  abrirFormulario({
    titulo: 'Nova cartinha',
    campos: campos(ctx),
    valores: { tipo: 'data', abrir_em: paraLocal(amanha.toISOString()), quando: PRESETS_CARTA[0] },
    textoSalvar: 'Lacrar e enviar 💌',
    aoSalvar: async (v) => {
      await db.adicionar('carta', preparar(v, ctx));
      celebrar(['💌', '💛', '✨']);
      toast(`Cartinha lacrada para ${ctx.parceiro.nome} 💌`);
    },
  });
}

export function lerCarta(c, ctx = contextoAtual()) {
  const d = c.data;
  const autor = db.slugDe(c);
  const minha = autor === ctx.eu.slug;
  const primeiraVez = !minha && !d.aberta_em;
  abrirSheet({
    titulo: null,
    classe: 'sheet-carta',
    html: `<div class="carta-papel ${primeiraVez ? 'abrindo' : ''}">
        <div class="carta-topo">${avatar(autor, 'sm')}<span>De ${esc(db.nome(autor))} para ${esc(db.nome(d.para))}</span></div>
        ${d.titulo ? `<h2 class="carta-titulo">${esc(d.titulo)}</h2>` : ''}
        ${d.tipo === 'quando' ? `<p class="carta-quando">${esc(descricaoAbertura(d))}</p>` : ''}
        <div class="carta-texto">${esc(d.texto).replace(/\n/g, '<br>')}</div>
        <p class="carta-rodape">${fmtData(new Date(c.created_at))}${d.aberta_em ? ` · aberta em ${fmtDataHora(d.aberta_em)}` : ''}</p>
      </div>
      ${minha && !d.aberta_em ? `<button type="button" class="btn btn-suave btn-bloco" data-editar-carta>${icone('editar', 18)}<span>Editar cartinha</span></button>` : ''}`,
    aoAbrir: (sheet, fechar) => {
      sheet.addEventListener('click', (e) => {
        if (e.target.closest('[data-editar-carta]')) {
          fechar();
          setTimeout(() => editarCarta(c, ctx), 200);
        }
      });
    },
  });
  if (primeiraVez) {
    celebrar(['💌', '💛', '💕']);
    db.atualizar(c.id, { aberta_em: new Date().toISOString() }).catch(() => {});
  }
}

function editarCarta(c, ctx) {
  abrirFormulario({
    titulo: 'Editar cartinha',
    campos: campos(ctx),
    valores: { ...c.data, abrir_em: paraLocal(c.data.abrir_em) },
    aoSalvar: async (v) => {
      await db.atualizar(c.id, preparar(v, ctx));
      toast('Cartinha atualizada');
    },
    aoExcluir: async () => {
      await db.remover(c.id);
      toast('Cartinha apagada');
    },
  });
}

function envelope(c, ctx, { trancada = false } = {}) {
  const d = c.data || {};
  const autor = trancada ? c.autor : db.slugDe(c);
  if (trancada) {
    const quando = new Date(c.abrir_em);
    const dias = diasEntre(new Date(), quando);
    return `<article class="envelope trancado" data-trancada="${esc(c.abrir_em)}">
      <div class="envelope-selo">${icone('cadeado', 20)}</div>
      <div class="envelope-corpo">
        <h3>Uma cartinha de ${esc(db.nome(autor))}</h3>
        <p>Abre ${dias <= 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`} · ${fmtDataHora(c.abrir_em)}</p>
      </div>
    </article>`;
  }
  const nova = !d.aberta_em && d.para === ctx.eu.slug;
  return `<article class="envelope ${nova ? 'novo' : ''} ${d.tipo === 'quando' ? 'quando' : ''}" data-carta="${c.id}" role="button" tabindex="0">
    <div class="envelope-selo">${d.tipo === 'quando' ? '💌' : nova ? '💛' : icone('carta', 20)}</div>
    <div class="envelope-corpo">
      <h3>${d.tipo === 'quando' ? esc(descricaoAbertura(d)) : esc(d.titulo || `Cartinha de ${db.nome(autor)}`)}</h3>
      <p>${nova ? (d.tipo === 'quando' ? 'Guardada para o momento certo' : 'Nova! Toque para abrir') : d.aberta_em ? `Aberta em ${fmtData(new Date(d.aberta_em), { curto: true })}` : `Recebida ${fmtData(new Date(d.abrir_em || c.created_at), { curto: true })}`}</p>
    </div>
    ${nova && d.tipo !== 'quando' ? '<span class="ponto-novo"></span>' : icone('seta', 16)}
  </article>`;
}

function escrita(c) {
  const d = c.data;
  const trancada = d.abrir_em && new Date(d.abrir_em) > new Date();
  const status = d.aberta_em
    ? `✅ Aberta em ${fmtDataHora(d.aberta_em)}`
    : trancada
      ? `🔒 Libera ${fmtDataHora(d.abrir_em)}`
      : d.tipo === 'quando'
        ? `💌 ${descricaoAbertura(d)}`
        : '📬 Entregue, ainda não aberta';
  return `<article class="envelope escrita" data-carta="${c.id}" role="button" tabindex="0">
    <div class="envelope-selo">${icone('editar', 18)}</div>
    <div class="envelope-corpo"><h3>${esc(d.titulo || d.texto.slice(0, 40))}</h3><p>${status}</p></div>
    ${icone('seta', 16)}
  </article>`;
}

registrarAbridor('carta', (c) => lerCarta(db.item(c.id) || c));

export function cartas(el, ctx, { embutido = false } = {}) {
  const todas = db.lista('carta');
  const recebidas = todas.filter((c) => c.data.para === ctx.eu.slug);
  const escritas = todas.filter((c) => db.slugDe(c) === ctx.eu.slug);
  const normais = recebidas.filter((c) => c.data.tipo !== 'quando');
  const quando = recebidas.filter((c) => c.data.tipo === 'quando');
  const p = ctx.parceiro;

  el.innerHTML = `<div class="page ${embutido ? 'page-embutida' : ''}">
    ${embutido ? '' : cabecalho({ titulo: 'Cartinhas', sub: 'Escreve hoje, chega no dia certo', voltar: true, acao: botaoAdd('escrever', 'Escrever cartinha') })}
    <div class="segmentado" role="tablist">
      <button type="button" class="${estado.aba === 'recebidas' ? 'ativo' : ''}" data-aba="recebidas">Para mim</button>
      <button type="button" class="${estado.aba === 'escritas' ? 'ativo' : ''}" data-aba="escritas">Que escrevi</button>
    </div>
    ${
      estado.aba === 'recebidas'
        ? `<div class="lista" data-trancadas></div>
          ${normais.length ? `<div class="lista">${normais.map((c) => envelope(c, ctx)).join('')}</div>` : ''}
          ${quando.length ? `<h3 class="grupo-titulo">Abra quando…</h3><div class="lista">${quando.map((c) => envelope(c, ctx)).join('')}</div>` : ''}
          ${!recebidas.length ? `<div data-vazio-recebidas>${vazio({ emoji: '💌', titulo: 'Nenhuma cartinha por enquanto', texto: `Quando ${esc(p.nome)} te escrever, ela aparece aqui. Que tal você escrever a primeira?` })}</div>` : ''}`
        : `${escritas.length ? `<div class="lista">${escritas.map(escrita).join('')}</div>` : vazio({ emoji: '✍️', titulo: 'Você ainda não escreveu', texto: `Escreve pra ${esc(p.nome)} abrir numa data especial ou naquele dia difícil.` })}`
    }
    <button type="button" class="btn btn-primario btn-bloco btn-flutuante-espaco" data-acao="escrever">${icone('carta', 18)}<span>Escrever para ${esc(p.nome)}</span></button>
  </div>`;

  if (estado.aba === 'recebidas') {
    db.cartasFechadas().then((fechadas) => {
      const box = el.querySelector('[data-trancadas]');
      if (!box || !fechadas.length) return;
      box.innerHTML = fechadas.sort((a, b) => (a.abrir_em < b.abrir_em ? -1 : 1)).map((c) => envelope(c, ctx, { trancada: true })).join('');
      el.querySelector('[data-vazio-recebidas]')?.remove();
      // Chegou a hora da próxima cartinha com o app aberto? Busca de novo e ela aparece destrancada.
      clearTimeout(cartas.timer);
      const falta = new Date(fechadas[0].abrir_em) - Date.now();
      if (falta > 0 && falta < 86_400_000) cartas.timer = setTimeout(() => db.recarregar(true), falta + 1500);
    });
  }

  el.onclick = (e) => {
    const aba = e.target.closest('[data-aba]');
    if (aba) {
      estado.aba = aba.dataset.aba;
      cartas(el, ctx, { embutido });
      return;
    }
    if (e.target.closest('[data-acao="escrever"]')) return escreverCarta(ctx);
    const t = e.target.closest('[data-trancada]');
    if (t) return toast(`Calma, curiosidade! Essa cartinha só abre em ${fmtDataHora(t.dataset.trancada)} 🔒`);
    const c = e.target.closest('[data-carta]');
    if (c) {
      const carta = db.item(c.dataset.carta);
      if (carta) lerCarta(carta, ctx);
    }
  };
}
