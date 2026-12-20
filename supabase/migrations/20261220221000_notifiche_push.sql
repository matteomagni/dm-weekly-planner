-- Notifiche push: già applicata al progetto Supabase "DM Weekly Planner". Qui per riferimento.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- iscrizioni push dei telefoni, legate al codice di sincronizzazione
create table public.planner_push (
  endpoint text primary key,
  token text not null check (length(token) >= 32),
  sub jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.planner_push enable row level security;
create policy push_select on public.planner_push for select
  using (token = ((current_setting('request.headers', true))::json ->> 'x-planner-key'));
create policy push_insert on public.planner_push for insert
  with check (token = ((current_setting('request.headers', true))::json ->> 'x-planner-key'));
create policy push_update on public.planner_push for update
  using (token = ((current_setting('request.headers', true))::json ->> 'x-planner-key'))
  with check (token = ((current_setting('request.headers', true))::json ->> 'x-planner-key'));
create policy push_delete on public.planner_push for delete
  using (token = ((current_setting('request.headers', true))::json ->> 'x-planner-key'));

-- configurazione privata (chiavi VAPID generate dalla funzione, segreto per il cron): nessuna policy, solo service role
create table public.push_config (k text primary key, v text not null);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
insert into public.push_config(k, v) values ('cron_secret', encode(extensions.gen_random_bytes(24), 'hex'));

-- ogni ora: la funzione decide se è il momento (15 o 7, ora di Roma)
select cron.schedule('promemoria-push-orario', '0 * * * *', $$
  select net.http_post(
    url := 'https://aoecxsfdbdorwrfhzitx.supabase.co/functions/v1/promemoria-push',
    body := '{"azione":"cron"}'::jsonb,
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select v from public.push_config where k='cron_secret')),
    timeout_milliseconds := 20000
  );
$$);
