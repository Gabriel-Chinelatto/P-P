-- =====================================================================
-- P&P: agenda o aviso do "P&P Real" (rodar DEPOIS de publicar a função momento-do-dia).
-- Antes de rodar, troque:
--   SEU-PROJETO      -> o código do projeto (o que aparece em https://SEU-PROJETO.supabase.co)
--   SEU-SEGREDO      -> o mesmo valor do segredo WEBHOOK_SEGREDO
-- Supabase > Database > Extensions: ligue "pg_cron" e "pg_net" antes.
-- =====================================================================

select cron.unschedule('pp-momento-do-dia') where exists (select 1 from cron.job where jobname = 'pp-momento-do-dia');

-- A cada minuto, das 10h às 22h de Brasília (13h às 00h59 em UTC)
select cron.schedule(
  'pp-momento-do-dia',
  '* 13-23,0 * * *',
  $$
  select net.http_post(
    url := 'https://SEU-PROJETO.supabase.co/functions/v1/momento-do-dia',
    headers := '{"Content-Type": "application/json", "x-pp-segredo": "SEU-SEGREDO"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
