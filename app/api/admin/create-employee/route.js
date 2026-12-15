import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export async function POST(request) {
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return Response.json(
      {
        code: "not_configured",
        error:
          "Falta configurar SUPABASE_SERVICE_ROLE_KEY en las variables de entorno del servidor",
      },
      { status: 500 }
    );
  }

  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace("Bearer ", "");

  if (!token) {
    return Response.json({ code: "not_authenticated", error: "No autenticado" }, { status: 401 });
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: callerData, error: callerError } =
    await callerClient.auth.getUser();

  if (callerError || !callerData?.user) {
    return Response.json({ code: "not_authenticated", error: "No autenticado" }, { status: 401 });
  }

  const { data: callerProfile } = await callerClient
    .from("profiles")
    .select("role, demo")
    .eq("id", callerData.user.id)
    .single();

  if (callerProfile?.demo) {
    return Response.json(
      { code: "demo_read_only", error: "La cuenta demo es de solo lectura" },
      { status: 403 }
    );
  }

  if (!callerProfile || callerProfile.role !== "admin") {
    return Response.json(
      { code: "admin_only", error: "Solo un admin puede crear empleados" },
      { status: 403 }
    );
  }

  const body = await request.json();
  const {
    email,
    password,
    name,
    lastname,
    employee_id,
    department,
    role,
    manager_id,
  } = body;

  if (!email || !password) {
    return Response.json(
      { code: "missing_fields", error: "Email y contraseña son obligatorios" },
      { status: 400 }
    );
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  const { data: created, error: createError } =
    await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (createError) {
    return Response.json({ error: createError.message }, { status: 400 });
  }

  const rolesValidos = ["employee", "manager", "admin"];
  const rolFinal = rolesValidos.includes(role) ? role : "employee";

  const { error: profileError } = await adminClient.from("profiles").upsert({
    id: created.user.id,
    email,
    name: name || "",
    lastname: lastname || "",
    employee_id: employee_id || "",
    department: department || "",
    role: rolFinal,
    manager_id: manager_id || null,
  });

  if (profileError) {
    return Response.json({ error: profileError.message }, { status: 400 });
  }

  return Response.json({ ok: true, id: created.user.id });
}
