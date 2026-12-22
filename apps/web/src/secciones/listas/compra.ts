// Aviso temporal que la lista muestra al volver de registrar su compra como gasto (SPEC 09),
// con el gasto para el enlace Ver gasto.
let pendiente: string | null = null;
export const dejarCompraRegistrada = (gastoId: string) => {
  pendiente = gastoId;
};
export const tomarCompraRegistrada = () => {
  const g = pendiente;
  pendiente = null;
  return g;
};
