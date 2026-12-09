import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { paletas, type Modo, type Paleta } from "@kasa/compartido/tokens";

/** Preferencia de modo: sigue al sistema o se fuerza desde Perfil. */
export type PreferenciaModo = "sistema" | Modo;

interface ValorTema {
  modo: Modo;
  colores: Paleta;
  preferencia: PreferenciaModo;
  cambiarPreferencia: (p: PreferenciaModo) => void;
}

const ContextoTema = createContext<ValorTema | null>(null);

export function ProveedorTema({ children }: { children: ReactNode }) {
  const sistema = useColorScheme();
  const [preferencia, cambiarPreferencia] = useState<PreferenciaModo>("sistema");
  const modo: Modo = preferencia === "sistema" ? (sistema === "dark" ? "oscuro" : "claro") : preferencia;
  const valor = useMemo(
    () => ({ modo, colores: paletas[modo], preferencia, cambiarPreferencia }),
    [modo, preferencia],
  );
  return <ContextoTema.Provider value={valor}>{children}</ContextoTema.Provider>;
}

export function useTema(): ValorTema {
  const v = useContext(ContextoTema);
  if (!v) throw new Error("useTema debe usarse dentro de ProveedorTema");
  return v;
}

/** Nombres de la fuente cargada con expo-font, por peso. */
export const familia = {
  normal: "FamiljenGrotesk_400Regular",
  medio: "FamiljenGrotesk_500Medium",
  seminegrita: "FamiljenGrotesk_600SemiBold",
  negrita: "FamiljenGrotesk_700Bold",
} as const;
