// Nosso calendário: memórias, datas especiais, fotos do P&P Real e tudo o que a gente fez no app, dia a dia.
// Para guardar uma memória, toca no dia.

import { db } from '../db.js';
import { esc, hojeISO, dataLocal, fmtData, MESES, SEMANA, pad } from '../util.js';
import { icone, avatar, abrirSheet, hidratarFotos, imgFoto } from '../ui.js';
import { cabecalho } from '../colecao.js';
import { nomeModulo } from '../nomes.js';
import { mesLiberado, dadosDoMes } from '../retrospectiva.js';
import { abrirReferencia } from '../eventos.js';
import { memorias } from './colecoes.js';
import { datasNoDia, datasEspeciais, textoContagem, abrirNovaData } from './datas.js';
import { cartaoFoto, ligarAcoesFoto } from './agora.js';

const estado = { ano: null, mes: null };
const diaDe = (ts) => hojeISO(new Date(ts));

/** Tudo o que aconteceu em cada dia de um mês. */
function indiceDoMes(ano, mes) {
  const prefixo = `${ano}-${pad(mes + 1)}`;
  const dias = new Map();
  const pegar = (dia) => {
    if (!dias.has(dia)) dias.set(dia, { memorias: [], fotos: [], eventos: [] });
    return dias.get(dia);
  };
  for (const m of db.lista('memoria')) if ((m.data.data || '').startsWith(prefixo)) pegar(m.data.data).memorias.push(m);
  for (const f of db.lista('foto_dia')) if ((f.data.dia || '').startsWith(prefixo)) pegar(f.data.dia).fotos.push(f);
  for (const e of db.lista('evento')) {
    const dia = diaDe(e.created_at);
    if (dia.startsWith(prefixo)) pegar(dia).eventos.push(e);
  }
  return dias;
}

function celula(dia, info, hoje) {
  const d = dataLocal(dia);
  const especiais = datasNoDia(dia);
  const capa = info?.memorias.find((m) => m.data.fotos?.length)?.data.fotos[0] || info?.fotos.find((f) => db.slugDe(f) === db.eu.slug)?.data.traseira || info?.fotos[0]?.data.traseira;
  const marcas = [];
  if (info?.memorias.length) marcas.push('<i class="m-memoria"></i>');
  if (info?.fotos.length) marcas.push('<i class="m-foto"></i>');
  if (info?.eventos.length) marcas.push('<i class="m-evento"></i>');
  return `<button type="button" class="cal-dia ${dia === hoje ? 'hoje' : ''} ${dia > hoje ? 'futuro' : ''} ${capa ? 'com-capa' : ''}" data-dia="${dia}" aria-label="${fmtData(dia)}">
    ${capa ? `<img data-foto="${esc(capa)}" alt="">` : ''}
    <span class="cal-n">${d.getDate()}</span>
    ${especiais.length ? `<span class="cal-especial">${especiais[0].emoji}</span>` : ''}
    ${marcas.length ? `<span class="cal-marcas">${marcas.join('')}</span>` : ''}
  </button>`;
}

export function calendario(el, ctx) {
  const hoje = hojeISO();
  if (estado.ano === null) {
    const h = new Date();
    estado.ano = h.getFullYear();
    estado.mes = h.getMonth();
  }
  const { ano, mes } = estado;
  const nm = nomeModulo('calendario');
  const indice = indiceDoMes(ano, mes);
  const primeiro = new Date(ano, mes, 1);
  const total = new Date(ano, mes + 1, 0).getDate();
  let grade = '';
  for (let i = 0; i < primeiro.getDay(); i++) grade += '<span class="cal-vazio"></span>';
  for (let n = 1; n <= total; n++) {
    const dia = `${ano}-${pad(mes + 1)}-${pad(n)}`;
    grade += celula(dia, indice.get(dia), hoje);
  }
  const memoriasMes = [...indice.values()].flatMap((i) => i.memorias).sort((a, b) => (a.data.data < b.data.data ? 1 : -1));
  const proximas = datasEspeciais().filter((x) => !x.passou).slice(0, 4);
  const nMem = db.lista('memoria').length;

  el.innerHTML = `<div class="page page-calendario">
    ${cabecalho({ titulo: esc(nm.titulo), sub: esc(nm.subMeu || (nMem ? `${nMem} ${nMem === 1 ? 'memória guardada' : 'memórias guardadas'} · toca num dia pra ver ou guardar` : 'Toca num dia pra guardar uma memória')) })}
    <section class="card cal-card">
      <div class="cal-nav">
        <button type="button" class="btn-icone" data-mes="-1" aria-label="Mês anterior">${icone('voltar', 20)}</button>
        <button type="button" class="cal-titulo" data-mes="0">${MESES[mes][0].toUpperCase() + MESES[mes].slice(1)} <span>${ano}</span></button>
        <button type="button" class="btn-icone" data-mes="1" aria-label="Próximo mês"><span class="girar-180">${icone('voltar', 20)}</span></button>
      </div>
      <div class="cal-semana">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((s) => `<span>${s}</span>`).join('')}</div>
      <div class="cal-grade">${grade}</div>
      <div class="cal-legenda"><span><i class="m-memoria"></i>memória</span><span><i class="m-foto"></i>P&amp;P Real</span><span><i class="m-evento"></i>coisas que a gente fez</span></div>
    </section>

    <button type="button" class="btn btn-primario btn-bloco" data-dia="${hoje}">${icone('add', 18)}<span>Guardar algo de hoje</span></button>

    ${
      proximas.length
        ? `<h3 class="grupo-titulo grupo-com-acao"><span>Próximas datas</span><button type="button" class="btn-link" data-ir="datas">ver todas</button></h3>
          <div class="lista">${proximas
            .map(
              (x) => `<article class="card data-mini" ${x.id ? `data-data-id="${x.id}"` : ''}>
              <span class="data-mini-e">${x.emoji}</span>
              <span class="data-mini-t"><strong>${esc(x.titulo)}</strong><small>${SEMANA[x.data.getDay()]}, ${fmtData(x.data, { curto: true })}</small></span>
              <span class="contagem-badge ${x.dias <= 7 ? 'perto' : ''}">${x.dias > 1 ? `<strong>${x.dias}</strong><small>dias</small>` : `<strong class="curto">${textoContagem(x.dias)}</strong>`}</span>
            </article>`
            )
            .join('')}</div>`
        : ''
    }

    ${
      mesLiberado(ano, mes) && dadosDoMes(ano, mes).eventos.length
        ? `<button type="button" class="card retro-cartao" data-retro="${ano}-${mes}"><span class="retro-cartao-e">✨</span><span><strong>Retrospectiva de ${MESES[mes]}</strong><small>Ver o nosso mês, estilo stories</small></span>${icone('seta', 18)}</button>`
        : ''
    }

    ${
      memoriasMes.length
        ? `<h3 class="grupo-titulo">Memórias de ${MESES[mes]}</h3>
          <div class="lista lista-linha-tempo">${memoriasMes
            .map(
              (m) => `<article class="card item-card memoria-card ${m.data.fotos?.length ? 'com-foto' : ''}" data-memoria="${m.id}" role="button" tabindex="0">
              ${m.data.fotos?.[0] ? `<div class="memoria-capa"><img data-foto="${esc(m.data.fotos[0])}" alt="" loading="lazy">${m.data.fotos.length > 1 ? `<span class="memoria-qtd">+${m.data.fotos.length - 1}</span>` : ''}</div>` : ''}
              <div class="memoria-corpo">
                <div class="memoria-data"><span>${fmtData(m.data.data, { curto: true })}</span>${m.data.humor ? `<span class="memoria-humor">${m.data.humor}</span>` : ''}</div>
                <h3 class="item-titulo">${esc(m.data.titulo)}</h3>
                ${m.data.frase ? `<p class="memoria-frase">“${esc(m.data.frase)}”</p>` : m.data.texto ? `<p class="memoria-texto">${esc(m.data.texto)}</p>` : ''}
              </div>
            </article>`
            )
            .join('')}</div>`
        : ''
    }
  </div>`;

  hidratarFotos(el);

  el.onclick = (e) => {
    const m = e.target.closest('[data-mes]');
    if (m) {
      const passo = Number(m.dataset.mes);
      if (passo === 0) {
        estado.ano = new Date().getFullYear();
        estado.mes = new Date().getMonth();
      } else {
        const d = new Date(estado.ano, estado.mes + passo, 1);
        estado.ano = d.getFullYear();
        estado.mes = d.getMonth();
      }
      calendario(el, ctx);
      return;
    }
    const dia = e.target.closest('[data-dia]');
    if (dia) return abrirDiaCalendario(dia.dataset.dia, ctx);
    const mem = e.target.closest('[data-memoria]');
    if (mem) {
      const it = db.item(mem.dataset.memoria);
      if (it) memorias.detalhe(it, ctx);
      return;
    }
    const dt = e.target.closest('[data-data-id]');
    if (dt) abrirReferencia({ data: { ref: dt.dataset.dataId, ref_kind: 'data', rota: 'calendario' } });
  };

  // Deslizar para trocar de mês
  const cal = el.querySelector('.cal-card');
  let x0 = null;
  cal.addEventListener('touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true });
  cal.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) < 60) return;
    const d = new Date(estado.ano, estado.mes + (dx < 0 ? 1 : -1), 1);
    estado.ano = d.getFullYear();
    estado.mes = d.getMonth();
    calendario(el, ctx);
  });
}

/** O painel de um dia: datas, fotos, memórias e o que rolou no app. */
export function abrirDiaCalendario(dia, ctx) {
  const hoje = hojeISO();
  const d = dataLocal(dia);
  const especiais = datasNoDia(dia);
  const mems = db.lista('memoria').filter((m) => m.data.data === dia);
  const fotos = db.lista('foto_dia').filter((f) => f.data.dia === dia);
  const eventos = db.lista('evento').filter((e) => diaDe(e.created_at) === dia).reverse();
  const futuro = dia > hoje;
  const titulo = dia === hoje ? 'Hoje' : `${SEMANA[d.getDay()][0].toUpperCase() + SEMANA[d.getDay()].slice(1)}, ${fmtData(dia, { ano: d.getFullYear() !== new Date().getFullYear() })}`;

  const html = `
    ${especiais.length ? `<div class="dia-especiais">${especiais.map((x) => `<span class="dia-especial" ${x.id ? `data-data-id="${x.id}"` : ''}>${x.emoji} ${esc(x.titulo)}</span>`).join('')}</div>` : ''}

    ${
      futuro
        ? `<button type="button" class="btn btn-suave btn-bloco" data-nova-data>${icone('calendario', 18)}<span>Marcar uma data especial nesse dia</span></button>`
        : `<button type="button" class="btn btn-primario btn-bloco" data-nova-memoria>${icone('memorias', 18)}<span>Guardar uma memória ${dia === hoje ? 'de hoje' : 'desse dia'}</span></button>`
    }

    ${mems.length ? `<h3 class="grupo-titulo">Memórias</h3><div class="lista">${mems.map((m) => `<button type="button" class="card dia-memoria" data-memoria="${m.id}">${m.data.fotos?.[0] ? imgFoto(m.data.fotos[0], 'dia-memoria-foto', false) : `<span class="dia-memoria-e">${m.data.humor || '📸'}</span>`}<span><strong>${esc(m.data.titulo)}</strong>${m.data.frase ? `<small>“${esc(m.data.frase)}”</small>` : m.data.local ? `<small>${esc(m.data.local)}</small>` : ''}</span>${icone('seta', 16)}</button>`).join('')}</div>` : ''}

    ${fotos.length ? `<h3 class="grupo-titulo">${esc(nomeModulo('agora').titulo)}</h3><div class="real-feed">${fotos.map((f) => cartaoFoto(f, ctx, { compacto: true })).join('')}</div>` : ''}

    ${
      eventos.length
        ? `<h3 class="grupo-titulo">O que rolou por aqui</h3>
          <div class="notif-lista">${eventos
            .map((ev) => {
              const autor = db.slugDe(ev);
              const h = new Date(ev.created_at);
              return `<button type="button" class="notif-linha" data-ev="${ev.id}">${avatar(autor, 'sm')}<span class="notif-corpo"><span>${esc(ev.data.texto)}</span><small>${ev.data.emoji || '💛'} ${esc(db.nome(autor))} · ${pad(h.getHours())}:${pad(h.getMinutes())}</small></span>${icone('seta', 14)}</button>`;
            })
            .join('')}</div>`
        : ''
    }

    ${!mems.length && !fotos.length && !eventos.length && !especiais.length ? `<p class="texto-2 centro dia-vazio">${futuro ? 'Esse dia ainda vai chegar 💛' : 'Nada guardado nesse dia ainda.'}</p>` : ''}`;

  abrirSheet({
    titulo: esc(titulo),
    classe: 'sheet-dia',
    html,
    aoAbrir: (sheet, fechar) => {
      ligarAcoesFoto(sheet, ctx);
      sheet.addEventListener('click', (e) => {
        if (e.target.closest('[data-nova-memoria]')) {
          fechar();
          setTimeout(() => memorias.novo(ctx, { data: dia }), 220);
          return;
        }
        if (e.target.closest('[data-nova-data]')) {
          fechar();
          setTimeout(() => abrirNovaData(dia), 220);
          return;
        }
        const m = e.target.closest('[data-memoria]');
        if (m) {
          const it = db.item(m.dataset.memoria);
          fechar();
          if (it) setTimeout(() => memorias.detalhe(it, ctx), 220);
          return;
        }
        const dd = e.target.closest('[data-data-id]');
        if (dd) {
          fechar();
          setTimeout(() => abrirReferencia({ data: { ref: dd.dataset.dataId, ref_kind: 'data', rota: 'calendario' } }), 220);
          return;
        }
        const ev = e.target.closest('[data-ev]');
        if (ev) {
          const item = db.item(ev.dataset.ev);
          fechar();
          if (item) setTimeout(() => abrirReferencia(item), 220);
        }
      });
    },
  });
}

