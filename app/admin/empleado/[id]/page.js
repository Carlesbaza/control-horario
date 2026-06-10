"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "../../../../lib/supabase";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function HistorialEmpleado() {
  const { id } = useParams();

  const [entries, setEntries] = useState([]);
  const [employee, setEmployee] = useState(null);
  const [fechaInicio, setFechaInicio] = useState("");
const [fechaFin, setFechaFin] = useState("");
  useEffect(() => {
  if (id) {
    cargarFichajes();
  }
}, [id]);

  async function cargarFichajes() {

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .single();

  setEmployee(profile);

  const { data, error } = await supabase
    .from("time_entries")
    .select("*")
    .eq("user_id", id)
    .order("clock_in", {
      ascending: false,
    });

  if (error) {
    console.error(error);
    return;
  }

  setEntries(data);
}
function calcularHoras(entrada, salida) {
  if (!salida) return "-";

  const inicio = new Date(entrada);
  const fin = new Date(salida);

  return (
    (fin - inicio) /
    (1000 * 60 * 60)
  ).toFixed(2);
}
function formatearFecha(fecha) {
  return new Date(fecha)
    .toLocaleDateString("es-ES");
}

function formatearHora(fecha) {
  return new Date(fecha)
    .toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
    });
} const entriesFiltrados = entries.filter((e) => {
  const fecha = new Date(e.clock_in);

  if (fechaInicio) {
    const inicio = new Date(fechaInicio);
    if (fecha < inicio) return false;
  }

  if (fechaFin) {
    const fin = new Date(fechaFin);
    fin.setHours(23, 59, 59, 999);

    if (fecha > fin) return false;
  }

  return true;
});
const totalHoras = entriesFiltrados.reduce(
  (total, e) => {
    if (!e.clock_out) return total;

    const inicio = new Date(e.clock_in);
    const fin = new Date(e.clock_out);

    return (
      total +
      (fin - inicio) /
        (1000 * 60 * 60)
    );
  },
  0
);

const promedio =
  entriesFiltrados.length > 0
    ? totalHoras / entriesFiltrados.length
    : 0;
    function exportarPDF() {
  const doc = new jsPDF();

  doc.setFontSize(18);
  doc.text(
    "Historial de Empleado",
    14,
    20
  );

  doc.setFontSize(12);

  doc.text(
    `Empleado: ${employee.employee_id} - ${employee.name} ${employee.lastname}`,
    14,
    35
  );

  doc.text(
    `Departamento: ${employee.department}`,
    14,
    45
  );

  doc.text(
    `Horas totales: ${totalHoras.toFixed(2)} h`,
    14,
    55
  );

  autoTable(doc, {
    startY: 65,
    head: [
      [
        "Fecha",
        "Entrada",
        "Salida",
        "Horas",
      ],
    ],
    body: entriesFiltrados.map((e) => [
      formatearFecha(e.clock_in),
      formatearHora(e.clock_in),
      e.clock_out
        ? formatearHora(e.clock_out)
        : "Abierto",
      calcularHoras(
        e.clock_in,
        e.clock_out
      ),
    ]),
  });

  doc.save(
    `${employee.employee_id}_historial.pdf`
  );
}
  return (
    
    <div style={{ padding: "20px" }}>
    <button
  onClick={() =>
    (window.location.href = "/admin")
  }
  style={{
    marginBottom: "20px",
    padding: "10px 15px",
    borderRadius: "8px",
    cursor: "pointer",
  }}
>
  ⬅ Volver al panel
</button>
   <h1>📋 Historial empleado</h1>

{employee && (
  <>
    <h2>
      {employee.employee_id} ·{" "}
      {employee.name} {employee.lastname}
    </h2>

    <p>
      Departamento: {employee.department}
    </p>
    <button
  onClick={exportarPDF}
  style={{
    padding: "10px 15px",
    borderRadius: "8px",
    cursor: "pointer",
    marginBottom: "20px",
  }}
>
  📄 Exportar PDF
</button>
    <div
  style={{
    marginTop: "20px",
    marginBottom: "20px",
    padding: "15px",
    border: "1px solid #ddd",
    borderRadius: "8px",
  }}
>
  <p>
    <strong>Fichajes:</strong>
{" "}
{entriesFiltrados.length}
  </p>

  <p>
    <strong>Horas totales:</strong>{" "}
    {totalHoras.toFixed(2)} h
  </p>

  <p>
    <strong>Promedio:</strong>{" "}
    {promedio.toFixed(2)} h/día
  </p>
</div>
  </>
)}

     
<div
  style={{
    display: "flex",
    gap: "15px",
    marginTop: "20px",
    marginBottom: "20px",
    flexWrap: "wrap",
  }}
>
  <div>
    <label>Desde</label>
    <br />
    <input
      type="date"
      value={fechaInicio}
      onChange={(e) =>
        setFechaInicio(e.target.value)
      }
    />
  </div>

  <div>
    <label>Hasta</label>
    <br />
    <input
      type="date"
      value={fechaFin}
      onChange={(e) =>
        setFechaFin(e.target.value)
      }
    />
  </div>

  <button
    onClick={() => {
      setFechaInicio("");
      setFechaFin("");
    }}
  >
    Limpiar filtros
  </button>
</div>
      <hr />

      {entriesFiltrados.map((e) => (
        <div
          key={e.id}
          style={{
            border: "1px solid #ddd",
            padding: "15px",
            marginBottom: "10px",
            borderRadius: "8px",
          }}
        >
          <p>
  <strong>Fecha:</strong>{" "}
  {formatearFecha(e.clock_in)}
</p>

<p>
  <strong>Entrada:</strong>{" "}
  {formatearHora(e.clock_in)}
</p>

<p>
  <strong>Salida:</strong>{" "}
  {e.clock_out
    ? formatearHora(e.clock_out)
    : "Abierto"}
</p>

<p>
  <strong>Horas:</strong>{" "}
  {calcularHoras(
    e.clock_in,
    e.clock_out
  )} h
</p>
        </div>
      ))}
    </div>
  );
}