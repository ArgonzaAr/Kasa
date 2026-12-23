import Link from "next/link";
import styles from "./page.module.css";

/** Portada del portal (SPEC 21, prototipo): el logotipo, el lema y Crear mi familia (que empieza por crear la cuenta) o Ya tengo cuenta. */
export default function Portada() {
  return (
    <main className={styles.portada}>
      <div className={styles.centro}>
        <div className={styles.logo} role="img" aria-label="Kasa">
          <svg width="166" height="38" viewBox="0 0 166 38" aria-hidden="true">
            <path d="M 8 33 L 83 5 L 158 33" stroke="currentColor" strokeWidth="8" strokeLinecap="round"
              strokeLinejoin="round" fill="none" />
          </svg>
          <span className={styles.palabra} aria-hidden="true">Kasa</span>
        </div>
        <p className={styles.lema}>Lo de la casa, entre todos: la agenda, las listas, las notas y el dinero.</p>
        <Link href="/crear-cuenta" className={styles.principal}>Crear mi familia</Link>
        <Link href="/entrar" className={styles.secundario}>Ya tengo cuenta</Link>
      </div>
    </main>
  );
}
