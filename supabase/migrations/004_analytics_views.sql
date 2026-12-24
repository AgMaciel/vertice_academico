create or replace view public.vw_published_questions
with (security_barrier = true)
as
select
  q.id,
  q.discipline_id,
  q.question_type,
  q.difficulty,
  q.source_ref,
  q.prompt,
  q.options,
  q.tags,
  q.created_at,
  q.updated_at
from public.questions q
join public.disciplines d on d.id = q.discipline_id
where q.is_published and d.is_published;

create or replace view public.vw_user_discipline_stats
with (security_invoker = true)
as
select
  (select auth.uid()) as user_id,
  d.id as discipline_id,
  d.name as discipline_name,
  d.target_accuracy,
  count(ua.id)::bigint as total_attempts,
  count(*) filter (where ua.is_correct)::bigint as correct_attempts,
  count(*) filter (where ua.id is not null and not ua.is_correct)::bigint as review_count,
  count(*) filter (where ua.difficulty = 'facil')::bigint as easy_attempts,
  count(*) filter (where ua.difficulty = 'medio')::bigint as medium_attempts,
  count(*) filter (where ua.difficulty = 'dificil')::bigint as hard_attempts,
  coalesce(round(100.0 * avg(ua.is_correct::int), 2), 0)::numeric as accuracy_pct,
  coalesce(round(avg(ua.time_sec)::numeric, 2), 0)::numeric as avg_time_sec,
  coalesce(round(stddev_pop(ua.time_sec)::numeric, 2), 0)::numeric as stddev_time_sec
from public.disciplines d
left join public.user_answers ua
  on ua.discipline_id = d.id
  and ua.user_id = (select auth.uid())
  and ua.answered_at >= now() - interval '30 days'
where d.is_published
group by d.id, d.name, d.target_accuracy;

create or replace view public.vw_user_timeseries
with (security_invoker = true)
as
select
  ua.user_id,
  date_trunc('day', ua.answered_at)::date as answer_date,
  count(*)::bigint as total_attempts,
  count(*) filter (where ua.is_correct)::bigint as correct_attempts,
  round(100.0 * avg(ua.is_correct::int), 2)::numeric as accuracy_pct,
  round(avg(ua.time_sec)::numeric, 2)::numeric as avg_time_sec
from public.user_answers ua
group by ua.user_id, date_trunc('day', ua.answered_at)::date;

create or replace view public.vw_grafana_discipline_stats
as
with question_counts as (
  select discipline_id, count(*)::bigint as total_questions
  from public.questions
  where is_published
  group by discipline_id
),
answer_stats as (
  select
    discipline_id,
    count(*)::bigint as total_attempts,
    count(*) filter (where is_correct)::bigint as correct_attempts,
    coalesce(round(100.0 * avg(is_correct::int), 2), 0)::numeric as accuracy_pct,
    coalesce(round(avg(time_sec)::numeric, 2), 0)::numeric as avg_time_sec,
    coalesce(round(stddev_pop(time_sec)::numeric, 2), 0)::numeric as stddev_time_sec
  from public.user_answers
  group by discipline_id
)
select
  d.id as discipline_id,
  d.name as discipline_name,
  d.target_accuracy,
  coalesce(q.total_questions, 0)::bigint as total_questions,
  coalesce(a.total_attempts, 0)::bigint as total_attempts,
  coalesce(a.correct_attempts, 0)::bigint as correct_attempts,
  coalesce(a.accuracy_pct, 0)::numeric as accuracy_pct,
  coalesce(a.avg_time_sec, 0)::numeric as avg_time_sec,
  coalesce(a.stddev_time_sec, 0)::numeric as stddev_time_sec
from public.disciplines d
left join question_counts q on q.discipline_id = d.id
left join answer_stats a on a.discipline_id = d.id
where d.is_published;

create or replace view public.vw_grafana_timeseries
as
select
  ua.user_id,
  ua.discipline_id,
  date_trunc('day', ua.answered_at)::date as answer_date,
  count(*)::bigint as total_attempts,
  count(*) filter (where ua.is_correct)::bigint as correct_attempts,
  round(100.0 * avg(ua.is_correct::int), 2)::numeric as accuracy_pct,
  round(avg(ua.time_sec)::numeric, 2)::numeric as avg_time_sec
from public.user_answers ua
group by ua.user_id, ua.discipline_id, date_trunc('day', ua.answered_at)::date;
