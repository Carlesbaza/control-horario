-- Políticas de Row Level Security para control-horario
--
-- Este archivo documenta el estado aplicado al proyecto Supabase real
-- (aplicado como migración "cleanup_rls_policies_and_add_constraints").
-- Es seguro volver a ejecutarlo a mano: usa "drop policy if exists" /
-- "create or replace" / "if not exists" en todo.
--
-- Qué protege:
--   - Un empleado normal solo puede ver/editar su propio perfil y sus propios fichajes.
--   - Un empleado NO puede asignarse a sí mismo (ni a nadie) el rol "admin".
--   - Un admin puede ver y editar los perfiles y fichajes de todos.
--   - Nadie puede insertar fichajes a nombre de otro usuario.
--   - Nadie puede tener dos fichajes abiertos a la vez (índice único).
--   - Una salida no puede quedar registrada antes que su entrada (check constraint).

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

-- 3b) is_admin() y prevent_role_escalation() son SECURITY DEFINER, lo que
-- por defecto las deja invocables como RPC pública (/rest/v1/rpc/is_admin).
-- is_admin() la siguen necesitando las políticas de abajo para el rol
-- "authenticated", así que solo le quitamos acceso a "anon"/"public".
-- prevent_role_escalation() solo la usa el trigger (ninguna política la
-- llama), así que se le puede quitar el EXECUTE a todo el mundo.
revoke execute on function public.is_admin() from public;
revoke execute on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

revoke execute on function public.prevent_role_escalation() from public;
revoke execute on function public.prevent_role_escalation() from anon;
revoke execute on function public.prevent_role_escalation() from authenticated;

-- 4) Políticas sobre "profiles"
-- auth.uid()/is_admin() van envueltos en "(select ...)" para que Postgres
-- los evalúe una sola vez por consulta y no una vez por fila (recomendación
-- del linter de Supabase: auth_rls_initplan).
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_admin())
  );

drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update"
  on public.profiles
  for update
  to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_admin())
  )
  with check (
    id = (select auth.uid())
    or (select public.is_admin())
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
    user_id = (select auth.uid())
    or (select public.is_admin())
  );

drop policy if exists "time_entries_insert" on public.time_entries;
create policy "time_entries_insert"
  on public.time_entries
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
  );

drop policy if exists "time_entries_update" on public.time_entries;
create policy "time_entries_update"
  on public.time_entries
  for update
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
  )
  with check (
    user_id = (select auth.uid())
    or (select public.is_admin())
  );

-- No hay política de DELETE: nadie puede borrar fichajes (ni admins) desde
-- el cliente. Si en el futuro quieres permitir borrar, dímelo.

-- 6) Un usuario no puede tener dos fichajes abiertos a la vez. El código
-- cliente ya comprueba esto antes de insertar, pero esa comprobación por sí
-- sola tiene una carrera (dos clics/pestañas a la vez); el índice único la
-- hace imposible también a nivel de base de datos.
create unique index if not exists time_entries_one_open_per_user
  on public.time_entries (user_id)
  where clock_out is null;

-- 7) La salida no puede quedar registrada antes que la entrada (protege
-- tanto el fichaje normal como la edición manual desde el panel de admin).
alter table public.time_entries
  drop constraint if exists time_entries_clock_out_after_clock_in;
alter table public.time_entries
  add constraint time_entries_clock_out_after_clock_in
  check (clock_out is null or clock_out > clock_in);

-- 8) Auditoría de ediciones de fichajes (registro de jornada inalterable,
-- RD-ley 8/2019): cada vez que clock_in o clock_out cambian queda una
-- fila con quién lo hizo, cuándo, y los valores antes/después. Solo
-- admins pueden leerla; nadie puede insertar/editar/borrar ahí
-- directamente, solo el trigger de abajo.
create table if not exists public.time_entries_audit (
  id uuid primary key default gen_random_uuid(),
  time_entry_id uuid not null references public.time_entries(id) on delete cascade,
  edited_by uuid not null references auth.users(id),
  edited_at timestamptz not null default now(),
  old_clock_in timestamp,
  old_clock_out timestamp,
  new_clock_in timestamp,
  new_clock_out timestamp
);

create index if not exists time_entries_audit_entry_idx
  on public.time_entries_audit (time_entry_id);
create index if not exists time_entries_audit_edited_by_idx
  on public.time_entries_audit (edited_by);

alter table public.time_entries_audit enable row level security;

drop policy if exists "time_entries_audit_select" on public.time_entries_audit;
create policy "time_entries_audit_select"
  on public.time_entries_audit
  for select
  to authenticated
  using ((select public.is_admin()));

create or replace function public.log_time_entry_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.clock_in is distinct from old.clock_in)
     or (new.clock_out is distinct from old.clock_out) then
    insert into public.time_entries_audit (
      time_entry_id, edited_by,
      old_clock_in, old_clock_out,
      new_clock_in, new_clock_out
    ) values (
      old.id, auth.uid(),
      old.clock_in, old.clock_out,
      new.clock_in, new.clock_out
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_log_time_entry_edit on public.time_entries;
create trigger trg_log_time_entry_edit
  after update on public.time_entries
  for each row
  execute function public.log_time_entry_edit();

revoke execute on function public.log_time_entry_edit() from public;
revoke execute on function public.log_time_entry_edit() from anon;
revoke execute on function public.log_time_entry_edit() from authenticated;

-- 9) Rol intermedio "manager": cada perfil puede tener un manager (otro
-- perfil), y un saldo de vacaciones anual configurable. Un manager ve y
-- puede corregir los fichajes de su equipo directo, igual que un admin
-- pero acotado a "quien tenga manager_id = mi id".
alter table public.profiles
  add column if not exists manager_id uuid references public.profiles(id),
  add column if not exists vacation_days_per_year integer not null default 22;

create index if not exists profiles_manager_id_idx
  on public.profiles (manager_id);

create or replace function public.is_manager_of(target_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = target_user_id
      and manager_id = auth.uid()
  );
$$;

revoke execute on function public.is_manager_of(uuid) from public;
revoke execute on function public.is_manager_of(uuid) from anon;
grant execute on function public.is_manager_of(uuid) to authenticated;

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_admin())
    or (select public.is_manager_of(id))
  );

drop policy if exists "time_entries_select" on public.time_entries;
create policy "time_entries_select"
  on public.time_entries
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or (select public.is_manager_of(user_id))
  );

drop policy if exists "time_entries_update" on public.time_entries;
create policy "time_entries_update"
  on public.time_entries
  for update
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or (select public.is_manager_of(user_id))
  )
  with check (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or (select public.is_manager_of(user_id))
  );

-- 10) Vacaciones/ausencias. Tipos: vacaciones, baja_medica, asuntos_propios,
-- otro. Solo "vacaciones" con status "approved" descuenta del saldo anual
-- (ese cómputo se hace en el cliente, ver lib/absences.js).
create table if not exists public.absences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  type text not null check (type in ('vacaciones', 'baja_medica', 'asuntos_propios', 'otro')),
  start_date date not null,
  end_date date not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  comment text,
  requested_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_comment text,
  constraint absences_end_after_start check (end_date >= start_date)
);

create index if not exists absences_user_id_idx on public.absences (user_id);
create index if not exists absences_reviewed_by_idx on public.absences (reviewed_by);
create index if not exists absences_status_idx on public.absences (status);

alter table public.absences enable row level security;

drop policy if exists "absences_select" on public.absences;
create policy "absences_select"
  on public.absences
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or (select public.is_manager_of(user_id))
  );

drop policy if exists "absences_insert" on public.absences;
create policy "absences_insert"
  on public.absences
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
  );

-- El propio empleado puede editar su solicitud (fechas, tipo, comentario)
-- mientras siga pendiente, pero no puede auto-aprobarse.
drop policy if exists "absences_update_own_pending" on public.absences;
create policy "absences_update_own_pending"
  on public.absences
  for update
  to authenticated
  using (
    user_id = (select auth.uid())
    and status = 'pending'
  )
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
  );

-- Admin, o el manager del solicitante, pueden aprobar/rechazar.
drop policy if exists "absences_update_review" on public.absences;
create policy "absences_update_review"
  on public.absences
  for update
  to authenticated
  using (
    (select public.is_admin())
    or (select public.is_manager_of(user_id))
  )
  with check (
    (select public.is_admin())
    or (select public.is_manager_of(user_id))
  );

-- No hay política de DELETE: las solicitudes no se borran (mismo criterio
-- que time_entries).

-- 11) Fix de huso horario: clock_in/clock_out (y sus copias en
-- time_entries_audit) estaban como "timestamp without time zone". El
-- código siempre escribió UTC (new Date().toISOString()), pero Postgres
-- ignora la "Z" al insertar en una columna sin zona horaria, así que se
-- guardaba tal cual. Al leerlo, el navegador interpretaba esa cadena
-- como si ya fuera su hora local, desplazando la hora mostrada 1-2 horas
-- según invierno/verano. Se convierte a timestamptz reinterpretando el
-- valor existente como UTC (que es lo que realmente es), sin tocar cómo
-- escribe la app. La pantalla, además, fuerza "Europe/Madrid" al mostrar
-- fechas/horas de fichajes (ver lib/time.js) para que salgan en hora de
-- España sin importar el huso horario del dispositivo de quien las mire.
alter table public.time_entries
  alter column clock_in type timestamptz using clock_in at time zone 'utc',
  alter column clock_out type timestamptz using clock_out at time zone 'utc',
  alter column created_at type timestamptz using created_at at time zone 'utc';

alter table public.time_entries_audit
  alter column old_clock_in type timestamptz using old_clock_in at time zone 'utc',
  alter column old_clock_out type timestamptz using old_clock_out at time zone 'utc',
  alter column new_clock_in type timestamptz using new_clock_in at time zone 'utc',
  alter column new_clock_out type timestamptz using new_clock_out at time zone 'utc';
