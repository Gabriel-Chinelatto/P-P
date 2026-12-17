// P&P: lê a programação do Arcoplex Pátio Limeira e devolve em JSON para o app.
// O navegador não consegue ler o site do cinema direto (bloqueio de CORS), por isso passa por aqui.
// Publicar pelo editor do Supabase (Edge Functions > Deploy a new function > "cinema"), com "Verify JWT" DESLIGADO.
// Não usa segredo nenhum.

const BASE = 'https://arcoplex.com.br/patio-limeira';
const PAGINAS = { cartaz: 'em-cartaz', prevenda: 'pre-venda', breve: 'em-breve' } as const;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

type Filme = { titulo: string; link: string; poster: string | null; duracao: string | null; genero: string | null; classificacao: string | null; estreia: string | null };

let cache: { quando: number; dados: unknown } | null = null;
const VALIDADE = 30 * 60 * 1000; // 30 minutos

const limpar = (s = '') =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function ler(html: string): Filme[] {
  const filmes: Filme[] = [];
  const blocos = html.split('<a class="filme-card-link"').slice(1);
  for (const b of blocos) {
    const bloco = b.split('</a>')[0];
    const titulo = limpar(bloco.match(/filme-card-titulo">([\s\S]*?)<\/p>/)?.[1]);
    if (!titulo) continue;
    const metas = [...(bloco.match(/filme-card-meta">([\s\S]*?)<\/p>/)?.[1] || '').matchAll(/<span>([\s\S]*?)<\/span>/g)].map((m) => limpar(m[1]));
    filmes.push({
      titulo,
      link: bloco.match(/href="([^"]+)"/)?.[1] || BASE,
      poster: bloco.match(/<img src="([^"]+)"/)?.[1] || null,
      duracao: metas.find((m) => /\d+\s*h|\d+\s*min/i.test(m)) || null,
      genero: metas.find((m) => !/\d+\s*h|\d+\s*min/i.test(m)) || null,
      classificacao: bloco.match(/Classifica[çc][ãa]o Indicativa ([^"]+)"/i)?.[1] || null,
      estreia: limpar(bloco.match(/tag-breve">([\s\S]*?)<\/div>/)?.[1]) || null,
    });
  }
  return filmes;
}

async function buscar(pagina: string): Promise<Filme[]> {
  const r = await fetch(`${BASE}/${pagina}`, { headers: { 'User-Agent': 'Mozilla/5.0 (P&P app do casal)' } });
  if (!r.ok) throw new Error(`Arcoplex respondeu ${r.status}`);
  return ler(await r.text());
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (!cache || Date.now() - cache.quando > VALIDADE) {
      const [cartaz, prevenda, breve] = await Promise.all(Object.values(PAGINAS).map(buscar));
      const nomes = new Set(cartaz.map((f) => f.titulo));
      cache = {
        quando: Date.now(),
        dados: {
          cinema: 'Arcoplex Pátio Limeira',
          site: `${BASE}/em-cartaz`,
          atualizado: new Date().toISOString(),
          cartaz,
          prevenda: prevenda.filter((f) => !nomes.has(f.titulo)),
          breve,
        },
      };
    }
    return new Response(JSON.stringify(cache.dados), {
      headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=1800' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ erro: String((e as Error)?.message || e) }), { status: 502, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }
});
