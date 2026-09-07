const h1Style = { fontSize: "28px", marginBottom: "20px" };
const h2Style = { fontSize: "20px", marginTop: "25px", marginBottom: "10px" };
const pStyle = { marginBottom: "10px", lineHeight: 1.5 };
const ulStyle = { marginBottom: "10px", paddingLeft: "20px", lineHeight: 1.6 };

export default function Privacidad() {
  return (
    <div style={{ padding: 20, maxWidth: 800, margin: "0 auto" }}>
      <h1 style={h1Style}>Aviso de privacidad y protección de datos</h1>

      <p
        style={{
          background: "#fff3cd",
          border: "1px solid #ffe69c",
          borderRadius: 8,
          padding: 12,
          marginBottom: 20,
          lineHeight: 1.5,
        }}
      >
        <strong>⚠️ Plantilla, no un texto legal validado.</strong> Este texto describe,
        a nivel informativo, qué datos trata esta aplicación y con qué finalidad.
        Antes de usarlo con empleados reales, debe ser revisado y adaptado por un
        asesor legal / delegado de protección de datos, que confirme que cumple el
        RGPD y la LOPDGDD para tu empresa concreta (base legal exacta, plazos de
        conservación, procedimiento para ejercer derechos, etc.).
      </p>

      <h2 style={h2Style}>¿Qué datos se tratan?</h2>
      <ul style={ulStyle}>
        <li>Datos identificativos: nombre, apellidos, email, ID de empleado, departamento.</li>
        <li>Registro horario: fecha y hora de entrada y salida de cada jornada.</li>
        <li>
          Historial de modificaciones sobre ese registro horario (quién lo editó,
          cuándo, y los valores anteriores), conservado para cumplir con la
          obligación legal de llevar un registro de jornada fiable e inalterable
          (Real Decreto-ley 8/2019).
        </li>
      </ul>

      <h2 style={h2Style}>¿Con qué finalidad?</h2>
      <p style={pStyle}>
        Cumplir con la obligación legal de registro de la jornada laboral, y
        permitir a la empresa gestionar la relación laboral (control horario,
        cálculo de horas trabajadas).
      </p>

      <h2 style={h2Style}>¿Quién puede acceder?</h2>
      <p style={pStyle}>
        Cada empleado puede ver únicamente su propio registro. El personal con
        rol de administrador puede ver y, cuando sea necesario, corregir los
        registros de toda la plantilla — cualquier corrección queda registrada
        de forma permanente junto con la identidad de quién la hizo.
      </p>

      <h2 style={h2Style}>¿Cuánto tiempo se conservan los datos?</h2>
      <p style={pStyle}>
        El registro de jornada debe conservarse un mínimo de 4 años, tal y como
        exige la normativa laboral española.
      </p>

      <h2 style={h2Style}>Tus derechos</h2>
      <p style={pStyle}>
        Puedes solicitar acceso, rectificación, supresión (cuando proceda) u
        oposición sobre tus datos contactando con [nombre de la empresa / email
        de contacto — completar].
      </p>
    </div>
  );
}
