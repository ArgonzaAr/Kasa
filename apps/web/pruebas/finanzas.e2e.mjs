// Finanzas en el portal (SPEC 07): registrar un gasto con solo el monto, totales y barras por
// categoría, filtros, meses, Actualizar, editar y borrar, quien ya salió de la familia, Menor,
// reintentos sin duplicar y el bloque de Inicio. Contra Supabase local.
// Requisitos y variables: ver comun.mjs. Uso: node apps/web/pruebas/finanzas.e2e.mjs
import { join } from 'node:path';
import { elegirCompleto, botonAgregar, SALIDA, WEB, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, irA, textoAlerta, correr, sql, esperar, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
const ZONA = 'America/Mexico_City';
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
const [anio, mes] = hoy.split('-').map(Number);
/** Un día del mes anterior. */
const mesPasado = new Date(Date.UTC(anio, mes - 2, 10)).toISOString().slice(0, 10);
const nombreMes = (f) => { const t = new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', month: 'long' }).format(new Date(`${f}T12:00:00Z`)); return t[0].toUpperCase() + t.slice(1); };
const maniana = new Date(Date.UTC(anio, mes - 1, Number(hoy.slice(8)) + 1)).toISOString().slice(0, 10);

const idDe = (nombre) => sql(`select id from auth.users where email = '${correoDe(nombre)}'`);
const region = (p, nombre) => p.getByRole('region', { name: nombre, exact: true }).filter({ visible: true });
// Solo gastos: sin el enlace "Mío" (SPEC 13) ni los de Cuentas (SPEC 10), Por pagar (SPEC 11) o Saldos (SPEC 08).
const filas = (p) => p.getByRole('main').filter({ visible: true })
  .locator('a[href^="/finanzas/"]:not([href$="/nuevo"]):not([href="/finanzas/personal"]):not([href^="/finanzas/cuentas"]):not([href^="/finanzas/por-pagar"]):not([href^="/finanzas/saldos"]):not([href^="/finanzas/menores"])');
/** La suma que se ve arriba: "Total del mes", "Suma con estos filtros" o "Tus gastos". */
const suma = async (p, etiqueta, monto) => Boolean(await esperar(async () => (await region(p, etiqueta).locator('p').nth(1).textContent().catch(() => '')) === monto, 10000));
const boton = (p, nombre) => p.getByRole('button', { name: nombre, exact: true }).filter({ visible: true });
const chip = (p, grupo, nombre) => p.getByRole('group', { name: grupo }).filter({ visible: true }).getByRole('button', { name: nombre });
const campo = (p, nombre) => p.getByLabel(nombre, { exact: true }).filter({ visible: true });
const enFinanzas = (p) => p.waitForURL('**/finanzas');

await correr('Portal: finanzas', async () => {
  seccion('Registrar con solo el monto');
  const ana = await conFamilia('Ana', 'Familia Gastos', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);
  const categoria = (n) => sql(`select id from public.categoria where familia_id = '${familiaId}' and nombre = '${n}'`);
  await irA(ana, 'Finanzas');
  await ana.getByRole('heading', { name: /Aún no hay gastos en/ }).waitFor();
  ok(await pronto(async () => await ana.getByRole('main').filter({ visible: true }).getByRole('link', { name: 'Registrar gasto' }).isVisible()), 'Sin gastos hay una frase y una acción');
  await botonAgregar(ana).click();
  await elegirCompleto(ana, 'Gasto');
  await ana.waitForURL('**/finanzas/nuevo');
  await campo(ana, 'Monto').waitFor();
  ok(await pronto(async () => await campo(ana, 'Categoría').isVisible() && await campo(ana, 'Quién pagó').isVisible()
    && await campo(ana, 'Fecha').count() === 0 && await campo(ana, 'Para quién').count() === 0 && await campo(ana, 'Nota (opcional)').count() === 0),
  '+ y Gasto abren el formulario con tres campos; lo demás está en Más opciones');
  for (const [monto, motivo] of [['', 'vacío'], ['0', 'en cero'], ['abc', 'con letras'], ['10000000', 'de diez millones']]) {
    await campo(ana, 'Monto').fill(monto);
    await boton(ana, 'Guardar gasto').click();
    ok(true, `Un monto ${motivo} no se guarda: ${await textoAlerta(ana)}`);
  }
  ok(sql(`select count(*) from public.gasto where familia_id = '${familiaId}'`) === '0', 'Y nada llegó a la base');
  await campo(ana, 'Monto').fill('850');
  await boton(ana, 'Guardar gasto').click();
  await enFinanzas(ana);
  await ana.getByText('Gasto guardado').filter({ visible: true }).waitFor();
  const guardado = sql(`select g.monto_centavos || '|' || c.nombre || '|' || g.pago_usuario_id || '|' || g.fecha || '|' || coalesce(g.beneficiario_id::text, 'casa')
    from public.gasto g join public.categoria c on c.id = g.categoria_id where g.familia_id = '${familiaId}'`);
  ok(guardado === `85000|Otros|${anaId}|${hoy}|casa`, `Queda en Otros, pagado por Ana, hoy y para toda la casa: ${guardado}`);
  ok(await suma(ana, 'Total del mes', '$850.00'), 'Y suma $850.00 al total del mes');
  await ana.screenshot({ path: join(SALIDA, 'finanzas-primer-gasto.png'), fullPage: true });

  seccion('Más opciones');
  const correoLuis = await cuentaConfirmada('Luis');
  const luisId = idDe('Luis');
  const correoSofi = await cuentaConfirmada('Sofia');
  const sofiId = idDe('Sofia');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${luisId}', '${familiaId}', 'miembro'), ('${sofiId}', '${familiaId}', 'menor')`);
  await ana.getByRole('main').filter({ visible: true }).getByRole('link', { name: '+ Nuevo gasto' }).click();
  await campo(ana, 'Monto').waitFor();
  await ana.reload(); // Ya con Luis y Sofía en la familia.
  await campo(ana, 'Monto').fill('300.50');
  await campo(ana, 'Categoría').selectOption({ label: 'Comida' });
  const pagan = await campo(ana, 'Quién pagó').locator('option').allInnerTexts();
  ok(pagan.includes('Yo') && pagan.includes('Luis') && !pagan.includes('Sofia'), `Quién pagó ofrece a los adultos: ${pagan.join(', ')}`);
  await campo(ana, 'Quién pagó').selectOption({ label: 'Luis' });
  await boton(ana, 'Más opciones').click();
  await campo(ana, 'Para quién').selectOption({ label: 'Sofia' });
  ok(await pronto(async () => await ana.getByText('Sofia podrá ver este gasto.').filter({ visible: true }).isVisible()), 'Al elegir a una Menor, avisa que podrá verlo');
  ok(await pronto(async () => await campo(ana, 'Fecha').getAttribute('max') === hoy), 'El calendario de Fecha no pasa de hoy');
  await campo(ana, 'Fecha').fill(maniana);
  await boton(ana, 'Guardar gasto').click();
  ok(await pronto(async () => /futura/.test(await textoAlerta(ana))), 'Y escribir una fecha futura tampoco se guarda');
  ok(await pronto(async () => await campo(ana, 'Monto').inputValue() === '300.50'), 'Con el error, lo escrito se queda');
  await campo(ana, 'Fecha').fill(hoy);
  await campo(ana, 'Nota (opcional)').fill('Lonche de la semana');
  await boton(ana, 'Guardar gasto').click();
  await enFinanzas(ana);
  await filas(ana).filter({ hasText: 'Lonche de la semana' }).waitFor();
  ok(await pronto(async () => /Comida/.test(await filas(ana).filter({ hasText: 'Lonche' }).innerText()) && /Pagó Luis\. Para Sofia/.test(await filas(ana).filter({ hasText: 'Lonche' }).innerText())),
    'La fila dice categoría, quién pagó, para quién y la nota');

  seccion('Resumen y filtros');
  sql(`insert into public.gasto (familia_id, categoria_id, pago_usuario_id, creado_por, monto_centavos, fecha) values
    ('${familiaId}', '${categoria('Comida')}', '${anaId}', '${anaId}', 20000, '${hoy}'),
    ('${familiaId}', null, '${anaId}', '${anaId}', 100, '${hoy}'),
    ('${familiaId}', '${categoria('Casa')}', '${luisId}', '${luisId}', 980000, '${mesPasado}')`);
  await boton(ana, 'Actualizar').click();
  await ana.getByText('Gastos actualizados').filter({ visible: true }).waitFor();
  ok(await suma(ana, 'Total del mes', '$1,351.50'), 'Actualizar trae lo nuevo sin recargar la página, y el total queda al día');
  const barras = await region(ana, 'Total del mes').getByRole('listitem').allInnerTexts();
  ok(barras.length === 3 && /Otros\s+\$850\.00/.test(barras[0]) && /Comida\s+\$500\.50/.test(barras[1]) && /Sin categoría\s+\$1\.00/.test(barras[2]),
    `Las barras van de mayor a menor, con nombre y monto, y suman el total: ${barras.map((x) => x.replace(/\s+/g, ' ')).join(', ')}`);
  await chip(ana, 'Categoría', 'Comida').click();
  ok(await suma(ana, 'Suma con estos filtros', '$500.50') && await filas(ana).count() === 2, 'Filtrar por Comida deja solo esos gastos y su suma');
  ok(await pronto(async () => await chip(ana, 'Categoría', 'Comida').getAttribute('aria-pressed') === 'true'), 'El filtro activo se anuncia (aria-pressed) y lleva ✓');
  await chip(ana, 'Quién pagó', 'Tú').click();
  ok(await suma(ana, 'Suma con estos filtros', '$200.00') && await filas(ana).count() === 1, 'Con quién pagó, quedan los de Comida que pagó Ana');
  await ana.screenshot({ path: join(SALIDA, 'finanzas-filtros.png'), fullPage: true });

  seccion('Refrescar con otra persona');
  const luis = await entrar(correoLuis, 'casa1234', await contexto(ANCHO));
  await luis.waitForURL('**/inicio');
  await luis.goto(WEB + '/finanzas/nuevo');
  await campo(luis, 'Monto').fill('50');
  await campo(luis, 'Categoría').selectOption({ label: 'Comida' });
  await campo(luis, 'Quién pagó').selectOption({ label: 'Ana' });
  await boton(luis, 'Guardar gasto').click();
  await enFinanzas(luis);
  await luis.getByText('Gasto guardado').filter({ visible: true }).waitFor();
  await boton(ana, 'Actualizar').click();
  ok(await suma(ana, 'Suma con estos filtros', '$250.00') && await chip(ana, 'Categoría', 'Comida').getAttribute('aria-pressed') === 'true',
    'Ana toca Actualizar y ve lo que registró Luis, con sus filtros intactos');
  await ana.route('**/rest/v1/gasto?*', (r) => r.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"x","code":"XX000"}' }));
  await boton(ana, 'Actualizar').click();
  await ana.getByRole('button', { name: 'Reintentar' }).filter({ visible: true }).waitFor();
  ok(await pronto(async () => await filas(ana).count() === 2), 'Si Actualizar falla, los gastos ya cargados siguen junto al error');
  await ana.unroute('**/rest/v1/gasto?*');
  await ana.getByRole('button', { name: 'Reintentar' }).filter({ visible: true }).click();
  ok(Boolean(await esperar(async () => await ana.getByRole('button', { name: 'Reintentar' }).filter({ visible: true }).count() === 0, 10000)), 'Reintentar quita el error');

  seccion('Meses');
  ok(await pronto(async () => await boton(ana, 'Mes siguiente').count() === 0), 'En el mes actual no hay forma de avanzar');
  await boton(ana, 'Mes anterior').click();
  await ana.getByText('Ningún gasto de este mes coincide con los filtros.').filter({ visible: true }).waitFor();
  ok(true, 'Al cambiar de mes se conservan los filtros');
  await boton(ana, 'Quitar filtros').click();
  ok(await suma(ana, 'Total del mes', '$9,800.00'), 'El mes anterior tiene su propio total');
  await boton(ana, 'Mes siguiente').click();
  ok(await suma(ana, 'Total del mes', '$1,401.50'), 'Y se puede regresar');

  seccion('Inicio');
  await irA(ana, 'Inicio');
  const finanzas = region(ana, 'Finanzas');
  ok(Boolean(await esperar(async () => await finanzas.getByText(`${nombreMes(hoy)}: $1,401.50`).count() === 1, 10000))
    && await finanzas.getByText(`${nombreMes(mesPasado)} completo: $9,800.00`).isVisible(), 'Inicio muestra lo gastado en el mes y el mes anterior completo');
  await ana.screenshot({ path: join(SALIDA, 'finanzas-inicio.png'), fullPage: true });
  await ana.route('**/rest/v1/rpc/resumen_gastos', (r) => r.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"x","code":"XX000"}' }));
  await ana.reload();
  await region(ana, 'Finanzas').getByRole('button', { name: 'Reintentar' }).waitFor();
  ok(Boolean(await esperar(async () => await region(ana, 'Hoy y mañana').getByRole('button', { name: 'Reintentar' }).count() === 0
    && await region(ana, 'Notas').getByText('Todavía no hay notas').count() === 1, 10000)), 'Si Finanzas falla, los demás bloques se siguen viendo');
  await ana.unroute('**/rest/v1/rpc/resumen_gastos');
  await region(ana, 'Finanzas').getByRole('button', { name: 'Reintentar' }).click();
  await region(ana, 'Finanzas').getByText(/\$1,401\.50/).click();
  await enFinanzas(ana);
  ok(true, 'Tocar el bloque abre Finanzas');

  seccion('Menor');
  const sofi = await entrar(correoSofi, 'casa1234', await contexto(ANCHO));
  await sofi.waitForURL('**/inicio');
  await region(sofi, 'Notas').waitFor();
  ok(await pronto(async () => await region(sofi, 'Finanzas').count() === 0), 'Su Inicio no tiene bloque de Finanzas');
  await irA(sofi, 'Finanzas');
  ok(await suma(sofi, 'Tus gastos', '$300.50') && await filas(sofi).count() === 1, 'Ve solo el gasto hecho para ella');
  ok(await pronto(async () => await sofi.getByRole('group', { name: 'Categoría' }).count() === 0 && await region(sofi, 'Total del mes').count() === 0), 'Sin total de la casa ni filtros');
  await sofi.getByRole('main').filter({ visible: true }).getByRole('link', { name: '+ Nuevo gasto' }).click();
  await campo(sofi, 'Monto').waitFor();
  await boton(sofi, 'Más opciones').click();
  ok(await pronto(async () => await campo(sofi, 'Quién pagó').count() === 0 && await campo(sofi, 'Para quién').count() === 0), 'Al registrar no elige quién pagó ni para quién');
  await campo(sofi, 'Monto').fill('50');
  await campo(sofi, 'Categoría').selectOption({ label: 'Escuela' });
  // La primera respuesta se pierde, aunque el gasto sí se guarda: volver a tocar Guardar no lo duplica.
  let llamadas = 0;
  await sofi.route('**/rest/v1/rpc/guardar_gasto', async (r) => {
    llamadas += 1;
    if (llamadas > 1) return r.continue();
    await r.fetch();
    return r.abort();
  });
  await boton(sofi, 'Guardar gasto').click();
  await textoAlerta(sofi);
  await boton(sofi, 'Guardar gasto').click();
  await enFinanzas(sofi);
  ok(await suma(sofi, 'Tus gastos', '$350.50'), 'Registra $50.00 de Escuela y su suma sube');
  ok(sql(`select count(*) from public.gasto where creado_por = '${sofiId}'`) === '1', 'Aunque se perdió la primera respuesta, el gasto quedó una sola vez');
  await filas(sofi).filter({ hasText: 'Escuela' }).click();
  await sofi.getByText('Si algo está mal, pídele a un adulto que lo corrija.').filter({ visible: true }).waitFor();
  ok(await pronto(async () => await boton(sofi, 'Editar').count() === 0 && await boton(sofi, 'Borrar').count() === 0), 'No ve Editar ni Borrar');
  await boton(ana, 'Actualizar').click();
  ok(await suma(ana, 'Total del mes', '$1,451.50') && /Pagó Sofia/.test(await filas(ana).filter({ hasText: 'Escuela' }).innerText()),
    'Ana lo ve con el nombre de Sofía y cuenta en el total de la casa');

  seccion('Editar, borrar y quien ya salió');
  sql(`delete from public.membresia where usuario_id = '${luisId}'`);
  await ana.reload();
  await filas(ana).filter({ hasText: 'Lonche' }).click();
  await ana.getByRole('heading', { level: 1, name: '$300.50' }).waitFor();
  ok(await pronto(async () => await ana.locator('dl').filter({ visible: true }).getByText('Luis').count() === 1), 'El gasto que pagó Luis conserva su nombre aunque ya no esté');
  await boton(ana, 'Editar').click();
  ok(await pronto(async () => await campo(ana, 'Monto').inputValue() === '300.50' && await campo(ana, 'Nota (opcional)').inputValue() === 'Lonche de la semana'), 'Editar abre con lo guardado');
  await campo(ana, 'Monto').fill('400.50');
  await boton(ana, 'Guardar cambios').click();
  await enFinanzas(ana);
  ok(await suma(ana, 'Total del mes', '$1,551.50'), 'Se corrige el monto y el total cambia');
  await filas(ana).filter({ hasText: 'Escuela' }).click();
  await boton(ana, 'Borrar').click();
  await enFinanzas(ana);
  await ana.getByText('Gasto borrado').filter({ visible: true }).waitFor();
  ok(await suma(ana, 'Total del mes', '$1,501.50'), 'Ana borra, con confirmación, el gasto que registró Sofía, y el total baja');

  seccion('Tamaños');
  const chicos = [];
  for (const l of await ana.getByRole('main').filter({ visible: true }).locator('a, button').all()) {
    const c = await l.boundingBox();
    if (c && (c.width < 44 || c.height < 44)) chicos.push(`${(await l.innerText()).trim()} ${c.width}×${c.height}`);
  }
  ok(chicos.length === 0, 'Todo lo tocable de Finanzas mide al menos 44 × 44' + (chicos.length ? ': ' + chicos.join(', ') : ''));
  await ana.setViewportSize({ width: 375, height: 800 });
  ok(await ana.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'En un teléfono angosto nada se sale de la pantalla');
  await ana.screenshot({ path: join(SALIDA, 'finanzas-angosta.png'), fullPage: true });
});
