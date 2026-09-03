-- Políticas de Row Level Security para control-horario
--
-- Cómo aplicarlo: Supabase Dashboard -> SQL Editor -> pegar todo -> Run.
-- Es seguro volver a ejecutarlo (usa "drop policy if exists" / "create or replace").
--
-- Qué protege:
--   - Un empleado normal solo puede ver/editar su propio perfil y sus propios fichajes.
--   - Un empleado NO puede asignarse a sí mismo (ni a nadie) el rol "admin".
--   - Un admin puede ver y editar los perfiles y fichajes de todos.
--   - Nadie puede insertar fichajes a nombre de otro usuario.

-- 1) Función auxiliar: ¿el usuario autenticado es admin?
-- security definer hace que esta función pueda leer "profiles" sin
-- volver a disparar sus propias políticas RLS (evita recursión infinita).
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- 2) Activar RLS en ambas tablas
alter table public.profiles enable row level security;
alter table public.time_entries enable row level security;

-- 3) Trigger: impedir que nadie (que no sea admin) cambie su propio rol.
-- Esto es necesario además de las políticas de UPDATE porque una política
-- por sí sola no puede distinguir "cambió el campo role" de "cambió otro campo".
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    new.role := old.role;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_escalation on public.profiles;
create trigger trg_prevent_role_escalation
  before update on public.profiles
  for each row
  execute function public.prevent_role_escalation();

-- 4) Políticas sobre "profiles"
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select"
  on public.profiles
  for select
  to authenticated
  using (
    id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update"
  on public.profiles
  for update
  to authenticated
  using (
    id = auth.uid()
    or public.is_admin()
  )
  with check (
    id = auth.uid()
    or public.is_admin()
  );

-- No se define política de INSERT/DELETE a propósito: si tienes un trigger
-- que crea el perfil automáticamente al registrarse (on auth.users insert),
-- ese trigger corre como "security definer" y no necesita política propia.
-- Si tu proyecto no tiene ese trigger todavía, dilo y te preparo uno.

-- 5) Políticas sobre "time_entries"
drop policy if exists "time_entries_select" on public.time_entries;
create policy "time_entries_select"
  on public.time_entries
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "time_entries_insert" on public.time_entries;
create policy "time_entries_insert"
  on public.time_entries
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
  );

drop policy if exists "time_entries_update" on public.time_entries;
create policy "time_entries_update"
  on public.time_entries
  for update
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
  )
  with check (
    user_id = auth.uid()
    or public.is_admin()
  );

-- No hay política de DELETE: nadie puede borrar fichajes (ni admins) desde
-- el cliente. Si en el futuro quieres permitir borrar, dímelo.
