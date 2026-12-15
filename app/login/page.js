"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { useT } from "../../lib/i18n";

export default function Login() {
  const { t } = useT();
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
      setMessage({ key: "common.error", vars: { msg: error.message } });
    } else {
      setMessage({ key: "login.msgSuccess" });
      window.location.href = "/";
    }
  }

  async function enviarRecuperacion() {
    if (!email) {
      setMessage({ key: "login.msgEmailFirst" });
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (error) {
      setMessage({ key: "common.error", vars: { msg: error.message } });
      return;
    }

    setMessage({ key: "login.msgResetSent" });
  }

  if (mode === "reset") {
    return (
      <div style={{ padding: 20 }}>
        <h1>{t("login.resetTitle")}</h1>

        <input
          placeholder={t("common.email")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{ display: "block", marginBottom: 10 }}
        />

        <button onClick={enviarRecuperacion}>{t("login.sendLink")}</button>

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
            {t("login.backToLogin")}
          </button>
        </p>

        <p>{t(message)}</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>{t("login.title")}</h1>

      <input
        placeholder={t("common.email")}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        style={{ display: "block", marginBottom: 10 }}
      />

      <input
        placeholder={t("login.password")}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{ display: "block", marginBottom: 10 }}
      />

      <button onClick={signIn}>
        {t("login.signIn")}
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
          {t("login.forgot")}
        </button>
      </p>

      <p>{t(message)}</p>

      <p style={{ marginTop: 20 }}>
        <a href="/privacidad" style={{ color: "#2563eb", fontSize: 13 }}>
          {t("login.privacy")}
        </a>
      </p>
    </div>
  );
}