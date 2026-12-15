"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "../../../../lib/supabase";
import {
  horasEntre,
  formatearFecha,
  formatearHora,
  formatearFechaHora,
} from "../../../../lib/time";
import { diasLaborables } from "../../../../lib/absences";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useT } from "../../../../lib/i18n";
import { useIsDemo, demoProps } from "../../../../lib/demo";

const cardStyle = {
  border: "1px solid #ddd",
  padding: "20px",
  marginBottom: "15px",
  borderRadius: "12px",
  backgroundColor: "#fafafa",
  boxShadow: "0 2px 6px rgba(0,0,0,0.05)",
};

export default function HistorialEmpleado() {
  const { t, locale } = useT();
  const isDemo = useIsDemo();
  const { id } = useParams();

  const [entries, setEntries] = useState([]);
  const [employee, setEmployee] = useState(null);
  const [fechaInicio, setFechaInicio] = useState("");
const [fechaFin, setFechaFin] = useState("");
const [editingId, setEditingId] = useState(null);
const [editClockIn, setEditClockIn] =
  useState("");

const [editClockOut, setEditClockOut] =
  useState("");
const [auditoria, setAuditoria] = useState({});
const [auditoriaAbierta, setAuditoriaAbierta] = useState(null);
const [ausencias, setAusencias] = useState([]);
  useEffect(() => {
    if (id) {
      cargarFichajes();
      cargarAusencias();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function cargarAusencias() {
    const { data, error } = await supabase
      .from("absences")
      .select("*")
      .eq("user_id", id)
      .order("requested_at", { ascending: false });

    if (error) {
      console.error(error);
      return;
    }

    setAusencias(data);
  }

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
    await cargarAuditoria(data.map((e) => e.id));
  }

  async function cargarAuditoria(entryIds) {
    if (!entryIds.length) {
      setAuditoria({});
      return;
    }

    const { data, error } = await supabase
      .from("time_entries_audit")
      .select("*")
      .in("time_entry_id", entryIds)
      .order("edited_at", { ascending: false });

    if (error) {
      console.error(error);
      return;
    }

    const editorIds = [...new Set(data.map((a) => a.edited_by))];
    const { data: editors } = await supabase
      .from("profiles")
      .select("id, name, lastname, email")
      .in("id", editorIds);

    const editorPorId = Object.fromEntries(
      (editors || []).map((p) => [p.id, p])
    );

    const agrupado = {};
    data.forEach((a) => {
      if (!agrupado[a.time_entry_id]) agrupado[a.time_entry_id] = [];
      agrupado[a.time_entry_id].push({
        ...a,
        editor: editorPorId[a.edited_by],
      });
    });

    setAuditoria(agrupado);
  }
function calcularHoras(entrada, salida) {
  if (!salida) return "-";
  return horasEntre(entrada, salida).toFixed(2);
}

const entriesFiltrados = entries.filter((e) => {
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
  (total, e) => total + horasEntre(e.clock_in, e.clock_out),
  0
);

const anioActual = new Date().getFullYear();
const diasVacacionesUsados = ausencias
  .filter(
    (a) =>
      a.type === "vacaciones" &&
      a.status === "approved" &&
      new Date(a.start_date).getUTCFullYear() === anioActual
  )
  .reduce((total, a) => total + diasLaborables(a.start_date, a.end_date), 0);
const vacationDaysPerYear = employee?.vacation_days_per_year ?? 22;

const promedio =
  entriesFiltrados.length > 0
    ? totalHoras / entriesFiltrados.length
    : 0;
    const resumenMensual = {};

entries.forEach((e) => {
  if (!e.clock_out) return;

  const fecha = new Date(e.clock_in);

  const clave =
    fecha.getFullYear() +
    "-" +
    String(
      fecha.getMonth() + 1
    ).padStart(2, "0");

  const horas = horasEntre(e.clock_in, e.clock_out);

  if (!resumenMensual[clave]) {
    resumenMensual[clave] = {
      horas: 0,
      fichajes: 0,
    };
  }

  resumenMensual[clave].horas += horas;
  resumenMensual[clave].fichajes++;
});
    function exportarPDF() {
  const doc = new jsPDF();

  doc.setFontSize(18);
  doc.text(
    t("employee.pdfTitle"),
    14,
    20
  );

  doc.setFontSize(12);

  doc.text(
    t("employee.pdfEmployee", {
      id: employee.employee_id,
      name: `${employee.name} ${employee.lastname}`,
    }),
    14,
    35
  );

  doc.text(
    t("employee.pdfDepartment", { dept: employee.department }),
    14,
    45
  );

  doc.text(
    t("employee.pdfTotalHours", { hours: totalHoras.toFixed(2) }),
    14,
    55
  );

  autoTable(doc, {
    startY: 65,
    head: [
      [
        t("employee.pdfDate"),
        t("employee.in"),
        t("employee.out"),
        t("common.hours"),
      ],
    ],
    body: entriesFiltrados.map((e) => [
      formatearFecha(e.clock_in, locale),
      formatearHora(e.clock_in, locale),
      e.clock_out
        ? formatearHora(e.clock_out, locale)
        : t("common.openEntry"),
      calcularHoras(
        e.clock_in,
        e.clock_out
      ),
    ]),
  });

  doc.save(
    `${employee.employee_id}_${t("employee.pdfFileSuffix")}.pdf`
  );
}
async function guardarCambios(entryId) {
  if (
    editClockOut &&
    new Date(editClockOut) <= new Date(editClockIn)
  ) {
    alert(t("employee.msgOutAfterIn"));
    return;
  }

  // Solo mandamos a la BD los campos que realmente han cambiado (comparando
  // con precisión de minuto, que es lo máximo que permite el input). Si no,
  // el datetime-local trunca los segundos del campo que NO se ha tocado y
  // el trigger de auditoría registraría un "cambio" que en realidad no
  // hizo el admin.
  const original = entries.find((x) => x.id === entryId);
  const originalClockInMin = original?.clock_in?.slice(0, 16) || "";
  const originalClockOutMin = original?.clock_out?.slice(0, 16) || "";

  const cambios = {};
  if (editClockIn !== originalClockInMin) cambios.clock_in = editClockIn;
  if (editClockOut !== originalClockOutMin)
    cambios.clock_out = editClockOut || null;

  if (Object.keys(cambios).length === 0) {
    setEditingId(null);
    return;
  }

  const { error } = await supabase
    .from("time_entries")
    .update(cambios)
    .eq("id", entryId)
    .select();

  if (error) {
    alert(error.message);
    return;
  }

  setEditingId(null);
  await cargarFichajes();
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
  {t("common.backToPanel")}
</button>
   <h1>{t("employee.title")}</h1>

{employee && (
  <>
    <h2>
      {employee.employee_id} ·{" "}
      {employee.name} {employee.lastname}
    </h2>

    <p>
      {t("common.department")}: {employee.department}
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
  {t("admin.exportPdf")}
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
    <strong>{t("common.clockIns")}:</strong>
{" "}
{entriesFiltrados.length}
  </p>

  <p>
    <strong>{t("employee.totalHours")}</strong>{" "}
    {totalHoras.toFixed(2)} h
  </p>

  <p>
    <strong>{t("employee.average")}</strong>{" "}
    {promedio.toFixed(2)} {t("employee.perDay")}
  </p>

  <p>
    <strong>{t("employee.vacation")}</strong>{" "}
    {t("employee.vacationUsed", {
      used: diasVacacionesUsados,
      total: vacationDaysPerYear,
    })}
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
    <label>{t("common.from")}</label>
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
    <label>{t("common.to")}</label>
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
    {t("employee.clearFilters")}
  </button>
</div>
<h2
  style={{
    marginTop: "30px",
    marginBottom: "15px",
  }}
>
  {t("employee.monthlySummary")}
</h2>

{Object.entries(resumenMensual)
  .sort((a, b) =>
    b[0].localeCompare(a[0])
  )
  .map(([mes, datos]) => (
    <div
      key={mes}
      style={cardStyle}
    >
      <p>
      <strong>
  {new Date(
    mes + "-01"
  ).toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })}
</strong>
      </p>

     <p>
  ⏱ <strong>
    {datos.horas.toFixed(2)} h
  </strong>
</p>

<p>
  📋 <strong>
    {datos.fichajes}
  </strong> {t("employee.clockInsCount")}
</p>
    </div>
  ))}
      <hr />

      {entriesFiltrados.map((e) => (
        <div
          key={e.id}
          style={cardStyle}
        >
          <p>
  <strong>{t("employee.date")}</strong>{" "}
  {formatearFecha(e.clock_in, locale)}
</p>

<p>
  <strong>{t("employee.in")}:</strong>{" "}
  {formatearHora(e.clock_in, locale)}
</p>

<p>
  <strong>{t("employee.out")}:</strong>{" "}
  {e.clock_out
    ? formatearHora(e.clock_out, locale)
    : t("common.openEntry")}
</p>

<p>
  <strong>{t("common.hours")}:</strong>{" "}
  {calcularHoras(
    e.clock_in,
    e.clock_out
  )} h
</p>
{editingId === e.id && (
  <div
    style={{
      marginTop: "15px",
      padding: "15px",
      border: "1px solid #ddd",
      borderRadius: "8px",
    }}
  >
    <p>{t("employee.in")}</p>

    <input
      type="datetime-local"
      value={editClockIn}
      onChange={(ev) =>
        setEditClockIn(
          ev.target.value
        )
      }
    />

    <p
      style={{
        marginTop: "10px",
      }}
    >
      {t("employee.out")}
    </p>

    <input
      type="datetime-local"
      value={editClockOut}
      onChange={(ev) =>
        setEditClockOut(
          ev.target.value
        )
      }
    />

    <div
      style={{
        marginTop: "15px",
        display: "flex",
        gap: "10px",
      }}
    >
      <button
        onClick={() =>
          guardarCambios(e.id)
        }
      >
        {t("common.save")}
      </button>

      <button
        onClick={() =>
          setEditingId(null)
        }
      >
        {t("common.cancel")}
      </button>
    </div>
  </div>
)}
<button
  {...demoProps(isDemo, t)}
  onClick={() => {
    setEditingId(e.id);

    setEditClockIn(
      e.clock_in.slice(0, 16)
    );

    setEditClockOut(
      e.clock_out
        ? e.clock_out.slice(0, 16)
        : ""
    );
  }}
  style={{
    marginTop: "10px",
    padding: "8px 12px",
    borderRadius: "6px",
    cursor: "pointer",
  }}
>
  {t("employee.edit")}
</button>

{auditoria[e.id]?.length > 0 && (
  <div style={{ marginTop: "10px" }}>
    <button
      onClick={() =>
        setAuditoriaAbierta(
          auditoriaAbierta === e.id ? null : e.id
        )
      }
      style={{
        padding: "6px 10px",
        borderRadius: "6px",
        border: "1px solid #ccc",
        cursor: "pointer",
        fontSize: "13px",
        color: "#555",
      }}
    >
      {auditoria[e.id].length === 1
        ? t("employee.changesOne")
        : t("employee.changesMany", { n: auditoria[e.id].length })}
      {auditoriaAbierta === e.id ? " ▲" : " ▼"}
    </button>

    {auditoriaAbierta === e.id && (
      <div
        style={{
          marginTop: "8px",
          padding: "10px",
          border: "1px solid #eee",
          borderRadius: "6px",
          backgroundColor: "#fafafa",
          fontSize: "13px",
        }}
      >
        {auditoria[e.id].map((a) => (
          <div
            key={a.id}
            style={{
              marginBottom: "8px",
              paddingBottom: "8px",
              borderBottom: "1px dashed #ddd",
            }}
          >
            <p>
              <strong>
                {a.editor
                  ? `${a.editor.name || ""} ${a.editor.lastname || ""}`.trim() ||
                    a.editor.email
                  : t("employee.unknownUser")}
              </strong>{" "}
              — {formatearFechaHora(a.edited_at, locale)}
            </p>
            {a.old_clock_in !== a.new_clock_in && (
              <p>
                {t("employee.in")}: {formatearFechaHora(a.old_clock_in, locale)}
                {" → "}
                {formatearFechaHora(a.new_clock_in, locale)}
              </p>
            )}
            {a.old_clock_out !== a.new_clock_out && (
              <p>
                {t("employee.out")}:{" "}
                {a.old_clock_out
                  ? formatearFechaHora(a.old_clock_out, locale)
                  : t("employee.openParen")}
                {" → "}
                {a.new_clock_out
                  ? formatearFechaHora(a.new_clock_out, locale)
                  : t("employee.openParen")}
              </p>
            )}
          </div>
        ))}
      </div>
    )}
  </div>
)}
        </div>
      ))}
    </div>
  );
}