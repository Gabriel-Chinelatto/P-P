// P&P: o Xuxu, nosso assistente carinhoso (usa o Groq, de graça).
// A chave do Groq fica SÓ aqui, como Secret GROQ_API_KEY (nunca no site).
// Publicar pelo editor do Supabase com o nome "xuxu" e "Verify JWT" DESLIGADO:
// a própria função confere se quem chamou está logado no P&P.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Se um modelo estiver no limite (ou sair do ar), tenta o próximo.
const MODELOS = [Deno.env.get('GROQ_MODEL'), 'openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'].filter(Boolean) as string[];

const BASE = `Você é o Xuxu, o assistente do P&P, o app só do casal Gabriel e Amanda, que moram em Limeira - SP.
Jeito: calmo, carinhoso, acolhedor e leve, como um amigo querido que conhece os dois. Português do Brasil, frases simples, poucos emojis (no máximo 2 ou 3).
Eles são cristãos: nunca sugira bebida alcoólica, bares, baladas ou nada sensual. Igreja, louvor e fé são bem-vindos com naturalidade, sem pregar.
Use o CONTEXTO abaixo (é tudo o que eles registraram no app) e trate como verdade. Nunca invente fatos sobre eles.
Você só conhece os lugares pelo que está escrito no contexto. NUNCA descreva comida, sabor, ambiente, cardápio, opções do menu, endereço, rua, horário, preço ou promoção que não esteja escrito lá. Para justificar uma escolha, use só o que está no contexto (tipo, se já foram, nota, se voltariam, o que pedir, o $) e o momento (dia da semana, hora, datas especiais). Preço: use só o $ que eles marcaram ($ até R$35, $$ R$35 a 80, $$$ mais de R$80 por pessoa).
Prefira os lugares da lista deles. Se sugerir um lugar novo, diga que é uma ideia pra conferir antes.
Formato: curto e bonito de ler no celular. Pode usar **negrito** e listas com "-". Nada de tabelas nem títulos com #.`;

const TAREFAS: Record<string, string> = {
  chat: 'Converse com quem está falando com você. Se pedirem um date, monte um plano simples (o que fazer, onde, mais ou menos que horas, custo pelo $). Se perguntarem onde comer, escolha 1 a 3 lugares da lista deles e explique o porquê com carinho. Termine às vezes com uma pergunta curta pra ajudar a decidir. Se pedirem pra você escrever uma cartinha ou mensagem de amor, não escreva por eles: com carinho, diga que cartinha boa é a que vem do coração e, no máximo, lembre momentos reais do contexto que podem inspirar.',
  pergunta: 'Crie UMA pergunta nova e profunda (mas leve) para o casal responder, inspirada no que eles vivem (use o contexto) e diferente das perguntas já feitas. Responda SÓ com a pergunta, numa linha, terminando com "?".',
  presente: 'Sugira 5 ideias de presente para a pessoa que vai ganhar (indicada no pedido), baseadas na lista de desejos, nos hobbies e nas datas que estão chegando. Uma linha por ideia, começando com "-", com um emoji e o porquê em poucas palavras. Inclua pelo menos uma ideia simples feita à mão ou uma experiência juntos.',
  retrospectiva: 'Escreva o resumo carinhoso do mês do casal, para fechar a retrospectiva (estilo Spotify Wrapped). Use os acontecimentos do mês listados no pedido. 1 parágrafo curto (até 70 palavras), caloroso, em segunda pessoa do plural ("vocês"), citando 2 ou 3 momentos reais. Termine com uma frase de bênção ou de esperança para o próximo mês. Responda SÓ com o texto.',
};

const corta = (s: unknown, n: number) => String(s ?? '').slice(0, n);

async function usuario(req: Request) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const apikey = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  if (!token) return null;
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, { headers: { apikey, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const user = await r.json();
  // Além de logado, precisa ser um dos dois perfis do P&P (as regras do banco decidem)
  const p = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/perfis?select=id&id=eq.${encodeURIComponent(user?.id || '')}`, {
    headers: { apikey, Authorization: `Bearer ${token}` },
  });
  const perfis = p.ok ? await p.json() : [];
  return Array.isArray(perfis) && perfis.length ? user : null;
}

async function groq(mensagens: { role: string; content: string }[], maximo: number) {
  const chave = Deno.env.get('GROQ_API_KEY');
  if (!chave) throw new Error('Falta o Secret GROQ_API_KEY no Supabase.');
  let ultimo = '';
  for (const model of MODELOS) {
    const corpo: Record<string, unknown> = { model, messages: mensagens, temperature: 0.75, max_completion_tokens: maximo };
    if (model.startsWith('openai/gpt-oss')) Object.assign(corpo, { reasoning_effort: 'low', include_reasoning: false });
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    });
    const j = await r.json().catch(() => ({}));
    const texto = j?.choices?.[0]?.message?.content?.trim();
    if (r.ok && texto) return texto.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    ultimo = j?.error?.message || `Groq respondeu ${r.status}`;
    if (![404, 400, 429, 500, 502, 503].includes(r.status)) break;
  }
  throw new Error(ultimo);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const responder = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  try {
    const user = await usuario(req);
    if (!user?.id) return responder({ erro: 'Entra no P&P pra falar com o Xuxu.' }, 401);

    const b = await req.json();
    const tipo = TAREFAS[b?.tipo] ? b.tipo : 'chat';
    const sistema = `${BASE}\n\nTAREFA: ${TAREFAS[tipo]}\n\nCONTEXTO:\n${corta(b?.contexto, 9000)}`;
    const historico = (Array.isArray(b?.mensagens) ? b.mensagens : [])
      .slice(-12)
      .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant'))
      .map((m: any) => ({ role: m.role, content: corta(m.content, 1500) }));
    if (!historico.length) historico.push({ role: 'user', content: corta(b?.pedido || 'Oi, Xuxu!', 3000) });

    const maximo = { chat: 700, pergunta: 120, presente: 500, retrospectiva: 300 }[tipo] || 600;
    const texto = await groq([{ role: 'system', content: sistema }, ...historico], maximo);
    return responder({ texto });
  } catch (e) {
    console.error(e);
    return responder({ erro: 'O Xuxu cochilou um pouquinho. Tenta de novo daqui a pouco 💛', detalhe: String((e as Error)?.message || e) }, 502);
  }
});
