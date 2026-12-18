// Lugares: pontos de referência (casa do Gabriel e casa da Amanda), coordenadas que faltam,
// tempo de carro até cada lugar e a "carinha" do lugar (foto, logo ou emoji).
//
// Privacidade: os endereços das casas NÃO ficam no código (o repositório é público).
// Ficam só no banco do casal (casal.dados.pontos), que só nós dois lemos.

import { db } from './db.js';
import { esc } from './util.js';
import { LIMEIRA } from './limeira.js';
import { abrirSheet, toast } from './ui.js';


const CAIXA = [-47.52, -22.7, -47.25, -22.42]; // oeste, sul, leste, norte (Limeira e arredores)
const dentro = (lat, lon) => lon > CAIXA[0] && lon < CAIXA[2] && lat > CAIXA[1] && lat < CAIXA[3];

// ---------------------------------------------------------------- pontos de referência
// A casa do Gabriel e a casa da Amanda (do lado da FCA). Os endereços ficam só no banco
// (casal.dados.pontos.gabriel / .amanda), colocados uma vez pelo SQL Editor.
export const PONTOS = {
  gabriel: { id: 'gabriel', nome: 'Casa do Gabriel', emoji: '🏠' },
  amanda: { id: 'amanda', nome: 'Casa da Amanda', emoji: '🏡' },
};

/** "Da minha casa" pra quem é o dono; "Da casa da Amanda" pro outro. */
export function rotuloPonto(id) {
  if (db.eu?.slug === id) return 'Da minha casa';
  return id === 'amanda' ? 'Da casa da Amanda' : 'Da casa do Gabriel';
}

/** Pontos salvos no banco (só os que têm coordenada). A casa de quem está usando vem primeiro. */
export function pontos() {
  const salvos = db.casal?.dados?.pontos || {};
  const ids = Object.keys(PONTOS).sort((a, b) => (b === db.eu?.slug) - (a === db.eu?.slug));
  const r = {};
  for (const id of ids) {
    const p = salvos[id];
    if (p?.lat != null && p?.lon != null) r[id] = { ...PONTOS[id], ...p };
  }
  return r;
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
  // Sem o número exato da casa, o ponto é o meio da rua: fica marcado como aproximado
  return { lat, lon, aprox: !p.housenumber, endereco: [rua, p.district || p.locality, p.city].filter(Boolean).join(' - ') };
}

async function nominatim(params) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&viewbox=${CAIXA.join(',')}&bounded=1&${params}`;
  const j = await (await fetch(url, { headers: { 'Accept-Language': 'pt-BR' } })).json();
  const r = j?.[0];
  if (!r) return null;
  return { lat: Number(r.lat), lon: Number(r.lon), aprox: !r.address?.house_number && !/^\d/.test(r.display_name), endereco: r.display_name.split(', ').slice(0, 3).join(', ') };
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

// ---------------------------------------------------------------- pontos conhecidos (mais certos que a busca pela rua)
// Pátio Limeira Shopping: a ENTRADA (R. Carlos Gomes), não o meio do prédio. Conferido com o Google Maps
// em 18/12: dá 3,7 km da casa do Gabriel e 3,8 km da casa da Amanda (Google: 3,7 e 3,9).
const PATIO = { lat: -22.56925, lon: -47.40952 };
const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
let porNome = null;

/** Lugar que a gente já sabe onde fica: dentro do Pátio, ou na lista de Limeira com coordenada. */
export function pontoConhecido(d) {
  const txt = `${d.nome || ''} ${d.endereco || ''}`;
  if (/p[aá]tio/i.test(txt) || /carlos gomes,?\s*1321/i.test(txt) || /tiradentes,?\s*1240/i.test(txt)) return { ...PATIO };
  if (!porNome) {
    porNome = new Map();
    for (const l of LIMEIRA) if (l.la != null && l.lo != null) porNome.set(norm(l.n), { lat: l.la, lon: l.lo });
  }
  return porNome.get(norm(d.nome)) || null;
}

const distM = (a, b) => distanciaReta(a, b) * 1000;

/** Acerta os lugares salvos que ficaram longe do ponto conhecido (ex.: no meio da rua em vez do shopping). */
export async function corrigirCoordenadas(lista) {
  let n = 0;
  for (const it of lista) {
    const d = it.data;
    if (d.coord_manual) continue; // a gente colou do Google: é o certo
    const c = pontoConhecido(d);
    if (!c) {
      // Lugar antigo achado só pela rua (antes da v1.9.3): procura de novo uma vez e marca se é aproximado
      if (d.lat != null && d.coord_aprox === undefined && !tentados.has(it.id)) {
        tentados.add(it.id);
        const g = await geocodificarLugar(d).catch(() => null);
        await db.atualizar(it.id, g ? { lat: g.lat, lon: g.lon, coord_aprox: !!g.aprox } : { coord_aprox: true }, { semEvento: true }).catch(() => {});
        n++;
        await new Promise((ok) => setTimeout(ok, 600));
      }
      continue;
    }
    const longe = d.lat == null || d.lon == null || distM(c, { lat: Number(d.lat), lon: Number(d.lon) }) > 120;
    if (!longe) continue;
    await db.atualizar(it.id, { lat: c.lat, lon: c.lon, coord_aprox: false }, { semEvento: true }).catch(() => {});
    n++;
  }
  return n;
}

/** Coordenadas de um lugar salvo sem pino: ponto conhecido, endereço e, se não der, pelo nome. */
export async function geocodificarLugar(d) {
  const c = pontoConhecido(d);
  if (c) return c;
  if (d.endereco) {
    const r = await geocodificarEndereco(d.endereco);
    if (r) return r;
  }
  try {
    const r = await photon(`${d.nome} Limeira`);
    return r ? { ...r, aprox: true } : null;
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
  for (const [id, r] of achados) await db.atualizar(id, { lat: r.lat, lon: r.lon, coord_aprox: !!r.aprox }, { semEvento: true }).catch(() => {});
  return achados.length;
}

// ---------------------------------------------------------------- tempo de carro
const chaveTempo = (pid, p, d) => `pp-rota2-${pid}-${p.lat.toFixed(4)},${p.lon.toFixed(4)}-${Number(d.lat).toFixed(4)},${Number(d.lon).toFixed(4)}`;

function distanciaReta(a, b) {
  const R = 6371;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * O servidor grátis (OSRM) não conta semáforo, trânsito, sair da garagem nem estacionar.
 * Calibrado com o Google Maps em 18/12 (de carro, "sair agora"):
 *   Gabriel → Pátio: OSRM 5,8 min → Google 9 · Amanda → Pátio: 6,0 → 11 · Amanda → Horto: 16,9 → 20
 * Regra: tempo do OSRM + folga que cresce com a distância até 4 min (fica a ±1–2 min do Google).
 */
function minutosReais(seg, metros) {
  const km = metros / 1000;
  return Math.max(1, Math.round(seg / 60 + Math.min(4, 1 + km)));
}

/** Lê "-22.5524, -47.4323" (ou um link do Google Maps com @lat,lon) e devolve { lat, lon } em Limeira. */
export function lerCoordenadas(texto) {
  const m = String(texto || '')
    .replace(/\s+/g, ' ')
    .match(/(-?\d{1,2}[.,]\d{3,})\s*[,; ]\s*(-?\d{1,3}[.,]\d{3,})/);
  if (!m) return null;
  const lat = Number(m[1].replace(',', '.'));
  const lon = Number(m[2].replace(',', '.'));
  return dentro(lat, lon) ? { lat, lon } : null;
}

/** { gabriel: { min, km }, amanda: { min, km } } de carro até o lugar. */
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
        const v = { min: minutosReais(seg, m), km: m / 1000 };
        r[pid] = v;
        localStorage.setItem(chaveTempo(pid, p, d), JSON.stringify(v));
      });
    } catch {
      /* sem internet ou servidor fora: estimativa pela distância */
    }
    for (const [pid, p] of faltam) {
      if (r[pid]) continue;
      const km = distanciaReta(p, d) * 1.35;
      r[pid] = { min: minutosReais((km / 35) * 3600, km * 1000), km, estimado: true };
    }
  }
  return r;
}

const fmtKm = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace('.', ',')} km`);

/** Bloco "De casa · 12 min" / "Da FCA · 8 min" (preenche sozinho). */
export function blocoTempos(it) {
  return `<div class="tempos" data-tempos="${esc(it.id)}"><div class="tempo carregando"><span class="tempo-e">🚗</span><span>Calculando o caminho…</span></div></div>`;
}

export async function preencherTempos(raiz, it) {
  const box = raiz.querySelector(`[data-tempos="${it.id}"]`);
  if (!box) return;
  let d = (db.item(it.id) || it).data;
  const certo = d.coord_manual ? null : pontoConhecido(d);
  if (certo && (d.lat == null || d.lon == null || distM(certo, { lat: Number(d.lat), lon: Number(d.lon) }) > 120)) {
    d = { ...d, ...certo, coord_aprox: false };
    db.atualizar(it.id, { ...certo, coord_aprox: false }, { semEvento: true }).catch(() => {});
  }
  if (d.lat == null || d.lon == null) {
    const g = await geocodificarLugar(d).catch(() => null);
    if (g) {
      d = { ...d, lat: g.lat, lon: g.lon, coord_aprox: !!g.aprox };
      db.atualizar(it.id, { lat: g.lat, lon: g.lon, coord_aprox: !!g.aprox }, { semEvento: true }).catch(() => {});
    }
  }
  if (d.lat == null || d.lon == null) {
    box.innerHTML = '<div class="tempo"><span class="tempo-e">📍</span><span>Sem endereço certinho pra calcular o caminho</span></div>';
    return;
  }
  const ps = pontos();
  if (!Object.keys(ps).length) {
    box.remove();
    return;
  }
  const t = await temposAte(d);
  if (!box.isConnected) return;
  box.innerHTML = Object.keys(ps)
    .map((pid) => {
      const v = t[pid];
      return `<div class="tempo"><span class="tempo-e">${PONTOS[pid].emoji}</span><span class="tempo-de">${rotuloPonto(pid)}</span><strong>${v.estimado || d.coord_aprox ? '≈ ' : ''}${v.min} min</strong><small>${fmtKm(v.km)} de carro</small></div>`;
    })
    .join('') +
    (d.coord_aprox
      ? '<p class="tempo-aviso">≈ Achei só a rua, não o número exato. <button type="button" class="link-acertar" data-acertar>📍 Acertar a localização</button></p>'
      : '');
  box.querySelector('[data-acertar]')?.addEventListener('click', () => abrirAcertar(it, () => preencherTempos(raiz, it)));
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

/** Colar a localização exata do Google Maps num lugar que ficou aproximado. */
export function abrirAcertar(it, depois) {
  abrirSheet({
    titulo: '📍 Localização exata',
    classe: 'sheet-pequeno',
    html: `<p class="texto-2">No Google Maps, segure o dedo em cima do lugar (no computador: botão direito). Aparecem os números, tipo <b>-22.5524, -47.4323</b>. Copie e cole aqui:</p>
      <form class="ponto-form" data-acertar-form><input type="text" name="c" inputmode="text" placeholder="-22.5524, -47.4323" autocomplete="off"><button type="submit" class="btn btn-primario">Salvar</button></form>`,
    aoAbrir: (sheet, fechar) => {
      sheet.querySelector('[data-acertar-form]').addEventListener('submit', async (e) => {
        e.preventDefault();
        const c = lerCoordenadas(e.target.elements.c.value);
        if (!c) return toast('Não reconheci esses números (precisa ser um lugar de Limeira)', 'erro');
        await db.atualizar(it.id, { lat: c.lat, lon: c.lon, coord_aprox: false, coord_manual: true }, { semEvento: true });
        toast('Localização acertada 📍');
        fechar();
        depois?.();
      });
    },
  });
}
