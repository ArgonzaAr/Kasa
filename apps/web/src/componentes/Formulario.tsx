import type { InputHTMLAttributes, ReactNode } from "react";
import { useId } from "react";
import s from "./formulario.module.css";

/** Página con título y subtítulo. Sin título (por ejemplo, mientras carga) no muestra encabezado. */
export function Pagina({ titulo, subtitulo, children }: { titulo?: string; subtitulo?: string; children: ReactNode }) {
  return (
    <main className={s.pagina}>
      <div className={s.tarjeta}>
        {titulo ? (
          <header>
            <h1 className={s.titulo}>{titulo}</h1>
            {subtitulo ? <p className={s.subtitulo}>{subtitulo}</p> : null}
          </header>
        ) : null}
        {children}
      </div>
    </main>
  );
}

interface PropsCampo extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string;
  ayuda?: string;
  error?: string | null;
  /** La etiqueta solo para lectores de pantalla, cuando el campo ya se explica a la vista (SPEC 18). */
  ocultarEtiqueta?: boolean;
}

/** Campo con etiqueta asociada, ayuda y error (componentes base). */
export function Campo({ etiqueta, ayuda, error, className, ocultarEtiqueta, ...resto }: PropsCampo) {
  const id = useId();
  const idDesc = `${id}-desc`;
  return (
    <div className={s.campo}>
      <label htmlFor={id} className={ocultarEtiqueta ? s.etiquetaOculta : s.etiqueta}>{etiqueta}</label>
      <input id={id} className={className ? `${s.entrada} ${className}` : s.entrada} aria-invalid={!!error} aria-describedby={error || ayuda ? idDesc : undefined} {...resto} />
      {error ? <span id={idDesc} className={s.errorCampo} role="alert">{error}</span>
        : ayuda ? <span id={idDesc} className={s.ayuda}>{ayuda}</span> : null}
    </div>
  );
}

export function AvisoError({ mensaje }: { mensaje: string | null }) {
  return mensaje ? <p className={s.aviso} role="alert">{mensaje}</p> : null;
}

export function Exito({ children }: { children: ReactNode }) {
  return <p className={s.exito} role="status">{children}</p>;
}

export function Boton({ cargando, children, secundario, ...resto }:
  { cargando?: boolean; secundario?: boolean; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={secundario ? s.secundario : s.boton} disabled={cargando || resto.disabled} aria-busy={cargando} {...resto}>
      {cargando ? "Un momento…" : children}
    </button>
  );
}

export const estilos = s;
