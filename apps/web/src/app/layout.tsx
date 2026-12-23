import type { Metadata } from "next";
import { cssVariables } from "@kasa/compartido/tokens";
import "@fontsource/familjen-grotesk/400.css";
import "@fontsource/familjen-grotesk/600.css";
import "@fontsource/familjen-grotesk/700.css";
import "./globals.css";
import { ProveedorCuenta } from "@/lib/cuenta";

export const metadata: Metadata = {
  title: "Kasa",
  description: "Lo de la casa, entre todos: la agenda, las listas, las notas y el dinero.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-MX">
      <head>
        {/* Tokens de diseño claro y oscuro desde @kasa/compartido. */}
        <style dangerouslySetInnerHTML={{ __html: cssVariables() }} />
      </head>
      <body>
        <ProveedorCuenta>{children}</ProveedorCuenta>
      </body>
    </html>
  );
}
