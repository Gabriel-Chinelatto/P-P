// P&P Real: uma foto nossa por dia, numa hora surpresa (igual para os dois).
// Tira a câmera de trás e a da frente juntas. A foto do outro só aparece depois que você posta a sua.

import { db } from '../db.js';
import { esc, hojeISO, hash, pad, fmtData, dataLocal, SEMANA } from '../util.js';
import { icone, avatar, abrirSheet, toast, vibrar, celebrar, comCarregando, hidratarFotos } from '../ui.js';
import { cabecalho, vazio, contextoAtual } from '../colecao.js';
import { nomeModulo } from '../nomes.js';
import { registrarAbridor } from '../eventos.js';

export const JANELA_MIN = 2;
const REACOES = ['😍', '🥹', '😂', '🔥', '🙏', '💛'];

/** Hora surpresa do dia: entre 10:00 e 21:59, sorteada pela data (igual nos dois celulares e no servidor). */
export function horaDoDia(dia = hojeISO()) {
  const minutos = 600 + (hash(`pp-real-${dia}`) % 720);
  const d = dataLocal(dia);
  d.setHours(Math.floor(minutos / 60), minutos % 60, 0, 0);
  return d;
}

const liberadoTeste = () => sessionStorage.getItem('pp-real-teste') === hojeISO();

export function estadoAgora(ctx = contextoAtual()) {
  const dia = hojeISO();
  const hora = horaDoDia(dia);
  const agora = new Date();
  const fotos = db.lista('foto_dia').filter((f) => f.data.dia === dia);
  const minha = fotos.find((f) => db.slugDe(f) === ctx.eu.slug);
  const dele = fotos.find((f) => db.slugDe(f) === ctx.parceiro.slug);
  const liberado = agora >= hora || liberadoTeste();
  const restante = hora.getTime() + JANELA_MIN * 60000 - agora.getTime();
  return { dia, hora, liberado, naJanela: liberado && restante > 0, restante, minha, dele };
}

const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

// ---------------------------------------------------------------- câmera
function pararStream(s) {
  s?.getTracks().forEach((t) => t.stop());
}

async function abrirStream(lado) {
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: lado === 'traseira' ? { ideal: 'environment' } : 'user', width: { ideal: 1920 }, height: { ideal: 1440 } },
    audio: false,
  });
}

function capturar(video, espelhar) {
  const c = document.createElement('canvas');
  const w = video.videoWidth || 1080;
  const h = video.videoHeight || 1440;
  // Recorta em 3:4 (retrato)
  const alvoW = Math.min(w, (h * 3) / 4);
  const alvoH = Math.min(h, (w * 4) / 3);
  c.width = alvoW;
  c.height = alvoH;
  const ctx = c.getContext('2d');
  if (espelhar) {
    ctx.translate(alvoW, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, (w - alvoW) / 2, (h - alvoH) / 2, alvoW, alvoH, 0, 0, alvoW, alvoH);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
}

/** Abre a câmera em tela cheia. Devolve { traseira: Blob, frontal: Blob } ou null. */
function abrirCamera() {
  return new Promise((resolver) => {
    const tela = document.createElement('div');
    tela.className = 'camera';
    tela.innerHTML = `
      <div class="camera-topo"><button type="button" class="btn-icone camera-fechar" aria-label="Fechar">${icone('fechar', 22)}</button><span class="camera-titulo">P&amp;P Real</span><span class="camera-tempo" data-tempo></span></div>
      <div class="camera-quadro">
        <video playsinline autoplay muted></video>
        <img class="camera-mini" hidden alt="">
        <p class="camera-dica" data-dica>Primeiro a de trás 📸</p>
      </div>
      <div class="camera-acoes">
        <button type="button" class="camera-virar btn-icone" data-virar aria-label="Trocar câmera">${icone('girar', 24)}</button>
        <button type="button" class="camera-disparo" data-disparo aria-label="Tirar foto"><span></span></button>
        <span class="camera-espaco"></span>
      </div>`;
    document.body.append(tela);
    document.documentElement.classList.add('sem-rolagem');
    requestAnimationFrame(() => tela.classList.add('aberta'));
    const video = tela.querySelector('video');
    const dica = tela.querySelector('[data-dica]');
    const mini = tela.querySelector('.camera-mini');
    let stream = null;
    let primeiro = 'traseira';
    let ocupado = false;
    const fotos = {};

    const fechar = (r) => {
      pararStream(stream);
      tela.classList.remove('aberta');
      document.documentElement.classList.remove('sem-rolagem');
      setTimeout(() => tela.remove(), 250);
      resolver(r);
    };

    const ligar = async (lado) => {
      pararStream(stream);
      stream = await abrirStream(lado);
      video.srcObject = stream;
      video.classList.toggle('espelho', lado === 'frontal');
      await video.play().catch(() => {});
      await new Promise((ok) => (video.readyState >= 2 ? ok() : video.addEventListener('loadeddata', ok, { once: true })));
    };

    const disparar = async () => {
      if (ocupado) return;
      ocupado = true;
      vibrar(15);
      const segundo = primeiro === 'traseira' ? 'frontal' : 'traseira';
      try {
        tela.classList.add('flash');
        setTimeout(() => tela.classList.remove('flash'), 180);
        fotos[primeiro] = await capturar(video, primeiro === 'frontal');
        mini.src = URL.createObjectURL(fotos[primeiro]);
        mini.hidden = false;
        dica.textContent = segundo === 'frontal' ? 'Agora sorri! 😄' : 'Agora a de trás 📸';
        await ligar(segundo);
        await new Promise((ok) => setTimeout(ok, 900));
        tela.classList.add('flash');
        setTimeout(() => tela.classList.remove('flash'), 180);
        fotos[segundo] = await capturar(video, segundo === 'frontal');
        vibrar(15);
        fechar({ traseira: fotos.traseira, frontal: fotos.frontal });
      } catch (e) {
        console.error(e);
        toast('A câmera travou. Tenta de novo?', 'erro');
        fechar(null);
      }
    };

    tela.querySelector('.camera-fechar').addEventListener('click', () => fechar(null));
    tela.querySelector('[data-disparo]').addEventListener('click', disparar);
    tela.querySelector('[data-virar]').addEventListener('click', async () => {
      if (ocupado) return;
      primeiro = primeiro === 'traseira' ? 'frontal' : 'traseira';
      dica.textContent = primeiro === 'traseira' ? 'Primeiro a de trás 📸' : 'Primeiro você 😄';
      try {
        await ligar(primeiro);
      } catch {
        toast('Não consegui trocar de câmera', 'erro');
      }
    });

    ligar('traseira').catch(() => {
      fechar('sem-camera');
    });
  });
}

/** Plano B (sem acesso direto à câmera): escolhe as duas fotos pelo seletor do iPhone. */
function escolherArquivos() {
  return new Promise((resolver) => {
    const fotos = {};
    abrirSheet({
      titulo: 'Tirar as duas fotos',
      classe: 'sheet-pequeno',
      html: `<p class="texto-2">O navegador não deixou abrir a câmera direto, então vai uma de cada vez 😉</p>
        <div class="botoes-coluna">
          <label class="btn btn-suave btn-bloco">${icone('camera', 18)}<span data-r="traseira">1. Câmera de trás</span><input type="file" accept="image/*" capture="environment" hidden data-lado="traseira"></label>
          <label class="btn btn-suave btn-bloco">${icone('pessoa', 18)}<span data-r="frontal">2. Câmera da frente</span><input type="file" accept="image/*" capture="user" hidden data-lado="frontal"></label>
          <button type="button" class="btn btn-primario btn-bloco" data-pronto disabled>Continuar</button>
        </div>`,
      aoAbrir: (sheet, fechar) => {
        sheet.addEventListener('change', (e) => {
          const i = e.target.closest('[data-lado]');
          if (!i?.files?.[0]) return;
          fotos[i.dataset.lado] = i.files[0];
          sheet.querySelector(`[data-r="${i.dataset.lado}"]`).textContent += ' ✓';
          sheet.querySelector('[data-pronto]').disabled = !(fotos.traseira && fotos.frontal);
        });
        sheet.querySelector('[data-pronto]').addEventListener('click', () => fechar(fotos));
      },
      aoFechar: (v) => resolver(v?.traseira && v?.frontal ? v : null),
    });
  });
}

/** Mostra a prévia e posta. */
function previaEPostar(fotos, ctx, tentativa = 1) {
  const urls = { traseira: URL.createObjectURL(fotos.traseira), frontal: URL.createObjectURL(fotos.frontal) };
  abrirSheet({
    titulo: 'Ficou bom?',
    classe: 'sheet-real',
    html: `<div class="real-foto grande" data-trocar-mini>
        <img class="real-principal" src="${urls.traseira}" alt="">
        <img class="real-mini" src="${urls.frontal}" alt="">
      </div>
      <label class="campo"><input type="text" name="legenda" maxlength="120" placeholder="Uma legenda (opcional)"></label>
      <div class="botoes-linha">
        <button type="button" class="btn btn-suave" data-de-novo>${icone('camera', 18)}<span>Tirar de novo</span></button>
        <button type="button" class="btn btn-primario" data-postar>Postar ⚡</button>
      </div>`,
    aoAbrir: (sheet, fechar) => {
      sheet.addEventListener('click', async (e) => {
        if (e.target.closest('[data-de-novo]')) {
          fechar();
          setTimeout(() => tirarFoto(ctx, tentativa + 1), 250);
          return;
        }
        const b = e.target.closest('[data-postar]');
        if (!b) return;
        await comCarregando(b, async () => {
          const est = estadoAgora(ctx);
          const [traseira, frontal] = await Promise.all([db.enviarFoto(fotos.traseira, { max: 1280, qualidade: 0.74 }), db.enviarFoto(fotos.frontal, { max: 720, qualidade: 0.74 })]);
          const atraso = Math.max(0, Math.round((Date.now() - est.hora.getTime()) / 60000));
          await db.adicionar('foto_dia', {
            dia: est.dia,
            traseira,
            frontal,
            legenda: sheet.querySelector('[name=legenda]').value.trim() || null,
            postada_em: new Date().toISOString(),
            atraso_min: est.liberado ? atraso : 0,
            tentativas: tentativa,
          });
          await db.recarregar(true); // agora a foto do outro pode aparecer
          celebrar(['⚡', '📸', '💛']);
          toast(atraso <= JANELA_MIN ? 'Postado na hora! ⚡' : 'Postado! (atrasadinho, mas valeu 😅)');
          fechar();
        });
      });
    },
    aoFechar: () => setTimeout(() => Object.values(urls).forEach((u) => URL.revokeObjectURL(u)), 1000),
  });
}

export async function tirarFoto(ctx = contextoAtual(), tentativa = 1) {
  let fotos = null;
  const podeCamera = navigator.mediaDevices?.getUserMedia && window.isSecureContext;
  if (podeCamera) {
    fotos = await abrirCamera();
    if (fotos === 'sem-camera') fotos = await escolherArquivos();
  } else fotos = await escolherArquivos();
  if (fotos) previaEPostar(fotos, ctx, tentativa);
}

// ---------------------------------------------------------------- cartão de uma foto
export function cartaoFoto(f, ctx, { compacto = false } = {}) {
  const d = f.data;
  const autor = db.slugDe(f);
  const reacoes = db.lista('reacao').filter((r) => r.data.foto === f.id);
  const comentarios = db.lista('comentario').filter((c) => c.data.foto === f.id).reverse();
  const minhaReacao = reacoes.find((r) => db.slugDe(r) === ctx.eu.slug);
  const postada = new Date(d.postada_em || f.created_at);
  const atraso = d.atraso_min > JANELA_MIN ? `<span class="chip chip-atraso">${d.atraso_min >= 60 ? `${Math.floor(d.atraso_min / 60)}h${pad(d.atraso_min % 60)}` : `${d.atraso_min} min`} atrasado</span>` : '<span class="chip chip-ok">⚡ na hora</span>';
  return `<article class="real-card" data-foto-dia="${f.id}">
    <header class="real-cab">${avatar(autor, 'sm')}<span><strong>${esc(db.nome(autor))}</strong><small>${hhmm(postada)} · ${fmtData(d.dia, { curto: true, ano: false })}${d.tentativas > 1 ? ` · 🔁 ${d.tentativas} tentativas` : ''}</small></span>${atraso}</header>
    <div class="real-foto" data-trocar-mini>
      <img class="real-principal" data-foto="${esc(d.traseira)}" alt="">
      <img class="real-mini" data-foto="${esc(d.frontal)}" alt="">
    </div>
    ${d.legenda ? `<p class="real-legenda">${esc(d.legenda)}</p>` : ''}
    ${
      compacto
        ? ''
        : `<div class="real-reacoes">
        ${reacoes.map((r) => `<span class="reacao-feita${db.slugDe(r) === ctx.eu.slug ? ' minha' : ''}" title="${esc(db.nome(db.slugDe(r)))}">${avatar(db.slugDe(r), 'xs')}${r.data.emoji}</span>`).join('')}
        ${autor !== ctx.eu.slug ? `<span class="reacao-opcoes">${REACOES.map((e) => `<button type="button" class="reacao ${minhaReacao?.data.emoji === e ? 'ativa' : ''}" data-reagir="${e}">${e}</button>`).join('')}</span>` : ''}
      </div>
      ${comentarios.length ? `<div class="real-comentarios">${comentarios.map((c) => `<p><strong>${esc(db.nome(db.slugDe(c)))}</strong> ${esc(c.data.texto)}</p>`).join('')}</div>` : ''}
      <form class="real-comentar" data-comentar><input type="text" name="texto" maxlength="200" placeholder="Comentar…" enterkeyhint="send"><button type="submit" class="btn-icone" aria-label="Enviar">${icone('seta', 18)}</button></form>`
    }
  </article>`;
}

function bloqueado(slug) {
  return `<article class="real-card real-bloqueado">
    <header class="real-cab">${avatar(slug, 'sm')}<span><strong>${esc(db.nome(slug))}</strong><small>já postou!</small></span></header>
    <div class="real-foto borrada"><span>🔒</span><p>Posta a sua pra ver a ${slug === 'amanda' ? 'dela' : 'dele'}</p></div>
  </article>`;
}

/** Redesenha só a parte de baixo de um cartão (reações e comentários), sem piscar a foto. */
function atualizarRodape(card, ctx) {
  const f = db.item(card.dataset.fotoDia);
  if (!f) return;
  const novo = document.createElement('div');
  novo.innerHTML = cartaoFoto(f, ctx);
  const n = novo.firstElementChild;
  for (const sel of ['.real-reacoes', '.real-comentarios']) {
    const velho = card.querySelector(sel);
    const fresco = n.querySelector(sel);
    if (velho && fresco) velho.replaceWith(fresco);
    else if (velho) velho.remove();
    else if (fresco) card.querySelector('.real-comentar')?.before(fresco);
  }
  hidratarFotos(card);
}

/** Liga as ações (reagir, comentar, trocar mini) dentro de um elemento. */
export function ligarAcoesFoto(raiz, ctx) {
  raiz.addEventListener('click', async (e) => {
    const troca = e.target.closest('[data-trocar-mini]');
    if (troca && e.target.closest('.real-mini')) {
      const p = troca.querySelector('.real-principal');
      const m = troca.querySelector('.real-mini');
      [p.src, m.src] = [m.src, p.src];
      return;
    }
    const r = e.target.closest('[data-reagir]');
    if (r) {
      const card = r.closest('[data-foto-dia]');
      const id = card.dataset.fotoDia;
      const emoji = r.dataset.reagir;
      const minha = db.lista('reacao').find((x) => x.data.foto === id && db.slugDe(x) === ctx.eu.slug);
      // Dois toques rápidos não podem criar duas reações
      if (card.dataset.reagindo) return;
      card.dataset.reagindo = '1';
      vibrar();
      // Mostra na hora (o banco confirma logo depois)
      const tirar = minha && minha.data.emoji === emoji;
      card.querySelectorAll('[data-reagir]').forEach((b) => b.classList.toggle('ativa', !tirar && b === r));
      card.querySelector('.reacao-feita.minha')?.remove();
      if (!tirar) {
        card.querySelector('.reacao-opcoes')?.insertAdjacentHTML('beforebegin', `<span class="reacao-feita minha estourar">${avatar(ctx.eu.slug, 'xs')}${emoji}</span>`);
        hidratarFotos(card);
      }
      comCarregando(null, async () => {
        try {
          if (tirar) await db.remover(minha.id);
          else if (minha) await db.atualizar(minha.id, { emoji });
          else await db.adicionar('reacao', { foto: id, emoji, dia: db.item(id)?.data.dia });
        } finally {
          delete card.dataset.reagindo;
          atualizarRodape(card, ctx);
        }
      });
    }
  });
  raiz.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-comentar]');
    if (!f) return;
    e.preventDefault();
    const t = f.elements.texto.value.trim();
    if (!t) return;
    const card = f.closest('[data-foto-dia]');
    const id = card.dataset.fotoDia;
    f.elements.texto.value = '';
    f.elements.texto.blur();
    vibrar();
    // Aparece na hora, meio apagadinho até o banco confirmar
    let lista = card.querySelector('.real-comentarios');
    if (!lista) {
      f.insertAdjacentHTML('beforebegin', '<div class="real-comentarios"></div>');
      lista = card.querySelector('.real-comentarios');
    }
    lista.insertAdjacentHTML('beforeend', `<p class="enviando"><strong>${esc(ctx.eu.nome)}</strong> ${esc(t)}</p>`);
    comCarregando(null, async () => {
      try {
        await db.adicionar('comentario', { foto: id, texto: t, dia: db.item(id)?.data.dia });
      } catch (err) {
        f.elements.texto.value = t;
        throw err;
      } finally {
        atualizarRodape(card, ctx);
      }
    });
  });
}

/** Painel com as fotos de um dia (usado pelo calendário e pelas notificações). */
export function abrirDia(dia, ctx = contextoAtual()) {
  const fotos = db.lista('foto_dia').filter((f) => f.data.dia === dia);
  const d = dataLocal(dia);
  let parar = null;
  abrirSheet({
    titulo: `${nomeModulo('agora').titulo} · ${SEMANA[d.getDay()]}, ${fmtData(dia, { curto: true, ano: false })}`,
    html: fotos.length ? `<div class="real-feed">${fotos.map((f) => cartaoFoto(f, ctx)).join('')}</div>` : vazio({ emoji: '📸', titulo: 'Nenhuma foto nesse dia' }),
    aoAbrir: (sheet) => {
      ligarAcoesFoto(sheet, ctx);
      // Enquanto o painel está aberto, o que o outro faz (reagir, comentar) aparece na hora
      let t = null;
      parar = db.aoMudar(() => {
        clearTimeout(t);
        t = setTimeout(() => {
          if (!sheet.isConnected) return parar?.();
          sheet.querySelectorAll('[data-foto-dia]').forEach((card) => {
            if (!card.dataset.reagindo && !card.contains(document.activeElement)) atualizarRodape(card, ctx);
          });
        }, 80);
      });
    },
    aoFechar: () => parar?.(),
  });
}

registrarAbridor('foto_dia', (f) => abrirDia(f.data.dia));
registrarAbridor('reacao', (r) => abrirDia(r.data.dia || db.item(r.data.foto)?.data.dia || hojeISO()));
registrarAbridor('comentario', (c) => abrirDia(c.data.dia || db.item(c.data.foto)?.data.dia || hojeISO()));

// ---------------------------------------------------------------- tela
let relogio = null;

export function agora(el, ctx) {
  clearInterval(relogio);
  const nm = nomeModulo('agora');
  const est = estadoAgora(ctx);
  const p = ctx.parceiro;
  const anteriores = new Map();
  for (const f of db.lista('foto_dia')) {
    if (f.data.dia === est.dia) continue;
    if (!anteriores.has(f.data.dia)) anteriores.set(f.data.dia, []);
    anteriores.get(f.data.dia).push(f);
  }
  const dias = [...anteriores.keys()].sort().reverse();
  const sequencia = (() => {
    let n = est.minha ? 1 : 0;
    const d = new Date();
    for (let i = 1; i < 400; i++) {
      d.setDate(d.getDate() - 1);
      const iso = hojeISO(d);
      if (db.lista('foto_dia').some((f) => f.data.dia === iso && db.slugDe(f) === ctx.eu.slug)) n++;
      else break;
    }
    return n;
  })();

  let topo;
  if (est.minha) {
    topo = `<div class="real-status ok"><span>✅</span><div><strong>Você já postou hoje</strong><small>A hora surpresa foi ${hhmm(est.hora)}${sequencia > 1 ? ` · 🔥 ${sequencia} dias seguidos` : ''}</small></div></div>`;
  } else if (est.naJanela) {
    topo = `<button type="button" class="real-status agora" data-tirar><span>⚡</span><div><strong>É agora! Hora do ${esc(nm.titulo)}</strong><small>Faltam <b data-contador>${Math.ceil(est.restante / 1000)}s</b> pra postar na hora</small></div>${icone('camera', 24)}</button>`;
  } else if (est.liberado) {
    topo = `<button type="button" class="real-status atrasado" data-tirar><span>⏰</span><div><strong>Bora postar a de hoje!</strong><small>A hora surpresa foi ${hhmm(est.hora)}. Ainda dá (atrasadinho 😅)</small></div>${icone('camera', 24)}</button>`;
  } else {
    topo = `<div class="real-status espera"><span>⏳</span><div><strong>Hoje ainda não chegou a hora</strong><small>Vai ser uma surpresa entre 10h e 22h. Quando chegar, eu aviso!</small></div></div>
      ${!db.nuvem ? '<button type="button" class="btn btn-suave btn-bloco btn-pequeno" data-liberar>🧪 Liberar agora (só no teste)</button>' : ''}`;
  }

  el.innerHTML = `<div class="page page-agora">
    ${cabecalho({ titulo: esc(nm.titulo), sub: esc(nm.sub) })}
    ${topo}
    <div class="real-feed">
      ${est.minha ? cartaoFoto(est.minha, ctx) : ''}
      ${est.dele ? cartaoFoto(est.dele, ctx) : est.minha ? `<div class="real-esperando">${avatar(p.slug, 'sm')}<span>${esc(p.nome)} ainda não postou hoje<span class="pontinhos"><i></i><i></i><i></i></span></span></div>` : '<div data-bloqueado></div>'}
    </div>
    ${
      dias.length
        ? `<h3 class="grupo-titulo">Nossos dias</h3>
          <div class="real-grade">${dias
            .slice(0, 60)
            .map((dia) => {
              const fs = anteriores.get(dia);
              const f = fs.find((x) => db.slugDe(x) === ctx.eu.slug) || fs[0];
              return `<button type="button" class="real-dia" data-dia="${dia}"><img data-foto="${esc(f.data.traseira)}" alt=""><span>${fmtData(dia, { curto: true, ano: false })}</span>${fs.length > 1 ? '<i class="real-dois">2</i>' : ''}</button>`;
            })
            .join('')}</div>`
        : !est.minha
          ? vazio({ emoji: '📸', titulo: 'Nosso primeiro P&P Real vem aí', texto: `Todo dia, numa hora surpresa, os dois tiram uma foto do que estão fazendo: câmera de trás e da frente juntas. A de ${p.nome} só aparece depois que você posta a sua.` })
          : ''
    }
  </div>`;

  hidratarFotos(el);
  ligarAcoesFoto(el.querySelector('.page-agora'), ctx);

  if (!est.minha && !est.dele) {
    db.quemPostou(est.dia).then((quem) => {
      const box = el.querySelector('[data-bloqueado]');
      if (box && (quem.includes(p.slug) || quem.includes(p.id))) box.outerHTML = bloqueado(p.slug);
    });
  }

  if (est.naJanela && !est.minha) {
    relogio = setInterval(() => {
      const c = el.querySelector('[data-contador]');
      if (!c) return clearInterval(relogio);
      const r = Math.ceil((estadoAgora(ctx).restante) / 1000);
      if (r <= 0) {
        clearInterval(relogio);
        agora(el, ctx);
      } else c.textContent = `${Math.floor(r / 60)}:${pad(r % 60)}`;
    }, 1000);
  }

  el.onclick = (e) => {
    if (e.target.closest('[data-tirar]')) return tirarFoto(ctx);
    if (e.target.closest('[data-liberar]')) {
      sessionStorage.setItem('pp-real-teste', hojeISO());
      return agora(el, ctx);
    }
    const d = e.target.closest('[data-dia]');
    if (d) abrirDia(d.dataset.dia, ctx);
  };
}

// ---------------------------------------------------------------- aviso dentro do app quando chega a hora
let alarme = null;
export function agendarAlertaAgora(aoChegar) {
  clearTimeout(alarme);
  const hora = horaDoDia();
  const falta = hora.getTime() - Date.now();
  if (falta <= 0 || falta > 864e5) return;
  alarme = setTimeout(() => {
    if (!db.eu) return;
    const est = estadoAgora();
    if (!est.minha) aoChegar?.();
  }, falta + 500);
}

