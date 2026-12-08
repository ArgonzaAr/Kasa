import { claro, oscuro, type NombreColor, type Paleta } from "./colores";

const aKebab = (s: string) => s.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`);

function bloque(p: Paleta): string {
  return (Object.keys(p) as NombreColor[]).map((k) => `  --kasa-${aKebab(k)}: ${p[k]};`).join("\n");
}

/**
 * Variables CSS para el portal web. El modo oscuro sigue al sistema y se
 * puede forzar con data-modo="claro" | "oscuro" en <html>.
 */
export function cssVariables(): string {
  return [
    `:root, [data-modo="claro"] {\n${bloque(claro)}\n  color-scheme: light;\n}`,
    `@media (prefers-color-scheme: dark) {\n  :root:not([data-modo="claro"]) {\n${bloque(oscuro)}\n  color-scheme: dark;\n  }\n}`,
    `[data-modo="oscuro"] {\n${bloque(oscuro)}\n  color-scheme: dark;\n}`,
  ].join("\n\n");
}
