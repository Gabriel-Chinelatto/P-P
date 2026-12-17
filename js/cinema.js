// Cinema da nossa cidade: Arcoplex Pátio Limeira (em cartaz, pré-venda e em breve).
// O site do cinema não deixa o navegador ler direto, então passa pela função "cinema" do Supabase
// (app/supabase/functions/cinema). Sem ela, mostramos o link do site.

import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { db } from './db.js';
import { esc, normalizar } from './util.js';
import { icone, abrirSheet, toast, vibrar } from './ui.js';

const SITE = 'https://arcoplex.com.br/patio-limeira/em-cartaz';
const CHAVE = 'pp-cinema';
const VALIDADE = 30 * 60 * 1000;
let aba = 'cartaz';

async function programacao() {
  try {
    const guardado = JSON.parse(sessionStorage.getItem(CHAVE) || 'null');
    if (guardado && Date.now() - guardado.quando < VALIDADE) return guardado.dados;
  } catch {}
  if (!SUPABASE_URL) throw new Error('No modo demonstração o cinema não carrega.');
  const r = await fetch(`${SUPABASE_URL}/functions/v1/cinema`, { headers: { apikey: SUPABASE_ANON_KEY } });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok || dados.erro) throw new Error(r.status === 404 ? 'A função "cinema" ainda não foi publicada no Supabase.' : 'O site do cinema não respondeu agora.');
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify({ quando: Date.now(), dados }));
  } catch {}
  return dados;
}

const naFila = (titulo) => db.lista('filme').find((f) => normalizar(f.data.titulo || '') === normalizar(titulo));

function cartao(f) {
  const seguro = (u) => (/^https:\/\//i.test(u || '') ? u : SITE);
  f = { ...f, link: seguro(f.link), poster: f.poster && /^https:\/\//i.test(f.poster) ? f.poster : null };
  const tem = naFila(f.titulo);
  const meta = [f.duracao, f.genero].filter(Boolean).map(esc).join(' · ');
  return `<div class="cine-filme">
    <a class="cine-poster" href="${esc(f.link)}" target="_blank" rel="noopener">${f.poster ? `<img src="${esc(f.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span>🎬</span>'}${f.classificacao ? `<b class="cine-classif c-${esc(f.classificacao)}">${esc(f.classificacao)}</b>` : ''}</a>
    <div class="cine-info">
      <strong>${esc(f.titulo)}</strong>
      ${meta ? `<small>${meta}</small>` : ''}
      ${f.estreia ? `<small class="cine-estreia">🗓️ Estreia ${esc(f.estreia)}</small>` : ''}
      <div class="cine-botoes">
        <button type="button" class="btn btn-pequeno ${tem ? 'btn-suave' : 'btn-primario'}" data-fila="${esc(f.titulo)}" ${tem ? 'disabled' : ''}>${tem ? `${icone('check', 15)}<span>Na nossa fila</span>` : `${icone('add', 15)}<span>Nossa fila</span>`}</button>
        <a class="btn btn-pequeno btn-suave" href="${esc(f.link)}" target="_blank" rel="noopener">Horários</a>
      </div>
    </div>
  </div>`;
}

export function cartaoCinema() {
  return `<button type="button" class="card card-ideias card-cinema" data-acao="cinema">
    <span class="card-ideias-emojis">🎟️</span>
    <span class="card-ideias-texto"><strong>Cinema de Limeira</strong><small>Arcoplex Pátio: em cartaz e em breve</small></span>
    ${icone('seta', 18)}
  </button>`;
}

export function abrirCinema() {
  abrirSheet({
    titulo: '🎟️ Arcoplex Pátio Limeira',
    classe: 'sheet-cinema',
    html: `<div class="chips-rolagem cine-abas" data-abas></div>
      <div class="cine-lista" data-lista><p class="sugestao-info">Buscando a programação…</p></div>
      <a class="btn btn-suave btn-bloco" href="${SITE}" target="_blank" rel="noopener">${icone('link', 16)}<span>Abrir o site do cinema</span></a>`,
    aoAbrir: async (sheet) => {
      const lista = sheet.querySelector('[data-lista]');
      const abas = sheet.querySelector('[data-abas]');
      let dados;
      try {
        dados = await programacao();
      } catch (e) {
        lista.innerHTML = `<div class="vazio"><div class="vazio-emoji">🍿</div><h3>Não consegui ver a programação</h3><p>${esc(e.message)}</p></div>`;
        return;
      }
      const grupos = [
        ['cartaz', '🎬 Em cartaz', dados.cartaz || []],
        ['prevenda', '🎟️ Pré-venda', dados.prevenda || []],
        ['breve', '🗓️ Em breve', dados.breve || []],
      ].filter(([v, , l]) => v !== 'prevenda' || l.length);
      if (!grupos.some(([v]) => v === aba)) aba = 'cartaz';
      const desenhar = () => {
        abas.innerHTML = grupos.map(([v, l, f]) => `<button type="button" class="chip-filtro ${v === aba ? 'ativo' : ''}" data-aba="${v}">${l} <b>${f.length}</b></button>`).join('');
        const filmes = grupos.find(([v]) => v === aba)[2];
        lista.innerHTML = filmes.length ? filmes.map(cartao).join('') : '<p class="sugestao-info">Nada por aqui agora 😕</p>';
      };
      desenhar();
      sheet.addEventListener('click', async (e) => {
        const a = e.target.closest('[data-aba]');
        if (a) {
          aba = a.dataset.aba;
          vibrar();
          return desenhar();
        }
        const b = e.target.closest('[data-fila]');
        if (!b || b.disabled) return;
        b.disabled = true;
        try {
          if (!naFila(b.dataset.fila)) await db.adicionar('filme', { titulo: b.dataset.fila, tipo: 'filme', status: 'quero', onde: 'Cinema (Arcoplex)' });
          toast('Coloquei na nossa fila 🍿');
          desenhar();
        } catch (err) {
          b.disabled = false;
          toast(err.message, 'erro');
        }
      });
    },
  });
}
