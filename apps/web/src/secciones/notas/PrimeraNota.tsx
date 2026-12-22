"use client";
import { useEffect, useState } from "react";
import { EstadoVacio, Esqueleto } from "@/componentes/Estados";
import { tomarAviso } from "./datos";
import { useNotasDelMarco } from "./MarcoNotas";
import { VerNota } from "./VerNota";
import n from "./notas.module.css";

/** `/notas`: el aviso al volver de guardar o borrar y, abierta, la primera nota (SPEC 19). */
export function PrimeraNota() {
  const notas = useNotasDelMarco()?.notas;
  const [aviso, setAviso] = useState<string | null>(null);
  // Aviso temporal al volver de guardar o borrar.
  useEffect(() => {
    const t = setTimeout(() => setAviso(tomarAviso()), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

  const primera = notas?.[0];
  return (
    <div className={n.columnaAbierta}>
      <div role="status" aria-live="polite">{aviso ? <p className={n.avisoTemporal}>{aviso}</p> : null}</div>
      {!notas ? <Esqueleto filas={2} etiqueta="Cargando la nota" />
        : primera ? <VerNota key={primera.id} id={primera.id} />
          : (
            <EstadoVacio icono="notas" titulo="Todavía no hay notas"
              texto="Deja un aviso para la familia o algo que solo tú necesites recordar."
              accion={{ texto: "Escribir una nota", href: "/notas/nueva" }} />
          )}
    </div>
  );
}
