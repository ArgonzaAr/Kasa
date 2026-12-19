/** Id de un registro nuevo (evento, gasto), puesto por la app para que reintentar el guardado no lo duplique (SPEC 06). */
export function nuevoId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  // Hermes (React Native) no siempre trae crypto: UUID v4 con Math.random, suficiente para un id.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (x) => {
    const r = Math.floor(Math.random() * 16);
    return (x === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}
