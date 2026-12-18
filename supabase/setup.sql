-- =====================================================================
-- P&P: banco de dados no Supabase (plano gratuito)
-- Como usar: Supabase > seu projeto > SQL Editor > New query > cole tudo > Run.
-- Pode rodar de novo sem problema (o script é idempotente).
-- =====================================================================

-- Se o e-mail de algum de vocês NÃO tiver "gabriel" ou "amanda" no endereço,
-- coloque o e-mail exato aqui (em minúsculas) antes de rodar:
create or replace function public.slug_por_email(p_email text)
returns text language sql immutable as $$
  select case
    when lower(p_email) in ('gabrielchinelatto08@gmail.com') then 'gabriel'
    when lower(p_email) in ('carvfamanda@gmail.com') then 'amanda'
    else null
  end;
$$;

-- ---------------------------------------------------------------- tabelas
create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  slug text not null unique check (slug in ('gabriel', 'amanda')),
  nome text not null,
  tema text not null default 'auto' check (tema in ('auto', 'claro', 'escuro')),
  aniversario date,
  foto text,
  criado_em timestamptz not null default now()
);
alter table public.perfis add column if not exists foto text;

create table if not exists public.casal (
  id int primary key default 1 check (id = 1),
  inicio date,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);
insert into public.casal (id, inicio) values (1, '2026-09-26') on conflict (id) do nothing;
update public.casal set inicio = '2026-09-26' where id = 1 and inicio is null;

-- Aparelhos que recebem notificação no celular (push)
create table if not exists public.push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  criado_em timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  data jsonb not null default '{}'::jsonb,
  created_by uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists items_kind_idx on public.items (kind);
create index if not exists items_created_idx on public.items (created_at desc);
-- Uma retrospectiva por mês (os dois celulares podem tentar gerar ao mesmo tempo)
create unique index if not exists items_retro_mes on public.items ((data ->> 'mes')) where kind = 'retrospectiva';

-- ---------------------------------------------------------------- funções auxiliares
create or replace function public.eh_membro()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid());
$$;

create or replace function public.meu_slug()
returns text language sql stable security definer set search_path = public as $$
  select slug from perfis where id = auth.uid();
$$;

-- Respostas antigas eram por dia; as novas são pelo número da pergunta (q)
create or replace function public.ja_respondi(p_dia text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from items where kind = 'resposta' and created_by = auth.uid() and data ->> 'dia' = p_dia
  );
$$;

create or replace function public.ja_respondi_q(p_q text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from items where kind = 'resposta' and created_by = auth.uid() and data ->> 'q' = p_q
  );
$$;

-- P&P Real: a foto do outro só aparece depois que eu postei a minha do mesmo dia
create or replace function public.ja_postei(p_dia text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from items where kind = 'foto_dia' and created_by = auth.uid() and data ->> 'dia' = p_dia
  );
$$;

-- Data inválida conta como liberada (nunca deixa um texto estranho travar a leitura de tudo)
create or replace function public.data_segura(p text)
returns timestamptz language plpgsql immutable as $$
begin
  return p::timestamptz;
exception when others then
  return null;
end;
$$;

create or replace function public.carta_liberada(p_data jsonb)
returns boolean language sql stable as $$
  select coalesce(public.data_segura(nullif(p_data ->> 'abrir_em', '')) <= now(), true);
$$;

-- Quem respondeu a pergunta (sem revelar a resposta)
drop function if exists public.quem_respondeu(text);
create or replace function public.quem_respondeu(p_q text)
returns setof text language sql stable security definer set search_path = public as $$
  select p.slug from items i join perfis p on p.id = i.created_by
  where public.eh_membro() and i.kind = 'resposta' and i.data ->> 'q' = p_q;
$$;

-- Quem já postou o P&P Real de um dia (sem mostrar a foto)
create or replace function public.quem_postou(p_dia text)
returns setof text language sql stable security definer set search_path = public as $$
  select p.slug from items i join perfis p on p.id = i.created_by
  where public.eh_membro() and i.kind = 'foto_dia' and i.data ->> 'dia' = p_dia;
$$;

-- Cartas para mim ainda trancadas: só a data e o autor, nunca o conteúdo
create or replace function public.cartas_fechadas()
returns table (id uuid, abrir_em timestamptz, autor text)
language sql stable security definer set search_path = public as $$
  select i.id, public.data_segura(i.data ->> 'abrir_em'), p.slug
  from items i join perfis p on p.id = i.created_by
  where public.eh_membro()
    and i.kind = 'carta'
    and i.data ->> 'para' = public.meu_slug()
    and not public.carta_liberada(i.data);
$$;

-- Mantém autor e data de criação intactos e atualiza updated_at
create or replace function public.items_antes_de_atualizar()
returns trigger language plpgsql as $$
begin
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  new.kind := old.kind;
  -- Quem recebeu a cartinha só pode marcar que abriu; o texto continua de quem escreveu
  if old.kind = 'carta' and old.created_by <> auth.uid() then
    new.data := old.data || jsonb_build_object('aberta_em', new.data -> 'aberta_em');
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists items_atualizar on public.items;
create trigger items_atualizar before update on public.items
  for each row execute function public.items_antes_de_atualizar();

create or replace function public.casal_antes_de_atualizar()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;
drop trigger if exists casal_atualizar on public.casal;
create trigger casal_atualizar before update on public.casal
  for each row execute function public.casal_antes_de_atualizar();

-- Cria o perfil quando a conta é criada. Só 2 perfis: um "gabriel" e uma "amanda".
-- Qualquer outro e-mail, ou uma terceira conta, é recusado.
create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  s text := public.slug_por_email(new.email);
begin
  if s is null then
    raise exception 'Este app é só da Amanda e do Gabriel.';
  end if;
  insert into public.perfis (id, slug, nome, aniversario)
  values (new.id, s, initcap(s), case s when 'amanda' then date '2007-01-16' else date '2008-03-28' end);
  return new;
end;
$$;
drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- ---------------------------------------------------------------- segurança (RLS)
alter table public.perfis enable row level security;
alter table public.casal enable row level security;
alter table public.items enable row level security;
alter table public.push_inscricoes enable row level security;

-- Acesso pela API: só quem está logado. As regras (RLS) logo abaixo decidem o que cada um vê.
-- Isto é explícito porque projetos novos podem vir com o "Grant API access" automático desligado.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.perfis, public.casal, public.items, public.push_inscricoes to authenticated;
grant usage, select on all sequences in schema public to authenticated;
-- As funções do servidor (notificar, momento-do-dia) usam a chave service_role: ela também precisa de acesso
grant usage on schema public to service_role;
grant all on public.perfis, public.casal, public.items, public.push_inscricoes to service_role;
grant usage, select on all sequences in schema public to service_role;

drop policy if exists push_minhas on public.push_inscricoes;
create policy push_minhas on public.push_inscricoes for all to authenticated
  using (perfil_id = auth.uid()) with check (perfil_id = auth.uid() and public.eh_membro());

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (public.eh_membro());
drop policy if exists perfis_editar on public.perfis;
create policy perfis_editar on public.perfis for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and slug = public.meu_slug());

drop policy if exists casal_ler on public.casal;
create policy casal_ler on public.casal for select to authenticated using (public.eh_membro());
drop policy if exists casal_editar on public.casal;
create policy casal_editar on public.casal for update to authenticated
  using (public.eh_membro()) with check (public.eh_membro());

-- Leitura: tudo é compartilhado, menos
--   carta    -> o destinatário só lê depois da data de abertura
--   resposta -> só depois de responder a mesma pergunta
--   reserva  -> só quem reservou (o dono da lista de presentes nunca vê)
--   foto_dia -> só depois de postar a minha foto do mesmo dia
drop policy if exists items_ler on public.items;
create policy items_ler on public.items for select to authenticated using (
  public.eh_membro() and (
    created_by = auth.uid()
    or kind not in ('carta', 'resposta', 'reserva', 'foto_dia')
    or (kind = 'carta' and data ->> 'para' = public.meu_slug() and public.carta_liberada(data))
    or (kind = 'resposta' and data ? 'q' and public.ja_respondi_q(data ->> 'q'))
    or (kind = 'resposta' and not data ? 'q' and public.ja_respondi(data ->> 'dia'))
    or (kind = 'foto_dia' and public.ja_postei(data ->> 'dia'))
  )
);

drop policy if exists items_criar on public.items;
create policy items_criar on public.items for insert to authenticated
  with check (public.eh_membro() and created_by = auth.uid());

drop policy if exists items_editar on public.items;
create policy items_editar on public.items for update to authenticated using (
  public.eh_membro() and (
    created_by = auth.uid()
    or kind not in ('carta', 'resposta', 'reserva', 'foto_dia', 'evento')
    or (kind = 'carta' and data ->> 'para' = public.meu_slug() and public.carta_liberada(data))
  )
) with check (public.eh_membro());

drop policy if exists items_apagar on public.items;
create policy items_apagar on public.items for delete to authenticated using (
  public.eh_membro() and (created_by = auth.uid() or kind not in ('carta', 'resposta', 'reserva', 'foto_dia', 'evento'))
);

revoke execute on function public.slug_por_email(text) from public, anon, authenticated;
revoke execute on function public.eh_membro(), public.meu_slug(), public.ja_respondi(text), public.ja_respondi_q(text),
  public.ja_postei(text), public.quem_respondeu(text), public.quem_postou(text), public.cartas_fechadas() from public, anon;
grant execute on function public.eh_membro(), public.meu_slug(), public.ja_respondi(text), public.ja_respondi_q(text),
  public.ja_postei(text) to authenticated;
grant execute on function public.quem_respondeu(text) to authenticated;
grant execute on function public.quem_postou(text) to authenticated;
grant execute on function public.cartas_fechadas() to authenticated;

-- ---------------------------------------------------------------- fotos (Storage, bucket privado)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "pp fotos ler" on storage.objects;
create policy "pp fotos ler" on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos' and public.eh_membro() and (
      owner_id = auth.uid()::text
      or exists (select 1 from public.perfis p where p.foto = storage.objects.name)
      -- este select passa pelas regras de items: a foto do P&P Real do outro só aparece depois que eu postar a minha
      or exists (select 1 from public.items i where strpos(i.data::text, storage.objects.name) > 0)
    )
  );
drop policy if exists "pp fotos enviar" on storage.objects;
create policy "pp fotos enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.eh_membro());
drop policy if exists "pp fotos apagar" on storage.objects;
create policy "pp fotos apagar" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and public.eh_membro() and owner_id = auth.uid()::text);

-- Quanto as fotos ocupam (o plano grátis tem 1 GB). Só o total, nunca as fotos.
create or replace function public.uso_fotos()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.eh_membro()
    then coalesce(sum((o.metadata->>'size')::bigint), 0)
    else 0 end
  from storage.objects o
  where o.bucket_id = 'fotos';
$$;
revoke execute on function public.uso_fotos() from public, anon;
grant execute on function public.uso_fotos() to authenticated;

-- ---------------------------------------------------------------- tempo real (sincroniza na hora)
do $$
begin
  begin alter publication supabase_realtime add table public.items; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.casal; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.perfis; exception when duplicate_object then null; end;
end $$;

-- Pronto! As notificações no celular têm um passo a mais (ver COMO-PUBLICAR.md, parte 5).
-- Agora: Authentication > Sign In / Providers > Email: desligue "Confirm email"
-- (opcional, deixa o primeiro acesso mais simples) e crie as duas contas pelo app.
-- Depois que as duas existirem, ninguém mais consegue criar conta.
-- Mais seguro ainda: depois disso, em Authentication > Sign In / Providers, desligue "Allow new users to sign up".
