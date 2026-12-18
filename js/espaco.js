// Espaço das fotos: o plano grátis do Supabase guarda 1 GB. Aqui a gente acompanha quanto já foi
// e avisa com antecedência (a partir de 70%), pra dar tempo de fazer uma cópia e liberar espaço.

import { db } from './db.js';
import { icone } from './ui.js';

export const LIMITE = 1024 * 1024 * 1024; // 1 GB
const CHAVE = 'pp-uso-fotos';

export function usoGuardado() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) || 'null');
  } catch {
    return null;
  }
}

/** Busca o total no banco (no máximo 1x a cada 12 h) e guarda. */
export async function verificarEspaco({ forcar = false } = {}) {
  const atual = usoGuardado();
  if (!forcar && atual && Date.now() - atual.em < 12 * 3600e3) return atual;
  const bytes = await db.usoFotos();
  if (bytes == null) return atual;
  const novo = { bytes, em: Date.now() };
  localStorage.setItem(CHAVE, JSON.stringify(novo));
  return novo;
}

export function fmtTamanho(b) {
  if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toFixed(2).replace('.', ',')} GB`;
  if (b >= 1024 ** 2) return `${Math.round(b / 1024 ** 2)} MB`;
  return `${Math.max(0, Math.round(b / 1024))} KB`;
}

/** Barrinha para os Ajustes. */
export function barraEspaco(uso) {
  if (!uso) return '<p class="texto-2 pequeno">Calculando o espaço das fotos…</p>';
  const pct = Math.min(100, (uso.bytes / LIMITE) * 100);
  const nivel = pct >= 90 ? 'critico' : pct >= 70 ? 'alerta' : '';
  return `<div class="espaco ${nivel}">
    <div class="espaco-topo"><span>${icone('camera', 16)} Fotos guardadas</span><strong>${fmtTamanho(uso.bytes)} de 1 GB</strong></div>
    <div class="espaco-barra"><i style="width:${Math.max(1, pct).toFixed(1)}%"></i></div>
    <small>${pct >= 70 ? 'Tá enchendo: faça uma cópia das memórias e me chama pra liberar espaço.' : `${pct < 1 ? 'Menos de 1%' : `${Math.round(pct)}%`} usado · bem tranquilo`}</small>
  </div>`;
}

/** Aviso no Início só quando passar de 70%. */
export function avisoEspaco() {
  const uso = usoGuardado();
  if (!uso || uso.bytes / LIMITE < 0.7) return '';
  const pct = Math.round((uso.bytes / LIMITE) * 100);
  return `<button type="button" class="aviso aviso-espaco" data-ir="ajustes"><span class="aviso-e">💾</span><span><strong>As fotos já ocupam ${pct}% do espaço grátis</strong><small>Toca pra fazer uma cópia das memórias</small></span>${icone('seta', 16)}</button>`;
}
