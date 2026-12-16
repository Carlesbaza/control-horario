-- ============================================================
-- Modo demo de solo lectura
-- ============================================================
-- Una cuenta marcada como demo (profiles.demo = true) puede ENTRAR y VER
-- el panel, pero:
--   * solo ve perfiles, fichajes, ausencias e historial de cambios de
--     otros perfiles demo (los datos reales quedan ocultos);
--   * no puede crear, editar ni borrar nada.
-- Se aplica con políticas RESTRICTIVE, que se suman (AND) a las que ya
-- existen en rls_policies.sql, así que no cambian nada para las cuentas
-- normales. Es seguro volver a ejecutarlo.

alter table public.profiles
  add column if not exists demo boolean not null default false;

-- ¿El usuario que hace la petición es una cuenta demo?
create or replace function public.is_demo()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (select demo from public.profiles where id = auth.uid()),
    false
  );
$$;

-- ¿Este perfil forma parte de los datos de demo?
create or replace function public.is_demo_profile(target_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (select demo from public.profiles where id = target_user_id),
    false
  );
$$;

revoke execute on function public.is_demo() from public, anon;
grant execute on function public.is_demo() to authenticated;
revoke execute on function public.is_demo_profile(uuid) from public, anon;
grant execute on function public.is_demo_profile(uuid) to authenticated;

-- ---------- Lectura: la cuenta demo solo ve datos demo ----------

drop policy if exists "demo_profiles_select" on public.profiles;
create policy "demo_profiles_select"
  on public.profiles as restrictive
  for select to authenticated
  using (not (select public.is_demo()) or demo);

drop policy if exists "demo_time_entries_select" on public.time_entries;
create policy "demo_time_entries_select"
  on public.time_entries as restrictive
  for select to authenticated
  using (not (select public.is_demo()) or public.is_demo_profile(user_id));

drop policy if exists "demo_absences_select" on public.absences;
create policy "demo_absences_select"
  on public.absences as restrictive
  for select to authenticated
  using (not (select public.is_demo()) or public.is_demo_profile(user_id));

drop policy if exists "demo_audit_select" on public.time_entries_audit;
create policy "demo_audit_select"
  on public.time_entries_audit as restrictive
  for select to authenticated
  using (
    not (select public.is_demo())
    or exists (
      select 1 from public.time_entries t
      where t.id = time_entry_id and public.is_demo_profile(t.user_id)
    )
  );

-- ---------- Escritura: la cuenta demo no puede cambiar nada ----------

drop policy if exists "demo_no_insert" on public.profiles;
create policy "demo_no_insert" on public.profiles as restrictive
  for insert to authenticated with check (not (select public.is_demo()));
drop policy if exists "demo_no_update" on public.profiles;
create policy "demo_no_update" on public.profiles as restrictive
  for update to authenticated using (not (select public.is_demo()));
drop policy if exists "demo_no_delete" on public.profiles;
create policy "demo_no_delete" on public.profiles as restrictive
  for delete to authenticated using (not (select public.is_demo()));

drop policy if exists "demo_no_insert" on public.time_entries;
create policy "demo_no_insert" on public.time_entries as restrictive
  for insert to authenticated with check (not (select public.is_demo()));
drop policy if exists "demo_no_update" on public.time_entries;
create policy "demo_no_update" on public.time_entries as restrictive
  for update to authenticated using (not (select public.is_demo()));
drop policy if exists "demo_no_delete" on public.time_entries;
create policy "demo_no_delete" on public.time_entries as restrictive
  for delete to authenticated using (not (select public.is_demo()));

drop policy if exists "demo_no_insert" on public.absences;
create policy "demo_no_insert" on public.absences as restrictive
  for insert to authenticated with check (not (select public.is_demo()));
drop policy if exists "demo_no_update" on public.absences;
create policy "demo_no_update" on public.absences as restrictive
  for update to authenticated using (not (select public.is_demo()));
drop policy if exists "demo_no_delete" on public.absences;
create policy "demo_no_delete" on public.absences as restrictive
  for delete to authenticated using (not (select public.is_demo()));

-- Nadie (ni siquiera un admin) puede quitarse o ponerse la marca "demo"
-- desde la app: solo se cambia desde el SQL Editor de Supabase.
create or replace function public.prevent_demo_flag_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.demo is distinct from old.demo and auth.uid() is not null then
    new.demo := old.demo;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_demo_flag_change on public.profiles;
create trigger trg_prevent_demo_flag_change
  before update on public.profiles
  for each row
  execute function public.prevent_demo_flag_change();

revoke execute on function public.prevent_demo_flag_change() from public, anon, authenticated;

-- ---------- Marcar los datos de demo ----------
update public.profiles set demo = true
where email in (
  'demo@example.com',
  'laura.martin@example.com',
  'james.carter@example.com',
  'sofia.ruiz@example.com',
  'daniel.wright@example.com'
);

-- ---------- Bloquear contraseña y correo de las cuentas demo ----------
-- La contraseña de la demo es pública (está en el README). Este trigger
-- impide que alguien la cambie (o cambie el correo) y deje fuera a los demás.
-- Para cambiarla a propósito: desde el SQL Editor,
--   alter table auth.users disable trigger trg_lock_demo_credentials;
--   ... cambiar la contraseña desde Authentication > Users ...
--   alter table auth.users enable trigger trg_lock_demo_credentials;
create or replace function public.lock_demo_credentials()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.profiles where id = old.id and demo) then
    new.encrypted_password := old.encrypted_password;
    new.email := old.email;
    new.email_change := old.email_change;
    new.email_change_token_new := old.email_change_token_new;
    new.email_change_token_current := old.email_change_token_current;
    new.phone := old.phone;
  end if;
  return new;
end;
$$;

revoke execute on function public.lock_demo_credentials() from public, anon, authenticated;

drop trigger if exists trg_lock_demo_credentials on auth.users;
create trigger trg_lock_demo_credentials
  before update on auth.users
  for each row
  execute function public.lock_demo_credentials();
