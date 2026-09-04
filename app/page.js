"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { horasEntre } from "../lib/time";

export default function Home() {
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState("");
  const [entries, setEntries] = useState([]);

  const [totalHoras, setTotalHoras] = useState(0);
  const [fichajesAbiertos, setFichajesAbiertos] = useState(0);
  const [horasHoy, setHorasHoy] = useState(0);
  const [horasMes, setHorasMes] = useState(0);
  const [role, setRole] = useState("");

  // 🔐 usuario logueado
  useEffect(() => {
    const getUser = async () => {
      const { data } = await supabase.auth.getUser();
      setUser(data.user);
      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .single();

        if (profile) {
          setRole(profile.role);
        }

        loadEntries(data.user);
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

    {role === "admin" && (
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

          <button onClick={ficharEntrada}>
            Fichar Entrada
          </button>

          <button
            onClick={ficharSalida}
            style={{ marginLeft: 10 }}
          >
            Fichar Salida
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
                      ? entrada.toLocaleString()
                      : "-"}
                    <br />

                    <strong>🔴 Salida:</strong>{" "}
                    {salida
                      ? salida.toLocaleString()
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
        </>
      ) : (
        <p>No has iniciado sesión</p>
      )}

      <p>{message}</p>
    </div>
  );
}