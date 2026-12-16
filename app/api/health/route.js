import { createClient } from "@supabase/supabase-js";

// Comprobación de salud: hace una consulta mínima a Supabase.
// La llama .github/workflows/keep-alive.yml cada pocos días para que el
// proyecto gratuito de Supabase no se pause por inactividad.
// No devuelve ningún dato (la consulta va sin sesión y las reglas RLS
// no dejan ver nada).
export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  const { error } = await supabase
    .from("profiles")
    .select("id", { head: true, count: "exact" })
    .limit(1);

  if (error) {
    return Response.json({ ok: false }, { status: 503 });
  }

  return Response.json({ ok: true, time: new Date().toISOString() });
}
