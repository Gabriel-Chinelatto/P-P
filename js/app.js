// P&P: inicialização, rotas e barra de abas.

import { db } from './db.js';
import { aplicarTema } from './tema.js';
import { icone, toast, fecharSheets, hidratarFotos, vibrar } from './ui.js';
import { naoVistos, mostrarBanner, resumoAoAbrir, marcarResumoVisto } from './eventos.js';
import { login } from './views/login.js';
import { inicio } from './views/inicio.js';
import { roleta } from './views/roleta.js';
import { ajustes } from './views/ajustes.js';
import { presentes } from './views/presentes.js';
import { datas } from './views/datas.js';
import { hobbies, sonhos, filmes, lugares, receitas } from './views/colecoes.js';
import { calendario } from './views/calendario.js';
import { agora, agendarAlertaAgora, estadoAgora } from './views/agora.js';
import { cantinho } from './views/cantinho.js';
import { cartasNovas } from './views/cartas.js';
import { motivosNovos } from './views/motivos.js';
import { nomeModulo } from './nomes.js';
import { montarXuxu, esconderBolhaXuxu } from './xuxu.js';
import { avisarRetrospectiva } from './retrospectiva.js';
import { abrirAdicionar } from './adicionar.js';
import { novaSenha } from './views/login.js';
import { verificarEspaco } from './espaco.js';
import { versiculos } from './views/versiculos.js';
import { treino } from './views/treino.js';

const ROTAS = { inicio, hobbies, roleta, agora, calendario, cantinho, sonhos, filmes, lugares, presentes, receitas, datas, ajustes, versiculos, treino };
// Endereços antigos continuam funcionando
const APELIDOS = {
  mais: 'inicio',
  memorias: 'calendario',
  cartas: 'cantinho/cartas',
  motivos: 'cantinho/potinho',
  pergunta: 'cantinho/pergunta',
};
const ABAS = [
  ['inicio', 'inicio', () => 'Início'],
  ['calendario', 'calendario', () => 'Calendário'],
  ['novo', 'add', () => 'Adicionar'], // botão do meio: adicionar rápido (a roleta foi pro Início)
  ['agora', 'agora', () => nomeModulo('agora').titulo],
  ['cantinho', 'carta', () => 'Cantinho'],
];

// Sem zoom de pinça: a tela fica parada como num app de verdade (o mapa continua com o zoom dele)
for (const tipo of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(tipo, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 1 && !e.target.closest?.('.leaflet-container')) e.preventDefault();
}, { passive: false });

const app = document.getElementById('app');
let navegou = false;
let pendente = false;
let agendado = null;

function rotaAtual() {
  let r = location.hash.replace(/^#\/?/, '').split('?')[0];
  if (APELIDOS[r]) r = APELIDOS[r];
  const [base, sub] = r.split('/');
  return ROTAS[base] ? { base, sub } : { base: 'inicio', sub: undefined };
}

function contexto() {
  const eu = db.eu;
  const outro = eu.slug === 'gabriel' ? 'amanda' : 'gabriel';
  const parceiro = db.perfis.find((p) => p.slug === outro) || { slug: outro, id: outro, nome: db.nome(outro) };
  return { eu, parceiro };
}

function montarCasca() {
  app.innerHTML = `
    <main id="view" class="view" tabindex="-1"></main>
    <nav class="tabbar" aria-label="Navegação principal">
      ${ABAS.map(
        ([rota, ic, nome]) =>
          rota === 'novo'
            ? `<button type="button" class="tab tab-roleta tab-novo" data-tab="novo" aria-label="Adicionar">
                <span class="tab-icone">${icone(ic, 28)}</span>
                <span class="tab-nome">${nome()}</span>
              </button>`
            : `<a href="#/${rota}" class="tab" data-tab="${rota}" aria-label="${nome()}">
          <span class="tab-icone">${icone(ic, 24)}</span>
          <span class="tab-nome">${nome().length > 11 ? nome().slice(0, 10) + '…' : nome()}</span>
          <span class="tab-badge" hidden></span>
        </a>`
      ).join('')}
    </nav>`;
}

function atualizarBadges(ctx) {
  const contas = {
    inicio: naoVistos().length,
    cantinho: cartasNovas(ctx).length + motivosNovos(ctx).length,
    agora: (() => {
      const e = estadoAgora(ctx);
      return e.liberado && !e.minha ? '⚡' : 0;
    })(),
  };
  document.querySelectorAll('.tab').forEach((t) => {
    const b = t.querySelector('.tab-badge');
    if (!b) return;
    const n = contas[t.dataset.tab];
    b.hidden = !n;
    b.textContent = n || '';
  });
  numeroNoIcone(contas.inicio);
}

// Bolinha vermelha no ícone da Tela de Início = novidades do outro que eu ainda não vi.
// O número também fica guardado para o sw.js somar +1 a cada notificação com o app fechado.
function numeroNoIcone(n) {
  try {
    if (n > 0) navigator.setAppBadge?.(n)?.catch?.(() => {});
    else navigator.clearAppBadge?.()?.catch?.(() => {});
    caches?.open('pp-numero').then((c) => c.put('numero', new Response(String(n || 0)))).catch(() => {});
  } catch {}
}

function render({ manterRolagem = false } = {}) {
  const view = document.getElementById('view');
  if (!view || !db.eu) return;
  // Não apaga o que a pessoa está digitando: espera sair do campo.
  const foco = document.activeElement;
  if (manterRolagem && foco && view.contains(foco) && foco.matches('input, textarea')) {
    pendente = true;
    return;
  }
  const { base, sub } = rotaAtual();
  const chave = `${base}/${sub || ''}`;
  const mesma = view.dataset.rota === chave;
  // Atualizar a mesma tela (chegou dado novo) não repete a animação de entrada: nada pisca
  view.classList.toggle('re-render', Boolean(manterRolagem && mesma));
  const y = window.scrollY;
  view.dataset.rota = chave;
  const ctx = contexto();
  try {
    ROTAS[base](view, ctx, sub);
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="page"><div class="vazio"><div class="vazio-emoji">😵</div><h3>Algo deu errado nesta tela</h3><p>${String(e.message || e)}</p></div></div>`;
  }
  hidratarFotos(view);
  if (manterRolagem && mesma) window.scrollTo(0, y);
  else window.scrollTo(0, 0);

  const abaAtiva = ABAS.some(([r]) => r === base) ? base : ['hobbies', 'sonhos', 'filmes', 'lugares', 'receitas', 'presentes', 'ajustes', 'roleta', 'versiculos', 'treino'].includes(base) ? 'inicio' : base === 'datas' ? 'calendario' : 'inicio';
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('ativa', t.dataset.tab === abaAtiva));
  esconderBolhaXuxu(base === 'agora');
  atualizarBadges(ctx);
}

function agendarRender() {
  clearTimeout(agendado);
  agendado = setTimeout(() => render({ manterRolagem: true }), 60);
}

document.addEventListener('focusout', () => {
  if (!pendente) return;
  setTimeout(() => {
    const f = document.activeElement;
    if (f && document.getElementById('view')?.contains(f) && f.matches('input, textarea')) return;
    pendente = false;
    render({ manterRolagem: true });
  }, 50);
});

// O treino em andamento fica só no aparelho: quando começa, minimiza ou termina, redesenha a tela
document.addEventListener('pp-treino', () => {
  if (db.eu && ['treino', 'inicio'].includes(rotaAtual().base)) render({ manterRolagem: true });
});

document.addEventListener('pp-vistos', () => {
  if (!db.eu) return;
  atualizarBadges(contexto());
  // O número do sino no Início também muda na hora
  const s = document.querySelector('.sino');
  if (!s) return;
  const n = naoVistos().length;
  s.querySelector('.sino-badge')?.remove();
  if (n) s.insertAdjacentHTML('beforeend', `<span class="sino-badge">${n > 9 ? '9+' : n}</span>`);
});

// Navegação por atributos: data-ir="rota" e data-acao="voltar"
document.addEventListener('click', (e) => {
  const ir = e.target.closest('[data-ir]');
  if (ir && !ir.closest('.sheet')) {
    e.preventDefault();
    navegou = true;
    location.hash = `#/${ir.dataset.ir}`;
    return;
  }
  if (e.target.closest('[data-acao="voltar"]')) {
    e.preventDefault();
    if (navegou && history.length > 1) history.back();
    else location.hash = '#/inicio';
  }
  const tab = e.target.closest('.tab');
  if (tab?.dataset.tab === 'novo') {
    e.preventDefault();
    abrirAdicionar(contexto());
    return;
  }
  if (tab) {
    navegou = true;
    vibrar(8);
    if (location.hash === tab.getAttribute('href')) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
});

window.addEventListener('hashchange', () => {
  fecharSheets();
  render();
});

// Ao voltar para o app (iPhone deixa o PWA em segundo plano), atualiza os dados.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !db.eu) return;
  db.recarregar().then(() => {
    render({ manterRolagem: true });
    agendarAlertaAgora(avisarHoraReal);
  });
});

function avisarHoraReal() {
  const nm = nomeModulo('agora').titulo;
  mostrarBanner({
    id: 'real',
    created_by: null,
    data: { titulo: `Hora do ${nm}!`, texto: `⚡ É agora! Hora do ${nm}. Você tem 2 minutinhos pra postar.`, emoji: '📸', rota: 'agora', ref_kind: 'foto_dia' },
  });
  if (db.eu) atualizarBadges(contexto());
  if (rotaAtual().base === 'agora' || rotaAtual().base === 'inicio') render({ manterRolagem: true });
}

// Tela de abertura: fica pelo menos o tempo da animação e some de leve
document.body.classList.add('carregando');
function esconderSplash() {
  const s = document.getElementById('splash');
  if (!s || s.classList.contains('saindo')) return;
  setTimeout(() => {
    document.body.classList.remove('carregando');
    s.classList.add('saindo');
    setTimeout(() => s.remove(), 650);
  }, Math.max(0, 1300 - performance.now()));
}

let entrou = false;
function entrar() {
  localStorage.setItem('pp-ja-entrou', '1'); // daqui pra frente o login mostra só "Entrar"
  aplicarTema(db.eu?.tema || localStorage.getItem('pp-tema') || 'auto');
  app.onclick = null;
  app.onsubmit = null;
  montarCasca();
  render();
  esconderSplash();
  montarXuxu();
  setTimeout(avisarRetrospectiva, 1800);
  setTimeout(verificarEspaco, 4000);
  if (!entrou) {
    entrou = true;
    // Avisos na hora: tudo o que o outro fizer aparece num balãozinho
    db.aoNovoEvento((novos) => {
      // Balão na hora só do que é importante (o resto fica no sino, igual às notificações do celular)
      for (const ev of novos.slice(-3)) if (ev.data?.push !== false) mostrarBanner(ev);
    });
  }
  agendarAlertaAgora(avisarHoraReal);
  // O que rolou enquanto você estava fora
  setTimeout(() => {
    if (location.hash.includes('#/inicio') || !location.hash) resumoAoAbrir();
    else marcarResumoVisto();
  }, 700);
  // Veio de uma notificação do celular? Abre direto onde precisa.
  navigator.serviceWorker?.addEventListener?.('message', (e) => {
    if (e.data?.tipo === 'abrir' && e.data.rota) location.hash = `#/${e.data.rota}`;
  });
}

async function iniciar() {
  try {
    await db.iniciar();
  } catch (e) {
    console.error(e);
    if (db.nuvem && /perfil/.test(e.message)) {
      esconderSplash();
      app.innerHTML = `<div class="page"><div class="vazio"><div class="vazio-emoji">🔧</div><h3>Falta um passo no banco</h3><p>${e.message}</p><button class="btn btn-suave" onclick="localStorage.clear();location.reload()">Sair e tentar de novo</button></div></div>`;
      return;
    }
    // Sem internet: sai da tela de abertura e mostra um aviso que tenta de novo sozinho
    esconderSplash();
    app.innerHTML = `<div class="page"><div class="vazio"><div class="vazio-emoji">📶</div><h3>Sem conexão agora</h3><p>Assim que a internet voltar, o P&amp;P abre sozinho.</p><button type="button" class="btn btn-suave" onclick="location.reload()">Tentar de novo</button></div></div>`;
    clearTimeout(iniciar.t);
    iniciar.t = setTimeout(iniciar, 5000);
    return;
  }
  db.aoMudar(agendarRender);
  if (db.eu && db.trocandoSenha) {
    // Veio do link do e-mail: primeiro cria a senha nova, depois entra
    esconderSplash();
    novaSenha(app, entrar);
  } else if (db.eu) entrar();
  else {
    numeroNoIcone(0);
    login(app, entrar);
    esconderSplash();
  }
}

iniciar();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const novo = reg.installing;
      novo?.addEventListener('statechange', () => {
        if (novo.state === 'installed' && navigator.serviceWorker.controller) toast('Versão nova do P&P instalada. Ela abre na próxima vez ✨');
      });
    });
  });
}
