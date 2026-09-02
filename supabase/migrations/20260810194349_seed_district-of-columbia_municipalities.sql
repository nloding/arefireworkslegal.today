-- Seed: District of Columbia municipalities
insert into public.municipalities (id, state_code, name, slug) values ('DC:washington', 'DC', 'Washington', 'washington') on conflict (id) do update set state_code = excluded.state_code, name = excluded.name, slug = excluded.slug;
