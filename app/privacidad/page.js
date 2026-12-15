"use client";

import { useT } from "../../lib/i18n";

const h1Style = { fontSize: "28px", marginBottom: "20px" };
const h2Style = { fontSize: "20px", marginTop: "25px", marginBottom: "10px" };
const pStyle = { marginBottom: "10px", lineHeight: 1.5 };
const ulStyle = { marginBottom: "10px", paddingLeft: "20px", lineHeight: 1.6 };

export default function Privacidad() {
  const { t } = useT();

  return (
    <div style={{ padding: 20, maxWidth: 800, margin: "0 auto" }}>
      <h1 style={h1Style}>{t("privacy.title")}</h1>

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
        <strong>{t("privacy.warningTitle")}</strong> {t("privacy.warning")}
      </p>

      <h2 style={h2Style}>{t("privacy.dataTitle")}</h2>
      <ul style={ulStyle}>
        <li>{t("privacy.data1")}</li>
        <li>{t("privacy.data2")}</li>
        <li>{t("privacy.data3")}</li>
      </ul>

      <h2 style={h2Style}>{t("privacy.purposeTitle")}</h2>
      <p style={pStyle}>{t("privacy.purpose")}</p>

      <h2 style={h2Style}>{t("privacy.accessTitle")}</h2>
      <p style={pStyle}>{t("privacy.access")}</p>

      <h2 style={h2Style}>{t("privacy.retentionTitle")}</h2>
      <p style={pStyle}>{t("privacy.retention")}</p>

      <h2 style={h2Style}>{t("privacy.rightsTitle")}</h2>
      <p style={pStyle}>{t("privacy.rights")}</p>
    </div>
  );
}
