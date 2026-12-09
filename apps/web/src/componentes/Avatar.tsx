"use client";
import { useEffect, useState } from "react";
import { coloresIntegrante, textoSobreIntegrante, type ColorIntegrante } from "@kasa/compartido/tokens";
import { urlAvatar } from "@kasa/compartido/datos";
import { supabase } from "@/lib/supabase";

/** Avatar de integrante: foto, o inicial sobre su color (RN-18). */
export function Avatar({ nombre, color, fotoRuta, tamano = 44, fotoLocal }:
  { nombre: string; color: ColorIntegrante | null; fotoRuta?: string | null; tamano?: number; fotoLocal?: string | null }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    if (fotoRuta && !fotoLocal) urlAvatar(supabase(), fotoRuta).then((u) => vivo && setUrl(u));
    return () => {
      vivo = false;
    };
  }, [fotoRuta, fotoLocal]);
  const fuente = fotoLocal ?? (fotoRuta ? url : null);
  return (
    <span role="img" aria-label={nombre ? `Foto de ${nombre}` : "Sin foto"}
      style={{ width: tamano, height: tamano, borderRadius: "50%", flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center",
        overflow: "hidden", background: color ? coloresIntegrante[color].hex : "var(--kasa-secundario)", color: textoSobreIntegrante,
        fontWeight: 700, fontSize: tamano * 0.42 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- enlace firmado de corta vida, no se optimiza */}
      {fuente ? <img src={fuente} alt="" width={tamano} height={tamano} style={{ objectFit: "cover" }} /> : (nombre.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}
