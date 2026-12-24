create table public.user_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id text not null references public.questions (id) on delete restrict,
  discipline_id text not null references public.disciplines (id) on delete restrict,
  difficulty text not null check (difficulty in ('facil', 'medio', 'dificil')),
  study_session_id uuid references public.study_sessions (id) on delete set null,
  selected_option text not null,
  is_correct boolean not null,
  time_sec integer not null check (time_sec >= 0),
  answered_at timestamptz not null default now()
);

create index user_answers_user_answered_idx
  on public.user_answers (user_id, answered_at desc);
create index user_answers_discipline_correct_idx
  on public.user_answers (discipline_id, is_correct);
create index user_answers_question_idx on public.user_answers (question_id);

create or replace function public.submit_answer(
  p_question_id text,
  p_selected_option text,
  p_time_sec integer,
  p_study_session_id uuid default null
)
returns table (
  answer_id uuid,
  user_id uuid,
  question_id text,
  discipline_id text,
  difficulty text,
  selected_option text,
  is_correct boolean,
  time_sec integer,
  answered_at timestamptz,
  correct_option text,
  explanation text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  question_row public.questions%rowtype;
  inserted_answer public.user_answers%rowtype;
begin
  if current_user_id is null then
    raise exception 'Autenticação obrigatória.' using errcode = '28000';
  end if;
  if p_time_sec is null or p_time_sec < 0 then
    raise exception 'O tempo de resposta deve ser não negativo.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = current_user_id and role = 'student'
  ) then
    raise exception 'Somente estudantes podem registrar respostas.' using errcode = '42501';
  end if;

  select q.* into question_row
  from public.questions q
  join public.disciplines d on d.id = q.discipline_id
  where q.id = p_question_id
    and q.is_published
    and d.is_published;

  if not found then
    raise exception 'Questão inexistente ou não publicada.' using errcode = 'P0002';
  end if;
  if not (question_row.options ? p_selected_option) then
    raise exception 'Alternativa não pertence à questão.' using errcode = '22023';
  end if;
  if p_study_session_id is not null and not exists (
    select 1 from public.study_sessions s
    where s.id = p_study_session_id
      and s.user_id = current_user_id
      and s.finished_at is null
  ) then
    raise exception 'Sessão de estudo inválida ou encerrada.' using errcode = '22023';
  end if;

  insert into public.user_answers (
    user_id,
    question_id,
    discipline_id,
    difficulty,
    study_session_id,
    selected_option,
    is_correct,
    time_sec
  )
  values (
    current_user_id,
    question_row.id,
    question_row.discipline_id,
    question_row.difficulty,
    p_study_session_id,
    p_selected_option,
    p_selected_option = question_row.correct_option,
    p_time_sec
  )
  returning * into inserted_answer;

  return query
  select
    inserted_answer.id,
    inserted_answer.user_id,
    inserted_answer.question_id,
    inserted_answer.discipline_id,
    inserted_answer.difficulty,
    inserted_answer.selected_option,
    inserted_answer.is_correct,
    inserted_answer.time_sec,
    inserted_answer.answered_at,
    question_row.correct_option,
    question_row.explanation;
end;
$$;

revoke all on function public.submit_answer(text, text, integer, uuid) from public, anon;
grant execute on function public.submit_answer(text, text, integer, uuid) to authenticated;
