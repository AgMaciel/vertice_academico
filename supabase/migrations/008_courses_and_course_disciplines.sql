create table public.courses (
  id text primary key,
  title text not null check (length(trim(title)) > 0),
  category text not null check (length(trim(category)) > 0),
  description text not null check (length(trim(description)) > 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger courses_set_updated_at
  before update on public.courses
  for each row execute function public.set_updated_at();

create trigger courses_audit_changes
  after insert or update or delete on public.courses
  for each row execute function public.audit_admin_change();

alter table public.disciplines
  add column course_id text references public.courses (id) on delete set null;

create index disciplines_course_idx on public.disciplines (course_id);

alter table public.courses enable row level security;

create policy courses_read_published
  on public.courses for select to anon, authenticated
  using (is_published or (select public.is_admin()));

create policy courses_admin_manage
  on public.courses for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

grant select on public.courses to anon, authenticated;
grant insert, update, delete on public.courses to authenticated;

insert into public.courses (id, title, category, description, is_published)
values
  ('estruturas-dados-avancadas', 'Estruturas de Dados Avançadas', 'Novo · Engenharia', 'Árvores AVL, grafos ponderados e análise assintótica passo a passo.', true),
  ('direito-constitucional-aplicado', 'Direito Constitucional Aplicado', 'Novo · Direito', 'Controle de constitucionalidade, jurisprudência do STF e casos práticos.', true),
  ('arquitetura-limpa-ddd', 'Arquitetura Limpa & DDD', 'Lançamento', 'Entidades, casos de uso, portas e adaptadores com exercícios práticos.', true),
  ('direito-administrativo-licitacoes', 'Direito Administrativo & Licitações', 'Em alta', 'Nova Lei de Licitações, atos administrativos e responsabilidade civil.', true)
on conflict (id) do nothing;

create view public.vw_published_courses as
select
  c.id,
  c.title,
  c.category,
  c.description,
  count(q.id)::integer as question_count
from public.courses c
left join public.disciplines d
  on d.course_id = c.id and d.is_published
left join public.questions q
  on q.discipline_id = d.id and q.is_published
where c.is_published
group by c.id, c.title, c.category, c.description;

revoke all on public.vw_published_courses from public;
grant select on public.vw_published_courses to anon, authenticated;

notify pgrst, 'reload schema';
