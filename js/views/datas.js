// Datas importantes: aniversários, datas do casal e contagem regressiva.

import { db } from '../db.js';
import { esc, fmtData, dataLocal, meiaNoite, diasEntre, proximaAnual, proximoMensal, hojeISO, SEMANA } from '../util.js';
import { icone, abrirFormulario, toast } from '../ui.js';
import { cabecalho, vazio, botaoAdd } from '../colecao.js';
import { registrarAbridor } from '../eventos.js';

/** Datas especiais que caem num dia (AAAA-MM-DD), para o calendário. */
export function datasNoDia(dia) {
  const d = dataLocal(dia);
  const r = [];
  const mesmoDiaMes = (iso) => {
    const b = dataLocal(iso);
    return b && b.getDate() === d.getDate() && b.getMonth() === d.getMonth() && d >= b;
  };
  const ini = db.casal?.inicio;
  if (ini) {
    const b = dataLocal(ini);
    if (dia === ini) r.push({ titulo: 'O dia em que tudo começou', emoji: '💛' });
    else if (mesmoDiaMes(ini)) {
      const anos = d.getFullYear() - b.getFullYear();
      r.push({ titulo: `${anos} ${anos === 1 ? 'ano' : 'anos'} de namoro`, emoji: '💍' });
    } else if (d > b) {
      const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      if (d.getDate() === Math.min(b.getDate(), ultimo)) {
        const meses = (d.getFullYear() - b.getFullYear()) * 12 + d.getMonth() - b.getMonth();
        r.push({ titulo: `${meses} ${meses === 1 ? 'mês' : 'meses'} juntos`, emoji: '💕' });
      }
    }
  }
  for (const p of db.perfis) {
    if (p.aniversario && mesmoDiaMes(p.aniversario)) r.push({ titulo: `Aniversário ${p.slug === 'amanda' ? 'da' : 'do'} ${p.nome}`, emoji: '🎂' });
  }
  for (const it of db.lista('data')) {
    const dd = it.data;
    if (dd.anual ? mesmoDiaMes(dd.data) : dd.data === dia) r.push({ titulo: dd.titulo, emoji: dd.emoji || '📅', id: it.id });
  }
  return r;
}

export function editarData(it) {
  abrirFormulario({
    titulo: 'Editar data',
    campos: campos(),
    valores: it.data,
    aoSalvar: async (v) => {
      await db.atualizar(it.id, v);
      toast('Salvo');
    },
    aoExcluir: async () => {
      await db.remover(it.id);
      toast('Apaguei essa data');
    },
  });
}
registrarAbridor('data', (it) => editarData(db.item(it.id) || it));

const EMOJIS = ['📅', '🎂', '💍', '💕', '✈️', '🎉', '🏠', '🐶', '🎓', '👪', '🎄', '⭐'].map((e) => ({ v: e, l: '', e }));

/** Lista de datas especiais (automáticas + cadastradas), das mais próximas às mais distantes. */
export function datasEspeciais() {
  const hoje = meiaNoite();
  const r = [];
  const ini = db.casal?.inicio;
  if (ini) {
    const base = dataLocal(ini);
    const anual = proximaAnual(ini);
    const anos = anual.getFullYear() - base.getFullYear();
    if (anos > 0) r.push({ titulo: `${anos} ${anos === 1 ? 'ano' : 'anos'} de namoro`, emoji: '💍', data: anual, auto: true });
    const mensal = proximoMensal(ini);
    if (mensal) {
      const meses = (mensal.getFullYear() - base.getFullYear()) * 12 + mensal.getMonth() - base.getMonth();
      if (meses % 12 !== 0) r.push({ titulo: `${meses} ${meses === 1 ? 'mês' : 'meses'} juntos`, emoji: '💕', data: mensal, auto: true, mensal: true });
    }
  }
  for (const p of db.perfis) {
    if (!p.aniversario) continue;
    const d = proximaAnual(p.aniversario);
    const idade = d.getFullYear() - dataLocal(p.aniversario).getFullYear();
    r.push({ titulo: `Aniversário ${p.slug === 'amanda' ? 'da' : 'do'} ${p.nome}`, detalhe: idade > 0 && idade < 120 ? `${idade} anos` : '', emoji: '🎂', data: d, auto: true });
  }
  for (const it of db.lista('data')) {
    const dd = it.data;
    const d = dd.anual ? proximaAnual(dd.data) : dataLocal(dd.data);
    if (!d) continue;
    const anos = dd.anual ? d.getFullYear() - dataLocal(dd.data).getFullYear() : 0;
    r.push({ titulo: dd.titulo, detalhe: dd.anual && anos > 0 ? `${anos} ${anos === 1 ? 'ano' : 'anos'}` : '', emoji: dd.emoji || '📅', data: d, id: it.id });
  }
  for (const x of r) {
    x.dias = diasEntre(hoje, x.data);
    x.passou = x.dias < 0;
  }
  return r.sort((a, b) => (a.passou !== b.passou ? (a.passou ? 1 : -1) : a.passou ? b.dias - a.dias : a.dias - b.dias));
}

export function textoContagem(dias) {
  if (dias === 0) return 'Hoje!';
  if (dias === 1) return 'Amanhã';
  if (dias < 0) return `há ${-dias} ${dias === -1 ? 'dia' : 'dias'}`;
  return `em ${dias} dias`;
}

function linha(x) {
  return `<article class="card data-card ${x.dias === 0 ? 'hoje' : ''} ${x.passou ? 'passou' : ''}" ${x.id ? `data-id="${x.id}"` : 'data-auto'} role="button" tabindex="0">
    <div class="data-folha"><span>${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][x.data.getMonth()]}</span><strong>${x.data.getDate()}</strong></div>
    <div class="item-corpo">
      <h3 class="item-titulo">${x.emoji} ${esc(x.titulo)}</h3>
      <p class="item-sub">${SEMANA[x.data.getDay()]}, ${fmtData(x.data)}${x.detalhe ? ` · ${esc(x.detalhe)}` : ''}${x.auto ? ' · automática' : ''}</p>
    </div>
    <span class="contagem-badge ${x.dias <= 7 && !x.passou ? 'perto' : ''}">${x.dias > 1 ? `<strong>${x.dias}</strong><small>dias</small>` : `<strong class="curto">${textoContagem(x.dias)}</strong>`}</span>
  </article>`;
}

function campos() {
  return [
    { nome: 'titulo', tipo: 'texto', rotulo: 'Nome da data', placeholder: 'Ex.: Aniversário da sogra', obrigatorio: true, max: 80 },
    { nome: 'data', tipo: 'data', rotulo: 'Data', obrigatorio: true },
    { nome: 'anual', tipo: 'interruptor', rotulo: 'Repete todo ano' },
    { nome: 'emoji', tipo: 'escolha', rotulo: 'Ícone', opcoes: EMOJIS, grade: true },
  ];
}

export function abrirNovaData(data = hojeISO()) {
  abrirFormulario({
    titulo: 'Nova data',
    campos: campos(),
    valores: { anual: true, emoji: '📅', data },
    textoSalvar: 'Adicionar',
    aoSalvar: async (v) => {
      await db.adicionar('data', v);
      toast('Anotado no nosso calendário 📅');
    },
  });
}

export function datas(el) {
  const lista = datasEspeciais();
  const futuras = lista.filter((x) => !x.passou);
  const passadas = lista.filter((x) => x.passou);
  const temInicio = Boolean(db.casal?.inicio);
  const temAniv = db.perfis.some((p) => p.aniversario);

  el.innerHTML = `<div class="page">
    ${cabecalho({ titulo: 'Datas importantes', sub: futuras.length ? `A próxima é ${futuras[0].dias === 0 ? 'hoje' : textoContagem(futuras[0].dias)}` : 'Pra gente nunca esquecer nada', voltar: true, acao: botaoAdd() })}
    ${!temInicio || !temAniv ? `<button type="button" class="card dica-card" data-ir="ajustes">${icone('brilho', 20)}<span>${!temInicio ? 'Coloca a data em que a gente começou' : 'Coloca nossos aniversários'} nos Ajustes pras datas automáticas aparecerem.</span>${icone('seta', 16)}</button>` : ''}
    ${futuras.length ? `<h3 class="grupo-titulo">Próximas</h3><div class="lista">${futuras.map(linha).join('')}</div>` : ''}
    ${passadas.length ? `<h3 class="grupo-titulo">Já passaram</h3><div class="lista">${passadas.map(linha).join('')}</div>` : ''}
    ${!lista.length ? vazio({ emoji: '📅', titulo: 'Nenhuma data ainda', texto: 'Aniversários, datas da família, viagens: tudo com contagem regressiva.', botao: `<button type="button" class="btn btn-primario" data-acao="novo">${icone('add', 18)}<span>Adicionar data</span></button>` }) : ''}
  </div>`;

  el.onclick = (e) => {
    if (e.target.closest('[data-acao="novo"]')) return abrirNovaData();
    if (e.target.closest('[data-auto]')) return toast('Essa data é automática, ela vem dos Ajustes 😉');
    const card = e.target.closest('.data-card[data-id]');
    if (card) {
      const it = db.item(card.dataset.id);
      if (it) editarData(it);
    }
  };
}
