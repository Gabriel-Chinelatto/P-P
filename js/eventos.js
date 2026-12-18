// Eventos: tudo o que um faz vira um recadinho para o outro.
// Alimenta o calendário (o que rolou em cada dia), o sino de notificações,
// o aviso que aparece na hora e as notificações no celular (push).

import { db } from './db.js';
import { VAPID_PUBLIC_KEY } from '../config.js';
import { esc, fmtData, hojeISO, MESES, SEMANA, pad, dataLocal, diasEntre } from './util.js';
import { icone, avatar, abrirSheet, hidratarFotos, toast, vibrar } from './ui.js';

const ROTAS = {
  hobby: 'hobbies',
  sonho: 'sonhos',
  memoria: 'calendario',
  filme: 'filmes',
  lugar: 'lugares',
  receita: 'receitas',
  presente: 'presentes',
  data: 'calendario',
  carta: 'cantinho/cartas',
  motivo: 'cantinho/potinho',
  resposta: 'cantinho/pergunta',
  foto_dia: 'agora',
  reacao: 'agora',
  comentario: 'agora',
  perfil_foto: 'inicio',
  pergunta_extra: 'cantinho/pergunta',
  retrospectiva: 'inicio',
  versiculo_ok: 'versiculos',
  treino: 'treino',
  treino_feito: 'treino',
};

const STATUS_HOBBY = {
  quero: (n) => `Quero muito experimentar ${n} com você 🌱`,
  fazendo: (n) => `Bora! ${n} agora tá rolando 🔥`,
  feito: (n) => `A gente experimentou ${n}! ✅`,
  pausado: (n) => `Dei uma pausinha em ${n} 💤`,
};

/** Transforma uma ação em um recadinho escrito em primeira pessoa. */
function gerar(acao, kind, antes, depois) {
  const d = depois?.data || {};
  const a = antes?.data || {};
  const eu = db.eu.slug;
  const mudou = (campo, valor) => d[campo] === valor && a[campo] !== valor;
  let texto = null;
  let emoji = '💛';

  if (acao === 'criar') {
    switch (kind) {
      case 'hobby': texto = `Coloquei "${d.nome}" nos nossos hobbies`; emoji = d.emoji || '🎨'; break;
      case 'sonho': texto = `Um dia a gente vai: ${d.titulo} ✨`; emoji = '🌍'; break;
      case 'memoria': texto = `Guardei uma memória nossa: ${d.titulo}`; emoji = '📸'; break;
      case 'filme': texto = `Coloquei ${d.titulo} na nossa fila`; emoji = '🍿'; break;
      case 'lugar': texto = `Achei um lugar pra gente ir: ${d.nome}`; emoji = '📍'; break;
      case 'receita': texto = `Salvei uma receita pra gente fazer: ${d.nome}`; emoji = '🍳'; break;
      case 'presente': texto = 'Atualizei minha lista de desejos 👀'; emoji = '🎁'; break;
      case 'data': texto = `Anotei uma data especial: ${d.titulo}`; emoji = '📅'; break;
      case 'carta':
        emoji = '💌';
        if (d.tipo === 'quando') texto = `Deixei uma cartinha pra quando você ${d.quando === 'outro' ? d.quando_outro : d.quando}`;
        else if (d.abrir_em && new Date(d.abrir_em) > new Date()) texto = `Escrevi uma cartinha pra você… mas ela só abre dia ${fmtData(new Date(d.abrir_em), { curto: true, ano: false })} 🔒`;
        else texto = 'Escrevi uma cartinha pra você, corre ler!';
        break;
      case 'motivo': texto = 'Coloquei um papelzinho novo no potinho 🫙'; emoji = '💛'; break;
      case 'resposta': texto = 'Respondi a pergunta do dia! Responde pra gente ver as duas 👀'; emoji = '💬'; break;
      case 'foto_dia': texto = d.atraso_min > 2 ? 'Postei nossa foto de hoje (atrasadinho 😅)' : 'Postei nossa foto de hoje na hora! ⚡'; emoji = '📸'; break;
      case 'reacao': texto = `Reagi à sua foto de hoje ${d.emoji}`; emoji = d.emoji || '😍'; break;
      case 'comentario': texto = `Comentei na sua foto: "${d.texto}"`; emoji = '💬'; break;
      case 'pergunta_extra': texto = 'Pedi uma pergunta extra pro Xuxu. Responde comigo? 💬'; emoji = '✨'; break;
      case 'versiculo_ok': texto = `Decorei o versículo da semana: ${d.ref} 📖`; emoji = '📖'; break;
      case 'treino': texto = d.dono === 'juntos' ? `Montei um treino pra gente: ${d.nome}` : `Montei um treino novo: ${d.nome}`; emoji = '🛠️'; break;
      case 'treino_feito': texto = d.juntos ? `A gente treinou junto: ${d.nome} (${d.duracao_min} min) 👫` : `Treinei hoje: ${d.nome} (${d.duracao_min} min)`; emoji = '💪'; break;
      case 'retrospectiva': {
        const [ano, mes] = String(d.mes || '').split('-').map(Number);
        texto = `A nossa retrospectiva de ${mes ? MESES[mes - 1] : 'mês'} chegou! Vem ver ✨`;
        emoji = '✨';
        break;
      }
      default: return null;
    }
  } else if (acao === 'editar') {
    switch (kind) {
      case 'hobby':
        if (d.status !== a.status && STATUS_HOBBY[d.status]) { texto = STATUS_HOBBY[d.status](d.nome); emoji = d.emoji || '🎨'; }
        else if (d.avaliacao?.[eu] && d.avaliacao?.[eu] !== a.avaliacao?.[eu]) { texto = `Dei ${d.avaliacao[eu]} ${d.avaliacao[eu] === 1 ? 'estrela' : 'estrelas'} pra ${d.nome}`; emoji = '⭐'; }
        break;
      case 'sonho': if (mudou('feito', true)) { texto = `Realizamos: ${d.titulo}! 🎉`; emoji = '🎉'; } break;
      case 'filme':
        if (mudou('status', 'visto')) { texto = `Vimos ${d.titulo}! 🎬`; emoji = '🍿'; }
        else if (d.notas?.[eu] && d.notas?.[eu] !== a.notas?.[eu]) { texto = `Dei ${d.notas[eu]} estrelas pra ${d.titulo}`; emoji = '⭐'; }
        break;
      case 'lugar': if (mudou('status', 'fomos')) { texto = `Fomos no ${d.nome}! Já quero voltar`; emoji = '📍'; } break;
      case 'receita': if (mudou('status', 'feita')) { texto = `A gente fez ${d.nome}! Ficou bom demais`; emoji = '👩‍🍳'; } break;
      case 'carta': if (d.aberta_em && !a.aberta_em) { texto = 'Abri sua cartinha… 🥹'; emoji = '💌'; } break;
      case 'motivo': if (d.lido && !a.lido) { texto = 'Tirei um papelzinho do potinho e meu coração derreteu'; emoji = '🫙'; } break;
      case 'perfil_foto': texto = 'Troquei minha foto de perfil 😄'; emoji = '🤳'; break;
      case 'treino_feito': if (d.forca?.[eu] && !a.forca?.[eu]) { texto = `Mandei força pro seu treino (${d.nome}) 💪`; emoji = '💪'; } break;
      default: break;
    }
  }
  if (!texto) return null;
  // Recadinhos sobre o que o outro escreveu vão para o autor
  const para = (kind === 'carta' || kind === 'treino_feito') && acao === 'editar' ? db.slugDe(depois) : undefined;
  return { texto, emoji, rota: ROTAS[kind] || 'inicio', push: vaiProCelular(acao, kind), ...(para ? { para } : {}) };
}

// Notificação no celular só do que é pra pessoa e pede resposta. O resto (lugar, hobby, filme…)
// aparece no sino e no resumo quando abre o app. A função "notificar" respeita o campo push.
const PUSH_AO_CRIAR = new Set(['carta', 'motivo', 'resposta', 'foto_dia', 'reacao', 'comentario', 'pergunta_extra', 'retrospectiva']);
const PUSH_AO_EDITAR = new Set(['carta', 'motivo', 'treino_feito']); // "abri sua cartinha", "tirei um papelzinho", "mandei força"
function vaiProCelular(acao, kind) {
  return acao === 'criar' ? PUSH_AO_CRIAR.has(kind) : PUSH_AO_EDITAR.has(kind);
}

db.definirGeradorEventos(gerar);

// ---------------------------------------------------------------- lidas e não lidas
// Tudo antes de "pp-visto" está lido. Depois disso, cada notificação fica não lida
// até ser tocada (pp-lidos) ou até tocar em "Ler tudo".
const chaveVisto = () => `pp-visto-${db.eu?.slug}`;
const chaveLidos = () => `pp-lidos-${db.eu?.slug}`;
const chaveResumo = () => `pp-resumo-${db.eu?.slug}`;

export function ultimoVisto() {
  let v = localStorage.getItem(chaveVisto());
  if (!v) {
    v = new Date(Date.now() - 3 * 864e5).toISOString();
    localStorage.setItem(chaveVisto(), v);
  }
  return v;
}

function lidos() {
  try {
    return new Set(JSON.parse(localStorage.getItem(chaveLidos()) || '[]'));
  } catch {
    return new Set();
  }
}

function avisarMudanca() {
  document.dispatchEvent(new CustomEvent('pp-vistos'));
}

/** "Ler tudo". */
export function marcarVisto() {
  localStorage.setItem(chaveVisto(), new Date().toISOString());
  localStorage.removeItem(chaveLidos());
  avisarMudanca();
}

/** Marca só algumas notificações como lidas (as que a pessoa tocou). */
export function marcarLidos(ids) {
  const v = ultimoVisto();
  const s = lidos();
  for (const id of ids) s.add(id);
  // Guarda só o que ainda importa (o que é mais novo que o "visto")
  const vivos = new Set(eventosDoOutro().filter((e) => e.created_at > v).map((e) => e.id));
  localStorage.setItem(chaveLidos(), JSON.stringify([...s].filter((id) => vivos.has(id))));
  avisarMudanca();
}

/** O resumo "Enquanto você tava fora" só aparece com coisa nova desde a última vez. */
export function marcarResumoVisto() {
  localStorage.setItem(chaveResumo(), new Date().toISOString());
}

export function eventosDoOutro() {
  return db.lista('evento').filter((e) => db.slugDe(e) !== db.eu.slug);
}

export function naoVistos() {
  const v = ultimoVisto();
  const l = lidos();
  return eventosDoOutro().filter((e) => e.created_at > v && !l.has(e.id));
}

// ---------------------------------------------------------------- abrir o que o evento aponta
let abridores = {};
/** Os módulos registram aqui como abrir cada tipo de item (evita importações circulares). */
export function registrarAbridor(kind, fn) {
  abridores[kind] = fn;
}

export function abrirReferencia(ev) {
  const d = ev.data || ev;
  const kind = d.ref_kind;
  const item = d.ref ? db.item(d.ref) : null;
  const rota = d.rota || ROTAS[kind] || 'inicio';
  if (abridores[kind] && item) {
    if (location.hash !== `#/${rota}`) location.hash = `#/${rota}`;
    setTimeout(() => abridores[kind](item), 120);
    return;
  }
  if (kind === 'carta' && !item) toast('Essa cartinha ainda tá trancadinha 🔒');
  location.hash = `#/${rota}`;
}

// ---------------------------------------------------------------- aviso na hora (banner)
const fila = [];
let mostrando = false;

export function mostrarBanner(ev) {
  fila.push(ev);
  if (!mostrando) proximoBanner();
}

const hhmm = (ts) => {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

let bannerAtual = null;

function proximoBanner() {
  const ev = fila.shift();
  if (!ev) {
    mostrando = false;
    bannerAtual = null;
    return;
  }
  mostrando = true;
  const real = ev.id === 'real';
  const autor = real ? null : db.slugDe(ev);
  const b = document.createElement('div');
  b.setAttribute('role', 'button');
  b.tabIndex = 0;
  b.className = `notif-banner${real ? ' notif-real' : ''}`;
  if (real) {
    b.innerHTML = `<span class="nr-anel"><span>⚡</span></span>
      <span class="notif-corpo"><span class="nr-rotulo">P&amp;P Real · agora</span><strong class="nr-titulo">${esc(ev.data.titulo || 'Hora do P&P Real!')}</strong><span class="nr-sub">Câmera de trás e da frente · <b data-nr-tempo>2:00</b></span></span>
      <span class="nr-camera">${icone('camera', 22)}</span>`;
  } else {
    b.innerHTML = `<span class="nb-av">${avatar(autor, 'md')}<i class="nb-tipo">${ev.data.emoji || '💛'}</i></span>
      <span class="notif-corpo"><span class="nb-topo"><strong>${esc(db.nome(autor))}</strong><small>agora</small></span><span class="nb-texto">${esc(ev.data.texto)}</span></span>`;
  }
  b.insertAdjacentHTML('beforeend', '<span class="nb-puxador" aria-hidden="true"></span>');
  document.body.append(b);
  bannerAtual = b;
  hidratarFotos(b);
  vibrar(real ? [30, 60, 30, 60, 30] : [10, 30, 10]);
  requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add('vis')));

  let relogio = null;
  if (real) {
    const fim = Date.now() + 120_000;
    const tick = () => {
      const r = Math.max(0, Math.ceil((fim - Date.now()) / 1000));
      const t = b.querySelector('[data-nr-tempo]');
      if (t) t.textContent = `${Math.floor(r / 60)}:${pad(r % 60)}`;
    };
    tick();
    relogio = setInterval(tick, 1000);
  }

  let saiu = false;
  const sair = (direcao = 'cima') => {
    if (saiu) return;
    saiu = true;
    clearTimeout(t);
    clearInterval(relogio);
    b.style.transition = '';
    b.style.transform = '';
    b.style.opacity = '';
    b.classList.add(direcao === 'cima' ? 'saindo' : 'saindo-lado');
    b.classList.remove('vis');
    setTimeout(() => {
      b.remove();
      proximoBanner();
    }, 380);
  };
  const t = setTimeout(sair, real ? 20000 : 6000);

  // Arrastar: pra cima some; pro lado também; solto no meio, volta pro lugar
  let x0 = null;
  let y0 = null;
  let dx = 0;
  let dy = 0;
  let t0 = 0;
  let arrastou = false;
  b.addEventListener('touchstart', (e) => {
    x0 = e.touches[0].clientX;
    y0 = e.touches[0].clientY;
    dx = dy = 0;
    t0 = Date.now();
    arrastou = false;
    b.style.transition = 'none';
  }, { passive: true });
  b.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dx = e.touches[0].clientX - x0;
    dy = e.touches[0].clientY - y0;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) arrastou = true;
    e.preventDefault();
    const lado = Math.abs(dx) > Math.abs(dy) * 1.2;
    const ty = lado ? 0 : dy < 0 ? dy : Math.sqrt(dy) * 3; // pra baixo, resiste
    const tx = lado ? dx : 0;
    b.style.transform = `translate(${tx}px, ${ty}px)`;
    b.style.opacity = String(Math.max(0.2, 1 - Math.max(Math.abs(tx) / 260, ty < 0 ? -ty / 160 : 0)));
  }, { passive: false });
  b.addEventListener('touchend', () => {
    if (y0 === null) return;
    const vel = Math.abs(dy) / Math.max(1, Date.now() - t0);
    const lado = Math.abs(dx) > Math.abs(dy) * 1.2;
    y0 = null;
    if (!lado && (dy < -36 || (dy < -12 && vel > 0.5))) return sair('cima');
    if (lado && Math.abs(dx) > 90) return sair('lado');
    b.style.transition = '';
    b.style.transform = '';
    b.style.opacity = '';
  });
  b.addEventListener('click', () => {
    if (arrastou) return;
    sair();
    if (!real) marcarLidos([ev.id]);
    abrirReferencia(ev);
  });
}

// ---------------------------------------------------------------- central de notificações
// Várias coisas iguais seguidas (ex.: 5 lugares em 10 minutos) viram uma linha só.
const AGRUPAR = {
  lugar: { prefixo: 'Achei um lugar pra gente ir: ', plural: (n) => `Achei ${n} lugares pra gente ir` },
  hobby: { prefixo: 'Coloquei "', plural: (n) => `Coloquei ${n} hobbies na nossa lista`, limpar: (t) => t.replace(/^Coloquei "|" nos nossos hobbies$/g, '') },
  filme: { prefixo: 'Coloquei ', plural: (n) => `Coloquei ${n} filmes e séries na nossa fila`, limpar: (t) => t.replace(/^Coloquei | na nossa fila$/g, '') },
  receita: { prefixo: 'Salvei uma receita pra gente fazer: ', plural: (n) => `Salvei ${n} receitas pra gente fazer` },
  sonho: { prefixo: 'Um dia a gente vai: ', plural: (n) => `Sonhei ${n} sonhos novos pra gente ✨`, limpar: (t) => t.replace(/^Um dia a gente vai: | ✨$/g, '') },
  data: { prefixo: 'Anotei uma data especial: ', plural: (n) => `Anotei ${n} datas especiais` },
  memoria: { prefixo: 'Guardei uma memória nossa: ', plural: (n) => `Guardei ${n} memórias nossas` },
  motivo: { prefixo: 'Coloquei um papelzinho', plural: (n) => `Coloquei ${n} papeizinhos novos no potinho 🫙`, semNomes: true },
};

function agrupar(lista) {
  const grupos = [];
  for (const ev of lista) {
    const k = ev.data.ref_kind;
    const regra = AGRUPAR[k];
    const ult = grupos.at(-1);
    const mesmoDia = ult && hojeISO(new Date(ult.evs.at(-1).created_at)) === hojeISO(new Date(ev.created_at));
    if (
      regra && ult && ult.kind === k && mesmoDia && db.slugDe(ult.evs[0]) === db.slugDe(ev) &&
      String(ev.data.texto || '').startsWith(regra.prefixo) && String(ult.evs[0].data.texto || '').startsWith(regra.prefixo) &&
      new Date(ult.evs.at(-1).created_at) - new Date(ev.created_at) < 90 * 60000
    ) {
      ult.evs.push(ev);
    } else grupos.push({ kind: k, evs: [ev] });
  }
  return grupos;
}

function rotuloDia(iso) {
  const d = dataLocal(iso);
  const dias = diasEntre(d, new Date());
  if (dias === 0) return 'Hoje';
  if (dias === 1) return 'Ontem';
  const semana = SEMANA[d.getDay()];
  const nome = semana[0].toUpperCase() + semana.slice(1);
  if (dias < 7) return `${nome}, ${fmtData(d, { curto: true, ano: false })}`;
  return fmtData(d, { ano: d.getFullYear() !== new Date().getFullYear() });
}

function linhaGrupo(g, naoLidas) {
  const ev = g.evs[0];
  const autor = db.slugDe(ev);
  const novo = g.evs.some((e) => naoLidas.has(e.id));
  const regra = AGRUPAR[g.kind];
  let texto = ev.data.texto;
  let detalhe = '';
  if (g.evs.length > 1) {
    texto = regra.plural(g.evs.length);
    if (!regra.semNomes) {
      const nomes = g.evs.map((e) => (regra.limpar ? regra.limpar(e.data.texto) : e.data.texto.slice(regra.prefixo.length)));
      detalhe = nomes.length > 3 ? `${nomes.slice(0, 2).join(', ')} e mais ${nomes.length - 2}` : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
    }
  }
  return `<button type="button" class="nc-item ${novo ? 'novo' : ''}" data-evs="${g.evs.map((e) => e.id).join(',')}">
    <span class="nb-av">${avatar(autor, 'md')}<i class="nb-tipo">${ev.data.emoji || '💛'}</i></span>
    <span class="nc-corpo">
      <span class="nc-topo"><strong>${esc(db.nome(autor))}</strong><time>${hhmm(ev.created_at)}</time></span>
      <span class="nc-texto">${esc(texto)}</span>
      ${detalhe ? `<span class="nc-detalhe">${esc(detalhe)}</span>` : ''}
    </span>
    ${novo ? '<span class="ponto-novo" aria-label="não lida"></span>' : ''}
  </button>`;
}

function htmlLista(lista, filtro) {
  const nl = new Set(naoVistos().map((e) => e.id));
  const mostrar = filtro === 'nao' ? lista.filter((e) => nl.has(e.id)) : lista;
  if (!mostrar.length) {
    return filtro === 'nao'
      ? '<div class="vazio nc-vazio"><div class="vazio-emoji">✨</div><h3>Tudo lido!</h3><p>Nenhuma novidade esperando por você.</p></div>'
      : '';
  }
  const porDia = new Map();
  for (const g of agrupar(mostrar)) {
    const dia = hojeISO(new Date(g.evs[0].created_at));
    if (!porDia.has(dia)) porDia.set(dia, []);
    porDia.get(dia).push(g);
  }
  return [...porDia]
    .map(([dia, gs]) => `<section class="nc-secao"><h4 class="nc-dia">${rotuloDia(dia)}</h4><div class="nc-bloco">${gs.map((g) => linhaGrupo(g, nl)).join('')}</div></section>`)
    .join('');
}

export function abrirCentral({ titulo = 'Notificações', so = null } = {}) {
  const lista = (so || eventosDoOutro()).slice(0, 150);
  const outro = db.eu.slug === 'gabriel' ? 'amanda' : 'gabriel';
  let filtro = 'todas';
  const barra = () => {
    const n = naoVistos().length;
    return `<div class="nc-barra">
      <div class="seg nc-seg" role="tablist">
        <button type="button" role="tab" class="${filtro === 'todas' ? 'ativo' : ''}" data-filtro="todas">Todas</button>
        <button type="button" role="tab" class="${filtro === 'nao' ? 'ativo' : ''}" data-filtro="nao">Não lidas${n ? ` <b>${n > 99 ? '99+' : n}</b>` : ''}</button>
      </div>
      <button type="button" class="nc-ler" data-ler-tudo ${n ? '' : 'disabled'}>${icone('check', 16)} Ler tudo</button>
    </div>`;
  };
  abrirSheet({
    titulo: esc(titulo),
    classe: 'sheet-notif',
    html: lista.length
      ? `<div data-nc-barra>${barra()}</div><div class="nc-lista" data-nc-lista>${htmlLista(lista, filtro)}</div>`
      : `<div class="vazio"><div class="vazio-emoji">🔔</div><h3>Tudo quietinho por aqui</h3><p>Quando ${esc(db.nome(outro))} fizer alguma coisa no app, aparece aqui.</p></div>`,
    aoAbrir: (sheet, fechar) => {
      const redesenhar = () => {
        const b = sheet.querySelector('[data-nc-barra]');
        const l = sheet.querySelector('[data-nc-lista]');
        if (!b || !l) return;
        b.innerHTML = barra();
        l.innerHTML = htmlLista(lista, filtro);
        hidratarFotos(l);
      };
      sheet.addEventListener('click', (e) => {
        const f = e.target.closest('[data-filtro]');
        if (f) {
          filtro = f.dataset.filtro;
          vibrar(8);
          return redesenhar();
        }
        if (e.target.closest('[data-ler-tudo]')) {
          marcarVisto();
          vibrar(12);
          redesenhar();
          return toast('Tudo marcado como lido ✓');
        }
        const b = e.target.closest('[data-evs]');
        if (!b) return;
        const ids = b.dataset.evs.split(',');
        marcarLidos(ids);
        const ev = db.item(ids[0]);
        fechar();
        if (ev) setTimeout(() => abrirReferencia(ids.length > 1 ? { data: { rota: ev.data.rota, ref_kind: null } } : ev), 250);
      });
    },
  });
}

/** Ao abrir o app: mostra o que o outro fez enquanto estava fora (só o que é novo desde o último resumo). */
export function resumoAoAbrir() {
  const desde = localStorage.getItem(chaveResumo()) || '';
  const nv = naoVistos().filter((e) => e.created_at > desde);
  marcarResumoVisto();
  if (!nv.length) return;
  const outro = db.eu.slug === 'gabriel' ? 'amanda' : 'gabriel';
  abrirCentral({ titulo: `Enquanto você tava fora, ${db.nome(outro)}…`, so: nv });
}

// ---------------------------------------------------------------- notificações no celular (push)
export function suportaPush() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export function appInstalado() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function base64ParaUint8(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function ativarNotificacoes() {
  if (!db.nuvem) throw new Error('As notificações no celular chegam depois que o app estiver publicado (falta ligar o Supabase) 😉');
  if (!appInstalado()) throw new Error('Primeiro instala o P&P na Tela de Início (Safari → Compartilhar → Adicionar à Tela de Início) e abre por lá.');
  if (!suportaPush()) throw new Error('Este celular não aceita notificações de site. Atualiza o iPhone para o iOS 16.4 ou mais novo.');
  if (!VAPID_PUBLIC_KEY) throw new Error('Falta configurar a chave das notificações (VAPID) no config.js.');
  const permissao = await Notification.requestPermission();
  if (permissao !== 'granted') throw new Error('Você não deixou o app mandar notificações. Dá pra liberar em Ajustes do iPhone → Notificações → P&P.');
  const reg = await navigator.serviceWorker.ready;
  let insc = await reg.pushManager.getSubscription();
  if (!insc) insc = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaUint8(VAPID_PUBLIC_KEY) });
  await db.salvarInscricaoPush(insc);
  localStorage.setItem('pp-push', 'sim');
  return true;
}

export function pushAtivo() {
  return localStorage.getItem('pp-push') === 'sim' && 'Notification' in window && Notification.permission === 'granted';
}

export { hojeISO };
