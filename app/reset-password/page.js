"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function ResetPassword() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");

  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [verificando, setVerificando] = useState(false);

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

  // El enlace del email a veces caduca antes de que lo abras (lo "gastan"
  // los escáneres de seguridad de tu proveedor de correo). Como
  // alternativa, dejamos verificar con el código de 6 dígitos que
  // aparece en ese mismo email.
  async function verificarCodigo(e) {
    e.preventDefault();
    setMessage("");

    if (!email || !codigo) {
      setMessage("Indica tu email y el código recibido");
      return;
    }

    setVerificando(true);

    const { error } = await supabase.auth.verifyOtp({
      email,
      token: codigo,
      type: "recovery",
    });

    setVerificando(false);

    if (error) {
      setMessage("Error: " + error.message);
      return;
    }

    setReady(true);
  }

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
    <div style={{ padding: 20, maxWidth: 400 }}>
      <h1>Restablecer contraseña</h1>

      {!ready ? (
        <>
          <p>
            Si el enlace del email no funciona (&ldquo;Email link is invalid
            or has expired&rdquo;), es porque tu proveedor de correo lo abrió
            automáticamente antes que tú (escaneo de seguridad) y ya se
            gastó. Usa en su lugar el código de 6 dígitos que aparece en
            ese mismo email.
          </p>

          <form onSubmit={verificarCodigo}>
            <input
              type="email"
              placeholder="Tu email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ display: "block", marginBottom: 10, width: "100%" }}
            />

            <input
              type="text"
              placeholder="Código de 6 dígitos"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              style={{ display: "block", marginBottom: 10, width: "100%" }}
            />

            <button type="submit" disabled={verificando}>
              {verificando ? "Verificando..." : "Verificar código"}
            </button>
          </form>
        </>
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
