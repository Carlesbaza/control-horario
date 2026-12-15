"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { useT } from "./i18n";

// Lee si el usuario con sesión iniciada es una cuenta demo (profiles.demo).
// La protección real está en la base de datos (supabase/demo_read_only.sql);
// esto solo sirve para desactivar botones y mostrar el aviso.
async function leerDemo() {
  const { data } = await supabase.auth.getUser();
  if (!data?.user) return false;
  const { data: perfil } = await supabase
    .from("profiles")
    .select("demo")
    .eq("id", data.user.id)
    .single();
  return Boolean(perfil?.demo);
}

export function useIsDemo() {
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    let activo = true;
    const actualizar = () =>
      leerDemo().then((valor) => {
        if (activo) setIsDemo(valor);
      });

    actualizar();
    const { data: sub } = supabase.auth.onAuthStateChange(() => actualizar());

    return () => {
      activo = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  return isDemo;
}

// Aviso fijo arriba de la página cuando se usa la cuenta demo.
export function DemoBanner() {
  const isDemo = useIsDemo();
  const { t } = useT();
  if (!isDemo) return null;

  return (
    <div
      role="status"
      style={{
        backgroundColor: "#fff3cd",
        borderBottom: "1px solid #ffe69c",
        color: "#664d03",
        padding: "8px 16px",
        fontSize: 14,
        textAlign: "center",
      }}
    >
      {t("demo.banner")}
    </div>
  );
}

// Propiedades para un botón o campo desactivado en la demo
// (el estilo gris lo pone app/globals.css con :disabled).
export function demoProps(isDemo, t) {
  return isDemo ? { disabled: true, title: t("demo.disabled") } : {};
}
