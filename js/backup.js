// Cópia das nossas memórias: um .zip com
//   • nossas-memorias.html → dá pra abrir em qualquer celular/computador, com as fotos
//   • fotos/               → todas as fotos (memórias, cartinhas, lugares… e, se quiser, o P&P Real)
//   • dados.json           → tudo do app, completo (serve pra restaurar se um dia precisar)
// O .zip é montado aqui mesmo, sem biblioteca (formato "store", sem compressão: foto já é comprimida).

import { db } from './db.js';
import { esc, fmtData, hojeISO } from './util.js';
import { abrirSheet, toast, icone } from './ui.js';

// ---------------------------------------------------------------- zip
const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABELA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function horaDos(d = new Date()) {
  const hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { hora, dia };
}

/** arquivos: [{ nome, bytes: Uint8Array }] → Blob do .zip */
export function montarZip(arquivos) {
  const enc = new TextEncoder();
  const { hora, dia } = horaDos();
  const partes = [];
  const central = [];
  let pos = 0;
  for (const a of arquivos) {
    const nome = enc.encode(a.nome);
    const crc = crc32(a.bytes);
    const tam = a.bytes.length;
    const cab = new DataView(new ArrayBuffer(30));
    cab.setUint32(0, 0x04034b50, true);
    cab.setUint16(4, 20, true);
    cab.setUint16(6, 0x0800, true); // nomes em UTF-8
    cab.setUint16(8, 0, true); // sem compressão
    cab.setUint16(10, hora, true);
    cab.setUint16(12, dia, true);
    cab.setUint32(14, crc, true);
    cab.setUint32(18, tam, true);
    cab.setUint32(22, tam, true);
    cab.setUint16(26, nome.length, true);
    cab.setUint16(28, 0, true);
    partes.push(cab.buffer, nome, a.bytes);

    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true);
    c.setUint16(12, hora, true);
    c.setUint16(14, dia, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, tam, true);
    c.setUint32(24, tam, true);
    c.setUint16(28, nome.length, true);
    c.setUint32(42, pos, true);
    central.push(c.buffer, nome);
    pos += 30 + nome.length + tam;
  }
  const tamCentral = central.reduce((s, p) => s + (p.byteLength ?? p.length), 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true);
  fim.setUint16(8, arquivos.length, true);
  fim.setUint16(10, arquivos.length, true);
  fim.setUint32(12, tamCentral, true);
  fim.setUint32(16, pos, true);
  return new Blob([...partes, ...central, fim.buffer], { type: 'application/zip' });
}

// ---------------------------------------------------------------- fotos
const EH_FOTO = /^(?:[a-z]+\/\d+-[a-z0-9]+\.jpg|data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+)$/;

/** Todas as referências de foto que aparecem num valor (item, perfil…). */
function acharFotos(valor, achadas = new Set()) {
  if (typeof valor === 'string') {
    if (EH_FOTO.test(valor)) achadas.add(valor);
  } else if (Array.isArray(valor)) valor.forEach((v) => acharFotos(v, achadas));
  else if (valor && typeof valor === 'object') Object.values(valor).forEach((v) => acharFotos(v, achadas));
  return achadas;
}

function nomeArquivoFoto(ref, i) {
  if (ref.startsWith('data:')) return `fotos/demo-${i}.jpg`;
  return `fotos/${ref.replace('/', '-')}`;
}

// ---------------------------------------------------------------- página para ler
function paginaLegivel(dados, nomeFoto) {
  const { itens, perfis } = dados;
  const nome = (id) => perfis.find((p) => p.id === id)?.nome || '';
  const nomeSlug = (s) => perfis.find((p) => p.slug === s)?.nome || s || '';
  const de = (k) => itens.filter((i) => i.kind === k);
  const img = (ref) => (ref && nomeFoto.has(ref) ? `<img src="${esc(nomeFoto.get(ref))}" loading="lazy" alt="">` : '');
  const data = (iso) => (iso ? fmtData(iso) : '');
  const secao = (titulo, corpo) => (corpo ? `<section><h2>${titulo}</h2>${corpo}</section>` : '');
  const ordenar = (lista, campo) => lista.sort((a, b) => String(b.data[campo] || b.created_at).localeCompare(String(a.data[campo] || a.created_at)));

  const memorias = ordenar(de('memoria'), 'data')
    .map((m) => `<article><h3>${esc(m.data.titulo || '')}</h3><p class="meta">${data(m.data.data)}${m.data.local ? ` · ${esc(m.data.local)}` : ''}${m.data.humor ? ` · ${esc(m.data.humor)}` : ''}</p>${m.data.frase ? `<p class="frase">“${esc(m.data.frase)}”</p>` : ''}${m.data.texto ? `<p>${esc(m.data.texto).replace(/\n/g, '<br>')}</p>` : ''}<div class="fotos">${(m.data.fotos || []).map(img).join('')}</div></article>`)
    .join('');
  const cartas = ordenar(de('carta'), 'abrir_em')
    .map((c) => `<article><h3>💌 De ${esc(nome(c.created_by))} pra ${esc(nomeSlug(c.data.para))}</h3><p class="meta">${data(c.created_at)}${c.data.titulo ? ` · ${esc(c.data.titulo)}` : ''}</p>${c.data.texto ? `<p>${esc(c.data.texto).replace(/\n/g, '<br>')}</p>` : ''}<div class="fotos">${(c.data.fotos || []).map(img).join('')}</div></article>`)
    .join('');
  const potinho = ordenar(de('motivo'), 'x')
    .map((m) => `<li><span>${esc(m.data.texto || '')}</span><small>${esc(nome(m.created_by))} · ${data(m.created_at)}</small></li>`)
    .join('');
  const reais = ordenar(de('foto_dia'), 'dia')
    .map((f) => `<figure><div class="fotos">${img(f.data.traseira)}${img(f.data.frontal)}</div><figcaption>${esc(nome(f.created_by))} · ${data(f.data.dia)}</figcaption></figure>`)
    .join('');
  const lugares = de('lugar')
    .filter((l) => l.data.status === 'fomos')
    .map((l) => `<li><strong>${esc(l.data.nome)}</strong>${l.data.pedir ? ` · pedimos ${esc(l.data.pedir)}` : ''}${l.data.comentario ? `<br><small>${esc(l.data.comentario)}</small>` : ''}</li>`)
    .join('');
  const sonhos = de('sonho')
    .filter((s) => s.data.feito)
    .map((s) => `<li>✨ ${esc(s.data.titulo)}${s.data.feito_em ? ` <small>(${data(s.data.feito_em)})</small>` : ''}</li>`)
    .join('');
  const filmes = de('filme')
    .filter((f) => f.data.status === 'visto')
    .map((f) => `<li>🎬 ${esc(f.data.titulo)}</li>`)
    .join('');

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nossas memórias · P&amp;P</title>
<style>
body{margin:0;font-family:-apple-system,system-ui,sans-serif;background:#fbf6f2;color:#2b1d24;line-height:1.5}
main{max-width:760px;margin:0 auto;padding:28px 18px 60px}
header{text-align:center;padding:18px 0 8px}header h1{font-family:Georgia,serif;font-size:34px;margin:0}header p{color:#8a7480;margin:6px 0 0}
section{margin-top:34px}h2{font-family:Georgia,serif;font-size:24px;border-bottom:2px solid #f0d6df;padding-bottom:6px}
article,figure{background:#fff;border-radius:18px;padding:16px 18px;margin:14px 0;box-shadow:0 6px 18px -12px rgba(90,30,60,.35)}
article h3{margin:0 0 4px;font-size:19px}.meta,small,figcaption{color:#8a7480;font-size:14px}.frase{font-style:italic;color:#a8345a}
.fotos{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:10px}.fotos img{width:100%;border-radius:12px;display:block}
figure{margin:14px 0}ul{padding-left:0;list-style:none}li{background:#fff;border-radius:14px;padding:12px 16px;margin:8px 0}li small{display:block}
</style></head><body><main>
<header><h1>P &amp; P</h1><p>Nossas memórias · cópia de ${fmtData(hojeISO())}</p></header>
${secao('📸 Memórias', memorias)}
${secao('💌 Cartinhas', cartas)}
${secao('🫙 Potinho', potinho ? `<ul>${potinho}</ul>` : '')}
${secao('📍 Lugares que a gente foi', lugares ? `<ul>${lugares}</ul>` : '')}
${secao('🌍 Sonhos realizados', sonhos ? `<ul>${sonhos}</ul>` : '')}
${secao('🍿 Filmes e séries que a gente viu', filmes ? `<ul>${filmes}</ul>` : '')}
${secao('⚡ P&amp;P Real', reais)}
</main></body></html>`;
}

// ---------------------------------------------------------------- fluxo
async function baixarFotos(refs, aoProgresso) {
  const nuvem = refs.filter((r) => !r.startsWith('data:'));
  const urls = new Map();
  for (let i = 0; i < nuvem.length; i += 100) {
    const m = await db.urlsFotos(nuvem.slice(i, i + 100));
    m.forEach((u, r) => urls.set(r, u));
  }
  const bytes = new Map();
  let feitas = 0;
  let falhas = 0;
  const fila = [...refs];
  const trabalhar = async () => {
    while (fila.length) {
      const ref = fila.shift();
      try {
        const url = ref.startsWith('data:') ? ref : urls.get(ref);
        if (!url) throw new Error('sem endereço');
        const r = await fetch(url);
        if (!r.ok) throw new Error(String(r.status));
        bytes.set(ref, new Uint8Array(await r.arrayBuffer()));
      } catch {
        falhas++;
      }
      feitas++;
      aoProgresso(feitas, refs.length);
    }
  };
  await Promise.all([trabalhar(), trabalhar(), trabalhar(), trabalhar()]);
  return { bytes, falhas };
}

async function gerarCopia({ comReal }, aoProgresso) {
  const dados = db.exportar();
  const itens = dados.itens.filter((i) => i.kind !== 'evento');
  const refs = new Set();
  for (const it of itens) {
    if (!comReal && it.kind === 'foto_dia') continue;
    acharFotos(it.data, refs);
  }
  for (const p of dados.perfis) if (p.foto) refs.add(p.foto);
  const lista = [...refs];
  const { bytes, falhas } = await baixarFotos(lista, aoProgresso);
  const nomeFoto = new Map();
  const arquivos = [];
  lista.forEach((ref, i) => {
    if (!bytes.has(ref)) return;
    const n = nomeArquivoFoto(ref, i);
    nomeFoto.set(ref, n);
    arquivos.push({ nome: n, bytes: bytes.get(ref) });
  });
  const enc = new TextEncoder();
  const legivel = paginaLegivel({ ...dados, itens: comReal ? itens : itens.filter((i) => i.kind !== 'foto_dia') }, nomeFoto);
  arquivos.unshift(
    { nome: 'nossas-memorias.html', bytes: enc.encode(legivel) },
    { nome: 'dados.json', bytes: enc.encode(JSON.stringify(dados, null, 2)) }
  );
  return { zip: montarZip(arquivos), fotos: arquivos.length - 2, falhas };
}

function tamanho(b) {
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
  return `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

async function entregar(blob) {
  const nome = `PeP-memorias-${hojeISO()}.zip`;
  const arquivo = new File([blob], nome, { type: 'application/zip' });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: 'Nossas memórias · P&P' });
      return true;
    } catch (e) {
      if (e?.name === 'AbortError') return false;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = nome;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return true;
}

/** Painel "Baixar nossas memórias". */
export function abrirCopia() {
  const nReal = db.lista('foto_dia').length;
  abrirSheet({
    titulo: '💾 Cópia das nossas memórias',
    classe: 'sheet-pequeno sheet-copia',
    html: `<p class="texto-2">Gera um arquivo <b>.zip</b> com todas as fotos, uma página pra ler nossas memórias, cartinhas e potinho, e os dados completos do app.</p>
      <label class="copia-opcao"><input type="checkbox" data-com-real ${nReal ? 'checked' : 'disabled'}><span><strong>Incluir as fotos do P&amp;P Real</strong><small>${nReal ? `${nReal} ${nReal === 1 ? 'dia' : 'dias'} · deixa o arquivo bem maior` : 'Ainda não tem foto'}</small></span></label>
      <div class="copia-progresso" data-progresso hidden><div class="copia-barra"><i data-barra></i></div><p class="texto-2 pequeno" data-progresso-texto>Começando…</p></div>
      <button type="button" class="btn btn-primario btn-bloco" data-gerar>${icone('baixar', 18)}<span>Gerar a cópia</span></button>
      <p class="texto-2 pequeno">No iPhone, escolha <b>Salvar em Arquivos</b> (ou mande pro seu e-mail/Drive). Vale fazer uma vez por mês 💛</p>`,
    aoAbrir: (sheet) => {
      const btn = sheet.querySelector('[data-gerar]');
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        const prog = sheet.querySelector('[data-progresso]');
        const barra = sheet.querySelector('[data-barra]');
        const txt = sheet.querySelector('[data-progresso-texto]');
        prog.hidden = false;
        try {
          const r = await gerarCopia({ comReal: sheet.querySelector('[data-com-real]').checked }, (feitas, total) => {
            barra.style.width = `${Math.round((feitas / Math.max(1, total)) * 100)}%`;
            txt.textContent = `Juntando as fotos… ${feitas} de ${total}`;
          });
          barra.style.width = '100%';
          txt.textContent = `Pronto: ${r.fotos} ${r.fotos === 1 ? 'foto' : 'fotos'} · ${tamanho(r.zip.size)}${r.falhas ? ` · ${r.falhas} não baixaram (tenta de novo com internet boa)` : ''}`;
          btn.innerHTML = `${icone('compartilhar', 18)}<span>Salvar o arquivo</span>`;
          btn.disabled = false;
          // O iPhone só deixa compartilhar arquivo a partir de um toque: por isso é um segundo botão
          btn.onclick = async () => {
            if (await entregar(r.zip)) {
              localStorage.setItem('pp-ultima-copia', new Date().toISOString());
              toast('Cópia salva 💾');
            }
          };
        } catch (e) {
          console.error(e);
          toast(e.message || 'Não deu pra gerar a cópia', 'erro');
          btn.disabled = false;
        }
      }, { once: true });
    },
  });
}
