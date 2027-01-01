begin;

select plan(14);

insert into auth.users (
  id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data
)
values
  (
    '11111111-1111-4111-8111-111111111111',
    'authenticated',
    'authenticated',
    'rls-student-one@example.test',
    '',
    '{"provider":"email","providers":["email"]}',
    '{"name":"RLS Student One"}'
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'authenticated',
    'authenticated',
    'rls-student-two@example.test',
    '',
    '{"provider":"email","providers":["email"]}',
    '{"name":"RLS Student Two"}'
  );

insert into public.disciplines (id, name, target_accuracy, is_published)
values ('rls-test-discipline', 'RLS test discipline', 75, true);

insert into public.questions (
  id, discipline_id, question_type, difficulty, source_ref, prompt,
  options, correct_option, explanation, is_published
)
values (
  'RLS-TEST-QUESTION',
  'rls-test-discipline',
  'mc',
  'facil',
  'RLS test',
  'Qual alternativa está correta?',
  '{"A":"Correta","B":"Incorreta"}',
  'A',
  'Feedback após responder.',
  true
);

insert into public.user_answers (
  user_id, question_id, discipline_id, selected_option, is_correct, time_sec
)
values
  (
    '11111111-1111-4111-8111-111111111111',
    'RLS-TEST-QUESTION',
    'rls-test-discipline',
    'A',
    true,
    12
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'RLS-TEST-QUESTION',
    'rls-test-discipline',
    'B',
    false,
    15
  );

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

select is((select count(*)::integer from public.user_answers), 1, 'student sees only own answers');
select is(
  (select count(*)::integer from public.user_answers where user_id = '22222222-2222-4222-8222-222222222222'),
  0,
  'student cannot read another student answers'
);
select is((select count(*)::integer from public.questions), 0, 'student cannot query answer keys from questions');
select is((select count(*)::integer from public.vw_published_questions), 1, 'student can read published questions');
select hasnt_column('public', 'vw_published_questions', 'correct_option', 'published question view omits answer key');
select throws_ok(
  $$insert into public.user_answers (user_id, question_id, discipline_id, selected_option, is_correct, time_sec)
    values ('11111111-1111-4111-8111-111111111111', 'RLS-TEST-QUESTION', 'rls-test-discipline', 'A', true, 10)$$,
  '42501',
  null,
  'student cannot insert answers outside the server-side submission function'
);
select throws_ok(
  $$insert into public.disciplines (id, name, target_accuracy, is_published)
    values ('student-created-discipline', 'Not allowed', 75, true)$$,
  '42501',
  null,
  'student cannot create disciplines'
);
select is(
  (select is_correct from public.submit_answer('RLS-TEST-QUESTION', 'A', 9)),
  true,
  'submission RPC calculates correctness in the database'
);

reset role;
update public.profiles
set role = 'admin'
where id = '22222222-2222-4222-8222-222222222222';
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
select is((select count(*)::integer from public.questions), 1, 'admin can read the question catalog');
select lives_ok(
  $$insert into public.courses (id, title, category, description, is_published)
    values ('rls-test-course', 'RLS test course', 'Teste', 'Curso para validar o catálogo.', true)$$,
  'admin can create courses'
);
select lives_ok(
  $$insert into public.disciplines (id, course_id, name, target_accuracy, is_published)
    values ('admin-created-discipline', 'rls-test-course', 'Admin-created discipline', 80, true)$$,
  'admin can create a discipline linked to a course'
);
select lives_ok(
  $$insert into public.questions (
      id, discipline_id, question_type, difficulty, source_ref, prompt,
      options, correct_option, explanation, is_published
    )
    values (
      'ADMIN-CREATED-QUESTION',
      'admin-created-discipline',
      'mc',
      'medio',
      'RLS test',
      'Questão criada pelo admin?',
      '{"A":"Sim","B":"Não"}',
      'A',
      '',
      true
    )$$,
  'admin can create questions'
);
select is(
  (select question_count from public.vw_published_courses where id = 'rls-test-course'),
  1,
  'published course cards count published questions in their disciplines'
);

reset role;
set local role anon;
select is(
  (select count(*)::integer from public.vw_published_courses where id = 'rls-test-course'),
  1,
  'anonymous visitors can see published course cards'
);
select * from finish();
rollback;
