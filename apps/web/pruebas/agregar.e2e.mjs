// Agregar con formularios rápidos en el portal (SPEC 15): gasto de la casa y mío, evento con
// quién va, artículo de lista, nota, lo que no se guarda y lo que ve un Menor. Contra
// Supabase local. Requisitos y variables: ver comun.mjs. Uso: node apps/web/pruebas/agregar.e2e.mjs
import { join } from 'node:path';
import { SALIDA, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, botonAgregar, textoAlerta, correr, sql, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
const idDe = (nombre) => sql(`select id from auth.users where email = '${correoDe(nombre)}'`);
const dialogo = (p) => p.getByRole('dialog');
const chip = (p, grupo, nombre) => dialogo(p).getByRole('group', { name: grupo }).getByRole('button', { name: new RegExp(`^(✓ )?${nombre}$`) });
const campo = (p, nombre) => dialogo(p).getByLabel(nombre, { exact: true });
const elegir = async (p, accion) => {
  await botonAgregar(p).click();
  await dialogo(p).getByRole('button', { name: new RegExp(`^${accion}`) }).click();
};
/** Espera a que la página termine de cargar (su encabezado) antes de tocar Agregar. */
const encabezadoListo = (p) => p.getByRole('heading', { level: 1 }).filter({ visible: true }).first().waitFor();
const aviso = (p, texto) => p.getByRole('status').getByText(texto);

await correr('Portal: Agregar rápido', async () => {
  seccion('Gasto de la casa');
  const ana = await conFamilia('Ana', 'Familia Rápida', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);
  await cuentaConfirmada('Luis');
  const luisId = idDe('Luis');
  const correoSofi = await cuentaConfirmada('Sofia');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${luisId}', '${familiaId}', 'miembro'), ('${idDe('Sofia')}', '${familiaId}', 'menor')`);
  await ana.reload();
  await encabezadoListo(ana);
  await botonAgregar(ana).click();
  const mosaico = (await dialogo(ana).locator('button:not([aria-label="Cerrar"])').allInnerTexts()).map((x) => x.trim());
  ok(JSON.stringify(mosaico) === JSON.stringify(['Evento', 'Artículo de lista', 'Nota', 'Gasto']), `El mosaico tiene Evento, Artículo de lista, Nota y Gasto: ${mosaico.join(', ')}`);
  await dialogo(ana).getByRole('button', { name: /^Gasto/ }).click();
  await dialogo(ana).getByRole('button', { name: 'Guardar gasto' }).click();
  ok(await pronto(async () => /cuánto/i.test(await textoAlerta(ana))), 'Sin monto no se guarda y lo dice');
  await campo(ana, 'Cuánto fue').fill('85');
  await campo(ana, 'En qué').fill('Tortillas');
  await chip(ana, 'Categoría', 'Comida').click();
  await chip(ana, 'Quién pagó', 'Luis').click();
  ok(await pronto(async () => await dialogo(ana).getByText('La familia lo ve en Finanzas, De la casa.').isVisible()), 'Dice quién lo ve');
  await dialogo(ana).getByRole('button', { name: 'Guardar gasto' }).click();
  await aviso(ana, 'Gasto de $85.00 guardado').waitFor();
  ok(sql(`select g.monto_centavos || '|' || g.nota || '|' || c.nombre || '|' || g.pago_usuario_id || '|' || coalesce(g.beneficiario_id::text, 'casa')
    from public.gasto g join public.categoria c on c.id = g.categoria_id where g.familia_id = '${familiaId}'`) === `8500|Tortillas|Comida|${luisId}|casa`,
  'Queda un gasto de $85 de Comida, pagado por Luis, para toda la casa');

  seccion('Gasto mío');
  await elegir(ana, 'Gasto');
  await campo(ana, 'Cuánto fue').fill('120');
  await dialogo(ana).getByRole('button', { name: 'Mío' }).click();
  ok(await pronto(async () => await dialogo(ana).getByRole('group', { name: 'Quién pagó' }).count() === 0), 'Con Mío no se elige quién pagó');
  await dialogo(ana).getByRole('button', { name: 'Guardar gasto' }).click();
  await aviso(ana, 'Gasto de $120.00 guardado').waitFor();
  ok(sql(`select count(*) from public.movimiento_personal where usuario_id = '${anaId}' and monto_centavos = 12000`) === '1'
    && sql(`select count(*) from public.gasto where familia_id = '${familiaId}'`) === '1', 'Queda en las finanzas personales y no en las de la casa');

  seccion('Evento con quién va');
  await elegir(ana, 'Evento');
  await campo(ana, 'Qué es').fill('Junta escolar');
  await dialogo(ana).getByRole('group', { name: 'Cuándo' }).getByRole('button').nth(2).click();
  await chip(ana, 'A qué hora', '19:00').click();
  await chip(ana, 'Quién va', 'Luis').click();
  await dialogo(ana).getByRole('button', { name: 'Guardar en el calendario' }).click();
  await ana.getByRole('status').getByText(/^Guardado en el calendario para el /).waitFor();
  const evento = sql(`select id from public.evento where titulo = 'Junta escolar'`);
  ok(sql(`select string_agg(usuario_id::text, ',' order by usuario_id) from public.evento_participante where evento_id = '${evento}'`)
    === [anaId, luisId].sort().join(','), 'Queda en el calendario con Ana y Luis');

  seccion('Artículo y nota');
  await elegir(ana, 'Artículo de lista');
  ok(await pronto(async () => await chip(ana, 'En qué lista', 'Súper').getAttribute('aria-pressed') === 'true'), 'La lista de Compras va primero y elegida');
  await campo(ana, 'Qué falta').fill('Jamón');
  await dialogo(ana).getByRole('button', { name: 'Agregar a la lista' }).click();
  await aviso(ana, 'Agregaste «Jamón» a Súper').waitFor();
  ok(sql(`select count(*) from public.articulo_lista where texto = 'Jamón'`) === '1', 'Jamón queda en Súper');
  await elegir(ana, 'Nota');
  await campo(ana, 'Título').fill('Wifi');
  await campo(ana, 'Texto').fill('Clave: casa2026');
  await dialogo(ana).getByRole('button', { name: 'Guardar nota' }).click();
  await aviso(ana, 'Nota guardada. La ve toda la familia.').waitFor();
  ok(sql(`select visibilidad from public.nota where titulo = 'Wifi'`) === 'familiar', 'La nota queda familiar');
  await ana.screenshot({ path: join(SALIDA, 'agregar.png') });

  seccion('Menor');
  const sofi = await entrar(correoSofi, 'casa1234', await contexto(ANCHO));
  await sofi.waitForURL('**/inicio');
  await encabezadoListo(sofi);
  await elegir(sofi, 'Gasto');
  ok(await pronto(async () => await dialogo(sofi).getByRole('button', { name: 'Mío' }).count() === 0 && await dialogo(sofi).getByRole('group', { name: 'Quién pagó' }).count() === 0),
    'Sofía no ve De la casa / Mío ni Quién pagó');
  await campo(sofi, 'Cuánto fue').fill('30');
  await dialogo(sofi).getByRole('button', { name: 'Guardar gasto' }).click();
  await aviso(sofi, 'Gasto de $30.00 guardado').waitFor();
  const sofiId = idDe('Sofia');
  ok(sql(`select pago_usuario_id || '|' || beneficiario_id from public.gasto where monto_centavos = 3000`) === `${sofiId}|${sofiId}`, 'Su gasto queda pagado por ella y para ella');
  await botonAgregar(sofi).click();
  ok(await pronto(async () => await dialogo(sofi).getByRole('link', { name: /^Por pagar/ }).count() === 0), 'Ni ve Por pagar');

  seccion('Tamaños');
  await botonAgregar(ana).click();
  await dialogo(ana).getByRole('button', { name: /^Gasto/ }).click();
  const chicos = [];
  for (const l of await dialogo(ana).locator('a, button, input').all()) {
    if (!(await l.isVisible())) continue;
    const c = await l.boundingBox();
    if (c && (c.width < 44 || c.height < 44)) chicos.push(`${await l.evaluate((e) => e.outerHTML.slice(0, 100))} ${c.width}×${c.height}`);
  }
  ok(chicos.length === 0, 'Todo lo tocable de Agregar mide al menos 44 × 44' + (chicos.length ? ': ' + chicos.join(', ') : ''));
});
