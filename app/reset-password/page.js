"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useT } from "../../lib/i18n";

export default function ResetPassword() {
  const { t } = useT();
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
      setMessage({ key: "reset.msgEmailAndCode" });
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
      setMessage({ key: "common.error", vars: { msg: error.message } });
      return;
    }

    setReady(true);
  }

  async function actualizarPassword() {
    if (password.length < 6) {
      setMessage({ key: "reset.msgMinLength" });
      return;
    }

    if (password !== confirm) {
      setMessage({ key: "reset.msgMismatch" });
      return;
    }

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setMessage({ key: "common.error", vars: { msg: error.message } });
      return;
    }

    setMessage({ key: "reset.msgUpdated" });
    setTimeout(() => {
      window.location.href = "/login";
    }, 1500);
  }

  return (
    <div style={{ padding: 20, maxWidth: 400 }}>
      <h1>{t("reset.title")}</h1>

      {!ready ? (
        <>
          <p>{t("reset.explanation")}</p>

          <form onSubmit={verificarCodigo}>
            <input
              type="email"
              placeholder={t("reset.yourEmail")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ display: "block", marginBottom: 10, width: "100%" }}
            />

            <input
              type="text"
              placeholder={t("reset.code")}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              style={{ display: "block", marginBottom: 10, width: "100%" }}
            />

            <button type="submit" disabled={verificando}>
              {verificando ? t("reset.verifying") : t("reset.verify")}
            </button>
          </form>
        </>
      ) : (
        <>
          <input
            type="password"
            placeholder={t("reset.newPassword")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ display: "block", marginBottom: 10 }}
          />

          <input
            type="password"
            placeholder={t("reset.confirmPassword")}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            style={{ display: "block", marginBottom: 10 }}
          />

          <button onClick={actualizarPassword}>{t("reset.savePassword")}</button>
        </>
      )}

      <p>{t(message)}</p>
    </div>
  );
}
