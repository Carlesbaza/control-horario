"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState("login"); // "login" | "reset"

  async function signIn() {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage("Error: " + error.message);
    } else {
      setMessage("Login correcto ✔");
      window.location.href = "/";
    }
  }

  async function enviarRecuperacion() {
    if (!email) {
      setMessage("Escribe tu email primero");
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (error) {
      setMessage("Error: " + error.message);
      return;
    }

    setMessage("Te hemos enviado un email con el enlace para restablecer tu contraseña ✔");
  }

  if (mode === "reset") {
    return (
      <div style={{ padding: 20 }}>
        <h1>Recuperar contraseña</h1>

        <input
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{ display: "block", marginBottom: 10 }}
        />

        <button onClick={enviarRecuperacion}>Enviar enlace</button>

        <p>
          <button
            onClick={() => {
              setMode("login");
              setMessage("");
            }}
            style={{
              marginTop: 10,
              background: "none",
              border: "none",
              color: "#2563eb",
              cursor: "pointer",
              padding: 0,
            }}
          >
            ⬅ Volver al login
          </button>
        </p>

        <p>{message}</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Login</h1>

      <input
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        style={{ display: "block", marginBottom: 10 }}
      />

      <input
        placeholder="Password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{ display: "block", marginBottom: 10 }}
      />

      <button onClick={signIn}>
        Iniciar sesión
      </button>

      <p>
        <button
          onClick={() => {
            setMode("reset");
            setMessage("");
          }}
          style={{
            marginTop: 10,
            background: "none",
            border: "none",
            color: "#2563eb",
            cursor: "pointer",
            padding: 0,
          }}
        >
          ¿Olvidaste tu contraseña?
        </button>
      </p>

      <p>{message}</p>

      <p style={{ marginTop: 20 }}>
        <a href="/privacidad" style={{ color: "#2563eb", fontSize: 13 }}>
          Aviso de privacidad
        </a>
      </p>
    </div>
  );
}