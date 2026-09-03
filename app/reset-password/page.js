"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function ResetPassword() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setReady(true);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setReady(true);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function actualizarPassword() {
    if (password.length < 6) {
      setMessage("La contraseña debe tener al menos 6 caracteres");
      return;
    }

    if (password !== confirm) {
      setMessage("Las contraseñas no coinciden");
      return;
    }

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setMessage("Error: " + error.message);
      return;
    }

    setMessage("Contraseña actualizada ✔ Redirigiendo al login...");
    setTimeout(() => {
      window.location.href = "/login";
    }, 1500);
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Restablecer contraseña</h1>

      {!ready ? (
        <p>Verificando enlace de recuperación...</p>
      ) : (
        <>
          <input
            type="password"
            placeholder="Nueva contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ display: "block", marginBottom: 10 }}
          />

          <input
            type="password"
            placeholder="Confirmar contraseña"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            style={{ display: "block", marginBottom: 10 }}
          />

          <button onClick={actualizarPassword}>Guardar contraseña</button>
        </>
      )}

      <p>{message}</p>
    </div>
  );
}
