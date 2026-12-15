import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { LanguageProvider, LanguageToggle } from "../lib/i18n";
import { DemoBanner } from "../lib/demo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Control Horario · Time Tracker",
  description:
    "Employee time tracking, time-off requests and reports (Spanish / English)",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <LanguageProvider>
          <DemoBanner />
          {children}
          <LanguageToggle />
        </LanguageProvider>
      </body>
    </html>
  );
}
