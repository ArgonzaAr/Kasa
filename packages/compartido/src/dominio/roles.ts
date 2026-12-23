/** Roles por familia (ADR-002). Valores iguales al enum `rol` de la base. */
export const ROLES = ["administrador", "miembro", "menor"] as const;
export type Rol = (typeof ROLES)[number];

export const nombreRol: Record<Rol, string> = {
  administrador: "Administrador",
  miembro: "Miembro",
  menor: "Menor",
};

export const esAdulto = (rol: Rol | null | undefined): boolean => rol === "administrador" || rol === "miembro";
export const esAdmin = (rol: Rol | null | undefined): boolean => rol === "administrador";

/**
 * Qué muestra la interfaz según el rol (matriz de permisos de la Fase 0).
 * Solo sirve para ocultar; la barrera real son las políticas RLS.
 */
export function permisos(rol: Rol | null | undefined) {
  const adulto = esAdulto(rol);
  return {
    administrarFamilia: esAdmin(rol),
    invitar: esAdmin(rol),
    cambiarRoles: esAdmin(rol),
    crearMenor: esAdmin(rol),
    finanzasFamiliares: adulto,
    cuentasPorPagar: adulto,
    cuentasCompartidas: adulto,
    registrarCompraComoGasto: adulto,
    editarNotasYEventosAjenos: adulto,
  } as const;
}

/** Las invitaciones solo ofrecen Miembro o Administrador (supuesto T7). */
export const ROLES_INVITABLES = ["miembro", "administrador"] as const satisfies readonly Rol[];

/** "Se unió el 4 de diciembre", con el año si no es el actual (SPEC 21). */
export function textoSeUnio(desde: Date, hoy: Date = new Date()): string {
  const fecha = desde.toLocaleDateString("es-MX", { day: "numeric", month: "long", ...(desde.getFullYear() !== hoy.getFullYear() ? { year: "numeric" } : {}) });
  return `Se unió el ${fecha}`;
}

/** "4 integrantes, roles e invitaciones" o, sin poder invitar, "4 integrantes y sus roles" (SPEC 21). */
export function textoMiFamilia(integrantes: number, rol: Rol | null | undefined): string {
  const cuantos = integrantes === 1 ? "1 integrante" : `${integrantes} integrantes`;
  return permisos(rol).invitar ? `${cuantos}, roles e invitaciones` : `${cuantos} y sus roles`;
}
