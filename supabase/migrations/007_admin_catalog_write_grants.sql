revoke insert, update, delete on public.disciplines, public.questions
  from anon, authenticated;

grant insert, update, delete on public.disciplines, public.questions
  to authenticated;
