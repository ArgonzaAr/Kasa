// Compra como gasto en el portal (SPEC 09): registrar lo tachado de una lista de Compras con el
// formulario lleno, artículos ligados en vivo, alguien que se adelantó, reintentos sin
// duplicar, el gasto con su lista, borrar el gasto y el Menor sin acceso. Contra Supabase local.
// Requisitos y variables: ver comun.mjs. Uso: node apps/web/pruebas/compras.e2e.mjs
import { join } from 'node:path';
import { SALIDA, WEB, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, textoAlerta, correr, sql, esperar, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
const ZONA = 'America/Mexico_City';
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
const idDe = (nombre) => sql(`select id from auth.users where email = '${correoDe(nombre)}'`);
const principal = (p) => p.getByRole('main').filter({ visible: true });
const boton = (p, nombre) => p.getByRole('button', { name: nombre, exact: true }).filter({ visible: true });
const campo = (p, nombre) => p.getByLabel(nombre, { exact: true }).filter({ visible: true });
const casilla = (p, texto) => principal(p).getByRole('checkbox', { name: new RegExp(`^${texto}`) });
const registrar = (p) => principal(p).getByRole('link', { name: 'Registrar como gasto', exact: true });
const enUnGasto = (p) => principal(p).getByRole('link', { name: /^En un gasto/ });
const total = async (p) => (await principal(p).getByText('Total de lo tachado').locator('..').innerText()).replace(/\s+/g, ' ');
const tieneTotal = async (p, monto) => Boolean(await esperar(async () => (await total(p).catch(() => '')).includes(monto), 10000));

async function agregar(p, texto, precio, cantidad) {
  const f = p.getByRole('form', { name: 'Agregar a la lista' }).filter({ visible: true });
  await f.getByLabel('Agregar a la lista').fill(texto);
  if (precio) await f.getByLabel('Precio (opcional)').fill(precio);
  if (cantidad) await f.getByLabel('Cantidad (opcional)').fill(cantidad);
  await f.getByRole('button', { name: 'Agregar' }).click();
  await casilla(p, texto).waitFor();
}
const abrirLista = async (p, id) => {
  await p.goto(`${WEB}/listas/${id}`);
  await principal(p).getByRole('heading', { level: 1, name: 'Súper' }).waitFor();
};

await correr('Portal: compra como gasto', async () => {
  seccion('Lo tachado de Súper');
  const ana = await conFamilia('Ana', 'Familia Compras', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);
  const superId = sql(`select id from public.lista where familia_id = '${familiaId}' and nombre = 'Súper'`);
  const correoLuis = await cuentaConfirmada('Luis');
  const luisId = idDe('Luis');
  const correoSofi = await cuentaConfirmada('Sofia');
  const sofiId = idDe('Sofia');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${luisId}', '${familiaId}', 'miembro'), ('${sofiId}', '${familiaId}', 'menor')`);
  const luis = await entrar(correoLuis, 'casa1234', await contexto(ANCHO));
  await luis.waitForURL('**/inicio');
  await abrirLista(luis, superId);
  ok(await pronto(async () => await registrar(luis).count() === 0), 'Sin nada tachado no aparece Registrar como gasto');
  await agregar(luis, 'Leche', '28', '2');
  await agregar(luis, 'Pan', '45');
  await agregar(luis, 'Jamón');
  await agregar(luis, 'Huevo', '30');
  for (const t of ['Leche', 'Pan', 'Jamón']) await casilla(luis, t).check();
  ok(await tieneTotal(luis, '$101.00'), 'Leche $28 × 2 y Pan $45 tachados suman $101.00 (RF-48)');
  await registrar(luis).waitFor();
  ok(true, 'Con algo tachado aparece Registrar como gasto');
  await abrirLista(ana, superId);

  seccion('El formulario lleno (RF-49)');
  await registrar(luis).click();
  await luis.waitForURL(`**/listas/${superId}/gasto`);
  await campo(luis, 'Monto').waitFor();
  ok(await pronto(async () => await principal(luis).getByText('Se ligarán 3 artículos de Súper: Leche, Pan y Jamón').isVisible()), 'Dice qué artículos se ligarán');
  ok(await pronto(async () => await campo(luis, 'Monto').inputValue() === '101.00'), 'El monto es el total de lo tachado');
  ok(await campo(luis, 'Categoría').evaluate((e) => e.selectedOptions[0]?.text) === 'Comida', 'Con categoría Comida');
  ok(await campo(luis, 'Quién pagó').evaluate((e) => e.selectedOptions[0]?.text) === 'Yo', 'Y pagado por quien lo registra');
  await boton(luis, 'Más opciones').click();
  ok(await pronto(async () => await campo(luis, 'Nota (opcional)').inputValue() === 'Súper' && await campo(luis, 'Fecha').inputValue() === hoy), 'Con la fecha de hoy y la lista como nota');
  await campo(luis, 'Monto').fill('105.50');
  await boton(luis, 'Guardar gasto').click();
  await luis.waitForURL(`**/listas/${superId}`);
  await principal(luis).getByText('Compra registrada como gasto').waitFor();
  ok(await pronto(async () => await principal(luis).getByRole('link', { name: 'Ver gasto' }).isVisible()), 'Regresa a la lista con el aviso y Ver gasto');
  const gastoLuis = sql(`select id from public.gasto where familia_id = '${familiaId}' and creado_por = '${luisId}'`);
  ok(sql(`select monto_centavos || '|' || pago_usuario_id || '|' || fecha from public.gasto where id = '${gastoLuis}'`) === `10550|${luisId}|${hoy}`,
    'El gasto queda con el monto que se escribió, pagado por Luis y con fecha de hoy');
  ok(sql(`select string_agg(texto, ',' order by texto) from public.articulo_lista where gasto_id = '${gastoLuis}'`) === 'Jamón,Leche,Pan',
    'Quedan ligados los tachados, también Jamón, que no tiene precio');
  ok(await tieneTotal(luis, '$0.00') && await registrar(luis).count() === 0, 'El total vuelve a $0.00 y ya no hay nada que registrar');
  ok(await pronto(async () => await enUnGasto(luis).count() === 3 && await casilla(luis, 'Leche').isDisabled()), 'Los ligados dicen "En un gasto" y no se desmarcan');
  ok(Boolean(await esperar(async () => await enUnGasto(ana).count() === 3, 10000)), 'Ana, con la lista abierta, los ve ligados sin recargar');
  await luis.screenshot({ path: join(SALIDA, 'compras-registrada.png'), fullPage: true });

  seccion('Alguien se adelantó');
  await casilla(ana, 'Huevo').check();
  await esperar(async () => sql(`select hecho from public.articulo_lista where lista_id = '${superId}' and texto = 'Huevo'`) === 't', 10000);
  await abrirLista(luis, superId);
  await registrar(luis).click();
  await campo(luis, 'Monto').waitFor();
  await registrar(ana).click();
  await campo(ana, 'Monto').waitFor();
  // La primera respuesta de Ana se pierde, aunque la compra sí se guarda: volver a tocar Guardar no la duplica.
  let llamadas = 0;
  await ana.route('**/rest/v1/rpc/registrar_compra', async (r) => {
    llamadas += 1;
    if (llamadas > 1) return r.continue();
    await r.fetch();
    return r.abort();
  });
  await boton(ana, 'Guardar gasto').click();
  await textoAlerta(ana);
  await boton(ana, 'Guardar gasto').click();
  await ana.waitForURL(`**/listas/${superId}`);
  await ana.unroute('**/rest/v1/rpc/registrar_compra');
  ok(sql(`select count(*) from public.gasto where familia_id = '${familiaId}' and creado_por = '${anaId}'`) === '1',
    'Aunque se perdió la primera respuesta, la compra de Ana quedó una sola vez');
  await boton(luis, 'Guardar gasto').click();
  ok(await pronto(async () => /Alguien ya registró parte de esta compra/.test(await textoAlerta(luis))), 'A Luis, que llegó después, se le avisa');
  ok(sql(`select count(*) from public.gasto where familia_id = '${familiaId}'`) === '2', 'Y no se crea otro gasto');
  ok(await pronto(async () => await campo(luis, 'Monto').inputValue() === '30.00'), 'Lo escrito se queda');

  seccion('El gasto y su lista');
  await luis.goto(`${WEB}/finanzas/${gastoLuis}`);
  const deLaLista = principal(luis).getByRole('link', { name: 'De la lista Súper: 3 artículos' });
  await deLaLista.waitFor();
  ok(true, 'El gasto dice de qué lista salió, con enlace');
  let mensaje = '';
  luis.once('dialog', (d) => { mensaje = d.message(); });
  await boton(luis, 'Borrar').click();
  await luis.waitForURL('**/finanzas');
  ok(/Sus 3 artículos de Súper vuelven a contar en la lista/.test(mensaje), `Borrar avisa que los artículos vuelven a contar: ${mensaje}`);
  await abrirLista(luis, superId);
  ok(await tieneTotal(luis, '$101.00') && await enUnGasto(luis).count() === 1, 'Al borrar el gasto, Leche y Pan vuelven a sumar; Huevo sigue en el de Ana');
  await registrar(luis).waitFor();
  ok(true, 'Y se pueden registrar de nuevo');

  seccion('Menor');
  const sofi = await entrar(correoSofi, 'casa1234', await contexto(ANCHO));
  await sofi.waitForURL('**/inicio');
  await abrirLista(sofi, superId);
  ok(await pronto(async () => await casilla(sofi, 'Leche').isChecked() && await registrar(sofi).count() === 0), 'Sofía ve lo tachado pero no el botón');
  await sofi.goto(`${WEB}/listas/${superId}/gasto`);
  ok(Boolean(await esperar(async () => await principal(sofi).getByText('Solo un adulto registra como gasto una lista de Compras de la familia.').count() === 1, 10000)),
    'Si abre la dirección, se le explica que solo un adulto la registra');

  seccion('Tamaños');
  const chicos = [];
  for (const l of await principal(luis).locator('a, button').all()) {
    // Lo que está dentro de "Cambiar o borrar la lista", cerrado, no se ve ni se toca.
    if (!(await l.isVisible())) continue;
    const c = await l.boundingBox();
    if (c && (c.width < 44 || c.height < 44)) chicos.push(`${await l.evaluate((e) => e.outerHTML.slice(0, 160))} ${c.width}×${c.height}`);
  }
  ok(chicos.length === 0, 'Todo lo tocable de la lista mide al menos 44 × 44' + (chicos.length ? ': ' + chicos.join(', ') : ''));
  await luis.setViewportSize({ width: 375, height: 800 });
  ok(await luis.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'En un teléfono angosto nada se sale de la pantalla');
  await luis.screenshot({ path: join(SALIDA, 'compras-angosta.png'), fullPage: true });
});
