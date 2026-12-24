insert into public.disciplines (id, name, target_accuracy, is_published)
values
  ('regimento-anpd', 'Regimento Interno ANPD', 80, true),
  ('lgpd-encarregado', 'LGPD & Encarregado', 80, true),
  ('legislacao-regulacao', 'Legislação, LAI & AIR', 75, true),
  ('ti-dados', 'TI, APIs & Bancos de Dados', 75, true),
  ('portugues-redacao', 'Português & Redação Oficial', 75, true),
  ('rlm', 'Raciocínio Lógico & Matemática', 70, true)
on conflict (id) do update
set name = excluded.name,
    target_accuracy = excluded.target_accuracy,
    is_published = excluded.is_published;
