-- Add the first SHS requirement without replacing existing document IDs or uploads.
begin;

insert into public.service_required_documents (service_id, name, sort_order, is_required)
select s.id, r.name, r.sort_order, true
from public.services s
cross join (values
  ('Part 1 and 2', 1),
  ('Curriculum & Teaching', 2),
  ('K to 12 Curriculum: Work Immersion & Culminating Activity', 3),
  ('Leadership & Management', 4),
  ('School Site & Facilities', 5),
  ('Learner Support', 6),
  ('Planning & Development', 7),
  ('Faculty', 8),
  ('Budget & Finance', 9)
) as r(name, sort_order)
where s.code = 'SHS'
on conflict (service_id, name) do update
set sort_order = excluded.sort_order,
    is_required = excluded.is_required;

commit;
