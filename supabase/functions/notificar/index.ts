// Edge Function "notificar": quando alguém faz algo no app (um item "evento" é criado),
// manda uma notificação para o celular do outro.
// É chamada por um Database Webhook (tabela items, evento INSERT). Ver COMO-PUBLICAR.md, parte 5.
//
// Segredos necessários (supabase secrets set ...):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (ex.: mailto:qualquer@email.com), WEBHOOK_SEGREDO
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem automaticamente.

import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

async function enviarPara(perfilIds: string[], mensagem: Record<string, unknown>) {
  const { data: inscricoes } = await sb.from('push_inscricoes').select('*').in('perfil_id', perfilIds);
  let enviadas = 0;
  for (const i of inscricoes ?? []) {
    try {
      await webpush.sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, JSON.stringify(mensagem), { TTL: 60 * 60 * 12 });
      enviadas++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      // Aparelho desinstalou ou trocou: tira da lista
      if (status === 404 || status === 410) await sb.from('push_inscricoes').delete().eq('id', i.id);
      else console.error('push falhou', status, e);
    }
  }
  return enviadas;
}

Deno.serve(async (req) => {
  if (req.headers.get('x-pp-segredo') !== Deno.env.get('WEBHOOK_SEGREDO')) return new Response('não autorizado', { status: 401 });
  const corpo = await req.json().catch(() => null);
  const item = corpo?.record;
  if (!item || item.kind !== 'evento') return new Response('ignorado');

  // Só o que é importante vai pro celular (o app marca push: false no resto: lugar, hobby, filme…).
  // Eventos antigos, sem o campo, usam a mesma lista.
  const IMPORTANTES = ['carta', 'motivo', 'resposta', 'foto_dia', 'reacao', 'comentario', 'pergunta_extra', 'retrospectiva'];
  const importante = item.data?.push ?? IMPORTANTES.includes(item.data?.ref_kind);
  if (!importante) return new Response('só no app');

  // Silêncio das 23h às 8h (horário de Brasília): fica no sino, sem acordar ninguém.
  const hora = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  if (hora >= 23 || hora < 8) return new Response('silêncio da noite');

  const { data: perfis } = await sb.from('perfis').select('id, slug, nome');
  const autor = perfis?.find((p) => p.id === item.created_by);
  const para = perfis?.find((p) => p.slug === item.data?.para) ?? perfis?.find((p) => p.id !== item.created_by);
  if (!para) return new Response('sem destinatário');

  // O celular (sw.js) monta o título bonito a partir de tipo/autor/texto.
  // titulo/corpo ficam como reserva para versões antigas do app.
  const enviadas = await enviarPara([para.id], {
    titulo: `${autor?.nome ?? 'P&P'} ${item.data?.emoji ?? '💛'}`,
    corpo: item.data?.texto ?? 'Tem novidade no nosso cantinho',
    rota: item.data?.rota ?? 'inicio',
    tag: item.data?.ref ?? undefined,
    tipo: item.data?.ref_kind ?? null,
    autor: autor?.nome ?? 'P&P',
    autor_slug: autor?.slug ?? null,
    emoji: item.data?.emoji ?? '💛',
    texto: item.data?.texto ?? null,
  });
  return new Response(JSON.stringify({ enviadas }), { headers: { 'content-type': 'application/json' } });
});
