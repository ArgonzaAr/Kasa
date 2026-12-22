// Dinero del Menor en el portal (SPEC 12): dar dinero, el saldo que baja con lo que gasta el
// Menor (RF-41), lo que le compran no lo baja, pasarse se dice con palabras, reintentos sin
// duplicar, aviso, borrar y lo que el Menor no puede ver. Contra Supabase local.
// Requisitos y variables: ver comun.mjs. Uso: node apps/web/pruebas/menores.e2e.mjs
import { join } from 'node:path';
import { SALIDA, WEB, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, irA, textoAlerta, correr, sql, esperar, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
const idDe = (nombre) => sql(`select id from auth.users where email = '${correoDe(nombre)}'`);
const principal = (p) => p.getByRole('main').filter({ visible: true });
const boton = (p, nombre) => p.getByRole('button', { name: nombre, exact: true }).filter({ visible: true });
const campo = (p, nombre) => p.getByLabel(nombre, { exact: true }).filter({ visible: true });
const ve = async (p, texto, ms = 10000) => Boolean(await esperar(async () => await principal(p).getByText(texto, { exact: true }).count() > 0, ms));

async function gastoDeSofia(p, monto, nota) {
  await p.goto(WEB + '/finanzas/nuevo');
  await campo(p, 'Monto').fill(monto);
  await boton(p, 'Más opciones').click();
  await campo(p, 'Nota (opcional)').fill(nota);
  await boton(p, 'Guardar gasto').click();
  await p.waitForURL('**/finanzas');
}

await correr('Portal: dinero del Menor', async () => {
  seccion('Dar dinero (RF-40)');
  const ana = await conFamilia('Ana', 'Familia Domingo', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);
  const correoLuis = await cuentaConfirmada('Luis');
  const luisId = idDe('Luis');
  const correoSofi = await cuentaConfirmada('Sofia');
  const sofiId = idDe('Sofia');
  await irA(ana, 'Finanzas');
  await ana.getByRole('heading', { name: /Aún no hay gastos en/ }).waitFor();
  ok(await pronto(async () => await principal(ana).getByRole('region', { name: 'Dinero de los menores' }).count() === 0), 'Sin Menores no hay tarjeta');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${luisId}', '${familiaId}', 'miembro'), ('${sofiId}', '${familiaId}', 'menor')`);
  await ana.reload();
  const tarjeta = principal(ana).getByRole('region', { name: 'Dinero de los menores' });
  await tarjeta.waitFor();
  ok(await pronto(async () => /Sofia[\s\S]*Le quedan \$0\.00/.test(await tarjeta.innerText())), 'Con Sofía en la familia aparece la tarjeta con su saldo');
  await tarjeta.getByRole('link', { name: /Sofia/ }).click();
  await ana.waitForURL(`**/finanzas/menores/${sofiId}`);
  await principal(ana).getByRole('link', { name: 'Dar dinero' }).click();
  await campo(ana, 'Monto').waitFor();
  ok(await pronto(async () => await campo(ana, 'Concepto').inputValue() === 'Domingo'), 'Domingo por defecto');
  await campo(ana, 'Monto').fill('200');
  await boton(ana, 'Dar dinero').click();
  await ana.waitForURL(`**/finanzas/menores/${sofiId}`);
  await principal(ana).getByText('Dinero guardado').waitFor();
  ok(await ve(ana, 'Le quedan $200.00') && await ve(ana, 'Domingo +$200.00'), 'Sofía tiene $200 y el historial lo dice');

  seccion('Reintentar no duplica');
  await principal(ana).getByRole('link', { name: 'Dar dinero' }).click();
  await campo(ana, 'Monto').fill('50');
  let llamadas = 0;
  await ana.route('**/rest/v1/rpc/dar_dinero', async (r) => {
    llamadas += 1;
    if (llamadas > 1) return r.continue();
    await r.fetch();
    return r.abort();
  });
  await boton(ana, 'Dar dinero').click();
  await textoAlerta(ana);
  await boton(ana, 'Dar dinero').click();
  await ana.waitForURL(`**/finanzas/menores/${sofiId}`);
  await ana.unroute('**/rest/v1/rpc/dar_dinero');
  ok(sql(`select count(*) from public.asignacion where menor_id = '${sofiId}' and monto_centavos = 5000`) === '1', 'Aunque se perdió la primera respuesta, quedó una sola vez');
  ok(sql(`select count(*) from public.aviso where usuario_id = '${sofiId}' and titulo = 'Tu dinero'`) === '2', 'Y Sofía recibió un aviso por cada vez');

  seccion('El Menor y su saldo (RF-41)');
  const sofi = await entrar(correoSofi, 'casa1234', await contexto(ANCHO));
  await sofi.waitForURL('**/inicio');
  await irA(sofi, 'Finanzas');
  const tuDinero = principal(sofi).getByRole('region', { name: 'Tu dinero' });
  await tuDinero.waitFor();
  ok(await pronto(async () => /Te quedan \$250\.00/.test(await tuDinero.innerText())), 'Sofía ve "Te quedan $250.00" arriba de Finanzas');
  await gastoDeSofia(sofi, '50', 'Papelería');
  ok(Boolean(await esperar(async () => /Te quedan \$200\.00/.test(await principal(sofi).getByRole('region', { name: 'Tu dinero' }).innerText().catch(() => '')), 10000)),
    'Registra $50 de papelería y su saldo baja a $200.00');
  await ana.reload();
  ok(await ve(ana, 'Le quedan $200.00'), 'Ana lo ve en Dinero de Sofía');

  seccion('Lo que le compran no baja su saldo');
  const luis = await entrar(correoLuis, 'casa1234', await contexto(ANCHO));
  await luis.waitForURL('**/inicio');
  await luis.goto(`${WEB}/finanzas/menores/${sofiId}`);
  await principal(luis).getByRole('link', { name: 'Registrar compra para Sofia' }).click();
  await campo(luis, 'Monto').waitFor();
  ok(await pronto(async () => await campo(luis, 'Para quién').inputValue() === sofiId), 'Registrar compra para Sofía deja elegido Para quién');
  await campo(luis, 'Monto').fill('300');
  await campo(luis, 'Nota (opcional)').fill('Uniforme');
  await boton(luis, 'Guardar gasto').click();
  await luis.waitForURL('**/finanzas');
  await sofi.goto(`${WEB}/finanzas/menores/${sofiId}`);
  ok(await ve(sofi, 'Te quedan $200.00') && await ve(sofi, 'Te compraron: Uniforme'), 'Sofía lo ve como "Te compraron" y su saldo no cambia');

  seccion('Pasarse');
  await gastoDeSofia(sofi, '250', 'Videojuego');
  await sofi.goto(`${WEB}/finanzas/menores/${sofiId}`);
  ok(await ve(sofi, 'Te pasaste por $50.00'), 'Si gasta de más, se dice con palabras');

  seccion('Borrar');
  await ana.reload();
  await boton(ana, 'Borrar. Recibió +$50.00: Domingo').click();
  await principal(ana).getByText('Borrado').waitFor();
  ok(await ve(ana, 'Se pasó por $100.00'), 'Borrar lo que se le dio baja su saldo');

  seccion('Lo que el Menor no puede');
  ok(await pronto(async () => await principal(sofi).getByRole('link', { name: 'Dar dinero' }).count() === 0 && await boton(sofi, 'Borrar. Recibió +$200.00: Domingo').count() === 0),
    'Sofía no ve Dar dinero ni Borrar');
  await sofi.goto(`${WEB}/finanzas/menores/${anaId}`);
  await sofi.waitForURL('**/finanzas');
  ok(true, 'Si abre el dinero de otra persona, regresa a Finanzas');
  await sofi.goto(`${WEB}/finanzas/menores/${sofiId}/dar`);
  await sofi.waitForURL('**/finanzas');
  ok(true, 'Ni puede darse dinero');

  seccion('Tamaños');
  const chicos = [];
  for (const l of await principal(ana).locator('a, button').all()) {
    if (!(await l.isVisible())) continue;
    const c = await l.boundingBox();
    if (c && (c.width < 44 || c.height < 44)) chicos.push(`${await l.evaluate((e) => e.outerHTML.slice(0, 120))} ${c.width}×${c.height}`);
  }
  ok(chicos.length === 0, 'Todo lo tocable de Dinero de Sofía mide al menos 44 × 44' + (chicos.length ? ': ' + chicos.join(', ') : ''));
  await ana.setViewportSize({ width: 375, height: 800 });
  ok(await ana.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'En un teléfono angosto nada se sale de la pantalla');
  await ana.screenshot({ path: join(SALIDA, 'menores-angosta.png'), fullPage: true });
});
