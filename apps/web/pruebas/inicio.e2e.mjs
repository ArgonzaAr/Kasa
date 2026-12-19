// Inicio en el portal (SPEC 04): resumen del día con Calendario de hoy y mañana, Listas
// activas y Notas; familia recién creada con Invitar; en vivo entre dos personas; lo
// Personal de otro no aparece; cumpleaños automático que no se toca; Menor; Finanzas solo
// para adultos (lo demás de Finanzas se prueba en finanzas.e2e.mjs).
// Contra Supabase local (base, Auth y Realtime). Requisitos y variables: ver comun.mjs.
// Uso: node apps/web/pruebas/inicio.e2e.mjs
import { join } from 'node:path';
import { SALIDA, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, irA, correr, sql, esperar } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
const ZONA = 'America/Mexico_City';
/** El día que está a `n` días de hoy en la zona del navegador de prueba (Ciudad de México), como "2026-12-18". */
function dia(n) {
  const [a, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date()).split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}
/** Un evento de todo el día se guarda a las 12:00 UTC de su fecha. */
const todoElDia = (n) => `${dia(n)}T12:00:00Z`;
const fechaDeHoy = () => {
  const t = new Intl.DateTimeFormat('es-MX', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).replace(',', '');
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const idDe = (nombre) => sql(`select id from auth.users where email = '${correoDe(nombre)}'`);
const esc = (t) => t.replace(/'/g, "''");
/** id de un insert ... returning id (psql agrega la línea "INSERT 0 1"). */
const insertar = (q) => sql(q).split('\n')[0];
const bloque = (p, nombre) => p.getByRole('region', { name: nombre, exact: true }).filter({ visible: true });
const dentro = (p, region, texto) => bloque(p, region).getByText(texto, { exact: false });
const visible = async (loc) => (await loc.filter({ visible: true }).count()) > 0;
/** Espera a que aparezca: cada bloque carga por su cuenta. */
const aparece = async (loc) => Boolean(await esperar(() => visible(loc), 10000));
const vuelveAInicio = async (p) => {
  await irA(p, 'Inicio');
  await bloque(p, 'Calendario').waitFor();
};

await correr('Portal: inicio', async () => {
  seccion('Familia recién creada');
  const ana = await conFamilia('Ana', 'Familia Inicio', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);
  const evento = (duenio, titulo, n, personal = false) => insertar(`insert into public.evento (familia_id, duenio_id, visibilidad, titulo, inicio, todo_el_dia)
    values (${personal ? 'null' : `'${familiaId}'`}, '${duenio}', '${personal ? 'personal' : 'familiar'}', '${esc(titulo)}', '${todoElDia(n)}', true) returning id`);

  await ana.getByRole('heading', { name: 'Tu familia empieza aquí' }).waitFor();
  ok(await ana.getByText(fechaDeHoy(), { exact: true }).isVisible(), `El encabezado muestra la fecha de hoy: "${fechaDeHoy()}"`);
  ok(await ana.getByText(/^Eres Administrador\.$/).isVisible(), 'Y dice "Eres Administrador."');
  ok(await ana.getByText(/llegan? pronto/i).filter({ visible: true }).count() === 0, 'Inicio ya no dice "llega pronto"');
  ok(!(await visible(ana.getByRole('region', { name: 'Calendario', exact: true }))),
    'Quien administra una familia sin nadie más y sin nada ve solo el estado de Invitar');
  await ana.getByRole('link', { name: 'Invitar a tu familia' }).click();
  await ana.waitForURL('**/familia/invitar');
  ok(true, '"Invitar a tu familia" lleva a Invitar');
  await irA(ana, 'Inicio');
  await ana.getByRole('heading', { name: 'Tu familia empieza aquí' }).waitFor();

  seccion('Bloques');
  // Llega en vivo: al aparecer algo en el calendario, Inicio deja el estado de Invitar y muestra los bloques.
  const posadaId = evento(anaId, 'Posada de la cuadra', 0);
  ok(Boolean(await esperar(() => visible(dentro(ana, 'Hoy', 'Posada de la cuadra')), 10000)),
    'Un evento de hoy aparece en Hoy, sin recargar, y deja atrás el estado de Invitar');
  const lista = insertar(`insert into public.lista (familia_id, duenio_id, visibilidad, nombre, tipo) values ('${familiaId}', '${anaId}', 'familiar', 'Súper de la semana', 'compras') returning id`);
  sql(`insert into public.articulo_lista (lista_id, texto) values ('${lista}', 'Leche')`);
  sql(`insert into public.nota (familia_id, duenio_id, visibilidad, titulo, contenido, fijada, actualizado_en)
    values ('${familiaId}', '${anaId}', 'familiar', 'Clave del wifi', '{"tipo":"texto","texto":"kasa-2026"}', true, now() - interval '30 days')`);
  sql(`insert into public.nota (familia_id, duenio_id, visibilidad, titulo, contenido) values ('${familiaId}', '${anaId}', 'familiar', 'Recado de hoy', '{"tipo":"texto","texto":"Pasar por pan"}')`);
  await ana.reload();
  await bloque(ana, 'Calendario').waitFor();
  ok(await aparece(dentro(ana, 'Listas activas', 'Súper de la semana')) && await visible(dentro(ana, 'Listas activas', '1 pendiente')),
    'La lista con un pendiente aparece en Listas activas y dice cuántos le faltan');
  await dentro(ana, 'Notas', 'Recado de hoy').first().waitFor();
  const notas = await bloque(ana, 'Notas').getByRole('heading', { level: 3 }).allInnerTexts();
  ok(notas[0] === 'Clave del wifi' && notas[1] === 'Recado de hoy', `La nota fijada sale antes que una más reciente sin fijar: ${notas.join(', ')}`);
  ok(await dentro(ana, 'Mañana', 'Nada para mañana').isVisible(), 'Mañana tiene su propio recuadro, vacío por ahora');
  await ana.screenshot({ path: join(SALIDA, 'inicio-bloques.png'), fullPage: true });

  seccion('En vivo con otra persona');
  const correoLuis = await cuentaConfirmada('Luis');
  const luisId = idDe('Luis');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${luisId}', '${familiaId}', 'miembro')`);
  sql(`update public.usuario set color = 'verde' where id = '${luisId}'`);
  const luis = await entrar(correoLuis, 'casa1234', await contexto(ANCHO));
  await luis.waitForURL('**/inicio');
  await bloque(luis, 'Calendario').waitFor();
  ok(await aparece(dentro(luis, 'Hoy', 'Posada de la cuadra')), 'Luis ve en su Inicio el evento familiar de Ana');
  evento(luisId, 'Cena en casa de los abuelos', 1);
  ok(Boolean(await esperar(() => visible(dentro(ana, 'Mañana', 'Cena en casa de los abuelos')), 10000)),
    'Un evento familiar que Luis crea para mañana aparece en el Mañana de Ana sin recargar');
  evento(luisId, 'Dentista de Luis', 0, true);
  evento(anaId, 'Fiesta de pasado mañana', 2);
  await esperar(() => visible(dentro(luis, 'Hoy', 'Dentista de Luis')), 10000);
  await ana.reload();
  await dentro(ana, 'Mañana', 'Cena en casa de los abuelos').first().waitFor();
  ok(await visible(dentro(luis, 'Hoy', 'Dentista de Luis')) && !(await visible(dentro(ana, 'Calendario', 'Dentista de Luis'))),
    'El evento personal de Luis sale en su Inicio y nunca en el de Ana');
  ok(!(await visible(dentro(ana, 'Calendario', 'Fiesta de pasado mañana'))), 'Un evento de pasado mañana no aparece en Inicio');

  seccion('Cumpleaños y eventos');
  sql(`update public.usuario set fecha_nacimiento = '1990-${dia(0).slice(5)}' where id = '${luisId}'`);
  await ana.reload();
  await dentro(ana, 'Hoy', 'Cumpleaños de Luis').first().waitFor();
  ok(await bloque(ana, 'Hoy').getByRole('link', { name: /Cumpleaños de Luis/ }).count() === 0
    && await bloque(ana, 'Hoy').getByRole('button', { name: /Cumpleaños de Luis/ }).count() === 0,
  'El cumpleaños automático de Luis sale en Hoy y no es un enlace ni un botón');
  await bloque(ana, 'Hoy').getByRole('link', { name: /Posada de la cuadra/ }).click();
  await ana.waitForURL(`**/calendario/${posadaId}`);
  ok(true, 'Tocar un evento normal abre su página');
  await vuelveAInicio(ana);

  seccion('Listas en vivo');
  sql(`update public.articulo_lista set hecho = true where lista_id = '${lista}'`);
  ok(Boolean(await esperar(async () => !(await visible(dentro(ana, 'Listas activas', 'Súper de la semana'))), 10000)),
    'Al tachar el último pendiente, la lista sale de Listas activas sin recargar');
  ok(await dentro(ana, 'Listas activas', 'Todo hecho en tus listas').isVisible(), 'Y el bloque dice que todo está hecho');

  seccion('Menor y Finanzas');
  const correoSofi = await cuentaConfirmada('Sofia');
  const sofiId = idDe('Sofia');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${sofiId}', '${familiaId}', 'menor')`);
  const sofi = await entrar(correoSofi, 'casa1234', await contexto(ANCHO));
  await sofi.waitForURL('**/inicio');
  await bloque(sofi, 'Calendario').waitFor();
  ok(await aparece(dentro(sofi, 'Hoy', 'Posada de la cuadra')) && await aparece(dentro(sofi, 'Notas', 'Clave del wifi'))
    && await sofi.getByText(/^Eres Menor\.$/).isVisible(),
  'Sofía (Menor) ve los bloques con lo familiar');
  ok(!(await visible(sofi.getByRole('link', { name: 'Invitar a tu familia' }))) && !(await visible(dentro(sofi, 'Calendario', 'Dentista de Luis'))),
    'Sin el estado de Invitar y sin lo personal de otros');
  ok(await aparece(dentro(ana, 'Finanzas', 'Todavía no hay gastos este mes')) && await bloque(ana, 'Finanzas').getByRole('link', { name: 'Registrar gasto' }).isVisible(),
    'Ana ve el bloque de Finanzas, vacío y con Registrar gasto');
  ok(await sofi.getByRole('main').filter({ visible: true }).getByText(/finanzas|gasto/i).count() === 0, 'El Inicio de Sofía (Menor) no muestra nada de Finanzas');
  await sofi.screenshot({ path: join(SALIDA, 'inicio-menor.png'), fullPage: true });
});
