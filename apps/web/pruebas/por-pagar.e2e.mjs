// Cuentas por pagar en el portal (SPEC 11): crearla desde el +, vencidas en rojo y con la
// palabra, el bloque de Inicio, avisos a los adultos, pagar desde una cuenta (gasto, retiro y
// la siguiente), reintentos sin duplicar, deshacer y el Menor sin acceso. Contra Supabase local.
// Requisitos y variables: ver comun.mjs. Uso: node apps/web/pruebas/por-pagar.e2e.mjs
import { join } from 'node:path';
import { botonAgregar, SALIDA, WEB, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, irA, textoAlerta, correr, sql, esperar, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
const ZONA = 'America/Mexico_City';
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
const masDias = (n) => new Date(Date.parse(`${hoy}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const idDe = (nombre) => sql(`select id from auth.users where email = '${correoDe(nombre)}'`);
const principal = (p) => p.getByRole('main').filter({ visible: true });
const boton = (p, nombre) => p.getByRole('button', { name: nombre, exact: true }).filter({ visible: true });
const campo = (p, nombre) => p.getByLabel(nombre, { exact: true }).filter({ visible: true });
const ve = async (p, texto, ms = 10000) => Boolean(await esperar(async () => await principal(p).getByText(texto).count() > 0, ms));

async function nueva(p, nombre, monto, fecha, opciones = {}) {
  await campo(p, 'Nombre').fill(nombre);
  await campo(p, 'Monto').fill(monto);
  await campo(p, 'Fecha límite').fill(fecha);
  if (opciones.repetir || opciones.avisar) {
    await boton(p, 'Más opciones').click();
    if (opciones.repetir) await campo(p, 'Repetir').selectOption({ label: opciones.repetir });
    if (opciones.avisar) await campo(p, 'Avisar').selectOption({ label: opciones.avisar });
  }
  await boton(p, 'Guardar').click();
  await p.waitForURL('**/finanzas/por-pagar');
}

await correr('Portal: cuentas por pagar', async () => {
  seccion('Crear desde el + (RF-30)');
  const ana = await conFamilia('Ana', 'Familia Por Pagar', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);
  const correoLuis = await cuentaConfirmada('Luis');
  const luisId = idDe('Luis');
  const correoSofi = await cuentaConfirmada('Sofia');
  const sofiId = idDe('Sofia');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${luisId}', '${familiaId}', 'miembro'), ('${sofiId}', '${familiaId}', 'menor')`);
  const nomina = sql(`insert into public.cuenta_compartida (familia_id, nombre, ultimos4, saldo_inicial_centavos) values ('${familiaId}', 'Nómina', '1234', 1000000) returning id`).split('\n')[0];
  await botonAgregar(ana).click();
  await ana.getByRole('dialog', { name: 'Agregar' }).getByRole('link', { name: /^Por pagar/ }).click();
  await ana.waitForURL('**/finanzas/por-pagar/nueva');
  await nueva(ana, 'Luz', '620', masDias(2), { repetir: 'Cada mes', avisar: '3 días antes' });
  await principal(ana).getByText('Cuenta por pagar guardada').waitFor();
  ok(await ve(ana, /Cada mes/), 'La Luz aparece en Por pagar, con "Cada mes"');
  await ana.goto(WEB + '/finanzas/por-pagar/nueva');
  await nueva(ana, 'Gas', '50', masDias(-1));
  const vencidas = principal(ana).getByRole('region', { name: 'Vencidas' });
  await vencidas.waitFor();
  ok(await pronto(async () => /Gas[\s\S]*Vencida\. Venció ayer/.test(await vencidas.innerText())), 'Una con fecha pasada va en Vencidas, con la palabra y no solo en rojo (RF-33)');
  const filas = (await principal(ana).getByRole('region', { name: 'Pendientes' }).getByRole('link').allInnerTexts()).map((x) => x.split('\n')[0]);
  ok(filas[0] === 'Luz', `Las pendientes van por fecha: ${filas.join(', ')}`);

  seccion('Inicio (RF-11)');
  await irA(ana, 'Inicio');
  const bloque = principal(ana).getByRole('region', { name: 'Por pagar' });
  await bloque.waitFor();
  ok(await pronto(async () => /Gas[\s\S]*Vencida[\s\S]*\$50\.00[\s\S]*Luz[\s\S]*\$620\.00/.test(await bloque.innerText())), 'Inicio muestra lo vencido y lo que vence en 7 días');
  ok(await pronto(async () => await bloque.getByRole('link', { name: 'Ver las finanzas de la casa' }).isVisible()), 'La tarjeta azul tiene Ver las finanzas de la casa (SPEC 16)');

  seccion('Avisos (RF-44)');
  sql('select privado.avisar_pagos()');
  ok(sql(`select count(*) from public.aviso where tipo = 'pago' and cuerpo = 'Luz vence en 2 días: $620.00' and usuario_id in ('${anaId}', '${luisId}')`) === '2'
    && sql(`select count(*) from public.aviso where usuario_id = '${sofiId}' and tipo = 'pago'`) === '0', 'El aviso llega a Ana y Luis, no a Sofía');
  ok(sql(`select count(*) from public.aviso where tipo = 'pago' and cuerpo like 'Gas%'`) === '0', 'La que ya se creó vencida no avisa que venció');
  await ana.goto(WEB + '/perfil/avisos');
  ok(Boolean(await esperar(async () => await ana.getByRole('switch', { name: /Pagos por vencer/ }).filter({ visible: true }).count() === 1, 10000)),
    'Perfil → Avisos tiene el interruptor Pagos por vencer');

  seccion('Pagar desde una cuenta (RF-31, RN-11 a RN-13)');
  const luz = sql(`select id from public.cuenta_por_pagar where familia_id = '${familiaId}' and nombre = 'Luz'`);
  const luis = await entrar(correoLuis, 'casa1234', await contexto(ANCHO));
  await luis.waitForURL('**/inicio');
  await luis.goto(`${WEB}/finanzas/por-pagar/${luz}`);
  await principal(luis).getByRole('link', { name: 'Marcar como pagada' }).click();
  await campo(luis, 'Monto').waitFor();
  ok(await pronto(async () => await campo(luis, 'Monto').inputValue() === '620.00' && await campo(luis, 'Registrar el gasto').isChecked()), 'Viene con el monto de la cuenta y Registrar el gasto activado (RN-12)');
  await campo(luis, 'Monto').fill('640');
  await campo(luis, 'Desde qué cuenta').selectOption({ label: 'Nómina •••• 1234' });
  await boton(luis, 'Marcar como pagada').click();
  await luis.waitForURL(`**/finanzas/por-pagar/${luz}`);
  await principal(luis).getByText('Pagada; se registró el gasto').waitFor();
  const gasto = sql(`select gasto_id from public.cuenta_por_pagar where id = '${luz}'`);
  ok(sql(`select monto_centavos || '|' || pago_usuario_id || '|' || cuenta_compartida_id from public.gasto where id = '${gasto}'`) === `64000|${luisId}|${nomina}`,
    'Se registra el gasto de $640 pagado por Luis desde Nómina');
  ok(sql(`select count(*) from public.movimiento where gasto_id = '${gasto}'`) === '1', 'Con su retiro en Nómina (RN-13)');
  ok(sql(`select count(*) from public.cuenta_por_pagar where familia_id = '${familiaId}' and nombre = 'Luz' and estado <> 'pagada' and monto_centavos = 62000`) === '1',
    'Y aparece la del mes siguiente, con el monto original (RN-11)');
  // El enlace puede llegar un momento después del texto "Pagada".
  ok(Boolean(await esperar(() => principal(luis).getByRole('link', { name: 'Ver gasto' }).isVisible(), 5000)), 'La pagada tiene Ver gasto');

  seccion('Reintentar no duplica');
  const gas = sql(`select id from public.cuenta_por_pagar where familia_id = '${familiaId}' and nombre = 'Gas'`);
  await ana.goto(`${WEB}/finanzas/por-pagar/${gas}/pagar`);
  await campo(ana, 'Monto').waitFor();
  let llamadas = 0;
  await ana.route('**/rest/v1/rpc/pagar_cuenta', async (r) => {
    llamadas += 1;
    if (llamadas > 1) return r.continue();
    await r.fetch();
    return r.abort();
  });
  await boton(ana, 'Marcar como pagada').click();
  await textoAlerta(ana);
  await boton(ana, 'Marcar como pagada').click();
  await ana.waitForURL(`**/finanzas/por-pagar/${gas}`);
  await ana.unroute('**/rest/v1/rpc/pagar_cuenta');
  ok(sql(`select count(*) from public.gasto where familia_id = '${familiaId}' and nota = 'Gas'`) === '1', 'Aunque se perdió la primera respuesta, el gasto del Gas quedó una sola vez');

  seccion('Deshacer');
  await luis.reload();
  await boton(luis, 'Deshacer pago').click();
  await principal(luis).getByText('Pago deshecho').waitFor();
  ok(sql(`select count(*) from public.gasto where id = '${gasto}'`) === '0' && sql(`select count(*) from public.movimiento where gasto_id is not null and cuenta_id = '${nomina}'`) === '0',
    'Deshacer quita el gasto y su retiro');
  ok(sql(`select count(*) from public.cuenta_por_pagar where familia_id = '${familiaId}' and nombre = 'Luz'`) === '1', 'Y la siguiente, que nadie tocó');

  seccion('Menor');
  const sofi = await entrar(correoSofi, 'casa1234', await contexto(ANCHO));
  await sofi.waitForURL('**/inicio');
  await principal(sofi).getByRole('region', { name: 'Notas' }).waitFor();
  ok(await pronto(async () => await principal(sofi).getByRole('region', { name: 'Por pagar' }).count() === 0), 'Sofía no ve el bloque en Inicio');
  await botonAgregar(sofi).click();
  const dialogo = sofi.getByRole('dialog', { name: 'Agregar' });
  await dialogo.waitFor();
  ok(await pronto(async () => await dialogo.getByRole('link', { name: /^Por pagar/ }).count() === 0), 'Ni la acción Por pagar en el +');
  await sofi.keyboard.press('Escape');
  await sofi.goto(WEB + '/finanzas/por-pagar');
  await sofi.waitForURL('**/finanzas');
  ok(true, 'Si abre Por pagar, regresa a Finanzas');

  seccion('Tamaños');
  await ana.goto(WEB + '/finanzas/por-pagar');
  await principal(ana).getByRole('region', { name: 'Pendientes' }).waitFor();
  const chicos = [];
  for (const l of await principal(ana).locator('a, button').all()) {
    if (!(await l.isVisible())) continue;
    const c = await l.boundingBox();
    if (c && (c.width < 44 || c.height < 44)) chicos.push(`${await l.evaluate((e) => e.outerHTML.slice(0, 120))} ${c.width}×${c.height}`);
  }
  ok(chicos.length === 0, 'Todo lo tocable de Por pagar mide al menos 44 × 44' + (chicos.length ? ': ' + chicos.join(', ') : ''));
  await ana.setViewportSize({ width: 375, height: 800 });
  ok(await ana.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'En un teléfono angosto nada se sale de la pantalla');
  await ana.screenshot({ path: join(SALIDA, 'por-pagar-angosta.png'), fullPage: true });
});
