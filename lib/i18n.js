"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import { translations } from "./translations";

export const IDIOMAS = ["es", "en"];
const IDIOMA_POR_DEFECTO = "es";
const CLAVE_STORAGE = "lang";

const LOCALES = { es: "es-ES", en: "en-US" };

const LanguageContext = createContext(null);

// Busca una clave tipo "home.clockIn" dentro del diccionario.
function buscar(dic, clave) {
  return clave.split(".").reduce((obj, parte) => (obj ? obj[parte] : undefined), dic);
}

// Sustituye las variables {nombre} del texto.
function rellenar(texto, vars) {
  if (!vars) return texto;
  return texto.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
}

function idiomaInicial() {
  try {
    // 1) ?lang=en en la URL (útil para compartir la demo en inglés)
    const desdeUrl = new URLSearchParams(window.location.search).get("lang");
    if (IDIOMAS.includes(desdeUrl)) return desdeUrl;

    // 2) lo que el usuario eligió la última vez
    const guardado = window.localStorage.getItem(CLAVE_STORAGE);
    if (IDIOMAS.includes(guardado)) return guardado;
  } catch {
    // localStorage puede no estar disponible (modo privado, etc.)
  }

  // 3) idioma del navegador
  const nav = (navigator.language || "").toLowerCase();
  return nav.startsWith("es") || nav.startsWith("ca") ? "es" : "en";
}

// Pequeño "store" del idioma fuera de React, leído con useSyncExternalStore.
// En el servidor siempre se usa el idioma por defecto; en el navegador se
// calcula una vez (URL > elección guardada > idioma del navegador).
let idiomaActual = null;
const suscriptores = new Set();

function leerIdioma() {
  if (idiomaActual === null) idiomaActual = idiomaInicial();
  return idiomaActual;
}

function suscribir(callback) {
  suscriptores.add(callback);
  return () => suscriptores.delete(callback);
}

function cambiarIdioma(nuevo) {
  if (!IDIOMAS.includes(nuevo) || nuevo === idiomaActual) return;
  idiomaActual = nuevo;
  try {
    window.localStorage.setItem(CLAVE_STORAGE, nuevo);
  } catch {
    // ignorar
  }
  suscriptores.forEach((cb) => cb());
}

export function LanguageProvider({ children }) {
  const lang = useSyncExternalStore(suscribir, leerIdioma, () => IDIOMA_POR_DEFECTO);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = cambiarIdioma;

  // t("home.clockIn") o t("common.days", { n: 3 }).
  // También acepta un objeto { key, vars } (útil para guardar mensajes en el
  // estado y que cambien de idioma al pulsar el botón).
  const t = useCallback(
    function traducir(clave, vars) {
      if (!clave) return "";
      if (typeof clave === "object") return traducir(clave.key, clave.vars);
      const texto =
        buscar(translations[lang], clave) ??
        buscar(translations[IDIOMA_POR_DEFECTO], clave) ??
        clave;
      return typeof texto === "string" ? rellenar(texto, vars) : clave;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, locale: LOCALES[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useT() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useT() debe usarse dentro de <LanguageProvider>");
  return ctx;
}

// Botón flotante ES / EN, visible en todas las páginas.
export function LanguageToggle() {
  const { lang, setLang } = useT();

  const estiloBoton = (activo) => ({
    padding: "6px 10px",
    border: "none",
    cursor: "pointer",
    fontWeight: activo ? 700 : 400,
    backgroundColor: activo ? "#2563eb" : "white",
    color: activo ? "white" : "#333",
  });

  return (
    <div
      role="group"
      aria-label="Language / Idioma"
      style={{
        position: "fixed",
        bottom: 16,
        right: 16,
        zIndex: 1000,
        display: "flex",
        border: "1px solid #ccc",
        borderRadius: 8,
        overflow: "hidden",
        boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
        fontSize: 13,
      }}
    >
      <button
        onClick={() => setLang("es")}
        style={estiloBoton(lang === "es")}
        aria-pressed={lang === "es"}
        title="Español"
      >
        ES
      </button>
      <button
        onClick={() => setLang("en")}
        style={estiloBoton(lang === "en")}
        aria-pressed={lang === "en"}
        title="English"
      >
        EN
      </button>
    </div>
  );
}
