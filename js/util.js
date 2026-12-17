// Utilidades gerais: datas, textos e sorteios.

export const pad = (n) => String(n).padStart(2, '0');

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Data local no formato AAAA-MM-DD. */
export function hojeISO(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Converte AAAA-MM-DD em Date local (meia-noite). */
export function dataLocal(iso) {
  if (!iso) return null;
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function meiaNoite(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Dias inteiros de a até b (datas locais). */
export function diasEntre(a, b) {
  return Math.round((meiaNoite(b) - meiaNoite(a)) / 864e5);
}

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const MESES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** "16 de dezembro de 2026" ou "16 dez" (curto). */
export function fmtData(valor, { curto = false, ano = true } = {}) {
  const d = valor instanceof Date ? valor : dataLocal(valor);
  if (!d) return '';
  if (curto) return `${d.getDate()} ${MESES_C[d.getMonth()]}${ano ? ` ${d.getFullYear()}` : ''}`;
  return `${d.getDate()} de ${MESES[d.getMonth()]}${ano ? ` de ${d.getFullYear()}` : ''}`;
}

export function fmtDataHora(ts) {
  const d = new Date(ts);
  return `${fmtData(d, { curto: true })}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "agora", "há 5 min", "ontem", "12 dez". */
export function fmtRelativo(ts) {
  const d = new Date(ts);
  const s = (Date.now() - d) / 1000;
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  const dias = diasEntre(d, new Date());
  if (dias === 0) return `há ${Math.floor(s / 3600)} h`;
  if (dias === 1) return 'ontem';
  if (dias < 7) return `há ${dias} dias`;
  return fmtData(d, { curto: true, ano: d.getFullYear() !== new Date().getFullYear() });
}

export function plural(n, um, varios) {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
}

/** Tempo juntos desde a data de início: total de dias e decomposição em anos, meses e dias. */
export function tempoJuntos(inicioISO, agora = new Date()) {
  const ini = dataLocal(inicioISO);
  if (!ini) return null;
  const hoje = meiaNoite(agora);
  const dias = diasEntre(ini, hoje);
  let anos = hoje.getFullYear() - ini.getFullYear();
  let meses = hoje.getMonth() - ini.getMonth();
  let d = hoje.getDate() - ini.getDate();
  if (d < 0) {
    meses -= 1;
    d += new Date(hoje.getFullYear(), hoje.getMonth(), 0).getDate();
  }
  if (meses < 0) {
    anos -= 1;
    meses += 12;
  }
  return { dias, anos, meses, d };
}

export function descreverTempo(t) {
  if (!t) return '';
  const partes = [];
  if (t.anos) partes.push(plural(t.anos, 'ano', 'anos'));
  if (t.meses) partes.push(plural(t.meses, 'mês', 'meses'));
  if (t.d || !partes.length) partes.push(plural(t.d, 'dia', 'dias'));
  if (partes.length === 1) return partes[0];
  return `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}`;
}

/** Próxima ocorrência anual (hoje conta) de uma data AAAA-MM-DD. */
export function proximaAnual(iso, ref = new Date()) {
  const base = dataLocal(iso);
  if (!base) return null;
  const hoje = meiaNoite(ref);
  let d = new Date(hoje.getFullYear(), base.getMonth(), base.getDate());
  if (d < hoje) d = new Date(hoje.getFullYear() + 1, base.getMonth(), base.getDate());
  return d;
}

/** Próximo "mesversário" (mesmo dia do mês). Ajusta meses curtos para o último dia. */
export function proximoMensal(iso, ref = new Date()) {
  const base = dataLocal(iso);
  if (!base) return null;
  const hoje = meiaNoite(ref);
  for (let i = 0; i < 3; i++) {
    const y = hoje.getFullYear();
    const m = hoje.getMonth() + i;
    const ultimo = new Date(y, m + 1, 0).getDate();
    const d = new Date(y, m, Math.min(base.getDate(), ultimo));
    if (d >= hoje && d > base) return d;
  }
  return null;
}

/** Hash simples e estável de um texto (para sorteios determinísticos por dia). */
export function hash(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];

export function embaralhar(lista) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const normalizar = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export function fmtDinheiro(v) {
  const n = Number(v);
  if (!v && v !== 0) return '';
  if (Number.isNaN(n)) return String(v);
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Reduz uma foto antes de enviar (economiza espaço no plano grátis). */
export async function comprimirImagem(arquivo, max = 1600, qualidade = 0.82) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((ok, erro) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => erro(new Error('Não consegui abrir essa foto.'));
      i.src = url;
    });
    const escala = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * escala);
    const h = Math.round(img.naturalHeight * escala);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    return await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', qualidade));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function blobParaDataURL(blob) {
  return new Promise((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => erro(r.error);
    r.readAsDataURL(blob);
  });
}
