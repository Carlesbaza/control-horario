"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { horasEntre } from "../../lib/time";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function AdminPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [stats, setStats] = useState({
  empleados: 0,
  horas: 0,
  fichajes: 0,
  abiertos: 0,
});

  const [showNewEmployee, setShowNewEmployee] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createMessage, setCreateMessage] = useState("");
  const [newEmployee, setNewEmployee] = useState({
    email: "",
    password: "",
    name: "",
    lastname: "",
    employee_id: "",
    department: "",
    role: "employee",
    manager_id: "",
  });
  const [miRol, setMiRol] = useState("");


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
        totalHoras += horasEntre(e.clock_in, e.clock_out);
      });

      return {
        ...user,
        fichajes: userEntries.length,
        horas: totalHoras.toFixed(2),
      };
    });
    let horasEmpresa = 0;
    let fichajesAbiertos = 0;

    entries.forEach((e) => {
      if (!e.clock_out) {
        fichajesAbiertos++;
        return;
      }

      horasEmpresa += horasEntre(e.clock_in, e.clock_out);
    });

    setStats({
      empleados: profiles.length,
      horas: horasEmpresa,
      fichajes: entries.length,
      abiertos: fichajesAbiertos,
    });
    setUsers(usersWithStats);
  }

  // 🔐 PROTECCIÓN + INICIO
  useEffect(() => {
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

      // ❌ ni admin ni manager
      if (!profile || !["admin", "manager"].includes(profile.role)) {
        window.location.href = "/";
        return;
      }

      // ✅ es admin o manager
      setMiRol(profile.role);
      await loadData();
      setLoading(false);
    }

    checkUser();
  }, []);

async function crearEmpleado(e) {
  e.preventDefault();

  setCreating(true);
  setCreateMessage("");

  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData?.session?.access_token;

  const res = await fetch("/api/admin/create-employee", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(newEmployee),
  });

  const result = await res.json();
  setCreating(false);

  if (!res.ok) {
    setCreateMessage("Error: " + result.error);
    return;
  }

  setCreateMessage("Empleado creado ✔");
  setNewEmployee({
    email: "",
    password: "",
    name: "",
    lastname: "",
    employee_id: "",
    department: "",
    role: "employee",
    manager_id: "",
  });
  await loadData();
}

async function cambiarRol(userId, nuevoRol) {
  const { error } = await supabase
    .from("profiles")
    .update({
      role: nuevoRol,
    })
    .eq("id", userId);

  if (error) {
    alert(error.message);
    return;
  }

  await loadData();
}

async function asignarManager(userId, managerId) {
  const { error } = await supabase
    .from("profiles")
    .update({
      manager_id: managerId || null,
    })
    .eq("id", userId);

  if (error) {
    alert(error.message);
    return;
  }

  await loadData();
}
  // ⏳ loading
  if (loading) {
    return (
      <div style={{ padding: 20 }}>
        Cargando panel...
      </div>
    );
  }
  function exportarExcel() {
  const datos = users.map((u) => ({
    Email: u.email,
    Rol: u.role,
    Horas: u.horas,
    Fichajes: u.fichajes,
  }));

  const hoja = XLSX.utils.json_to_sheet(datos);

  const libro = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    libro,
    hoja,
    "Empleados"
  );

  XLSX.writeFile(
    libro,
    "empleados.xlsx"
  );
}

function exportarPDF() {
  const doc = new jsPDF();

  doc.setFontSize(18);
  doc.text(
    "Informe de Empleados",
    14,
    20
  );

  autoTable(doc, {
    startY: 30,
    head: [
      ["Email", "Rol", "Horas", "Fichajes"],
    ],
    body: users.map((u) => [
      u.email,
      u.role,
      u.horas,
      u.fichajes,
    ]),
  });

  doc.save("empleados.pdf");
}
const ranking = [...users].sort(
  (a, b) => Number(b.horas) - Number(a.horas)
);
const filteredUsers = users.filter((u) =>
  `${u.employee_id} ${u.name} ${u.lastname} ${u.email}`
    .toLowerCase()
    .includes(search.toLowerCase())
);
const posiblesManagers = users.filter(
  (u) => u.role === "manager" || u.role === "admin"
);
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
      <div
  style={{
    marginBottom: "20px",
  }}
>
  <button
    onClick={() => (window.location.href = "/")}
    style={{
      padding: "10px 15px",
      borderRadius: "8px",
      border: "1px solid #ccc",
      cursor: "pointer",
    }}
  >
    🏠 Volver al Inicio
  </button>
</div>
      <div
  style={{
    display: "flex",
    gap: "10px",
    marginBottom: "20px",
    flexWrap: "wrap",
  }}
>
  <button
    onClick={exportarExcel}
    style={{
      padding: "10px 15px",
      borderRadius: "8px",
      cursor: "pointer",
    }}
  >
    📊 Exportar Excel
  </button>

  <button
    onClick={exportarPDF}
    style={{
      padding: "10px 15px",
      borderRadius: "8px",
      cursor: "pointer",
    }}
  >
    📄 Exportar PDF
  </button>

  <button
    onClick={() => (window.location.href = "/admin/ausencias")}
    style={{
      padding: "10px 15px",
      borderRadius: "8px",
      cursor: "pointer",
    }}
  >
    🌴 Solicitudes de ausencia
  </button>

  {miRol === "admin" && (
    <button
      onClick={() => {
        setShowNewEmployee((v) => !v);
        setCreateMessage("");
      }}
      style={{
        padding: "10px 15px",
        borderRadius: "8px",
        cursor: "pointer",
      }}
    >
      ➕ Nuevo empleado
    </button>
  )}
</div>

{showNewEmployee && miRol === "admin" && (
  <form
    onSubmit={crearEmpleado}
    style={{
      display: "flex",
      flexDirection: "column",
      gap: "10px",
      border: "1px solid #ddd",
      borderRadius: "10px",
      padding: "20px",
      marginBottom: "20px",
      maxWidth: "400px",
    }}
  >
    <h3 style={{ marginBottom: "5px" }}>➕ Nuevo empleado</h3>

    <input
      type="email"
      required
      placeholder="Email"
      value={newEmployee.email}
      onChange={(e) =>
        setNewEmployee({ ...newEmployee, email: e.target.value })
      }
      style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
    />

    <input
      type="password"
      required
      minLength={6}
      placeholder="Contraseña temporal"
      value={newEmployee.password}
      onChange={(e) =>
        setNewEmployee({ ...newEmployee, password: e.target.value })
      }
      style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
    />

    <input
      placeholder="Nombre"
      value={newEmployee.name}
      onChange={(e) =>
        setNewEmployee({ ...newEmployee, name: e.target.value })
      }
      style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
    />

    <input
      placeholder="Apellidos"
      value={newEmployee.lastname}
      onChange={(e) =>
        setNewEmployee({ ...newEmployee, lastname: e.target.value })
      }
      style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
    />

    <input
      placeholder="ID de empleado"
      value={newEmployee.employee_id}
      onChange={(e) =>
        setNewEmployee({ ...newEmployee, employee_id: e.target.value })
      }
      style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
    />

    <input
      placeholder="Departamento"
      value={newEmployee.department}
      onChange={(e) =>
        setNewEmployee({ ...newEmployee, department: e.target.value })
      }
      style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
    />

    <select
      value={newEmployee.role}
      onChange={(e) =>
        setNewEmployee({ ...newEmployee, role: e.target.value })
      }
      style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
    >
      <option value="employee">Empleado</option>
      <option value="manager">Manager</option>
      <option value="admin">Admin</option>
    </select>

    <select
      value={newEmployee.manager_id}
      onChange={(e) =>
        setNewEmployee({ ...newEmployee, manager_id: e.target.value })
      }
      style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
    >
      <option value="">Sin manager asignado</option>
      {posiblesManagers.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name} {m.lastname} ({m.role})
        </option>
      ))}
    </select>

    <button
      type="submit"
      disabled={creating}
      style={{
        padding: "10px 15px",
        borderRadius: "8px",
        cursor: creating ? "default" : "pointer",
      }}
    >
      {creating ? "Creando..." : "Crear empleado"}
    </button>

    {createMessage && <p>{createMessage}</p>}
  </form>
)}

<input
  type="text"
  placeholder="🔍 Buscar empleado..."
  value={search}
  onChange={(e) => setSearch(e.target.value)}
  style={{
    width: "100%",
    padding: "10px",
    borderRadius: "8px",
    border: "1px solid #ccc",
    marginBottom: "20px",
  }}
/>
<div
  style={{
    display: "flex",
    gap: "20px",
    flexWrap: "wrap",
    marginBottom: "30px",
  }}
>
  <div
    style={{
      border: "1px solid #ddd",
      borderRadius: "10px",
      padding: "20px",
      minWidth: "180px",
    }}
  >
    <h3>👥 Empleados</h3>
    <p>{stats.empleados}</p>
  </div>

  <div
    style={{
      border: "1px solid #ddd",
      borderRadius: "10px",
      padding: "20px",
      minWidth: "180px",
    }}
  >
    <h3>⏱ Horas Empresa</h3>
    <p>{stats.horas.toFixed(2)} h</p>
  </div>

  <div
    style={{
      border: "1px solid #ddd",
      borderRadius: "10px",
      padding: "20px",
      minWidth: "180px",
    }}
  >
    <h3>📋 Fichajes</h3>
    <p>{stats.fichajes}</p>
  </div>

  <div
    style={{
      border: "1px solid #ddd",
      borderRadius: "10px",
      padding: "20px",
      minWidth: "180px",
    }}
  >
    <h3>🟢 Abiertos</h3>
    <p>{stats.abiertos}</p>
  </div>
</div>
<h2
  style={{
    marginBottom: "20px",
    marginTop: "30px",
  }}
>
  🏆 Ranking de empleados
</h2>

<div style={{ marginBottom: "40px" }}>
  {ranking.map((u, index) => (
    <div
      key={u.id}
      style={{
        padding: "12px",
        border: "1px solid #ddd",
        borderRadius: "8px",
        marginBottom: "10px",
      }}
    >
      #{index + 1} - {u.employee_id} · {u.name} {u.lastname} — {u.horas} h 
    </div>
  ))}
</div>
      {filteredUsers.map((u) => (
        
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
  {u.employee_id} · {u.name} {u.lastname}
</h2>
<p style={{ marginBottom: "8px" }}>
  <strong>Email:</strong> {u.email}
</p>

<p style={{ marginBottom: "8px" }}>
  <strong>Departamento:</strong> {u.department}
</p>

          <p style={{ marginBottom: "8px" }}>
            <strong>Rol:</strong> {u.role}
          </p>

          <p style={{ marginBottom: "8px" }}>
            <strong>Horas:</strong> {u.horas} h
          </p>

          <p>
  <strong>Fichajes:</strong> {u.fichajes}
</p>
<button
  onClick={() =>
    (window.location.href =
      `/admin/empleado/${u.id}`)
  }
  style={{
    marginTop: "10px",
    padding: "8px 12px",
    borderRadius: "6px",
    border: "1px solid #ccc",
    cursor: "pointer",
  }}
>
  📋 Ver historial
</button>
{miRol === "admin" && (
  <div
    style={{
      marginTop: "15px",
      display: "flex",
      gap: "10px",
      flexWrap: "wrap",
      alignItems: "center",
    }}
  >
    <label>
      Rol:{" "}
      <select
        value={u.role}
        onChange={(e) => cambiarRol(u.id, e.target.value)}
        style={{ padding: "6px", borderRadius: "6px", border: "1px solid #ccc" }}
      >
        <option value="employee">Empleado</option>
        <option value="manager">Manager</option>
        <option value="admin">Admin</option>
      </select>
    </label>

    <label>
      Manager:{" "}
      <select
        value={u.manager_id || ""}
        onChange={(e) => asignarManager(u.id, e.target.value)}
        style={{ padding: "6px", borderRadius: "6px", border: "1px solid #ccc" }}
      >
        <option value="">Sin manager asignado</option>
        {posiblesManagers
          .filter((m) => m.id !== u.id)
          .map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} {m.lastname} ({m.role})
            </option>
          ))}
      </select>
    </label>
  </div>
)}
        </div>
      ))}

      {users.length === 0 && (
        <p>No hay usuarios registrados.</p>
      )}
    </div>
  );
}