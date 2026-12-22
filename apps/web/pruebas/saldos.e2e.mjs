// Dividir y liquidar en el portal (SPEC 08): dividir en partes iguales y por porcentaje, la
// propuesta de la última forma, editar recalcula, quién debe a quién, registrar un pago lleno
// desde el saldo, pagar de más, reintentos sin duplicar, avisos, borrar, quien ya salió y el
// Menor sin acceso. Contra Supabase local.
// Requisitos y variables: ver comun.mjs. Uso: node apps/web/pruebas/saldos.e2e.mjs
import { join } from 'node:path';
import { SALIDA, WEB, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, irA, textoAlerta, correr, sql, esperar, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
const idDe = (nombre) => sql(`select id from auth.users where email = '${correoDe(nombre)}'`);
const principal = (p) => p.getByRole('main').filter({ visible: true });
const boton = (p, nombre) => p.getByRole('button', { name: nombre, exact: true }).filter({ visible: true });
const campo = (p, nombre) => p.getByLabel(nombre, { exact: true }).filter({ visible: true });
const radio = (p, nombre) => p.getByRole('radio', { name: nombre, exact: true }).filter({ visible: true });
const casilla = (p, nombre) => p.getByRole('checkbox', { name: nombre, exact: true }).filter({ visible: true });
const texto = (p, t) => principal(p).getByText(t, { exact: true });
const ve = async (p, t, ms = 10000) => Boolean(await esperar(async () => await texto(p, t).count() > 0, ms));
const tarjeta = (p) => p.getByRole('region', { name: 'Quién debe a quién', exact: true }).filter({ visible: true });
const partes = (gasto) => sql(`select string_agg(parte_centavos::text, ',' order by parte_centavos desc) from public.division where gasto_id = '${gasto}'`);
const ultimoGasto = (familiaId) => sql(`select id from public.gasto where familia_id = '${familiaId}' order by creado_en desc, id limit 1`);

await correr('Portal: dividir y liquidar', async () => {
  seccion('Sin divisiones no hay tarjeta');
  const ana = await conFamilia('Ana', 'Familia Saldos', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);
  const correoLuis = await cuentaConfirmada('Luis');
  const luisId = idDe('Luis');
  await cuentaConfirmada('Beto');
  const betoId = idDe('Beto');
  const correoSofi = await cuentaConfirmada('Sofia');
  const sofiId = idDe('Sofia');
  // Por separado, para que Luis entre antes que Beto y la lista de integrantes tenga un orden fijo.
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${luisId}', '${familiaId}', 'miembro')`);
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${betoId}', '${familiaId}', 'miembro'), ('${sofiId}', '${familiaId}', 'menor')`);
  await irA(ana, 'Finanzas');
  await ana.getByRole('heading', { name: /Aún no hay gastos en/ }).waitFor();
  ok(await pronto(async () => await tarjeta(ana).count() === 0), 'Una familia sin divisiones ni pagos no ve la tarjeta Quién debe a quién');

  seccion('Partes iguales (RF-37, RN-09)');
  await ana.goto(WEB + '/finanzas/nuevo');
  await campo(ana, 'Monto').fill('1000');
  ok(await pronto(async () => await radio(ana, 'No dividir').count() === 0), 'Dividir está en Más opciones');
  await boton(ana, 'Más opciones').click();
  ok(await pronto(async () => await radio(ana, 'No dividir').getAttribute('aria-checked') === 'true'), 'Sin nada guardado, se propone no dividir');
  await radio(ana, 'Partes iguales').click();
  ok(await pronto(async () => await casilla(ana, 'Yo').isChecked()), 'Al empezar a dividir, quien pagó viene marcado');
  ok(await pronto(async () => await casilla(ana, 'Sofia').count() === 0), 'Un Menor no se ofrece para dividir');
  await boton(ana, 'Guardar gasto').click();
  ok(await pronto(async () => /dos personas/.test(await textoAlerta(ana))), 'Con una sola persona no se guarda');
  await casilla(ana, 'Luis').check();
  await casilla(ana, 'Beto').check();
  ok(await ve(ana, '$333.34') && await texto(ana, '$333.33').count() === 2, 'Cada quien ve su parte, y el centavo extra es de quien pagó');
  await boton(ana, 'Guardar gasto').click();
  await ana.waitForURL('**/finanzas');
  const cena = ultimoGasto(familiaId);
  ok(partes(cena) === '33334,33333,33333', `La base guarda $333.34, $333.33 y $333.33: ${partes(cena)}`);
  ok(Boolean(await esperar(async () => /Dividido entre 3/.test(await principal(ana).locator(`a[href="/finanzas/${cena}"]`).innerText().catch(() => '')), 10000)),
    'La fila del gasto dice "Dividido entre 3"');
  await tarjeta(ana).waitFor();
  ok(await pronto(async () => await tarjeta(ana).getByText('Luis te debe $333.33').count() === 1 && await tarjeta(ana).getByText('Beto te debe $333.33').count() === 1),
    'Aparece la tarjeta con lo que me deben');

  seccion('Por porcentaje y la última forma');
  await ana.goto(WEB + '/finanzas/nuevo');
  await campo(ana, 'Monto').fill('99.99');
  ok(await ve(ana, 'Se divide entre tú, Luis y Beto, partes iguales'), 'El siguiente gasto propone la misma forma y personas, y lo dice sin abrir Más opciones');
  await boton(ana, 'Más opciones').click();
  await radio(ana, 'Por porcentaje').click();
  await campo(ana, 'Porcentaje de Yo').fill('50');
  await campo(ana, 'Porcentaje de Luis').fill('30');
  await campo(ana, 'Porcentaje de Beto').fill('10');
  ok(await ve(ana, 'Faltan 10 %'), 'Lo que falta para 100 % se dice con texto');
  await boton(ana, 'Guardar gasto').click();
  ok(await pronto(async () => /Faltan 10 %/.test(await textoAlerta(ana))), 'Porcentajes que no suman 100 no se guardan');
  await campo(ana, 'Porcentaje de Beto').fill('20');
  ok(await ve(ana, 'Suma 100 %'), 'Con 50, 30 y 20 suma 100 %');
  await boton(ana, 'Guardar gasto').click();
  await ana.waitForURL('**/finanzas');
  const super_ = ultimoGasto(familiaId);
  ok(partes(super_) === '5001,2999,1999', `$99.99 en 50/30/20 suma exacto, con lo que sobra para quien pagó: ${partes(super_)}`);

  seccion('Editar recalcula');
  await ana.goto(`${WEB}/finanzas/${cena}`);
  await principal(ana).getByRole('heading', { name: 'Cómo se dividió' }).waitFor();
  ok(await ve(ana, 'Su parte. Te debe'), 'El detalle muestra cada parte y lo que le debe a quien pagó');
  await boton(ana, 'Editar').click();
  await campo(ana, 'Monto').fill('600');
  await boton(ana, 'Guardar cambios').click();
  await ana.waitForURL('**/finanzas');
  ok(Boolean(await esperar(async () => partes(cena) === '20000,20000,20000', 10000)), 'Al cambiar el monto a $600, las partes pasan a $200 cada una');

  seccion('Quién debe a quién (RF-38)');
  await tarjeta(ana).getByRole('link', { name: 'Ver todo' }).click();
  await ana.waitForURL('**/finanzas/saldos');
  ok(await ve(ana, 'Luis te debe $229.99') && await ve(ana, 'Beto te debe $219.99'), 'Los saldos son netos por par, del más grande al más chico');
  const filas = await principal(ana).getByRole('listitem').allInnerTexts();
  ok(/Luis te debe \$229\.99/.test(filas[0] ?? ''), `El más grande va primero: ${filas[0]}`);
  await ana.screenshot({ path: join(SALIDA, 'saldos.png'), fullPage: true });

  seccion('Registrar un pago (RF-39)');
  await principal(ana).getByRole('link', { name: 'Registrar pago. Luis te debe $229.99' }).click();
  await ana.waitForURL('**/finanzas/saldos/nuevo**');
  await campo(ana, 'Monto').waitFor();
  ok(await pronto(async () => await campo(ana, 'Quién pagó').inputValue() === luisId && await campo(ana, 'A quién').inputValue() === anaId
    && await campo(ana, 'Monto').inputValue() === '229.99'), 'Viene lleno con el par y el saldo completo');
  await campo(ana, 'Monto').fill('250');
  ok(await ve(ana, 'Con esto, le deberás $20.01 a Luis.'), 'Pagar de más avisa antes de guardar cómo queda');
  await campo(ana, 'A quién').selectOption({ label: 'Luis' });
  await boton(ana, 'Registrar pago').click();
  ok(await pronto(async () => /distintas/.test(await textoAlerta(ana))), 'Nadie se paga a sí mismo');
  await campo(ana, 'A quién').selectOption({ label: 'Yo' });
  await campo(ana, 'Monto').fill('229.99');
  await boton(ana, 'Registrar pago').click();
  await ana.waitForURL('**/finanzas/saldos');
  await texto(ana, 'Pago registrado').waitFor();
  ok(Boolean(await esperar(async () => await texto(ana, 'Luis te debe $229.99').count() === 0, 10000)), 'Con el pago, el saldo con Luis queda en cero');
  ok(await ve(ana, 'Luis te pagó $229.99'), 'Y el pago aparece en el historial');
  ok(sql(`select count(*) from public.aviso where tipo = 'liquidacion' and usuario_id = '${luisId}' and cuerpo = 'Ana registró que le pagaste $229.99'`) === '1'
    && sql(`select count(*) from public.aviso where tipo = 'liquidacion' and usuario_id = '${anaId}'`) === '0',
  'Luis recibe el aviso; Ana, que lo registró, no');

  seccion('Reintentar no duplica');
  await principal(ana).getByRole('link', { name: 'Registrar pago. Beto te debe $219.99' }).click();
  await campo(ana, 'Monto').waitFor();
  // La primera respuesta se pierde, aunque el pago sí se guarda: volver a tocar Registrar no lo duplica.
  let llamadas = 0;
  await ana.route('**/rest/v1/rpc/guardar_liquidacion', async (r) => {
    llamadas += 1;
    if (llamadas > 1) return r.continue();
    await r.fetch();
    return r.abort();
  });
  await boton(ana, 'Registrar pago').click();
  await textoAlerta(ana);
  await boton(ana, 'Registrar pago').click();
  await ana.waitForURL('**/finanzas/saldos');
  await ana.unroute('**/rest/v1/rpc/guardar_liquidacion');
  ok(sql(`select count(*) from public.liquidacion where paga_id = '${betoId}'`) === '1'
    && sql(`select count(*) from public.aviso where tipo = 'liquidacion' and usuario_id = '${betoId}'`) === '1',
  'Aunque se perdió la primera respuesta, el pago y su aviso quedaron una sola vez');
  ok(await ve(ana, 'Están a mano'), 'Sin saldos pendientes, "Están a mano"');

  seccion('Borrar');
  let mensaje = '';
  ana.once('dialog', (d) => { mensaje = d.message(); });
  await principal(ana).getByRole('button', { name: 'Borrar pago. Beto te pagó $219.99' }).click();
  await texto(ana, 'Pago borrado').waitFor();
  ok(/Con eso, Beto te debe \$219\.99/.test(mensaje), `Borrar un pago pide confirmación con cómo queda el saldo: ${mensaje}`);
  ok(await ve(ana, 'Beto te debe $219.99'), 'Y el saldo vuelve a lo que era (RN-16)');
  await ana.goto(`${WEB}/finanzas/${super_}`);
  await principal(ana).getByRole('heading', { name: 'Cómo se dividió' }).waitFor();
  mensaje = '';
  ana.once('dialog', (d) => { mensaje = d.message(); });
  await boton(ana, 'Borrar').click();
  await ana.waitForURL('**/finanzas');
  ok(/Está dividido entre tú, Luis y Beto\. Al borrarlo se recalculan los saldos/.test(mensaje), `Borrar un gasto dividido avisa que cambian los saldos: ${mensaje}`);
  await ana.goto(WEB + '/finanzas/saldos');
  ok(await ve(ana, 'Le debes $29.99 a Luis'), 'Sin ese gasto, lo que Luis pagó de más queda del otro lado');

  seccion('Avisos');
  await ana.goto(WEB + '/perfil/avisos');
  ok(Boolean(await esperar(async () => await ana.getByRole('switch', { name: /Pagos entre la familia/ }).filter({ visible: true }).count() === 1, 10000)),
    'Perfil → Avisos tiene el interruptor Pagos entre la familia');
  const luis = await entrar(correoLuis, 'casa1234', await contexto(ANCHO));
  await luis.waitForURL('**/inicio');
  await luis.goto(WEB + '/perfil/avisos');
  ok(Boolean(await esperar(async () => await principal(luis).getByText('Ana registró que le pagaste $229.99').count() > 0, 10000)),
    'Luis ve el aviso en su bandeja');

  seccion('Menor');
  const sofi = await entrar(correoSofi, 'casa1234', await contexto(ANCHO));
  await sofi.waitForURL('**/inicio');
  await irA(sofi, 'Finanzas');
  await principal(sofi).getByRole('link', { name: '+ Nuevo gasto' }).waitFor();
  ok(await pronto(async () => await tarjeta(sofi).count() === 0), 'Sofía no ve la tarjeta Quién debe a quién');
  await sofi.goto(WEB + '/finanzas/saldos');
  await sofi.waitForURL('**/finanzas');
  ok(true, 'Si abre /finanzas/saldos, regresa a Finanzas');
  await sofi.goto(WEB + '/finanzas/nuevo');
  await campo(sofi, 'Monto').waitFor();
  await boton(sofi, 'Más opciones').click();
  ok(await pronto(async () => await radio(sofi, 'Partes iguales').count() === 0), 'Al registrar un gasto no se le ofrece dividir');
  await sofi.goto(WEB + '/perfil/avisos');
  await sofi.getByRole('switch').first().waitFor();
  ok(await pronto(async () => await sofi.getByRole('switch', { name: /Pagos entre la familia/ }).count() === 0), 'Ni el interruptor de pagos');

  seccion('Quien ya salió (RN-15)');
  sql(`delete from public.membresia where usuario_id = '${luisId}'`);
  await ana.goto(WEB + '/finanzas/saldos');
  ok(await ve(ana, 'Le debes $29.99 a Luis') && await ve(ana, 'Luis ya no está en la familia'), 'El saldo con Luis sigue, con su nombre y que ya salió');
  await principal(ana).getByRole('link', { name: 'Registrar pago. Le debes $29.99 a Luis' }).click();
  await campo(ana, 'Monto').waitFor();
  ok(await pronto(async () => await campo(ana, 'Monto').inputValue() === '29.99'), 'Se le puede pagar');
  await boton(ana, 'Registrar pago').click();
  await ana.waitForURL('**/finanzas/saldos');
  ok(Boolean(await esperar(async () => await texto(ana, 'Le debes $29.99 a Luis').count() === 0, 10000)), 'Y el saldo con Luis queda en cero');

  seccion('Tamaños');
  const chicos = [];
  for (const l of await principal(ana).locator('a, button, input, select').all()) {
    const c = await l.boundingBox();
    if (c && (c.width < 44 || c.height < 44)) chicos.push(`${(await l.innerText().catch(() => '')).trim()} ${c.width}×${c.height}`);
  }
  ok(chicos.length === 0, 'Todo lo tocable de Quién debe a quién mide al menos 44 × 44' + (chicos.length ? ': ' + chicos.join(', ') : ''));
  await ana.setViewportSize({ width: 375, height: 800 });
  ok(await ana.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'En un teléfono angosto nada se sale de la pantalla');
  await ana.screenshot({ path: join(SALIDA, 'saldos-angosta.png'), fullPage: true });
});
