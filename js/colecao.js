// Fábrica de telas de coleção (hobbies, sonhos, memórias, filmes, lugares, receitas).
// Cada módulo descreve campos, filtros e como desenhar o cartão. A fábrica cuida de lista, busca, detalhes e edição.

import { db } from './db.js';
import { esc, fmtRelativo, normalizar } from './util.js';
import { icone, avatar, abrirSheet, abrirFormulario, hidratarFotos, imgFoto, comCarregando, toast } from './ui.js';
import { nomeModulo } from './nomes.js';
import { registrarAbridor } from './eventos.js';

/** Contexto atual (eu e parceiro), para quem abre itens fora da tela. */
export function contextoAtual() {
  const eu = db.eu;
  const outro = eu.slug === 'gabriel' ? 'amanda' : 'gabriel';
  const parceiro = db.perfis.find((p) => p.slug === outro) || { slug: outro, id: outro, nome: db.nome(outro) };
  return { eu, parceiro };
}

export function cabecalho({ titulo, sub = '', voltar = false, acao = '' }) {
  return `<header class="topo">
    ${voltar ? `<button type="button" class="voltar" data-acao="voltar">${icone('voltar', 20)}<span>Voltar</span></button>` : ''}
    <div class="topo-linha">
      <div class="topo-textos"><h1>${titulo}</h1>${sub ? `<p class="topo-sub">${sub}</p>` : ''}</div>
      ${acao}
    </div>
  </header>`;
}

export function vazio({ emoji = '✨', titulo = 'Nada por aqui ainda', texto = '', botao = '' }) {
  return `<div class="vazio"><div class="vazio-emoji">${emoji}</div><h3>${esc(titulo)}</h3>${texto ? `<p>${esc(texto)}</p>` : ''}${botao}</div>`;
}

export function chip(texto, classe = '') {
  return `<span class="chip ${classe}">${texto}</span>`;
}

export function botaoAdd(acao = 'novo', rotulo = 'Adicionar') {
  return `<button type="button" class="btn-icone btn-add" data-acao="${acao}" aria-label="${rotulo}">${icone('add', 22)}</button>`;
}

export function criarColecao(cfg) {
  const estado = { filtro: cfg.filtros?.[0]?.v ?? null, busca: '', modo: cfg.modos?.[0]?.v ?? null };

  function novo(ctx, valores) {
    abrirFormulario({
      titulo: cfg.tituloNovo || `Novo ${cfg.singular}`,
      campos: cfg.campos(ctx),
      valores: valores || cfg.padrao?.(ctx) || {},
      textoSalvar: 'Adicionar',
      aoSalvar: async (v) => {
        await db.adicionar(cfg.kind, cfg.antesDeSalvar ? cfg.antesDeSalvar(v, null) : v);
        toast(cfg.msgAdicionado || 'Adicionado 💛');
      },
    });
  }

  function editar(it, ctx) {
    abrirFormulario({
      titulo: `Editar ${cfg.singular}`,
      campos: cfg.campos(ctx, it),
      valores: it.data,
      aoSalvar: async (v) => {
        await db.atualizar(it.id, cfg.antesDeSalvar ? cfg.antesDeSalvar(v, it) : v);
        toast('Salvo');
      },
      aoExcluir: async () => {
        await db.remover(it.id);
        toast('Excluído');
      },
    });
  }

  function detalhe(it, ctx) {
    const d = it.data;
    const fotos = d.fotos || [];
    const autor = db.slugDe(it);
    const acoes = cfg.acoes?.(it, ctx) || [];
    abrirSheet({
      titulo: null,
      classe: 'sheet-detalhe',
      html: `
        ${fotos.length ? `<div class="carrossel ${fotos.length === 1 ? 'uma' : ''}">${fotos.map((r) => imgFoto(r, 'carrossel-foto')).join('')}</div>` : ''}
        <div class="detalhe">
          <h2 class="detalhe-titulo">${cfg.emojiDe ? `<span class="detalhe-emoji">${cfg.emojiDe(it)}</span>` : ''}${esc(cfg.tituloDe(it))}</h2>
          ${cfg.detalhe(it, ctx)}
          ${acoes.length ? `<div class="detalhe-acoes">${acoes.map((a, i) => `<button type="button" class="btn ${a.classe || 'btn-suave'}" data-acao-item="${i}">${a.icone ? icone(a.icone, 18) : ''}<span>${a.rotulo}</span></button>`).join('')}</div>` : ''}
          <div class="detalhe-rodape">
            <span class="autor">${autor ? avatar(autor, 'xs') : ''}${autor ? `Adicionado por ${esc(db.nome(autor))}` : ''} · ${fmtRelativo(it.created_at)}</span>
            <button type="button" class="btn btn-suave btn-pequeno" data-editar>${icone('editar', 16)}<span>Editar</span></button>
          </div>
        </div>`,
      aoAbrir: (sheet, fechar) => {
        sheet.dataset.itemId = it.id;
        hidratarFotos(sheet);
        cfg.aoAbrirDetalhe?.(sheet, it, ctx);
        sheet.addEventListener('click', (e) => {
          if (e.target.closest('[data-editar]')) {
            fechar();
            setTimeout(() => editar(db.item(it.id) || it, ctx), 200);
            return;
          }
          const b = e.target.closest('[data-acao-item]');
          if (b) {
            const a = acoes[Number(b.dataset.acaoItem)];
            comCarregando(b, async () => {
              const r = await a.fn(db.item(it.id) || it, ctx);
              if (r !== false) fechar();
            });
          }
        });
      },
    });
  }

  function view(el, ctx) {
    const todos = db.lista(cfg.kind);
    if (cfg.ordenar) todos.sort((a, b) => cfg.ordenar(a, b, ctx));
    const filtroAtual = cfg.filtros?.find((f) => f.v === estado.filtro) || cfg.filtros?.[0];
    const lista = filtroAtual?.fn ? todos.filter((it) => filtroAtual.fn(it, ctx)) : todos;

    let corpo = '';
    let grupoAtual = null;
    const nm = cfg.modulo ? nomeModulo(cfg.modulo) : { titulo: cfg.titulo, subMeu: '' };
    const modoAlt = cfg.modos && estado.modo !== cfg.modos[0].v;
    for (const it of lista) {
      if (cfg.agrupar) {
        const g = cfg.agrupar(it);
        if (g !== grupoAtual) {
          corpo += `<h3 class="grupo-titulo" data-grupo>${esc(g)}</h3>`;
          grupoAtual = g;
        }
      }
      const texto = normalizar([cfg.tituloDe(it), ...Object.values(it.data).filter((v) => typeof v === 'string')].join(' '));
      corpo += `<article class="card item-card ${cfg.classeCard?.(it, ctx) || ''}" data-id="${it.id}" data-texto="${esc(texto)}" role="button" tabindex="0">${cfg.card(it, ctx)}</article>`;
    }

    el.innerHTML = `<div class="page page-${cfg.kind}">
      ${cabecalho({ titulo: esc(nm.titulo), sub: nm.subMeu ? esc(nm.subMeu) : cfg.sub?.(todos, ctx) || '', voltar: !cfg.aba, acao: botaoAdd() })}
      ${cfg.modos ? `<div class="segmentado segmentado-icones">${cfg.modos.map((m) => `<button type="button" class="${estado.modo === m.v ? 'ativo' : ''}" data-modo="${m.v}">${icone(m.icone, 18)}<span>${m.l}</span></button>`).join('')}</div>` : ''}
      ${cfg.extraTopo ? cfg.extraTopo(ctx, todos) : ''}
      ${cfg.filtros ? `<div class="chips-filtro" role="tablist">${cfg.filtros
        .map((f) => {
          const n = f.fn ? todos.filter((it) => f.fn(it, ctx)).length : todos.length;
          return `<button type="button" class="chip-filtro ${f === filtroAtual ? 'ativo' : ''}" data-filtro="${esc(f.v)}">${f.l}<span class="contagem">${n}</span></button>`;
        })
        .join('')}</div>` : ''}
      ${modoAlt ? '<div data-modo-alt></div>' : ''}
      ${todos.length > 6 && !modoAlt ? `<label class="busca">${icone('busca', 18)}<input type="search" placeholder="Buscar" data-busca value="${esc(estado.busca)}" enterkeyhint="search"></label>` : ''}
      <div class="lista ${cfg.layout ? `lista-${cfg.layout}` : ''}" ${modoAlt ? 'hidden' : ''}>${corpo}</div>
      ${!lista.length && !modoAlt ? vazio(todos.length ? { emoji: '🔎', titulo: 'Nada neste filtro' } : { ...cfg.vazio, botao: `<button type="button" class="btn btn-primario" data-acao="novo">${icone('add', 18)}<span>${cfg.vazio?.botao || 'Adicionar'}</span></button>` }) : ''}
      <p class="sem-resultado" hidden>Nada encontrado.</p>
    </div>`;

    hidratarFotos(el);
    if (estado.busca) aplicarBusca(el, estado.busca);
    if (modoAlt) cfg.desenharModo(estado.modo, el.querySelector('[data-modo-alt]'), lista, ctx, { detalhe: (it) => detalhe(it, ctx) });

    el.onclick = (e) => {
      const f = e.target.closest('[data-filtro]');
      if (f) {
        estado.filtro = f.dataset.filtro;
        view(el, ctx);
        return;
      }
      const m = e.target.closest('[data-modo]');
      if (m) {
        estado.modo = m.dataset.modo;
        view(el, ctx);
        return;
      }
      if (e.target.closest('[data-acao="novo"]')) return novo(ctx);
      if (cfg.aoClicar?.(e, ctx, { novo: (v) => novo(ctx, v) })) return;
      const card = e.target.closest('.item-card');
      if (card) {
        const it = db.item(card.dataset.id);
        if (!it) return;
        const rapido = e.target.closest('[data-rapido]');
        if (rapido && cfg.acaoRapida) {
          if (rapido.dataset.ocupado) return; // evita a mesma ação duas vezes com toques rápidos
          rapido.dataset.ocupado = '1';
          comCarregando(null, () => cfg.acaoRapida(it, rapido.dataset.rapido, ctx)).finally?.(() => delete rapido.dataset.ocupado);
          return;
        }
        detalhe(it, ctx);
      }
    };
    el.oninput = (e) => {
      if (e.target.matches('[data-busca]')) {
        estado.busca = e.target.value;
        aplicarBusca(el, estado.busca);
      }
    };
    el.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target.classList?.contains('item-card')) e.target.click();
    };
  }

  // Para abrir este tipo de item a partir de uma notificação ou do calendário
  registrarAbridor(cfg.kind, (it) => detalhe(it, contextoAtual()));
  view.novo = novo;
  view.detalhe = detalhe;
  view.editar = editar;
  return view;
}

function aplicarBusca(el, termo) {
  const t = normalizar(termo.trim());
  let visiveis = 0;
  el.querySelectorAll('.item-card').forEach((c) => {
    const ok = !t || c.dataset.texto.includes(t);
    c.hidden = !ok;
    if (ok) visiveis++;
  });
  el.querySelectorAll('[data-grupo]').forEach((g) => (g.hidden = Boolean(t)));
  const s = el.querySelector('.sem-resultado');
  if (s) s.hidden = !(t && !visiveis);
}

// Utilitários para cartões
export function thumb(it, emoji, cor = '') {
  const f = it.data.fotos?.[0];
  if (f) return `<div class="thumb">${imgFoto(f, '', false)}</div>`;
  return `<div class="thumb thumb-emoji ${cor}">${emoji}</div>`;
}

export function linhaDetalhe(rotulo, valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  return `<div class="det-linha"><span class="det-rotulo">${esc(rotulo)}</span><span class="det-valor">${valor}</span></div>`;
}

export function blocoTexto(rotulo, texto) {
  if (!texto) return '';
  return `<div class="det-bloco"><span class="det-rotulo">${esc(rotulo)}</span><p>${esc(texto).replace(/\n/g, '<br>')}</p></div>`;
}
