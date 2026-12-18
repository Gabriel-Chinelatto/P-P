// Edge Function "momento-do-dia": avisa os dois quando chega a hora surpresa do P&P Real.
// É chamada a cada minuto pelo agendador do banco (pg_cron), só entre 10h e 22h de Brasília.
// A hora do dia é a mesma conta que o app faz (js/views/agora.js → horaDoDia).
//
// Segredos: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, WEBHOOK_SEGREDO (os mesmos do "notificar").

import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

// Mesmo hash do app (FNV-1a)
function hash(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function agoraEmBrasilia() {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value])
  );
  return { dia: `${partes.year}-${partes.month}-${partes.day}`, minutos: Number(partes.hour) * 60 + Number(partes.minute) };
}

Deno.serve(async (req) => {
  if (req.headers.get('x-pp-segredo') !== Deno.env.get('WEBHOOK_SEGREDO')) return new Response('não autorizado', { status: 401 });
  const { dia, minutos } = agoraEmBrasilia();
  const hora = 600 + (hash(`pp-real-${dia}`) % 720);
  // Na hora: aviso pros dois. Um minuto depois: "último minuto" só pra quem ainda não postou.
  const lembrete = minutos === hora + 1;
  if (minutos !== hora && !lembrete) return new Response(`ainda não (hoje é às ${Math.floor(hora / 60)}:${String(hora % 60).padStart(2, '0')})`);

  const { data: casal } = await sb.from('casal').select('dados').eq('id', 1).maybeSingle();
  const nome = casal?.dados?.nomes?.agora?.titulo || 'P&P Real';
  let { data: inscricoes } = await sb.from('push_inscricoes').select('*');
  if (lembrete) {
    const { data: fotos } = await sb.from('items').select('created_by').eq('kind', 'foto_dia').eq('data->>dia', dia);
    const postaram = new Set((fotos ?? []).map((f) => f.created_by));
    inscricoes = (inscricoes ?? []).filter((i) => !postaram.has(i.perfil_id));
  }
  const mensagem = lembrete
    ? { tipo: 'real-lembrete', titulo: '⏳ ÚLTIMO MINUTO!', corpo: `O ${nome} fecha em 60 segundos. Corre que ainda dá pra postar na hora! 📸`, rota: 'agora', tag: `real-${dia}` }
    : { tipo: 'real', titulo: `⚡️ HORA DO ${nome.toUpperCase()} ⚡️`, corpo: '📸 Você tem 2 minutos! Câmera de trás e da frente, do jeitinho que tá agora.', rota: 'agora', tag: `real-${dia}` };
  let enviadas = 0;
  for (const i of inscricoes ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } },
        JSON.stringify(mensagem),
        { TTL: lembrete ? 60 : 60 * 10, urgency: 'high' }
      );
      enviadas++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await sb.from('push_inscricoes').delete().eq('id', i.id);
    }
  }
  return new Response(JSON.stringify({ enviadas }), { headers: { 'content-type': 'application/json' } });
});
