// Finanzas personales en el portal (SPEC 13): registrar, resumen del mes, editar, borrar,
// meses anteriores, privacidad ante la Administradora y un Menor, y cambio de cuenta.
// Contra Supabase local. Requisitos y variables: ver comun.mjs.
// Uso: node apps/web/pruebas/finanzas-personales.e2e.mjs
import { join } from 'node:path';
import { WEB, SALIDA, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, correr, sql, esperar, textoAlerta } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
// Los campos se buscan por rol: con cacheComponents las páginas ya visitadas siguen ocultas en el DOM y getByLabel las encuentra.
const RUTA = `${WEB}/finanzas/personal`;
const fila = (p, texto) => p.getByRole('link', { name: texto }).filter({ visible: true });
const resumen = (p) => p.getByRole('region', { name: 'Resumen del mes' }).filter({ visible: true });
const ve = (p, texto) => esperar(async () => (await resumen(p).count()) > 0 && (await resumen(p).innerText()).includes(texto));

async function registrar(p, { tipo = 'Gasto', monto, categoria, nota }) {
  await p.getByRole('link', { name: '+ Registrar' }).click();
  await p.waitForURL('**/finanzas/personal/nuevo');
  await p.getByRole('radio', { name: tipo, exact: true }).click();
  await p.getByRole('textbox', { name: 'Monto' }).fill(monto);
  if (categoria) await p.getByRole('combobox', { name: 'Categoría' }).selectOption({ label: categoria });
  if (nota) {
    await p.getByRole('button', { name: 'Más opciones' }).click();
    await p.getByRole('textbox', { name: 'Nota (opcional)' }).fill(nota);
  }
  await p.getByRole('button', { name: 'Guardar', exact: true }).click();
  await p.waitForURL(RUTA);
}

await correr('Portal: finanzas personales', async () => {
  const ana = await conFamilia('Ana', 'Familia Personales', ANCHO);
  const familiaId = sql(`select m.familia_id from public.membresia m join auth.users u on u.id = m.usuario_id where u.email = '${correoDe('Ana')}'`);
  async function integrante(nombre, rol) {
    const correo = await cuentaConfirmada(nombre);
    sql(`insert into public.membresia (usuario_id, familia_id, rol) select id, '${familiaId}', '${rol}' from auth.users where email = '${correo}'`);
    const p = await entrar(correo, 'casa1234', await contexto(ANCHO));
    await p.waitForURL('**/inicio');
    return p;
  }
  const deLuis = `usuario_id = (select id from auth.users where email = '${correoDe('Luis')}')`;

  seccion('Registrar');
  const luis = await integrante('Luis', 'miembro');
  await luis.goto(RUTA);
  await luis.getByRole('heading', { name: /^Aún no tienes movimientos en/ }).waitFor();
  ok(await luis.getByText('Solo tú ves esto.').isVisible(), 'Sin movimientos hay un estado vacío, y dice que solo tú lo ves');
  await luis.getByRole('link', { name: '+ Registrar' }).click();
  await luis.waitForURL('**/finanzas/personal/nuevo');
  ok(await luis.getByLabel('Fecha').count() === 0 && await luis.getByLabel('Nota (opcional)').count() === 0, 'Fecha y Nota están en "Más opciones"');
  for (const [monto, mensaje] of [['', 'Escribe el monto'], ['0', 'mayor a cero'], ['abc', 'con números'], ['10000000', '$9,999,999.99']]) {
    await luis.getByRole('textbox', { name: 'Monto' }).fill(monto);
    await luis.getByRole('button', { name: 'Guardar', exact: true }).click();
    ok(await esperar(async () => (await textoAlerta(luis)).includes(mensaje)), `Monto "${monto}" no se guarda y dice por qué`);
  }
  await luis.getByRole('textbox', { name: 'Monto' }).fill('700');
  await luis.getByRole('button', { name: 'Guardar', exact: true }).click();
  await luis.waitForURL(RUTA);
  await luis.getByText('Movimiento guardado').waitFor();
  ok(sql(`select concat_ws(' ', tipo, categoria, monto_centavos, fecha = (now() at time zone 'America/Mexico_City')::date)
          from public.movimiento_personal where ${deLuis}`) === 'gasto otros 70000 t', 'Con solo el monto queda un gasto de hoy en Otros');

  seccion('Resumen');
  ok(await ve(luis, 'Gastaste $700.00 más de lo que entró'), 'Si se gastó más de lo que entró, lo dice con palabras');
  await registrar(luis, { tipo: 'Ingreso', monto: '10,000', categoria: 'Sueldo' });
  await registrar(luis, { monto: '7000', categoria: 'Comida', nota: 'Cena con Beto' });
  ok(await ve(luis, 'Te quedan $2,300.00') && await ve(luis, '$10,000.00') && await ve(luis, '$7,700.00'), 'Ingresos $10,000, gastos $7,700 y "Te quedan $2,300.00"');
  ok(/Gasto\. Cena con Beto/.test(await fila(luis, /Cena con Beto/).innerText()), 'Cada fila dice si es gasto o ingreso, y su nota');
  await luis.screenshot({ path: join(SALIDA, 'finanzas-personales.png') });

  seccion('Editar, borrar y refrescar');
  await fila(luis, /Cena con Beto/).click();
  await luis.waitForURL(/\/finanzas\/personal\/[0-9a-f-]{36}$/);
  const direccion = luis.url();
  await luis.getByRole('button', { name: 'Editar' }).click();
  await luis.getByRole('textbox', { name: 'Monto' }).fill('6000');
  await luis.getByRole('button', { name: 'Guardar cambios' }).click();
  await luis.waitForURL(RUTA);
  ok(await ve(luis, 'Te quedan $3,300.00'), 'Editar cambia el resumen');
  await fila(luis, /Otros/).click();
  await luis.getByRole('button', { name: 'Borrar' }).click();
  await luis.waitForURL(RUTA);
  ok(await ve(luis, 'Te quedan $4,000.00'), 'Borrar pide confirmación y cambia el resumen');
  sql(`insert into public.movimiento_personal (usuario_id, tipo, categoria, monto_centavos, fecha)
       select id, 'gasto', 'salud', 100000, (now() at time zone 'America/Mexico_City')::date from auth.users where email = '${correoDe('Luis')}'`);
  await luis.getByRole('button', { name: 'Actualizar' }).click();
  await luis.getByText('Movimientos actualizados').waitFor();
  ok(await ve(luis, 'Te quedan $3,000.00'), 'Actualizar trae lo registrado desde otro dispositivo');
  await luis.route('**/rest/v1/movimiento_personal*', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"falla"}' }));
  await luis.getByRole('button', { name: 'Actualizar' }).click();
  await luis.getByRole('button', { name: 'Reintentar' }).waitFor();
  ok(await ve(luis, 'Te quedan $3,000.00'), 'Si Actualizar falla, lo ya cargado sigue junto a Reintentar');
  await luis.unroute('**/rest/v1/movimiento_personal*');

  seccion('Meses');
  ok(await luis.getByRole('button', { name: 'Mes siguiente' }).count() === 0, 'En el mes actual no se puede avanzar');
  await luis.getByRole('button', { name: 'Mes anterior' }).click();
  await luis.getByRole('heading', { name: /^Aún no tienes movimientos en/ }).waitFor();
  await luis.getByRole('button', { name: 'Mes siguiente' }).click();
  ok(await ve(luis, 'Te quedan $3,000.00'), 'Se ve el mes anterior y se puede regresar');

  seccion('Privacidad');
  await ana.goto(RUTA);
  await ana.getByRole('heading', { name: /^Aún no tienes movimientos en/ }).waitFor();
  ok(true, 'Ana, Administradora, no ve los movimientos de Luis');
  await ana.goto(direccion);
  await ana.getByRole('heading', { name: 'Este movimiento ya no está' }).waitFor();
  ok(true, 'Ni abriendo su dirección');
  const sofia = await integrante('Sofia', 'menor');
  await sofia.goto(RUTA);
  await sofia.waitForURL(`${WEB}/finanzas`);
  ok(await sofia.getByRole('heading', { name: 'Mis finanzas' }).count() === 0, 'A un Menor lo regresa a Finanzas');

  seccion('Cambio de cuenta en el mismo navegador');
  await luis.goto(`${WEB}/perfil`);
  await luis.getByRole('button', { name: 'Cerrar sesión' }).click();
  await luis.waitForURL(`${WEB}/`);
  await entrar(correoDe('Ana'), 'casa1234', luis);
  await luis.waitForURL('**/inicio');
  // Anota si algo de Luis aparece en algún momento, aunque sea un instante.
  await luis.addInitScript(() => {
    window.vioAlgoDeLuis = false;
    new MutationObserver(() => { if (document.body?.textContent?.includes('Cena con Beto')) window.vioAlgoDeLuis = true; })
      .observe(document, { childList: true, subtree: true, characterData: true });
  });
  await luis.goto(RUTA);
  await luis.getByRole('heading', { name: /^Aún no tienes movimientos en/ }).waitFor();
  ok(await luis.evaluate(() => window.vioAlgoDeLuis) === false, 'Ana entra donde estaba Luis y no ve nada suyo, ni por un instante');
});
