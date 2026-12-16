"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";
import {
  diasLaborables,
  formatearFechaCalendario,
  EMOJI_ESTADO,
} from "../../../lib/absences";
import { useT } from "../../../lib/i18n";
import { useIsDemo, demoProps } from "../../../lib/demo";

const cardStyle = {
  border: "1px solid #ddd",
  padding: "16px",
  marginBottom: "12px",
  borderRadius: "10px",
  backgroundColor: "#fafafa",
};

export default function AusenciasPage() {
  const { t, locale } = useT();
  const isDemo = useIsDemo();
  const [loading, setLoading] = useState(true);
  const [ausencias, setAusencias] = useState([]);
  const [soloPendientes, setSoloPendientes] = useState(true);
  const [message, setMessage] = useState("");

  async function cargarAusencias() {
    const { data, error } = await supabase
      .from("absences")
      .select("*")
      .order("requested_at", { ascending: false });

    if (error) {
      console.error(error);
      return;
    }

    const userIds = [...new Set(data.map((a) => a.user_id))];
    const { data: perfiles } = await supabase
      .from("profiles")
      .select("id, name, lastname, email, employee_id")
      .in("id", userIds);

    const perfilPorId = Object.fromEntries(
      (perfiles || []).map((p) => [p.id, p])
    );

    setAusencias(
      data.map((a) => ({ ...a, solicitante: perfilPorId[a.user_id] }))
    );
  }

  useEffect(() => {
    async function checkUser() {
      const { data } = await supabase.auth.getUser();
      const user = data.user;

      if (!user) {
        window.location.href = "/login";
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (!profile || !["admin", "manager"].includes(profile.role)) {
        window.location.href = "/";
        return;
      }

      await cargarAusencias();
      setLoading(false);
    }

    checkUser();
  }, []);

  async function revisar(id, nuevoEstado) {
    setMessage("");

    const { data: sessionData } = await supabase.auth.getSession();
    const revisorId = sessionData?.session?.user?.id;

    const { error } = await supabase
      .from("absences")
      .update({
        status: nuevoEstado,
        reviewed_by: revisorId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      setMessage({ key: "common.error", vars: { msg: error.message } });
      return;
    }

    await cargarAusencias();
  }

  if (loading) {
    return <div style={{ padding: 20 }}>{t("common.loading")}</div>;
  }

  const visibles = soloPendientes
    ? ausencias.filter((a) => a.status === "pending")
    : ausencias;

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 20 }}>
      <button
        onClick={() => (window.location.href = "/admin")}
        style={{
          marginBottom: "20px",
          padding: "10px 15px",
          borderRadius: "8px",
          border: "1px solid #ccc",
          cursor: "pointer",
        }}
      >
        {t("common.backToPanel")}
      </button>

      <h1 style={{ marginBottom: "20px" }}>{t("absencesAdmin.title")}</h1>

      <label style={{ display: "block", marginBottom: "20px" }}>
        <input
          type="checkbox"
          checked={soloPendientes}
          onChange={(e) => setSoloPendientes(e.target.checked)}
        />{" "}
        {t("absencesAdmin.onlyPending")}
      </label>

      {message && <p>{t(message)}</p>}

      {visibles.length === 0 ? (
        <p>{soloPendientes ? t("absencesAdmin.nonePending") : t("absencesAdmin.none")}</p>
      ) : (
        visibles.map((a) => {
          return (
            <div key={a.id} style={cardStyle}>
              <p>
                <strong>
                  {a.solicitante
                    ? `${a.solicitante.employee_id ? a.solicitante.employee_id + " · " : ""}${a.solicitante.name} ${a.solicitante.lastname}`
                    : t("absencesAdmin.employee")}
                </strong>{" "}
                {a.solicitante?.email && `(${a.solicitante.email})`}
              </p>

              <p>
                {t("absenceTypes." + a.type)} —{" "}
                {formatearFechaCalendario(a.start_date, locale)} →{" "}
                {formatearFechaCalendario(a.end_date, locale)} (
                {(() => {
                      const n = diasLaborables(a.start_date, a.end_date);
                      return t(n === 1 ? "common.day" : "common.days", { n });
                    })()})
              </p>

              {a.comment && (
                <p>
                  <em>{a.comment}</em>
                </p>
              )}

              <p>
                {EMOJI_ESTADO[a.status]} {t("absenceStatus." + a.status)}
              </p>

              {a.status === "pending" && (
                <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                  <button onClick={() => revisar(a.id, "approved")} {...demoProps(isDemo, t)}>
                    {t("absencesAdmin.approve")}
                  </button>
                  <button onClick={() => revisar(a.id, "rejected")} {...demoProps(isDemo, t)}>
                    {t("absencesAdmin.reject")}
                  </button>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
