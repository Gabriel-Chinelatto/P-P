// Lugares: pontos de referência (nossa casa e a FCA), coordenadas que faltam,
// tempo de carro até cada lugar e a "carinha" do lugar (foto, logo ou emoji).
//
// Privacidade: o endereço da casa NÃO fica no código (o repositório é público).
// Ele fica só no banco do casal (casal.dados.pontos), que só nós dois lemos.

import { db } from './db.js';
import { esc } from './util.js';
import { icone, abrirSheet, toast, comCarregando } from './ui.js';

const CAIXA = [-47.52, -22.7, -47.25, -22.42]; // oeste, sul, leste, norte (Limeira e arredores)
const dentro = (lat, lon) => lon > CAIXA[0] && lon < CAIXA[2] && lat > CAIXA[1] && lat < CAIXA[3];

// ---------------------------------------------------------------- pontos de referência
export const PONTOS = {
  casa: { id: 'casa', nome: 'Casa', emoji: '🏠', de: 'De casa' },
  fca: { id: 'fca', nome: 'FCA Unicamp', emoji: '🎓', de: 'Da FCA' },
};
// FCA (Rua Pedro Zaccaria, 1300): ponto aproximado; dá pra acertar no app com "Estou aqui agora"
const PADRAO = { fca: { lat: -22.5571, lon: -47.4277, endereco: 'Rua Pedro Zaccaria, 1300 - Jardim Santa Luiza, Limeira' } };

/** Pontos salvos (casa, fca), já com o padrão da FCA. */
export function pontos() {
  const salvos = db.casal?.dados?.pontos || {};
  const r = {};
  for (const id of Object.keys(PONTOS)) {
    const p = salvos[id] || PADRAO[id];
    if (p?.lat != null && p?.lon != null) r[id] = { ...PONTOS[id], ...p };
  }
  return r;
}

async function salvarPonto(id, dados) {
  const atuais = { ...(db.casal?.dados?.pontos || {}) };
  atuais[id] = { lat: Number(dados.lat.toFixed(6)), lon: Number(dados.lon.toFixed(6)), endereco: dados.endereco || '' };
  await db.salvarDadosCasal({ pontos: atuais });
  limparTemposDe(id);
}

/** Painel para marcar a casa ou a FCA: por endereço ou "estou aqui agora". */
export function abrirEditarPonto(id, aoSalvar) {
  const info = PONTOS[id];
  const atual = pontos()[id];
  abrirSheet({
    titulo: `${info.emoji} ${esc(info.nome)}`,
    classe: 'sheet-pequeno sheet-ponto',
    html: `<p class="texto-2">${id === 'casa' ? 'Com a nossa casa no mapa, cada lugar mostra quanto tempo leva daqui até lá.' : 'Com a FCA no mapa, cada lugar mostra quanto tempo leva saindo da faculdade.'}</p>
      ${atual?.endereco ? `<p class="ponto-atual">${icone('local', 15)} Agora: ${esc(atual.endereco)}</p>` : ''}
      <button type="button" class="btn btn-primario btn-bloco" data-aqui>📍 Estou ${id === 'casa' ? 'em casa' : 'na FCA'} agora</button>
      <p class="ponto-ou">ou pelo endereço</p>
      <form class="ponto-form" data-ponto-form>
        <input type="text" name="endereco" placeholder="Rua, número e bairro" autocomplete="off" value="${esc(id === 'casa' ? '' : atual?.endereco || '')}">
        <button type="submit" class="btn btn-suave">${icone('busca', 18)}<span>Procurar</span></button>
      </form>
      <div data-achou></div>`,
    aoAbrir: (sheet, fechar) => {
      const achou = sheet.querySelector('[data-achou]');
      const confirmarLocal = (r) => {
        achou.innerHTML = `<div class="ponto-achou"><span>${icone('local', 16)}</span><span>${esc(r.endereco)}</span></div><button type="button" class="btn btn-primario btn-bloco" data-salvar-ponto>Salvar ${esc(info.nome.toLowerCase() === 'casa' ? 'nossa casa' : info.nome)} aqui</button>`;
        achou.querySelector('[data-salvar-ponto]').onclick = (e) =>
          comCarregando(e.currentTarget, async () => {
            await salvarPonto(id, r);
            toast(`${info.emoji} ${info.nome} marcada no mapa`);
            fechar();
            aoSalvar?.();
          });
      };
      sheet.querySelector('[data-aqui]').addEventListener('click', (e) => {
        const b = e.currentTarget;
        if (!navigator.geolocation) return toast('Esse celular não deixou pegar a localização', 'erro');
        comCarregando(b, () =>
          new Promise((ok) => {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                const { latitude: lat, longitude: lon } = pos.coords;
                if (!dentro(lat, lon)) toast('Parece que você não tá em Limeira agora 🤔', 'erro');
                else confirmarLocal({ lat, lon, endereco: `Onde eu estava em ${new Date().toLocaleDateString('pt-BR')} (GPS)` });
                ok();
              },
              () => {
                toast('Não consegui a localização. Libera em Ajustes do iPhone → Privacidade → Localização → Safari.', 'erro');
                ok();
              },
              { enableHighAccuracy: true, timeout: 15000 }
            );
          })
        );
      });
      sheet.querySelector('[data-ponto-form]').addEventListener('submit', (e) => {
        e.preventDefault();
        const t = e.target.elements.endereco.value.trim();
        if (t.length < 5) return toast('Escreve a rua e o número', 'erro');
        e.target.elements.endereco.blur();
        comCarregando(e.target.querySelector('button'), async () => {
          const r = await geocodificarEndereco(t);
          if (!r) {
            achou.innerHTML = '<p class="texto-2 pequeno">Não achei esse endereço 😕 Tenta escrever diferente, ou usa o "estou aqui agora".</p>';
            return;
          }
          confirmarLocal(r);
        });
      });
    },
  });
}

// ---------------------------------------------------------------- achar coordenadas
async function photon(q) {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=3&lat=-22.5647&lon=-47.4017&bbox=${CAIXA.join(',')}`;
  const j = await (await fetch(url)).json();
  const f = (j.features || []).find((x) => {
    const [lon, lat] = x.geometry?.coordinates || [];
    return dentro(lat, lon);
  });
  if (!f) return null;
  const [lon, lat] = f.geometry.coordinates;
  const p = f.properties || {};
  const rua = [p.street || p.name, p.housenumber].filter(Boolean).join(', ');
  return { lat, lon, endereco: [rua, p.district || p.locality, p.city].filter(Boolean).join(' - ') };
}

async function nominatim(params) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&viewbox=${CAIXA.join(',')}&bounded=1&${params}`;
  const j = await (await fetch(url, { headers: { 'Accept-Language': 'pt-BR' } })).json();
  const r = j?.[0];
  if (!r) return null;
  return { lat: Number(r.lat), lon: Number(r.lon), endereco: r.display_name.split(', ').slice(0, 3).join(', ') };
}

/** "Rua X, 123 (Pátio - Centro, Limeira - SP" → { rua: 'Rua X', numero: '123' } */
function partesEndereco(texto) {
  const limpo = String(texto || '')
    .replace(/\s*\([^)]*\)?/g, '')
    .replace(/,?\s*Limeira\s*-?\s*SP\.?/i, '')
    .trim();
  const partes = limpo.split(',').map((s) => s.trim()).filter(Boolean);
  const rua = (partes[0] || '').replace(/\s+-\s+.*$/, '');
  const numero = (partes[1] || '').match(/^\d+/)?.[0] || '';
  return { rua, numero };
}

export async function geocodificarEndereco(texto) {
  const { rua, numero } = partesEndereco(texto);
  if (!rua) return null;
  try {
    const r = await photon(`${rua}${numero ? ' ' + numero : ''}, Limeira`);
    if (r) return r;
  } catch {}
  try {
    return await nominatim(`street=${encodeURIComponent(`${numero} ${rua}`.trim())}&city=Limeira&state=S%C3%A3o%20Paulo`);
  } catch {
    return null;
  }
}

/** Coordenadas de um lugar salvo sem pino: pelo endereço e, se não der, pelo nome. */
export async function geocodificarLugar(d) {
  if (d.endereco) {
    const r = await geocodificarEndereco(d.endereco);
    if (r) return r;
  }
  try {
    return await photon(`${d.nome} Limeira`);
  } catch {
    return null;
  }
}

const tentados = new Set();
/** Completa (aos poucos) os lugares que ainda não têm pino. Chama aoAchar(item) a cada um. */
export async function completarCoordenadas(lista) {
  // Primeiro acha todos, depois salva de uma vez (o mapa redesenha uma vez só)
  const achados = [];
  for (const it of lista) {
    const d = it.data;
    if ((d.lat != null && d.lon != null) || tentados.has(it.id)) continue;
    tentados.add(it.id);
    const r = await geocodificarLugar(d).catch(() => null);
    if (r) achados.push([it.id, r]);
    await new Promise((ok) => setTimeout(ok, 600)); // gentileza com os servidores grátis
  }
  for (const [id, r] of achados) await db.atualizar(id, { lat: r.lat, lon: r.lon }, { semEvento: true }).catch(() => {});
  return achados.length;
}

// ---------------------------------------------------------------- tempo de carro
const chaveTempo = (pid, p, d) => `pp-rota-${pid}-${p.lat.toFixed(4)},${p.lon.toFixed(4)}-${Number(d.lat).toFixed(4)},${Number(d.lon).toFixed(4)}`;

function limparTemposDe(pid) {
  for (const k of Object.keys(localStorage)) if (k.startsWith(`pp-rota-${pid}-`)) localStorage.removeItem(k);
}

function distanciaReta(a, b) {
  const R = 6371;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** { casa: { min, km }, fca: { min, km } } de carro até o lugar. */
export async function temposAte(d) {
  const ps = pontos();
  const r = {};
  const faltam = [];
  for (const [pid, p] of Object.entries(ps)) {
    const c = localStorage.getItem(chaveTempo(pid, p, d));
    if (c) r[pid] = JSON.parse(c);
    else faltam.push([pid, p]);
  }
  if (faltam.length) {
    try {
      const coords = [...faltam.map(([, p]) => `${p.lon},${p.lat}`), `${d.lon},${d.lat}`].join(';');
      const fontes = faltam.map((_, i) => i).join(';');
      const url = `https://router.project-osrm.org/table/v1/driving/${coords}?sources=${fontes}&destinations=${faltam.length}&annotations=duration,distance`;
      const j = await (await fetch(url)).json();
      faltam.forEach(([pid, p], i) => {
        const seg = j.durations?.[i]?.[0];
        const m = j.distances?.[i]?.[0];
        if (seg == null) return;
        // O servidor grátis não conta trânsito nem semáforo: soma uma folguinha
        const v = { min: Math.max(1, Math.round((seg * 1.25) / 60)), km: m / 1000 };
        r[pid] = v;
        localStorage.setItem(chaveTempo(pid, p, d), JSON.stringify(v));
      });
    } catch {
      /* sem internet ou servidor fora: estimativa pela distância */
    }
    for (const [pid, p] of faltam) {
      if (r[pid]) continue;
      const km = distanciaReta(p, d) * 1.35;
      r[pid] = { min: Math.max(1, Math.round((km / 28) * 60)), km, estimado: true };
    }
  }
  return r;
}

const fmtKm = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace('.', ',')} km`);

/** Bloco "De casa · 12 min" / "Da FCA · 8 min" (preenche sozinho). */
export function blocoTempos(it) {
  return `<div class="tempos" data-tempos="${esc(it.id)}"><div class="tempo carregando"><span class="tempo-e">🚗</span><span>Calculando o caminho…</span></div></div>`;
}

export async function preencherTempos(raiz, it, { aoMarcar } = {}) {
  const box = raiz.querySelector(`[data-tempos="${it.id}"]`);
  if (!box) return;
  let d = (db.item(it.id) || it).data;
  if (d.lat == null || d.lon == null) {
    const g = await geocodificarLugar(d).catch(() => null);
    if (g) {
      d = { ...d, lat: g.lat, lon: g.lon };
      db.atualizar(it.id, { lat: g.lat, lon: g.lon }, { semEvento: true }).catch(() => {});
    }
  }
  if (d.lat == null || d.lon == null) {
    box.innerHTML = '<div class="tempo"><span class="tempo-e">📍</span><span>Sem endereço certinho pra calcular o caminho</span></div>';
    return;
  }
  const ps = pontos();
  const t = await temposAte(d);
  if (!box.isConnected) return;
  const linhas = Object.keys(PONTOS).map((pid) => {
    const info = PONTOS[pid];
    if (!ps[pid]) return `<button type="button" class="tempo tempo-marcar" data-marcar-ponto="${pid}"><span class="tempo-e">${info.emoji}</span><span>Marcar ${pid === 'casa' ? 'nossa casa' : info.nome} pra ver o tempo</span>${icone('seta', 16)}</button>`;
    const v = t[pid];
    return `<div class="tempo"><span class="tempo-e">${info.emoji}</span><span class="tempo-de">${info.de}</span><strong>${v.estimado ? '≈ ' : ''}${v.min} min</strong><small>${fmtKm(v.km)} de carro</small></div>`;
  });
  box.innerHTML = linhas.join('');
  box.onclick = (e) => {
    const b = e.target.closest('[data-marcar-ponto]');
    if (b) abrirEditarPonto(b.dataset.marcarPonto, () => preencherTempos(raiz, it, { aoMarcar }));
  };
}

// ---------------------------------------------------------------- carinha do lugar
/** Logo do lugar (Instagram ou site). Se não carregar, vira o emoji do tipo. */
export function urlLogo(d) {
  const ig = String(d.instagram || '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '');
  if (ig) return `https://unavatar.io/instagram/${encodeURIComponent(ig)}?fallback=false`;
  try {
    if (d.link) return `https://www.google.com/s2/favicons?sz=128&domain=${encodeURIComponent(new URL(d.link).hostname)}`;
  } catch {}
  return null;
}

export function imgLogo(d, emoji, classe = '') {
  const u = urlLogo(d);
  return u ? `<img class="${classe}" src="${esc(u)}" data-logo data-emoji="${esc(emoji)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="${classe} logo-emoji">${emoji}</span>`;
}

// Logo que não existe (ou não carregou): troca pelo emoji, sem ícone quebrado
document.addEventListener(
  'error',
  (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.matches('[data-logo]')) return;
    const s = document.createElement('span');
    s.className = `${img.className} logo-emoji`;
    s.textContent = img.dataset.emoji || '📍';
    img.replaceWith(s);
  },
  true
);
// Algumas imagens "carregam" vazias (1x1): também viram emoji
document.addEventListener(
  'load',
  (e) => {
    const img = e.target;
    if (img instanceof HTMLImageElement && img.matches('[data-logo]') && img.naturalWidth < 24) img.dispatchEvent(new Event('error'));
  },
  true
);
