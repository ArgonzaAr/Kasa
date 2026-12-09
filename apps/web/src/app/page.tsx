import Link from "next/link";
import styles from "./page.module.css";

/** Portada del portal. */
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
        <p className={styles.lema}>La casa en orden, entre todos.</p>
        <Link href="/crear-cuenta" className={styles.principal}>Crear cuenta</Link>
        <Link href="/entrar" className={styles.secundario}>Ya tengo cuenta</Link>
      </div>
    </main>
  );
}
