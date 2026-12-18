// Service worker do P&P: deixa o app abrir rápido, funcionar com internet fraca
// e mostra as notificações no celular (push).
// Ao publicar uma versão nova, aumente o número abaixo.
const VERSAO = 'pp-v1.11.0';

const ARQUIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'config.js',
  'css/app.css',
  'js/app.js',
  'js/db.js',
  'js/ui.js',
  'js/util.js',
  'js/tema.js',
  'js/dados.js',
  'js/limeira.js',
  'js/nomes.js',
  'js/eventos.js',
  'js/colecao.js',
  'js/cinema.js',
  'js/xuxu.js',
  'js/retrospectiva.js',
  'js/motivos-ideias.js',
  'js/lugares-extra.js',
  'js/backup.js',
  'js/adicionar.js',
  'js/espaco.js',
  'js/versiculos-lista.js',
  'js/treino-dados.js',
  'js/views/versiculos.js',
  'js/views/treino.js',
  'icons/xuxu.png',
  'js/views/inicio.js',
  'js/views/roleta.js',
  'js/views/ajustes.js',
  'js/views/login.js',
  'js/views/pergunta.js',
  'js/views/cartas.js',
  'js/views/motivos.js',
  'js/views/cantinho.js',
  'js/views/calendario.js',
  'js/views/agora.js',
  'js/views/presentes.js',
  'js/views/datas.js',
  'js/views/colecoes.js',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((chaves) => Promise.all(chaves.filter((k) => k !== VERSAO && k !== 'pp-numero').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Banco, fotos, busca de lugares e mapa: sempre direto da internet.
  if (url.hostname.endsWith('supabase.co') || url.hostname.includes('photon.komoot') || url.hostname.includes('tile.openstreetmap')) return;

  // Fontes e bibliotecas (Supabase, mapa): cache primeiro (não mudam).
  if (url.hostname.includes('fonts.g') || url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'unpkg.com') {
    e.respondWith(
      caches.match(req).then(
        (r) =>
          r ||
          fetch(req).then((resp) => {
            const copia = resp.clone();
            caches.open(VERSAO).then((c) => c.put(req, copia));
            return resp;
          })
      )
    );
    return;
  }

  // Arquivos do app: internet primeiro (pega atualizações), cache se estiver sem rede.
  if (url.origin === self.location.origin) {
    e.respondWith(
      // Pula o cache HTTP do navegador para pegar a versão nova logo
      (req.mode === 'navigate' ? fetch(req) : fetch(req, { cache: 'no-cache' }))
        .then((resp) => {
          if (resp.ok) {
            const copia = resp.clone();
            caches.open(VERSAO).then((c) => c.put(req, copia));
          }
          return resp;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('index.html')))
    );
  }
});

// ---------------------------------------------------------------- notificações (push)
// O servidor manda: { titulo, corpo, rota, tag } e, nas versões novas das funções,
// também { tipo, autor, autor_slug, emoji, texto }. Aqui o aviso ganha a cara final:
// título curto e claro em cima, o recadinho embaixo. O do P&P Real é bem diferente dos outros.
const CATEGORIA = {
  hobby: 'Hobbies', sonho: 'Sonhos', memoria: 'Memórias', filme: 'Filmes e séries', lugar: 'Lugares',
  receita: 'Receitas', presente: 'Presentes', data: 'Datas especiais', motivo: 'Potinho', retrospectiva: 'Retrospectiva',
  perfil_foto: 'Perfil', treino_feito: 'Treino', treino: 'Treino', versiculo_ok: 'Versículos',
};

function montarAviso(d) {
  const autor = d.autor || 'P&P';
  const dela = d.autor_slug === 'gabriel' ? 'dele' : 'dela';
  const texto = d.texto || d.corpo || 'Tem novidade no nosso cantinho 💛';
  switch (d.tipo) {
    case 'real':
      return { titulo: d.titulo || '⚡️ HORA DO P&P REAL ⚡️', corpo: d.corpo || '📸 Você tem 2 minutos! Câmera de trás e da frente, do jeitinho que tá agora.', urgente: true };
    case 'real-lembrete':
      return { titulo: d.titulo || '⏳ ÚLTIMO MINUTO!', corpo: d.corpo || 'O P&P Real fecha em 60 segundos. Corre que ainda dá pra postar na hora! 📸', urgente: true };
    case 'foto_dia':
      return { titulo: `📸 ${autor} postou o P&P Real`, corpo: `Posta a sua pra ver a ${dela} 👀` };
    case 'reacao':
      return { titulo: `${autor} reagiu à sua foto ${d.emoji || ''}`.trim(), corpo: 'No P&P Real de hoje' };
    case 'comentario':
      return { titulo: `💬 ${autor} comentou sua foto`, corpo: texto.replace(/^Comentei na sua foto: /, '') };
    case 'carta':
      return { titulo: `💌 ${autor} · Cartinha`, corpo: texto };
    case 'resposta':
      return { titulo: `💬 ${autor} respondeu a pergunta do dia`, corpo: `Responde também pra ver o que ${dela === 'dela' ? 'ela' : 'ele'} disse 👀` };
    case 'pergunta_extra':
      return { titulo: '✨ Pergunta extra do Xuxu', corpo: `${autor} pediu uma pergunta nova. Bora responder juntos? 💬` };
    default:
      if (d.tipo && CATEGORIA[d.tipo]) return { titulo: `${autor} · ${CATEGORIA[d.tipo]} ${d.emoji || ''}`.trim(), corpo: texto };
      return { titulo: d.titulo || 'P&P', corpo: texto };
  }
}

self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { corpo: e.data?.text() };
  }
  // Versão antiga da função (sem "tipo"): o aviso do P&P Real vem com a tag real-<dia>
  if (!d.tipo && String(d.tag || '').startsWith('real-')) d.tipo = 'real';
  const a = montarAviso(d);
  e.waitUntil(
    Promise.all([somarNoIcone(), self.registration.showNotification(a.titulo, {
      body: a.corpo,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      tag: d.tag || undefined,
      renotify: Boolean(d.tag),
      requireInteraction: Boolean(a.urgente),
      timestamp: Date.now(),
      data: { rota: d.rota || 'inicio' },
    })])
  );
});

// +1 na bolinha vermelha do ícone (quando o app abre, ele acerta o número de verdade)
async function somarNoIcone() {
  try {
    if (!self.navigator.setAppBadge) return;
    const c = await caches.open('pp-numero');
    const r = await c.match('numero');
    const n = (Number(r ? await r.text() : 0) || 0) + 1;
    await c.put('numero', new Response(String(n)));
    await self.navigator.setAppBadge(n);
  } catch {}
}

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const rota = e.notification.data?.rota || 'inicio';
  const alvo = new URL(`./#/${rota}`, self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      for (const j of janelas) {
        if ('focus' in j) {
          j.postMessage({ tipo: 'abrir', rota });
          return j.focus();
        }
      }
      return self.clients.openWindow(alvo);
    })
  );
});
