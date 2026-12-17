// Eventos: tudo o que um faz vira um recadinho para o outro.
// Alimenta o calendário (o que rolou em cada dia), o sino de notificações,
// o aviso que aparece na hora e as notificações no celular (push).

import { db } from './db.js';
import { VAPID_PUBLIC_KEY } from '../config.js';
import { esc, fmtData, fmtRelativo, hojeISO, MESES } from './util.js';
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
      default: break;
    }
  }
  if (!texto) return null;
  // Recadinhos sobre o que o outro escreveu vão para o autor
  const para = kind === 'carta' && acao === 'editar' ? db.slugDe(depois) : undefined;
  return { texto, emoji, rota: ROTAS[kind] || 'inicio', ...(para ? { para } : {}) };
}

db.definirGeradorEventos(gerar);

// ---------------------------------------------------------------- não vistos
const chaveVisto = () => `pp-visto-${db.eu?.slug}`;

export function ultimoVisto() {
  let v = localStorage.getItem(chaveVisto());
  if (!v) {
    v = new Date(Date.now() - 3 * 864e5).toISOString();
    localStorage.setItem(chaveVisto(), v);
  }
  return v;
}

export function marcarVisto() {
  localStorage.setItem(chaveVisto(), new Date().toISOString());
  document.dispatchEvent(new CustomEvent('pp-vistos'));
}

export function eventosDoOutro() {
  return db.lista('evento').filter((e) => db.slugDe(e) !== db.eu.slug);
}

export function naoVistos() {
  const v = ultimoVisto();
  return eventosDoOutro().filter((e) => e.created_at > v);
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

function proximoBanner() {
  const ev = fila.shift();
  if (!ev) {
    mostrando = false;
    return;
  }
  mostrando = true;
  const autor = ev.id === 'real' ? null : db.slugDe(ev);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'notif-banner';
  b.innerHTML = `${autor ? avatar(autor, 'md') : '<span class="avatar av-md av-pp">P&amp;P</span>'}<span class="notif-corpo"><strong>${autor ? esc(db.nome(autor)) : 'P&amp;P'} <small>agora</small></strong><span>${esc(ev.data.texto)}</span></span><span class="notif-emoji">${ev.data.emoji || '💛'}</span>`;
  document.body.append(b);
  hidratarFotos(b);
  vibrar([10, 30, 10]);
  requestAnimationFrame(() => b.classList.add('vis'));
  const sair = () => {
    b.classList.remove('vis');
    setTimeout(() => {
      b.remove();
      proximoBanner();
    }, 350);
  };
  const t = setTimeout(sair, 5500);
  b.addEventListener('click', () => {
    clearTimeout(t);
    sair();
    marcarVisto();
    abrirReferencia(ev);
  });
  let y0 = null;
  b.addEventListener('touchstart', (e) => (y0 = e.touches[0].clientY), { passive: true });
  b.addEventListener('touchmove', (e) => {
    if (y0 !== null && e.touches[0].clientY - y0 < -25) {
      y0 = null;
      clearTimeout(t);
      sair();
    }
  }, { passive: true });
}

// ---------------------------------------------------------------- central de notificações
function linhaEvento(ev, vistoEm) {
  const autor = db.slugDe(ev);
  const novo = vistoEm && ev.created_at > vistoEm;
  return `<button type="button" class="notif-linha ${novo ? 'novo' : ''}" data-ev="${ev.id}">
    ${avatar(autor, 'md')}
    <span class="notif-corpo"><span>${esc(ev.data.texto)}</span><small>${ev.data.emoji || '💛'} ${fmtRelativo(ev.created_at)}</small></span>
    ${novo ? '<span class="ponto-novo"></span>' : ''}
  </button>`;
}

export function abrirCentral({ titulo = 'Notificações', so = null } = {}) {
  const visto = ultimoVisto();
  const lista = (so || eventosDoOutro()).slice(0, 80);
  const outro = db.eu.slug === 'gabriel' ? 'amanda' : 'gabriel';
  abrirSheet({
    titulo: esc(titulo),
    html: lista.length
      ? `<div class="notif-lista">${lista.map((e) => linhaEvento(e, visto)).join('')}</div>`
      : `<div class="vazio"><div class="vazio-emoji">🔔</div><h3>Tudo quietinho por aqui</h3><p>Quando ${esc(db.nome(outro))} fizer alguma coisa no app, aparece aqui.</p></div>`,
    aoAbrir: (sheet, fechar) => {
      hidratarFotos(sheet);
      sheet.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ev]');
        if (!b) return;
        const ev = db.item(b.dataset.ev);
        fechar();
        if (ev) setTimeout(() => abrirReferencia(ev), 250);
      });
    },
    aoFechar: marcarVisto,
  });
}

/** Ao abrir o app: mostra o que o outro fez enquanto estava fora. */
export function resumoAoAbrir() {
  const nv = naoVistos();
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
