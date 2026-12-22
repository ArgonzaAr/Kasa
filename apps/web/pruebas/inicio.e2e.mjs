// Inicio en el portal (SPEC 04 y 16): resumen del día con Quién tiene qué hoy, Hoy y mañana,
// Falta del súper, Listas activas y Notas; familia recién creada con Invitar; en vivo entre dos personas; lo
// Personal de otro no aparece; cumpleaños automático que no se toca; Menor; Finanzas solo
// para adultos (lo demás de Finanzas se prueba en finanzas.e2e.mjs).
// Contra Supabase local (base, Auth y Realtime). Requisitos y variables: ver comun.mjs.
// Uso: node apps/web/pruebas/inicio.e2e.mjs
import { join } from 'node:path';
import { SALIDA, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, irA, correr, sql, esperar, pronto } from './comun.mjs';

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
  await bloque(p, 'Hoy y mañana').waitFor();
};

await correr('Portal: inicio', async () => {
  seccion('Familia recién creada');
  const ana = await conFamilia('Ana', 'Familia Inicio', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);
  const evento = (duenio, titulo, n, personal = false) => insertar(`insert into public.evento (familia_id, duenio_id, visibilidad, titulo, inicio, todo_el_dia)
    values (${personal ? 'null' : `'${familiaId}'`}, '${duenio}', '${personal ? 'personal' : 'familiar'}', '${esc(titulo)}', '${todoElDia(n)}', true) returning id`);

  await ana.getByRole('heading', { name: 'Tu familia empieza aquí' }).waitFor();
  ok(await pronto(async () => await ana.getByText(fechaDeHoy(), { exact: true }).isVisible()), `El encabezado muestra la fecha de hoy: "${fechaDeHoy()}"`);
  ok(await pronto(async () => await ana.getByText(/^Eres Administrador\.$/).isVisible()), 'Y dice "Eres Administrador."');
  ok(await pronto(async () => await ana.getByText(/llegan? pronto/i).filter({ visible: true }).count() === 0), 'Inicio ya no dice "llega pronto"');
  ok(await pronto(async () => !(await visible(ana.getByRole('region', { name: 'Hoy y mañana', exact: true })))),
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
  // La familia nace con su lista Súper (Compras): es la que usa Falta del súper.
  const lista = sql(`select id from public.lista where familia_id = '${familiaId}' and nombre = 'Súper'`);
  sql(`insert into public.articulo_lista (lista_id, texto) values ('${lista}', 'Leche')`);
  sql(`insert into public.nota (familia_id, duenio_id, visibilidad, titulo, contenido, fijada, actualizado_en)
    values ('${familiaId}', '${anaId}', 'familiar', 'Clave del wifi', '{"tipo":"texto","texto":"kasa-2026"}', true, now() - interval '30 days')`);
  sql(`insert into public.nota (familia_id, duenio_id, visibilidad, titulo, contenido) values ('${familiaId}', '${anaId}', 'familiar', 'Recado de hoy', '{"tipo":"texto","texto":"Pasar por pan"}')`);
  await ana.reload();
  await bloque(ana, 'Hoy y mañana').waitFor();
  ok(await aparece(dentro(ana, 'Listas activas', 'Súper')) && await visible(dentro(ana, 'Listas activas', '1 pendiente')),
    'La lista con un pendiente aparece en Listas activas y dice cuántos le faltan');
  await dentro(ana, 'Notas', 'Recado de hoy').first().waitFor();
  const notas = await bloque(ana, 'Notas').getByRole('heading', { level: 3 }).allInnerTexts();
  ok(notas[0] === 'Clave del wifi' && notas[1] === 'Recado de hoy', `La nota fijada sale antes que una más reciente sin fijar: ${notas.join(', ')}`);
  ok(await pronto(async () => await dentro(ana, 'Mañana', 'Nada para mañana').isVisible()), 'Mañana tiene su propio recuadro, vacío por ahora');
  ok(await aparece(dentro(ana, 'Falta del súper', 'Leche')), 'Falta del súper muestra lo pendiente de la lista de Compras (SPEC 16)');
  ok(await aparece(dentro(ana, 'Quién tiene qué hoy', 'Posada de la cuadra, todo el día')) && await visible(dentro(ana, 'Quién tiene qué hoy', 'Tú')),
    'Quién tiene qué hoy: la tarjeta de Ana dice "Tú" y lo que le toca');
  await ana.screenshot({ path: join(SALIDA, 'inicio-bloques.png'), fullPage: true });

  seccion('En vivo con otra persona');
  const correoLuis = await cuentaConfirmada('Luis');
  const luisId = idDe('Luis');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${luisId}', '${familiaId}', 'miembro')`);
  sql(`update public.usuario set color = 'verde' where id = '${luisId}'`);
  const luis = await entrar(correoLuis, 'casa1234', await contexto(ANCHO));
  await luis.waitForURL('**/inicio');
  await bloque(luis, 'Hoy y mañana').waitFor();
  ok(await aparece(dentro(luis, 'Hoy', 'Posada de la cuadra')), 'Luis ve en su Inicio el evento familiar de Ana');
  evento(luisId, 'Cena en casa de los abuelos', 1);
  ok(Boolean(await esperar(() => visible(dentro(ana, 'Mañana', 'Cena en casa de los abuelos')), 10000)),
    'Un evento familiar que Luis crea para mañana aparece en el Mañana de Ana sin recargar');
  evento(luisId, 'Dentista de Luis', 0, true);
  evento(anaId, 'Fiesta de pasado mañana', 2);
  await esperar(() => visible(dentro(luis, 'Hoy', 'Dentista de Luis')), 10000);
  await ana.reload();
  await dentro(ana, 'Mañana', 'Cena en casa de los abuelos').first().waitFor();
  ok(await pronto(async () => await visible(dentro(luis, 'Hoy', 'Dentista de Luis')) && !(await visible(dentro(ana, 'Hoy y mañana', 'Dentista de Luis')))),
    'El evento personal de Luis sale en su Inicio y nunca en el de Ana');
  ok(await pronto(async () => !(await visible(dentro(ana, 'Hoy y mañana', 'Fiesta de pasado mañana')))), 'Un evento de pasado mañana no aparece en Inicio');

  seccion('Cumpleaños y eventos');
  sql(`update public.usuario set fecha_nacimiento = '1990-${dia(0).slice(5)}' where id = '${luisId}'`);
  await ana.reload();
  await dentro(ana, 'Hoy', 'Cumpleaños de Luis').first().waitFor();
  ok(await pronto(async () => await bloque(ana, 'Hoy').getByRole('link', { name: /Cumpleaños de Luis/ }).count() === 0
    && await bloque(ana, 'Hoy').getByRole('button', { name: /Cumpleaños de Luis/ }).count() === 0),
  'El cumpleaños automático de Luis sale en Hoy y no es un enlace ni un botón');
  await bloque(ana, 'Hoy').getByRole('link', { name: /Posada de la cuadra/ }).click();
  await ana.waitForURL(`**/calendario/${posadaId}`);
  ok(true, 'Tocar un evento normal abre su página');
  await vuelveAInicio(ana);

  seccion('Listas en vivo');
  sql(`update public.articulo_lista set hecho = true where lista_id = '${lista}'`);
  ok(Boolean(await esperar(async () => !(await visible(dentro(ana, 'Listas activas', 'Súper'))), 10000)),
    'Al tachar el último pendiente, la lista sale de Listas activas sin recargar');
  ok(await pronto(async () => await dentro(ana, 'Listas activas', 'Todo hecho en tus listas').isVisible()), 'Y el bloque dice que todo está hecho');
  ok(await aparece(dentro(ana, 'Falta del súper', 'Ya está todo comprado.')), 'Y Falta del súper dice "Ya está todo comprado." sin recargar');

  seccion('Menor y Finanzas');
  const correoSofi = await cuentaConfirmada('Sofia');
  const sofiId = idDe('Sofia');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${sofiId}', '${familiaId}', 'menor')`);
  const sofi = await entrar(correoSofi, 'casa1234', await contexto(ANCHO));
  await sofi.waitForURL('**/inicio');
  await bloque(sofi, 'Hoy y mañana').waitFor();
  ok(await aparece(dentro(sofi, 'Hoy', 'Posada de la cuadra')) && await aparece(dentro(sofi, 'Notas', 'Clave del wifi'))
    && await sofi.getByText(/^Eres Menor\.$/).isVisible(),
  'Sofía (Menor) ve los bloques con lo familiar');
  ok(await pronto(async () => !(await visible(sofi.getByRole('link', { name: 'Invitar a tu familia' }))) && !(await visible(dentro(sofi, 'Hoy y mañana', 'Dentista de Luis')))),
    'Sin el estado de Invitar y sin lo personal de otros');
  ok(await aparece(dentro(ana, 'Finanzas', 'Todavía no hay gastos este mes')) && await bloque(ana, 'Finanzas').getByRole('link', { name: 'Registrar gasto' }).isVisible(),
    'Ana ve el bloque de Finanzas, vacío y con Registrar gasto');
  ok(await pronto(async () => await sofi.getByRole('main').filter({ visible: true }).getByText(/finanzas|gasto/i).count() === 0), 'El Inicio de Sofía (Menor) no muestra nada de Finanzas');
  await sofi.screenshot({ path: join(SALIDA, 'inicio-menor.png'), fullPage: true });

  seccion('Quién tiene qué hoy (SPEC 16)');
  // Solo la junta en el día: lo de todo el día de antes contaría primero.
  sql(`delete from public.evento where familia_id = '${familiaId}' or duenio_id in ('${anaId}', '${luisId}')`);
  sql(`update public.usuario set fecha_nacimiento = null where id = '${luisId}'`);
  const junta = insertar(`insert into public.evento (familia_id, duenio_id, visibilidad, titulo, inicio, todo_el_dia)
    values ('${familiaId}', '${anaId}', 'familiar', 'Junta escolar', timestamptz '${dia(0)} 19:00 ${ZONA}', false) returning id`);
  sql(`insert into public.evento_participante (evento_id, usuario_id) values ('${junta}', '${anaId}'), ('${junta}', '${luisId}')`);
  await ana.reload();
  const tarjeta = (p, nombre) => bloque(p, 'Quién tiene qué hoy').getByRole('listitem').filter({ hasText: nombre });
  // La de Ana sale enseguida (ella la creó); la de Luis espera a saber quién va.
  const dice = async (nombre) => (await tarjeta(ana, nombre).innerText()).includes('Junta escolar a las 19:00');
  ok(Boolean(await esperar(async () => await dice('Tú') && await dice('Luis'), 10000)),
    'Con la junta a las 19:00 para Ana y Luis, las dos tarjetas lo dicen');
  ok(await pronto(async () => (await tarjeta(ana, 'Sofia').innerText()).includes('Día libre')), 'Y la de Sofía dice "Día libre"');
  await ana.screenshot({ path: join(SALIDA, 'inicio-quien.png'), fullPage: true });
});
