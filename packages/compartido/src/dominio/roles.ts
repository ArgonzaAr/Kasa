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
