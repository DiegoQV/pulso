import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/plus-jakarta-sans/index.css";
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "./style.css";
import "./signal.css";
import "./modules.css";
import "./reception.css";
export const metadata = {
  manifest: "/manifest.webmanifest",
  title: "PULSO · Gestión de taller",
  description: "Centro de operaciones para servicio técnico",
  icons: { icon: "/mark.svg" },
};
export const viewport = { themeColor: "#0b1323" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE">
      <body>{children}</body>
    </html>
  );
}
