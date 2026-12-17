// Retrospectiva do mês, no estilo das "stories" do Spotify Wrapped.
// Fica pronta no último dia de cada mês (o "dia 31") e aparece num aviso; o cartão fica na tela inicial
// até o dia 10 do mês seguinte. Dá pra rever qualquer mês pelo Calendário.
// No fim, o Xuxu escreve um resumo carinhoso (guardado como item "retrospectiva", igual para os dois).

import { db } from './db.js';
import { esc, pad, MESES, fmtData, tempoJuntos } from './util.js';
import { icone, avatar, vibrar, hidratarFotos, imgFoto } from './ui.js';
import { registrarAbridor } from './eventos.js';
import { chamarXuxu, mdXuxu } from './xuxu.js';

const nomeMes = (m) => MESES[m][0].toUpperCase() + MESES[m].slice(1);
const chaveMes = (ano, mes) => `${ano}-${pad(mes + 1)}`;
const media = (n) => {
  const v = Object.values(n || {}).filter(Boolean).map(Number);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
};

/** O mês cuja retrospectiva está "no ar" hoje (do último dia do mês até o dia 10 do seguinte). */
export function mesDaVez(hoje = new Date()) {
  const ultimo = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
  if (hoje.getDate() === ultimo) return { ano: hoje.getFullYear(), mes: hoje.getMonth() };
  if (hoje.getDate() <= 10) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
    return { ano: d.getFullYear(), mes: d.getMonth() };
  }
  return null;
}

/** Retrospectiva liberada? Só depois que o mês acabou (ou no último dia dele). */
export function mesLiberado(ano, mes, hoje = new Date()) {
  const ultimoDia = new Date(ano, mes + 1, 0);
  return hoje >= new Date(ultimoDia.getFullYear(), ultimoDia.getMonth(), ultimoDia.getDate());
}

/** Junta tudo o que aconteceu no mês. */
export function dadosDoMes(ano, mes) {
  const prefixo = chaveMes(ano, mes);
  const doMes = (v) => {
    if (!v) return false;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v.startsWith(prefixo);
    const d = new Date(v);
    return d.getFullYear() === ano && d.getMonth() === mes;
  };
  const eventos = db.lista('evento').filter((e) => doMes(e.created_at));
  const porRef = (kind) => eventos.filter((e) => e.data.ref_kind === kind);
  const memorias = db.lista('memoria').filter((m) => doMes(m.data.data)).sort((a, b) => (a.data.data < b.data.data ? -1 : 1));
  const lugaresFomos = db.lista('lugar').filter((l) => l.data.status === 'fomos' && doMes(l.updated_at));
  const lugaresNovos = db.lista('lugar').filter((l) => doMes(l.created_at) && l.data.status !== 'fomos');
  const filmesVistos = db.lista('filme').filter((f) => f.data.status === 'visto' && doMes(f.updated_at));
  const hobbies = db.lista('hobby').filter((h) => ['fazendo', 'feito'].includes(h.data.status) && doMes(h.updated_at));
  const sonhos = db.lista('sonho').filter((s) => s.data.feito && doMes(s.updated_at));
  const receitas = db.lista('receita').filter((r) => r.data.status === 'feita' && doMes(r.updated_at));
  const quem = { gabriel: 0, amanda: 0 };
  const porDia = {};
  for (const e of eventos) {
    const s = db.slugDe(e);
    if (s in quem) quem[s]++;
    const d = new Date(e.created_at).getDate();
    porDia[d] = (porDia[d] || 0) + 1;
  }
  const diaTop = Object.entries(porDia).sort((a, b) => b[1] - a[1])[0];
  const fimDoMes = new Date(ano, mes + 1, 0);
  const juntos = db.casal?.inicio ? tempoJuntos(db.casal.inicio, fimDoMes) : null;
  return {
    ano,
    mes,
    eventos,
    memorias,
    fotos: memorias.flatMap((m) => m.data.fotos || []).slice(0, 4),
    lugaresFomos: lugaresFomos.sort((a, b) => media(b.data.notas) - media(a.data.notas)),
    lugaresNovos,
    filmesVistos: filmesVistos.sort((a, b) => media(b.data.notas) - media(a.data.notas)),
    hobbies,
    sonhos,
    receitas,
    cartas: porRef('carta').filter((e) => /cartinha/i.test(e.data.texto) && !/Abri/.test(e.data.texto)).length,
    motivos: db.lista('motivo').filter((m) => doMes(m.created_at)).length,
    respostas: porRef('resposta').length,
    fotosDia: porRef('foto_dia').length,
    quem,
    diaTop: diaTop ? { dia: Number(diaTop[0]), n: diaTop[1] } : null,
    dias: juntos && juntos.dias > 0 ? juntos.dias : null,
  };
}

function lista(itens, fn, max = 4) {
  const l = itens.slice(0, max).map(fn);
  return `<ul class="rt-lista">${l.map((x) => `<li>${x}</li>`).join('')}${itens.length > max ? `<li class="rt-mais">e mais ${itens.length - max}…</li>` : ''}</ul>`;
}

function slides(d) {
  const s = [];
  const M = nomeMes(d.mes);
  s.push({
    cor: 'rt-c1',
    html: `<div class="rt-capa"><span class="rt-chip">P&amp;P · ${d.ano}</span><h1 class="rt-gigante">Nossa<br>retrospectiva<br>de <em>${M}</em></h1><p class="rt-sub">Toca do lado pra ir passando 👉</p><div class="rt-coracoes"><i>💛</i><i>💗</i><i>💕</i><i>💖</i></div></div>`,
  });
  if (d.eventos.length)
    s.push({
      cor: 'rt-c2',
      html: `<p class="rt-pre">Em ${M}, a gente registrou</p><strong class="rt-numero" data-contar="${d.eventos.length}">0</strong><p class="rt-pos">${d.eventos.length === 1 ? 'momento' : 'momentos'} no P&amp;P</p>${d.dias ? `<p class="rt-rodape">e já são <b>${d.dias}</b> dias juntos 💛</p>` : ''}`,
    });
  if (d.memorias.length)
    s.push({
      cor: 'rt-c3',
      html: `<p class="rt-pre">Memórias guardadas</p><strong class="rt-numero" data-contar="${d.memorias.length}">0</strong>${d.fotos.length ? `<div class="rt-fotos rt-f${d.fotos.length}">${d.fotos.map((f) => imgFoto(f, 'rt-foto', false)).join('')}</div>` : ''}${lista(d.memorias, (m) => `📸 ${esc(m.data.titulo)} <small>${fmtData(m.data.data, { curto: true, ano: false })}</small>`, 3)}`,
    });
  if (d.lugaresFomos.length || d.lugaresNovos.length) {
    const top = d.lugaresFomos.find((l) => media(l.data.notas));
    s.push({
      cor: 'rt-c4',
      html: d.lugaresFomos.length
        ? `<p class="rt-pre">A gente foi em</p><strong class="rt-numero" data-contar="${d.lugaresFomos.length}">0</strong><p class="rt-pos">${d.lugaresFomos.length === 1 ? 'lugar' : 'lugares'} de Limeira</p>${top ? `<div class="rt-destaque"><span>🏆 O favorito</span><b>${esc(top.data.nome)}</b><small>⭐ ${media(top.data.notas).toFixed(1)}</small></div>` : lista(d.lugaresFomos, (l) => `📍 ${esc(l.data.nome)}`, 3)}${d.lugaresNovos.length ? `<p class="rt-rodape">e salvamos mais ${d.lugaresNovos.length} pra conhecer 👀</p>` : ''}`
        : `<p class="rt-pre">Salvamos</p><strong class="rt-numero" data-contar="${d.lugaresNovos.length}">0</strong><p class="rt-pos">${d.lugaresNovos.length === 1 ? 'lugar novo' : 'lugares novos'} pra conhecer</p>${lista(d.lugaresNovos, (l) => `📌 ${esc(l.data.nome)}`, 3)}`,
    });
  }
  if (d.filmesVistos.length) {
    const top = d.filmesVistos.find((f) => media(f.data.notas));
    s.push({
      cor: 'rt-c5',
      html: `<p class="rt-pre">Pipoca em dia</p><strong class="rt-numero" data-contar="${d.filmesVistos.length}">0</strong><p class="rt-pos">${d.filmesVistos.length === 1 ? 'filme ou série visto' : 'filmes e séries vistos'}</p>${top ? `<div class="rt-destaque"><span>🍿 O preferido</span><b>${esc(top.data.titulo)}</b><small>⭐ ${media(top.data.notas).toFixed(1)}</small></div>` : lista(d.filmesVistos, (f) => `🎬 ${esc(f.data.titulo)}`, 3)}`,
    });
  }
  const vividos = [...d.hobbies.map((h) => `${h.data.emoji || '🎨'} ${esc(h.data.nome)}`), ...d.sonhos.map((x) => `🌍 ${esc(x.data.titulo)} <small>realizado!</small>`), ...d.receitas.map((r) => `🍳 ${esc(r.data.nome)}`)];
  if (vividos.length) s.push({ cor: 'rt-c6', html: `<p class="rt-pre">Coisas que a gente viveu</p><h2 class="rt-titulo">Hobbies, sonhos e receitas</h2>${lista(vividos, (x) => x, 5)}` });
  const cantinho = [
    ['💌', d.cartas, 'cartinhas'],
    ['🫙', d.motivos, 'papeizinhos no potinho'],
    ['💬', d.respostas, 'respostas do dia'],
    ['📸', d.fotosDia, 'fotos no P&P Real'],
  ].filter(([, n]) => n);
  if (cantinho.length) s.push({ cor: 'rt-c7', html: `<p class="rt-pre">No nosso cantinho</p><div class="rt-grade">${cantinho.map(([e, n, l]) => `<div><span>${e}</span><b data-contar="${n}">0</b><small>${l}</small></div>`).join('')}</div>` });
  const total = d.quem.gabriel + d.quem.amanda;
  if (total >= 4) {
    const lider = d.quem.amanda === d.quem.gabriel ? null : d.quem.amanda > d.quem.gabriel ? 'amanda' : 'gabriel';
    s.push({
      cor: 'rt-c8',
      html: `<p class="rt-pre">Quem mais movimentou o P&amp;P</p><div class="rt-placar">${['amanda', 'gabriel'].map((p) => `<div class="rt-pessoa">${avatar(p, 'lg')}<b>${esc(db.nome(p))}</b><div class="rt-barra"><i style="--v:${Math.round((d.quem[p] / total) * 100)}%"></i></div><small>${d.quem[p]}</small></div>`).join('')}</div><p class="rt-rodape">${lider ? `${esc(db.nome(lider))} levou essa 😄` : 'Empate! Time perfeito 🤝'}${d.diaTop ? `<br>O dia mais animado foi ${d.diaTop.dia} de ${MESES[d.mes]}` : ''}</p>`,
    });
  }
  s.push({ cor: 'rt-c9', xuxu: true, tempo: 14000, html: `<p class="rt-pre">O Xuxu escreveu pra vocês</p><div class="rt-xuxu" data-rt-xuxu><span class="rt-pensando"><i></i><i></i><i></i></span></div>` });
  const prox = nomeMes((d.mes + 1) % 12);
  s.push({ cor: 'rt-c1', fim: true, html: `<div class="rt-capa"><h1 class="rt-gigante">Que venha<br><em>${prox}</em> 💛</h1><p class="rt-sub">Obrigado por mais um mês juntos.</p><div class="rt-botoes"><button type="button" class="btn btn-claro" data-rt="denovo">${icone('atualizar', 18)}<span>Ver de novo</span></button><button type="button" class="btn btn-claro-borda" data-rt="fechar">Fechar</button></div></div>` });
  return s;
}

/** Texto do Xuxu do mês (gera uma vez e guarda para os dois). */
async function textoXuxu(d) {
  const chave = chaveMes(d.ano, d.mes);
  const salva = () => db.lista('retrospectiva').find((r) => r.data.mes === chave)?.data.texto;
  if (salva()) return salva();
  await db.recarregar(true).catch(() => {});
  if (salva()) return salva();
  const fatos = [
    `Mês: ${MESES[d.mes]} de ${d.ano}.`,
    d.memorias.length && `Memórias: ${d.memorias.map((m) => m.data.titulo).join('; ')}.`,
    d.lugaresFomos.length && `Lugares onde fomos: ${d.lugaresFomos.map((l) => l.data.nome).join(', ')}.`,
    d.filmesVistos.length && `Filmes/séries vistos: ${d.filmesVistos.map((f) => f.data.titulo).join(', ')}.`,
    d.hobbies.length && `Hobbies: ${d.hobbies.map((h) => h.data.nome).join(', ')}.`,
    d.sonhos.length && `Sonhos realizados: ${d.sonhos.map((s) => s.data.titulo).join(', ')}.`,
    `Acontecimentos do mês no app:\n${d.eventos.slice(0, 30).map((e) => `- ${db.nome(db.slugDe(e))}: ${e.data.texto}`).join('\n')}`,
  ].filter(Boolean);
  const texto = await chamarXuxu('retrospectiva', { pedido: fatos.join('\n') });
  try {
    await db.adicionar('retrospectiva', { mes: chave, texto });
  } catch {
    // O outro celular gravou primeiro: os dois veem o mesmo texto
    await db.recarregar(true).catch(() => {});
    return salva() || texto;
  }
  return texto;
}

// ---------------------------------------------------------------- as stories
export function abrirRetrospectiva(ano, mes) {
  const d = dadosDoMes(ano, mes);
  const lista = slides(d);
  localStorage.setItem(`pp-retro-vista-${db.eu?.slug}-${chaveMes(ano, mes)}`, '1');
  const tela = document.createElement('div');
  tela.className = 'retro';
  tela.innerHTML = `<div class="rt-barras">${lista.map(() => '<span><i></i></span>').join('')}</div>
    <button type="button" class="rt-fechar" data-rt="fechar" aria-label="Fechar">${icone('fechar', 22)}</button>
    <div class="rt-palco" data-rt-palco></div>`;
  document.body.append(tela);
  document.documentElement.classList.add('sem-rolagem');
  requestAnimationFrame(() => tela.classList.add('aberto'));
  const palco = tela.querySelector('[data-rt-palco]');
  const barras = [...tela.querySelectorAll('.rt-barras i')];
  let i = 0;
  let timer = null;
  let inicio = 0;
  let restante = 0;
  let pausado = false;
  let xuxu = null;

  const contar = () => {
    for (const el of palco.querySelectorAll('[data-contar]')) {
      const alvo = Number(el.dataset.contar);
      const t0 = performance.now();
      const passo = (t) => {
        const p = Math.min(1, (t - t0) / 900);
        el.textContent = Math.round(alvo * (1 - Math.pow(1 - p, 3)));
        if (p < 1 && el.isConnected) requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    }
  };

  const agendar = (ms) => {
    clearTimeout(timer);
    restante = ms;
    inicio = performance.now();
    const b = barras[i];
    b.style.transition = 'none';
    b.style.width = b.style.width || '0%';
    requestAnimationFrame(() => {
      b.style.transition = `width ${ms}ms linear`;
      b.style.width = '100%';
    });
    if (!lista[i].fim) timer = setTimeout(() => ir(i + 1), ms);
  };

  const mostrar = () => {
    const s = lista[i];
    barras.forEach((b, k) => {
      b.style.transition = 'none';
      b.style.width = k < i ? '100%' : '0%';
    });
    palco.className = `rt-palco ${s.cor}`;
    palco.innerHTML = `<div class="rt-slide">${s.html}</div>`;
    hidratarFotos(palco);
    contar();
    if (s.xuxu) {
      const alvo = palco.querySelector('[data-rt-xuxu]');
      (xuxu ||= textoXuxu(d))
        .then((t) => alvo.isConnected && (alvo.innerHTML = mdXuxu(t)))
        .catch(() => alvo.isConnected && (alvo.innerHTML = '<p>Vocês viveram um mês lindo. Que Deus continue cuidando de cada detalhe de vocês dois 💛</p>'));
    }
    agendar(s.tempo || 6500);
  };

  const ir = (n) => {
    if (n < 0) n = 0;
    if (n >= lista.length) return fechar();
    i = n;
    vibrar(6);
    mostrar();
  };

  const fechar = () => {
    clearTimeout(timer);
    tela.classList.remove('aberto');
    if (!document.querySelector('.sheet-fundo, .xuxu-chat')) document.documentElement.classList.remove('sem-rolagem');
    setTimeout(() => tela.remove(), 350);
    document.dispatchEvent(new CustomEvent('pp-retro-vista'));
  };

  // Segurar pausa; tocar na esquerda volta, na direita avança (igual às stories)
  let toque = 0;
  tela.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    toque = performance.now();
    pausado = true;
    clearTimeout(timer);
    restante -= performance.now() - inicio;
    const b = barras[i];
    b.style.width = getComputedStyle(b).width;
    b.style.transition = 'none';
  });
  // iOS cancela o toque (rolagem do sistema, notificação): só retoma, sem pular story
  tela.addEventListener('pointercancel', () => {
    if (!pausado) return;
    pausado = false;
    const b = barras[i];
    b.style.transition = `width ${Math.max(300, restante)}ms linear`;
    b.style.width = '100%';
    inicio = performance.now();
    if (!lista[i].fim) timer = setTimeout(() => ir(i + 1), Math.max(300, restante));
  });
  tela.addEventListener('pointerup', (e) => {
    if (e.target.closest('button') || !pausado) return;
    pausado = false;
    const segurou = performance.now() - toque > 250;
    if (!segurou) {
      const x = e.clientX / window.innerWidth;
      return ir(x < 0.33 ? i - 1 : i + 1);
    }
    const b = barras[i];
    b.style.transition = `width ${Math.max(300, restante)}ms linear`;
    b.style.width = '100%';
    inicio = performance.now();
    if (!lista[i].fim) timer = setTimeout(() => ir(i + 1), Math.max(300, restante));
  });
  tela.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rt]');
    if (!b) return;
    if (b.dataset.rt === 'fechar') fechar();
    if (b.dataset.rt === 'denovo') ir(0);
  });
  document.addEventListener('keydown', function tecla(e) {
    if (!tela.isConnected) return document.removeEventListener('keydown', tecla);
    if (e.key === 'Escape') fechar();
    if (e.key === 'ArrowRight') ir(i + 1);
    if (e.key === 'ArrowLeft') ir(i - 1);
  });
  mostrar();
}

// ---------------------------------------------------------------- avisos
/** Cartão na tela inicial enquanto a retrospectiva está "no ar". */
export function cartaoRetrospectiva() {
  const m = mesDaVez();
  if (!m || !dadosDoMes(m.ano, m.mes).eventos.length) return '';
  const vista = localStorage.getItem(`pp-retro-vista-${db.eu?.slug}-${chaveMes(m.ano, m.mes)}`);
  return `<button type="button" class="card retro-cartao ${vista ? '' : 'nova'}" data-retro="${m.ano}-${m.mes}">
    <span class="retro-cartao-e">✨</span>
    <span><strong>Nossa retrospectiva de ${MESES[m.mes]}</strong><small>${vista ? 'Toca pra ver de novo' : 'Chegou! Toca pra ver o nosso mês'}</small></span>
    ${icone('seta', 18)}
  </button>`;
}

/** Aviso (uma vez por mês) quando a retrospectiva fica pronta. */
export function avisarRetrospectiva() {
  const m = mesDaVez();
  if (!m || !db.eu) return;
  const chave = `pp-retro-vista-${db.eu.slug}-${chaveMes(m.ano, m.mes)}`;
  if (localStorage.getItem(chave) || localStorage.getItem(`${chave}-aviso`)) return;
  if (!dadosDoMes(m.ano, m.mes).eventos.length) return;
  localStorage.setItem(`${chave}-aviso`, '1');
  const aviso = document.createElement('div');
  aviso.className = 'retro-aviso';
  aviso.innerHTML = `<div class="retro-aviso-card">
    <div class="retro-aviso-arte"><span>✨</span><b>${nomeMes(m.mes)}</b><small>${m.ano}</small></div>
    <h2>A nossa retrospectiva de ${MESES[m.mes]} chegou!</h2>
    <p>Tudo o que a gente viveu este mês, num resuminho especial 💛</p>
    <button type="button" class="btn btn-primario btn-bloco" data-ra="ver">Ver agora</button>
    <button type="button" class="btn btn-suave btn-bloco" data-ra="depois">Depois</button>
  </div>`;
  document.body.append(aviso);
  requestAnimationFrame(() => aviso.classList.add('aberto'));
  aviso.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ra]');
    if (!b && e.target !== aviso) return;
    aviso.classList.remove('aberto');
    setTimeout(() => aviso.remove(), 300);
    if (b?.dataset.ra === 'ver') abrirRetrospectiva(m.ano, m.mes);
  });
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-retro]');
  if (!b) return;
  const [ano, mes] = b.dataset.retro.split('-').map(Number);
  abrirRetrospectiva(ano, mes);
});

// Tocar no recadinho "a retrospectiva chegou" abre as stories
registrarAbridor('retrospectiva', (it) => {
  const [ano, mes] = String(it.data.mes).split('-').map(Number);
  abrirRetrospectiva(ano, mes - 1);
});
