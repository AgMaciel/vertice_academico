create table public.disciplines (
  id text primary key,
  name text not null check (length(trim(name)) > 0),
  target_accuracy numeric(5, 2) not null default 75
    check (target_accuracy between 10 and 100),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.disciplines (id, name, target_accuracy, is_published)
values
  ('regimento-anpd', 'Regimento Interno ANPD', 80, true),
  ('lgpd-encarregado', 'LGPD & Encarregado', 80, true),
  ('legislacao-regulacao', 'Legislação, LAI & AIR', 75, true),
  ('ti-dados', 'TI, APIs & Bancos de Dados', 75, true),
  ('portugues-redacao', 'Português & Redação Oficial', 75, true),
  ('rlm', 'Raciocínio Lógico & Matemática', 70, true)
on conflict (id) do nothing;

create trigger disciplines_set_updated_at
  before update on public.disciplines
  for each row execute function public.set_updated_at();

create table public.questions (
  id text primary key,
  discipline_id text not null references public.disciplines (id)
    on update cascade on delete restrict,
  question_type text not null check (question_type in ('mc', 'tf')),
  difficulty text not null check (difficulty in ('facil', 'medio', 'dificil')),
  source_ref text not null check (length(trim(source_ref)) > 0),
  prompt text not null check (length(trim(prompt)) > 0),
  options jsonb not null check (jsonb_typeof(options) = 'object' and options <> '{}'::jsonb),
  correct_option text not null check (length(trim(correct_option)) > 0),
  explanation text not null default '',
  tags text[] not null default '{}',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint questions_correct_option_exists check (options ? correct_option)
);

create trigger questions_set_updated_at
  before update on public.questions
  for each row execute function public.set_updated_at();

create index questions_discipline_idx on public.questions (discipline_id);
create index questions_difficulty_idx on public.questions (difficulty);
create index questions_tags_idx on public.questions using gin (tags);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  constraint study_sessions_finish_after_start
    check (finished_at is null or finished_at >= started_at)
);

create index study_sessions_user_started_idx
  on public.study_sessions (user_id, started_at desc);

create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('insert', 'update', 'delete')),
  entity text not null,
  entity_id text not null,
  before_data jsonb,
  after_data jsonb,
  occurred_at timestamptz not null default now()
);

create or replace function public.audit_admin_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_record jsonb;
  new_record jsonb;
  record_id text;
begin
  if tg_op <> 'INSERT' then
    old_record := to_jsonb(old);
  end if;
  if tg_op <> 'DELETE' then
    new_record := to_jsonb(new);
  end if;
  record_id := coalesce(new_record ->> 'id', old_record ->> 'id');

  insert into public.admin_audit_log (
    actor_id, action, entity, entity_id, before_data, after_data
  )
  values (
    (select auth.uid()), lower(tg_op), tg_table_name, record_id, old_record, new_record
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger disciplines_audit_changes
  after insert or update or delete on public.disciplines
  for each row execute function public.audit_admin_change();

create trigger questions_audit_changes
  after insert or update or delete on public.questions
  for each row execute function public.audit_admin_change();
