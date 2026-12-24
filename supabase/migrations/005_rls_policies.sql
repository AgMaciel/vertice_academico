alter table public.profiles enable row level security;
alter table public.disciplines enable row level security;
alter table public.questions enable row level security;
alter table public.study_sessions enable row level security;
alter table public.user_answers enable row level security;
alter table public.admin_audit_log enable row level security;

create policy profiles_read_self_or_admin
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy disciplines_read_published
  on public.disciplines for select to authenticated
  using (is_published or (select public.is_admin()));
create policy disciplines_admin_manage
  on public.disciplines for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy questions_admin_read
  on public.questions for select to authenticated
  using ((select public.is_admin()));
create policy questions_admin_manage
  on public.questions for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy study_sessions_read_own
  on public.study_sessions for select to authenticated
  using (user_id = (select auth.uid()));
create policy study_sessions_insert_own
  on public.study_sessions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'student'
    )
  );
create policy study_sessions_update_own
  on public.study_sessions for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy user_answers_read_own
  on public.user_answers for select to authenticated
  using (user_id = (select auth.uid()));

create policy admin_audit_read
  on public.admin_audit_log for select to authenticated
  using ((select public.is_admin()));

grant select on public.vw_published_questions to authenticated;
grant select on public.vw_user_discipline_stats to authenticated;
grant select on public.vw_user_timeseries to authenticated;
revoke all on public.vw_grafana_discipline_stats, public.vw_grafana_timeseries
  from public, anon, authenticated;
revoke all on public.vw_published_questions, public.vw_user_discipline_stats, public.vw_user_timeseries
  from public, anon;
grant select on public.vw_published_questions, public.vw_user_discipline_stats, public.vw_user_timeseries
  to authenticated;

notify pgrst, 'reload schema';

revoke insert, update, delete on public.user_answers from anon, authenticated;
grant select on public.user_answers to authenticated;
grant select on public.questions, public.disciplines to authenticated;
grant select on public.profiles, public.study_sessions to authenticated;
grant insert, update on public.study_sessions to authenticated;
grant select on public.admin_audit_log to authenticated;
