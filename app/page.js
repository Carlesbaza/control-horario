"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { horasEntre, formatearFechaHora } from "../lib/time";
import {
  diasLaborables,
  formatearFechaCalendario,
  TIPOS_AUSENCIA,
  EMOJI_ESTADO,
} from "../lib/absences";
import { useT } from "../lib/i18n";
import { useIsDemo, demoProps } from "../lib/demo";

export default function Home() {
  const { t, locale } = useT();
  const isDemo = useIsDemo();
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState("");
  const [entries, setEntries] = useState([]);

  const [totalHoras, setTotalHoras] = useState(0);
  const [fichajesAbiertos, setFichajesAbiertos] = useState(0);
  const [horasHoy, setHorasHoy] = useState(0);
  const [horasMes, setHorasMes] = useState(0);
  const [role, setRole] = useState("");

  const [vacationDaysPerYear, setVacationDaysPerYear] = useState(22);
  const [ausencias, setAusencias] = useState([]);
  const [tipoAusencia, setTipoAusencia] = useState("vacaciones");
  const [ausenciaInicio, setAusenciaInicio] = useState("");
  const [ausenciaFin, setAusenciaFin] = useState("");
  const [ausenciaComentario, setAusenciaComentario] = useState("");
  const [ausenciaMessage, setAusenciaMessage] = useState("");

  // 🔐 usuario logueado
  useEffect(() => {
    const getUser = async () => {
      const { data } = await supabase.auth.getUser();
      setUser(data.user);
      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role, vacation_days_per_year")
          .eq("id", data.user.id)
          .single();

        if (profile) {
          setRole(profile.role);
          setVacationDaysPerYear(profile.vacation_days_per_year ?? 22);
        }

        loadEntries(data.user);
        loadAusencias(data.user);
      }
    };

    getUser();
  }, []);

  // 📊 cargar historial
  async function loadEntries(currentUser) {
    const { data, error } = await supabase
      .from("time_entries")
      .select("*")
      .eq("user_id", currentUser.id)
      .order("clock_in", { ascending: false });

    if (!error) {
      setEntries(data);

      let total = 0;
      let hoy = 0;
      let mes = 0;
      let abiertos = 0;

      const ahora = new Date();

      data.forEach((e) => {
        if (!e.clock_out) {
          abiertos++;
          return;
        }

        const entrada = new Date(e.clock_in);
        const horas = horasEntre(e.clock_in, e.clock_out);

        total += horas;

        const esHoy =
          entrada.getDate() === ahora.getDate() &&
          entrada.getMonth() === ahora.getMonth() &&
          entrada.getFullYear() === ahora.getFullYear();

        if (esHoy) {
          hoy += horas;
        }

        const esEsteMes =
          entrada.getMonth() === ahora.getMonth() &&
          entrada.getFullYear() === ahora.getFullYear();

        if (esEsteMes) {
          mes += horas;
        }
      });

      setTotalHoras(total);
      setHorasHoy(hoy);
      setHorasMes(mes);
      setFichajesAbiertos(abiertos);
    }
  }

  // 🌴 cargar solicitudes de ausencia
  async function loadAusencias(currentUser) {
    const { data, error } = await supabase
      .from("absences")
      .select("*")
      .eq("user_id", currentUser.id)
      .order("requested_at", { ascending: false });

    if (!error) {
      setAusencias(data);
    }
  }

  // 🌴 solicitar una ausencia
  async function solicitarAusencia(e) {
    e.preventDefault();
    setAusenciaMessage("");

    if (!ausenciaInicio || !ausenciaFin) {
      setAusenciaMessage({ key: "home.msgDatesRequired" });
      return;
    }

    if (new Date(ausenciaFin) < new Date(ausenciaInicio)) {
      setAusenciaMessage({ key: "home.msgEndBeforeStart" });
      return;
    }

    const { error } = await supabase.from("absences").insert({
      user_id: user.id,
      type: tipoAusencia,
      start_date: ausenciaInicio,
      end_date: ausenciaFin,
      comment: ausenciaComentario || null,
    });

    if (error) {
      setAusenciaMessage({ key: "common.error", vars: { msg: error.message } });
      return;
    }

    setAusenciaMessage({ key: "home.msgRequestSent" });
    setAusenciaInicio("");
    setAusenciaFin("");
    setAusenciaComentario("");
    loadAusencias(user);
  }

  const anioActual = new Date().getFullYear();
  const diasVacacionesUsados = ausencias
    .filter(
      (a) =>
        a.type === "vacaciones" &&
        a.status === "approved" &&
        new Date(a.start_date).getUTCFullYear() === anioActual
    )
    .reduce((total, a) => total + diasLaborables(a.start_date, a.end_date), 0);
  const diasVacacionesRestantes = vacationDaysPerYear - diasVacacionesUsados;

  // 🟢 FICHAR ENTRADA
  async function ficharEntrada() {
    const { data: abiertos } = await supabase
      .from("time_entries")
      .select("id")
      .eq("user_id", user.id)
      .is("clock_out", null)
      .limit(1);

    if (abiertos && abiertos.length > 0) {
      setMessage({ key: "home.msgAlreadyOpen" });
      return;
    }

    const { error } = await supabase.from("time_entries").insert({
      user_id: user.id,
      clock_in: new Date().toISOString(),
    });

    if (error) {
      if (error.code === "23505") {
        setMessage({ key: "home.msgAlreadyOpen" });
      } else {
        setMessage({ key: "common.error", vars: { msg: error.message } });
      }
      return;
    }

    setMessage({ key: "home.msgClockedIn" });
    loadEntries(user);
  }

  // 🔴 FICHAR SALIDA
  async function ficharSalida() {
    const { data } = await supabase
      .from("time_entries")
      .select("*")
      .eq("user_id", user.id)
      .is("clock_out", null)
      .order("clock_in", { ascending: false })
      .limit(1);

    if (!data || data.length === 0) {
      setMessage({ key: "home.msgNoOpenEntry" });
      return;
    }

    const registro = data[0];

    await supabase
      .from("time_entries")
      .update({
        clock_out: new Date().toISOString(),
      })
      .eq("id", registro.id);

    setMessage({ key: "home.msgClockedOut" });
    loadEntries(user);
  }
    async function logout() {
      await supabase.auth.signOut();
      window.location.href = "/login";
    }
  return (
    <div style={{ padding: 20 }}>
      <div
  style={{
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "20px",
    paddingBottom: "10px",
    borderBottom: "1px solid #ddd",
    flexWrap: "wrap",
    gap: "10px",
  }}
>
  <h1>⏱ {t("common.appName")}</h1>

  <div
    style={{
      display: "flex",
      gap: "10px",
      flexWrap: "wrap",
    }}
  >
    <button
      onClick={() => (window.location.href = "/")}
      style={{
        padding: "8px 12px",
        borderRadius: "6px",
        border: "1px solid #ccc",
        cursor: "pointer",
      }}
    >
      {t("common.home")}
    </button>

    {(role === "admin" || role === "manager") && (
      <button
        onClick={() => (window.location.href = "/admin")}
        style={{
          padding: "8px 12px",
          borderRadius: "6px",
          border: "1px solid #ccc",
          cursor: "pointer",
        }}
      >
        👨‍💼 Admin
      </button>
    )}

    <button
      onClick={logout}
      style={{
        padding: "8px 12px",
        borderRadius: "6px",
        border: "1px solid #ccc",
        backgroundColor: "#dc2626",
        color: "white",
        cursor: "pointer",
      }}
    >
      {t("common.logout")}
    </button>
  </div>
</div>

      {user ? (
        <>
          <p>{t("home.user", { email: user.email })}</p>
          <p>{t("home.role", { role: role ? t("roles." + role) : "" })}</p>
          <p>ID: {user?.id}</p>
          {/* DASHBOARD */}
          <div
            style={{
              display: "flex",
              gap: "20px",
              marginTop: "20px",
              marginBottom: "20px",
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                border: "1px solid #ccc",
                padding: "15px",
                borderRadius: "8px",
                minWidth: "180px",
              }}
            >
              <h3>{t("home.totalHours")}</h3>
              <p>{totalHoras.toFixed(2)} h</p>
            </div>

            <div
              style={{
                border: "1px solid #ccc",
                padding: "15px",
                borderRadius: "8px",
                minWidth: "180px",
              }}
            >
              <h3>{t("common.clockIns")}</h3>
              <p>{entries.length}</p>
            </div>

            <div
              style={{
                border: "1px solid #ccc",
                padding: "15px",
                borderRadius: "8px",
                minWidth: "180px",
              }}
            >
              <h3>{t("common.open")}</h3>
              <p>{fichajesAbiertos}</p>
            </div>

            <div
              style={{
                border: "1px solid #ccc",
                padding: "15px",
                borderRadius: "8px",
                minWidth: "180px",
              }}
            >
              <h3>{t("home.hoursToday")}</h3>
              <p>{horasHoy.toFixed(2)} h</p>
            </div>

            <div
              style={{
                border: "1px solid #ccc",
                padding: "15px",
                borderRadius: "8px",
                minWidth: "180px",
              }}
            >
              <h3>{t("home.hoursMonth")}</h3>
              <p>{horasMes.toFixed(2)} h</p>
            </div>
          </div>

          <button
            onClick={ficharEntrada}
            {...demoProps(isDemo, t)}
            style={{
              padding: "10px 16px",
              borderRadius: "6px",
              border: "1px solid #16a34a",
              backgroundColor: "#16a34a",
              color: "white",
              cursor: "pointer",
            }}
          >
            {t("home.clockIn")}
          </button>

          <button
            onClick={ficharSalida}
            {...demoProps(isDemo, t)}
            style={{
              marginLeft: 10,
              padding: "10px 16px",
              borderRadius: "6px",
              border: "1px solid #dc2626",
              backgroundColor: "#dc2626",
              color: "white",
              cursor: "pointer",
            }}
          >
            {t("home.clockOut")}
          </button>

          <h2 style={{ marginTop: 20 }}>
            {t("home.history")}
          </h2>

          {entries.length === 0 ? (
            <p>{t("home.noEntries")}</p>
          ) : (
            <ul>
              {entries.map((e) => {
                const entrada = e.clock_in
                  ? new Date(e.clock_in)
                  : null;

                const salida = e.clock_out
                  ? new Date(e.clock_out)
                  : null;

                return (
                  <li
                    key={e.id}
                    style={{
                      marginBottom: 15,
                      padding: 10,
                      border: "1px solid #ddd",
                      borderRadius: 6,
                    }}
                  >
                    <strong>{t("home.entryIn")}</strong>{" "}
                    {entrada
                      ? formatearFechaHora(e.clock_in, locale)
                      : "-"}
                    <br />

                    <strong>{t("home.entryOut")}</strong>{" "}
                    {salida
                      ? formatearFechaHora(e.clock_out, locale)
                      : t("common.inProgress")}
                    <br />

                    <strong>{t("home.entryHours")}</strong>{" "}
                    {entrada && salida
                      ? horasEntre(e.clock_in, e.clock_out).toFixed(2) + " h"
                      : t("common.inProgress")}
                  </li>
                );
              })}
            </ul>
          )}

          <h2 style={{ marginTop: 30 }}>{t("home.myAbsences")}</h2>

          <p>
            {t("home.vacationSummary", {
              used: diasVacacionesUsados,
              total: vacationDaysPerYear,
              left: diasVacacionesRestantes,
            })}
          </p>

          <form
            onSubmit={solicitarAusencia}
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              alignItems: "flex-end",
              marginBottom: "20px",
              marginTop: "10px",
            }}
          >
            <div>
              <label>{t("home.type")}</label>
              <br />
              <select
                value={tipoAusencia}
                onChange={(e) => setTipoAusencia(e.target.value)}
                style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
              >
                {TIPOS_AUSENCIA.map((valor) => (
                  <option key={valor} value={valor}>
                    {t("absenceTypes." + valor)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>{t("common.from")}</label>
              <br />
              <input
                type="date"
                value={ausenciaInicio}
                onChange={(e) => setAusenciaInicio(e.target.value)}
              />
            </div>

            <div>
              <label>{t("common.to")}</label>
              <br />
              <input
                type="date"
                value={ausenciaFin}
                onChange={(e) => setAusenciaFin(e.target.value)}
              />
            </div>

            <div>
              <label>{t("home.comment")}</label>
              <br />
              <input
                type="text"
                value={ausenciaComentario}
                onChange={(e) => setAusenciaComentario(e.target.value)}
                style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
              />
            </div>

            <button type="submit" {...demoProps(isDemo, t)}>
              {t("home.request")}
            </button>
          </form>

          {ausenciaMessage && <p>{t(ausenciaMessage)}</p>}

          {ausencias.length === 0 ? (
            <p>{t("home.noAbsences")}</p>
          ) : (
            <ul>
              {ausencias.map((a) => {
                
                return (
                  <li
                    key={a.id}
                    style={{
                      marginBottom: 10,
                      padding: 10,
                      border: "1px solid #ddd",
                      borderRadius: 6,
                    }}
                  >
                    <strong>{t("absenceTypes." + a.type)}</strong> —{" "}
                    {formatearFechaCalendario(a.start_date, locale)} →{" "}
                    {formatearFechaCalendario(a.end_date, locale)} (
                    {(() => {
                      const n = diasLaborables(a.start_date, a.end_date);
                      return t(n === 1 ? "common.day" : "common.days", { n });
                    })()})
                    <br />
                    {EMOJI_ESTADO[a.status]} {t("absenceStatus." + a.status)}
                    {a.comment && (
                      <>
                        <br />
                        <em>{a.comment}</em>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <p>{t("home.notLoggedIn")}</p>
      )}

      <p>{t(message)}</p>
    </div>
  );
}