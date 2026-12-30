-- Initial single-administrator setup:
-- only authenticated Supabase users can read or modify application data.

do $$
declare
  table_record record;
  policy_record record;
begin
  for table_record in
    select tablename
    from pg_tables
    where schemaname = 'public'
  loop
    for policy_record in
      select policyname
      from pg_policies
      where schemaname = 'public'
        and tablename = table_record.tablename
    loop
      execute format(
        'drop policy if exists %I on public.%I',
        policy_record.policyname,
        table_record.tablename
      );
    end loop;

    execute format(
      'alter table public.%I enable row level security',
      table_record.tablename
    );

    execute format('revoke all on table public.%I from anon', table_record.tablename);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', table_record.tablename);

    execute format(
      'create policy phesys_authenticated_all on public.%I '
      'for all to authenticated '
      'using (auth.uid() is not null) '
      'with check (auth.uid() is not null)',
      table_record.tablename
    );
  end loop;
end;
$$;

-- Grant sequence usage to the authenticated role for inserts.
grant usage, select on all sequences in schema public to authenticated;

-- Require authentication for the existing photo/document bucket.
do $$
declare
  policy_record record;
begin
  for policy_record in
    select policyname
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
  loop
    execute format(
      'drop policy if exists %I on storage.objects',
      policy_record.policyname
    );
  end loop;
end;
$$;

create policy "Authenticated can view inspection-photos"
on storage.objects for select
to authenticated
using (bucket_id = 'inspection-photos');

create policy "Authenticated can upload inspection-photos"
on storage.objects for insert
to authenticated
with check (bucket_id = 'inspection-photos');

create policy "Authenticated can update inspection-photos"
on storage.objects for update
to authenticated
using (bucket_id = 'inspection-photos')
with check (bucket_id = 'inspection-photos');

create policy "Authenticated can delete inspection-photos"
on storage.objects for delete
to authenticated
using (bucket_id = 'inspection-photos');
