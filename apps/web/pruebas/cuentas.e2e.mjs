// Cuentas compartidas en el portal (SPEC 10): registrar cuentas con solo 4 dígitos, depósitos,
// retiros y transferencias, el saldo (RN-13), pagar un gasto desde una cuenta, reintentos sin
// duplicar, las metas (SPEC 23) y el Menor sin acceso. Contra Supabase local.
// Requisitos y variables: ver comun.mjs. Uso: node apps/web/pruebas/cuentas.e2e.mjs
import { join } from 'node:path';
import { SALIDA, WEB, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, irA, textoAlerta, correr, sql, esperar, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
const idDe = (nombre) => sql(`select id from auth.users where email = '${correoDe(nombre)}'`);
const principal = (p) => p.getByRole('main').filter({ visible: true });
const boton = (p, nombre) => p.getByRole('button', { name: nombre, exact: true }).filter({ visible: true });
const enlace = (p, nombre) => principal(p).getByRole('link', { name: nombre, exact: true });
const campo = (p, nombre) => p.getByLabel(nombre, { exact: true }).filter({ visible: true });
const saldo = async (p, monto) => Boolean(await esperar(async () =>
  (await principal(p).getByRole('region', { name: 'Saldo actual' }).innerText().catch(() => '')).includes(monto), 10000));

async function movimiento(p, tipo, monto, destino) {
  await enlace(p, tipo).click();
  await campo(p, 'Monto').waitFor();
  await campo(p, 'Monto').fill(monto);
  if (destino) await campo(p, 'A qué cuenta').selectOption({ label: destino });
  await boton(p, 'Guardar').click();
  await p.waitForURL(/\/finanzas\/cuentas\/[0-9a-f-]+$/);
}

await correr('Portal: cuentas compartidas', async () => {
  seccion('Registrar cuentas (RF-34)');
  const ana = await conFamilia('Ana', 'Familia Cuentas', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);
  const correoSofi = await cuentaConfirmada('Sofia');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${idDe('Sofia')}', '${familiaId}', 'menor')`);
  await irA(ana, 'Finanzas');
  await enlace(ana, 'Agregar una cuenta compartida').waitFor();
  ok(await pronto(async () => await principal(ana).getByRole('region', { name: 'Cuentas' }).count() === 0), 'Sin cuentas no hay tarjeta, solo un enlace discreto');
  await enlace(ana, 'Agregar una cuenta compartida').click();
  await campo(ana, 'Nombre').fill('Nómina');
  await campo(ana, 'Banco (opcional)').fill('Banorte');
  await campo(ana, 'Últimos 4 dígitos (opcional)').pressSequentially('1234567890');
  ok(await pronto(async () => await campo(ana, 'Últimos 4 dígitos (opcional)').inputValue() === '1234'), 'El campo de dígitos no acepta más de 4');
  await campo(ana, 'Saldo inicial').fill('10000');
  await boton(ana, 'Guardar cuenta').click();
  await ana.waitForURL('**/finanzas/cuentas');
  await principal(ana).getByText('Cuenta guardada').waitFor();
  ok(await pronto(async () => await principal(ana).getByText('Nómina •••• 1234').isVisible() && await principal(ana).getByText('$10,000.00').first().isVisible()),
    'La lista dice "Nómina •••• 1234" y su saldo');
  ok(sql(`select ultimos4 from public.cuenta_compartida where familia_id = '${familiaId}'`) === '1234', 'En la base solo hay 4 dígitos');
  await ana.goto(WEB + '/finanzas/cuentas/nueva');
  await campo(ana, 'Nombre').fill('Ahorro');
  await boton(ana, 'Guardar cuenta').click();
  await ana.waitForURL('**/finanzas/cuentas');
  const nomina = sql(`select id from public.cuenta_compartida where familia_id = '${familiaId}' and nombre = 'Nómina'`);
  const ahorro = sql(`select id from public.cuenta_compartida where familia_id = '${familiaId}' and nombre = 'Ahorro'`);

  seccion('Movimientos y saldo (RF-35, RF-36)');
  await ana.goto(`${WEB}/finanzas/cuentas/${nomina}`);
  ok(await saldo(ana, '$10,000.00'), 'Sin movimientos, el saldo es el inicial');
  await movimiento(ana, 'Depósito', '2000');
  await movimiento(ana, 'Retiro', '500');
  ok(await saldo(ana, '$11,500.00'), 'Un depósito de $2,000 y un retiro de $500 dejan $11,500.00 (RN-13)');
  ok(await pronto(async () => await principal(ana).getByText('Retiro de $500.00').isVisible()), 'El signo de cada movimiento se dice con palabras');
  await movimiento(ana, 'Transferir', '1000', 'Ahorro');
  ok(await saldo(ana, '$10,500.00'), 'Transferir $1,000 a Ahorro baja Nómina');
  await ana.goto(`${WEB}/finanzas/cuentas/${ahorro}`);
  ok(await saldo(ana, '$1,000.00'), 'Y sube Ahorro en la misma cantidad');
  await boton(ana, 'Borrar. Transferencia recibida de $1,000.00').click();
  ok(await saldo(ana, '$0.00'), 'Borrar la transferencia desde Ahorro la quita');
  ok(sql(`select count(*) from public.movimiento where cuenta_id = '${nomina}' and transferencia_id is not null`) === '0', 'Y también de Nómina');

  seccion('Reintentar no duplica');
  await ana.goto(`${WEB}/finanzas/cuentas/${nomina}`);
  await enlace(ana, 'Transferir').click();
  await campo(ana, 'Monto').fill('300');
  await campo(ana, 'A qué cuenta').selectOption({ label: 'Ahorro' });
  let llamadas = 0;
  await ana.route('**/rest/v1/rpc/transferir', async (r) => {
    llamadas += 1;
    if (llamadas > 1) return r.continue();
    await r.fetch();
    return r.abort();
  });
  await boton(ana, 'Guardar').click();
  await textoAlerta(ana);
  await boton(ana, 'Guardar').click();
  await ana.waitForURL(`**/finanzas/cuentas/${nomina}`);
  await ana.unroute('**/rest/v1/rpc/transferir');
  ok(sql(`select count(*) from public.movimiento where transferencia_id is not null and monto_centavos = 30000`) === '2',
    'Aunque se perdió la primera respuesta, la transferencia quedó una sola vez');
  ok(await saldo(ana, '$11,200.00'), 'Y el saldo baja solo $300');

  seccion('Pagar un gasto desde una cuenta (RN-13)');
  await ana.goto(WEB + '/finanzas/nuevo');
  await campo(ana, 'Monto').fill('620');
  await boton(ana, 'Más opciones').click();
  await campo(ana, 'Desde qué cuenta').selectOption({ label: 'Nómina •••• 1234' });
  await boton(ana, 'Guardar gasto').click();
  await ana.waitForURL('**/finanzas');
  const gasto = sql(`select id from public.gasto where familia_id = '${familiaId}'`);
  const tarjeta = principal(ana).getByRole('region', { name: 'Cuentas' });
  await tarjeta.waitFor();
  ok(await pronto(async () => /Nómina •••• 1234: \$10,580\.00/.test(await tarjeta.innerText())), 'Finanzas muestra la tarjeta Cuentas con el saldo ya descontado');
  await ana.goto(`${WEB}/finanzas/cuentas/${nomina}`);
  ok(await saldo(ana, '$10,580.00'), 'El gasto de $620 baja el saldo de Nómina');
  ok(await pronto(async () => await principal(ana).getByRole('link', { name: 'Ver el gasto. Gasto de $620.00' }).isVisible()
    && await boton(ana, 'Borrar. Gasto de $620.00').count() === 0), 'En el historial dice "Gasto", abre el gasto y no se borra desde la cuenta');
  await principal(ana).getByRole('link', { name: 'Ver el gasto. Gasto de $620.00' }).click();
  await enlace(ana, 'Pagado desde Nómina •••• 1234').waitFor();
  ok(true, 'El gasto dice desde qué cuenta se pagó');
  await boton(ana, 'Editar').click();
  await campo(ana, 'Monto').fill('700');
  await boton(ana, 'Guardar cambios').click();
  await ana.waitForURL('**/finanzas');
  ok(Boolean(await esperar(async () => sql(`select monto_centavos from public.movimiento where gasto_id = '${gasto}'`) === '70000', 10000)),
    'Al cambiar el gasto a $700, su retiro también cambia');
  await ana.goto(`${WEB}/finanzas/${gasto}`);
  await boton(ana, 'Borrar').click();
  await ana.waitForURL('**/finanzas');
  await ana.goto(`${WEB}/finanzas/cuentas/${nomina}`);
  ok(await saldo(ana, '$11,200.00'), 'Al borrar el gasto, su retiro se va y el saldo vuelve');

  seccion('Metas de las cuentas (SPEC 23)');
  await ana.goto(WEB + '/finanzas/cuentas/nueva');
  await campo(ana, 'Nombre').fill('Vacaciones');
  await campo(ana, 'Saldo inicial').fill('12400');
  await campo(ana, 'Meta (opcional)').fill('0');
  await boton(ana, 'Guardar cuenta').click();
  ok(/mayor a cero/.test(await textoAlerta(ana)), 'Una meta de 0 se rechaza con su mensaje');
  await campo(ana, 'Meta (opcional)').fill('20000');
  await boton(ana, 'Guardar cuenta').click();
  await ana.waitForURL('**/finanzas/cuentas');
  ok(await pronto(async () => await principal(ana).getByText('meta $20,000.00, 62 %').isVisible()), 'La lista dice "meta $20,000.00, 62 %"');
  ok(await pronto(async () => (await principal(ana).getByRole('link', { name: /^Nómina/ }).innerText()).includes('meta') === false),
    'Una cuenta sin meta se ve como antes');
  const vacaciones = sql(`select id from public.cuenta_compartida where familia_id = '${familiaId}' and nombre = 'Vacaciones'`);
  ok(sql(`select meta_centavos from public.cuenta_compartida where id = '${vacaciones}'`) === '2000000', 'En la base la meta es de $20,000 en centavos');
  await ana.goto(`${WEB}/finanzas/cuentas/${vacaciones}`);
  const barra = (texto) => principal(ana).getByRole('img', { name: texto });
  ok(await pronto(async () => await barra('62 % de la meta de $20,000.00').isVisible() && await principal(ana).getByText('Faltan $7,600.00').isVisible()),
    'La cuenta muestra la barra con "62 % de la meta de $20,000.00" y lo que falta');
  await movimiento(ana, 'Depósito', '7590');
  ok(await pronto(async () => await barra('99 % de la meta de $20,000.00').isVisible()), 'A $10 de la meta dice 99 %, no 100 %');
  await movimiento(ana, 'Depósito', '10');
  ok(await pronto(async () => await barra('Llegaron a la meta de $20,000.00').isVisible() && await principal(ana).getByText(/^Faltan/).count() === 0),
    'Con el depósito que falta, "Llegaron a la meta" y sin lo que falta');
  await ana.goto(WEB + '/finanzas');
  const tarjetaMetas = principal(ana).getByRole('region', { name: 'Cuentas' });
  ok(await pronto(async () => /Vacaciones: \$20,000\.00, meta cumplida/.test(await tarjetaMetas.innerText())), 'La tarjeta de Finanzas dice "meta cumplida"');
  await ana.goto(`${WEB}/finanzas/cuentas/${vacaciones}`);
  await movimiento(ana, 'Retiro', '1000');
  ok(await pronto(async () => await barra('95 % de la meta de $20,000.00').isVisible()), 'Un retiro la regresa por debajo de la meta');
  await boton(ana, 'Editar cuenta').click();
  ok(await pronto(async () => await campo(ana, 'Meta (opcional)').inputValue() === '20000.00'), 'Al editar, el campo trae la meta');
  await campo(ana, 'Meta (opcional)').fill('');
  await boton(ana, 'Guardar cambios').click();
  await principal(ana).getByText('Cuenta guardada').waitFor();
  ok(await pronto(async () => await principal(ana).getByRole('img', { name: /meta/ }).count() === 0 && await principal(ana).getByText(/de la meta/).count() === 0),
    'Sin meta, no hay barra ni texto');
  ok(sql(`select coalesce(meta_centavos::text, 'nula') from public.cuenta_compartida where id = '${vacaciones}'`) === 'nula', 'Y en la base queda nula');

  seccion('Menor');
  const sofi = await entrar(correoSofi, 'casa1234', await contexto(ANCHO));
  await sofi.waitForURL('**/inicio');
  await sofi.goto(WEB + '/finanzas/cuentas');
  await sofi.waitForURL('**/finanzas');
  ok(true, 'Si Sofía abre Cuentas, regresa a Finanzas');
  await sofi.goto(WEB + '/finanzas/nuevo');
  await campo(sofi, 'Monto').waitFor();
  await boton(sofi, 'Más opciones').click();
  ok(await pronto(async () => await campo(sofi, 'Desde qué cuenta').count() === 0 && await enlace(sofi, 'Agregar una cuenta compartida').count() === 0),
    'Y no ve el campo Desde qué cuenta');

  seccion('Tamaños');
  await ana.goto(`${WEB}/finanzas/cuentas/${nomina}`);
  await saldo(ana, '$11,200.00');
  const chicos = [];
  for (const l of await principal(ana).locator('a, button').all()) {
    if (!(await l.isVisible())) continue;
    const c = await l.boundingBox();
    if (c && (c.width < 44 || c.height < 44)) chicos.push(`${await l.evaluate((e) => e.outerHTML.slice(0, 120))} ${c.width}×${c.height}`);
  }
  ok(chicos.length === 0, 'Todo lo tocable de una cuenta mide al menos 44 × 44' + (chicos.length ? ': ' + chicos.join(', ') : ''));
  await ana.setViewportSize({ width: 375, height: 800 });
  ok(await ana.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'En un teléfono angosto nada se sale de la pantalla');
  await ana.screenshot({ path: join(SALIDA, 'cuentas-angosta.png'), fullPage: true });
});
