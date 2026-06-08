"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function AdminPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // 🔐 PROTECCIÓN + INICIO
  useEffect(() => {
    checkUser();
  }, []);

  async function checkUser() {
    const { data } = await supabase.auth.getUser();
    const user = data.user;

    // ❌ no logueado
    if (!user) {
      window.location.href = "/login";
      return;
    }

    // 🔎 comprobar rol
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    // ❌ no es admin
    if (!profile || profile.role !== "admin") {
      window.location.href = "/";
      return;
    }

    // ✅ es admin
    await loadData();
    setLoading(false);
  }

  // 📊 CARGAR DATOS
  async function loadData() {
    const { data: profiles, error: profilesError } =
      await supabase.from("profiles").select("*");

    if (profilesError) {
      console.error(profilesError);
      return;
    }

    const { data: entries, error: entriesError } =
      await supabase.from("time_entries").select("*");

    if (entriesError) {
      console.error(entriesError);
      return;
    }

    const usersWithStats = profiles.map((user) => {
      const userEntries = entries.filter(
        (e) => e.user_id === user.id
      );

      let totalHoras = 0;

      userEntries.forEach((e) => {
        if (e.clock_in && e.clock_out) {
          const entrada = new Date(e.clock_in);
          const salida = new Date(e.clock_out);

          totalHoras +=
            (salida - entrada) / (1000 * 60 * 60);
        }
      });

      return {
        ...user,
        fichajes: userEntries.length,
        horas: totalHoras.toFixed(2),
      };
    });

    setUsers(usersWithStats);
  }

  // ⏳ loading
  if (loading) {
    return (
      <div style={{ padding: 20 }}>
        Cargando panel...
      </div>
    );
  }

  return (
    <div
      style={{
        maxWidth: "1000px",
        margin: "0 auto",
        padding: "20px",
      }}
    >
      <h1
        style={{
          fontSize: "32px",
          marginBottom: "20px",
        }}
      >
        👨‍💼 Panel Administrador
      </h1>

      {users.map((u) => (
        <div
          key={u.id}
          style={{
            border: "1px solid #ddd",
            borderRadius: "10px",
            padding: "20px",
            marginBottom: "20px",
            backgroundColor: "#fff",
          }}
        >
          <h2
            style={{
              fontSize: "20px",
              marginBottom: "15px",
            }}
          >
            {u.email}
          </h2>

          <p style={{ marginBottom: "8px" }}>
            <strong>Rol:</strong> {u.role}
          </p>

          <p style={{ marginBottom: "8px" }}>
            <strong>Horas:</strong> {u.horas} h
          </p>

          <p>
            <strong>Fichajes:</strong> {u.fichajes}
          </p>
        </div>
      ))}

      {users.length === 0 && (
        <p>No hay usuarios registrados.</p>
      )}
    </div>
  );
}