"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { horasEntre, formatearFechaHora } from "../lib/time";
import {
  diasLaborables,
  formatearFechaCalendario,
  TIPOS_AUSENCIA,
  ESTADOS_AUSENCIA,
} from "../lib/absences";

export default function Home() {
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
      setAusenciaMessage("Indica fecha de inicio y de fin");
      return;
    }

    if (new Date(ausenciaFin) < new Date(ausenciaInicio)) {
      setAusenciaMessage("La fecha de fin no puede ser anterior a la de inicio");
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
      setAusenciaMessage("Error: " + error.message);
      return;
    }

    setAusenciaMessage("Solicitud enviada ✔");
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
      setMessage("Ya tienes un fichaje abierto, ficha salida antes de volver a entrar");
      return;
    }

    const { error } = await supabase.from("time_entries").insert({
      user_id: user.id,
      clock_in: new Date().toISOString(),
    });

    if (error) {
      if (error.code === "23505") {
        setMessage("Ya tienes un fichaje abierto, ficha salida antes de volver a entrar");
      } else {
        setMessage("Error: " + error.message);
      }
      return;
    }

    setMessage("Entrada registrada ✔");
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
      setMessage("No hay fichaje abierto");
      return;
    }

    const registro = data[0];

    await supabase
      .from("time_entries")
      .update({
        clock_out: new Date().toISOString(),
      })
      .eq("id", registro.id);

    setMessage("Salida registrada ✔");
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
  <h1>⏱ Control Horario</h1>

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
      🏠 Inicio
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
      🚪 Cerrar sesión
    </button>
  </div>
</div>

      {user ? (
        <>
          <p>Usuario: {user.email}</p>
          <p>Rol: {role}</p>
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
              <h3>Total horas</h3>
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
              <h3>Fichajes</h3>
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
              <h3>Abiertos</h3>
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
              <h3>Horas hoy</h3>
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
              <h3>Horas este mes</h3>
              <p>{horasMes.toFixed(2)} h</p>
            </div>
          </div>

          <button
            onClick={ficharEntrada}
            style={{
              padding: "10px 16px",
              borderRadius: "6px",
              border: "1px solid #16a34a",
              backgroundColor: "#16a34a",
              color: "white",
              cursor: "pointer",
            }}
          >
            🟢 Fichar Entrada
          </button>

          <button
            onClick={ficharSalida}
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
            🔴 Fichar Salida
          </button>

          <h2 style={{ marginTop: 20 }}>
            Historial
          </h2>

          {entries.length === 0 ? (
            <p>No hay fichajes</p>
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
                    <strong>🟢 Entrada:</strong>{" "}
                    {entrada
                      ? formatearFechaHora(e.clock_in)
                      : "-"}
                    <br />

                    <strong>🔴 Salida:</strong>{" "}
                    {salida
                      ? formatearFechaHora(e.clock_out)
                      : "En curso"}
                    <br />

                    <strong>⏱ Horas:</strong>{" "}
                    {entrada && salida
                      ? horasEntre(e.clock_in, e.clock_out).toFixed(2) + " h"
                      : "En curso"}
                  </li>
                );
              })}
            </ul>
          )}

          <h2 style={{ marginTop: 30 }}>🌴 Mis ausencias</h2>

          <p>
            Vacaciones: {diasVacacionesUsados} / {vacationDaysPerYear} días
            usados este año ({diasVacacionesRestantes} restantes)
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
              <label>Tipo</label>
              <br />
              <select
                value={tipoAusencia}
                onChange={(e) => setTipoAusencia(e.target.value)}
                style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
              >
                {Object.entries(TIPOS_AUSENCIA).map(([valor, etiqueta]) => (
                  <option key={valor} value={valor}>
                    {etiqueta}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>Desde</label>
              <br />
              <input
                type="date"
                value={ausenciaInicio}
                onChange={(e) => setAusenciaInicio(e.target.value)}
              />
            </div>

            <div>
              <label>Hasta</label>
              <br />
              <input
                type="date"
                value={ausenciaFin}
                onChange={(e) => setAusenciaFin(e.target.value)}
              />
            </div>

            <div>
              <label>Comentario (opcional)</label>
              <br />
              <input
                type="text"
                value={ausenciaComentario}
                onChange={(e) => setAusenciaComentario(e.target.value)}
                style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
              />
            </div>

            <button type="submit">Solicitar</button>
          </form>

          {ausenciaMessage && <p>{ausenciaMessage}</p>}

          {ausencias.length === 0 ? (
            <p>No has solicitado ninguna ausencia</p>
          ) : (
            <ul>
              {ausencias.map((a) => {
                const estado = ESTADOS_AUSENCIA[a.status];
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
                    <strong>{TIPOS_AUSENCIA[a.type]}</strong> —{" "}
                    {formatearFechaCalendario(a.start_date)} →{" "}
                    {formatearFechaCalendario(a.end_date)} (
                    {diasLaborables(a.start_date, a.end_date)} días)
                    <br />
                    {estado.emoji} {estado.label}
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
        <p>No has iniciado sesión</p>
      )}

      <p>{message}</p>
    </div>
  );
}