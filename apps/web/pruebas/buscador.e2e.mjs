// Buscador del portal (SPEC 22): desde el encabezado de cualquier sección se encuentran notas,
// eventos y gastos con lo que cada quien puede ver (lo decide la base), sin importar acentos ni
// mayúsculas; combobox con el teclado; en pantallas angostas, su propio renglón sin tapar el +.
// Contra Supabase local. Requisitos y variables: ver comun.mjs.
// Uso: node apps/web/pruebas/buscador.e2e.mjs
import { join } from 'node:path';
import { SALIDA, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, irA, correr, sql, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
const NOMBRE = 'Buscar notas, eventos y gastos';
/** id de un insert ... returning id (psql agrega la línea "INSERT 0 1"). */
const insertar = (q) => sql(q).split('\n')[0];
const idDe = (nombre) => sql(`select id from auth.users where email = '${correoDe(nombre)}'`);
// Inicio y las páginas que ya se abrieron siguen ocultas en el DOM (cacheComponents): solo lo visible.
const campo = (p) => p.getByRole('combobox', { name: NOMBRE }).filter({ visible: true });
const grupo = (p, nombre) => p.getByRole('group', { name: nombre, exact: true }).filter({ visible: true });
const opciones = (p, nombre) => grupo(p, nombre).getByRole('option');
const textos = async (p, nombre) => (await opciones(p, nombre).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
const panelAbierto = async (p) => await campo(p).getAttribute('aria-expanded') === 'true';
/** Todos los buscadores, también los de las páginas ocultas, vacíos y cerrados. */
const todosVacios = (p) => p.locator(`input[aria-label="${NOMBRE}"]`).evaluateAll((els) => els.length > 0 && els.every((e) => e.value === '' && e.getAttribute('aria-expanded') === 'false'));
// El mensaje sale en el panel y también lo anuncia la región de estado (oculta, pero de 1 × 1).
const mensaje = (p, texto) => p.locator('p').filter({ hasText: texto }).filter({ visible: true });
const anunciado = async (p, texto) => (await p.getByRole('status').filter({ hasText: texto }).count()) > 0;

async function buscar(p, texto) {
  await campo(p).fill('');
  await campo(p).fill(texto);
}

await correr('Portal: buscador', async () => {
  seccion('Preparar la familia');
  const ana = await conFamilia('Ana', 'Familia Buscador', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);
  const correoLuis = await cuentaConfirmada('Luis');
  const luisId = idDe('Luis');
  const correoSofi = await cuentaConfirmada('Sofia');
  const sofiId = idDe('Sofia');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${luisId}', '${familiaId}', 'miembro'), ('${sofiId}', '${familiaId}', 'menor')`);
  const super_ = insertar(`insert into public.categoria (familia_id, nombre, icono) values ('${familiaId}', 'Súper', 'comida') returning id`);
  const dentista = insertar(`insert into public.evento (familia_id, duenio_id, visibilidad, titulo, inicio)
    values ('${familiaId}', '${anaId}', 'familiar', 'Dentista de Sofía', now() + interval '3 days') returning id`);
  sql(`insert into public.nota (familia_id, duenio_id, visibilidad, titulo, contenido)
    values ('${familiaId}', '${anaId}', 'familiar', 'Café para la oficina', '{"tipo":"texto","texto":"Dos bolsas"}')`);
  const notaCasillas = insertar(`insert into public.nota (familia_id, duenio_id, visibilidad, titulo, contenido)
    values ('${familiaId}', '${anaId}', 'familiar', 'Ferretería', '{"tipo":"casillas","casillas":[{"id":"c1","texto":"Tornillos largos","hecha":false}]}') returning id`);
  sql(`insert into public.nota (duenio_id, visibilidad, titulo, contenido)
    values ('${luisId}', 'personal', 'Regalo sorpresa para Ana', '{"tipo":"texto","texto":"Unos aretes"}')`);
  const gastoCafe = insertar(`insert into public.gasto (familia_id, pago_usuario_id, creado_por, monto_centavos, fecha, nota)
    values ('${familiaId}', '${anaId}', '${anaId}', 4500, current_date, 'Café') returning id`);
  sql(`insert into public.gasto (familia_id, categoria_id, pago_usuario_id, creado_por, monto_centavos, fecha, nota)
    values ('${familiaId}', '${super_}', '${anaId}', '${anaId}', 125000, current_date - 1, 'Despensa de la semana')`);
  sql(`insert into public.gasto (familia_id, categoria_id, pago_usuario_id, beneficiario_id, creado_por, monto_centavos, fecha, nota)
    values ('${familiaId}', '${super_}', '${sofiId}', '${sofiId}', '${sofiId}', 3000, current_date, 'Dulces')`);
  ok(true, 'Ana, Luis (Miembro) y Sofía (Menor), con notas, un evento y gastos');

  seccion('Buscar desde Inicio');
  await ana.reload();
  await campo(ana).waitFor();
  ok(await pronto(async () => await campo(ana).getAttribute('placeholder') === NOMBRE), `El encabezado de Inicio tiene el campo "${NOMBRE}"`);
  const caja = await campo(ana).locator('..').boundingBox();
  ok(!!caja && caja.height >= 44 && Math.round(caja.width) === 280, `Mide 280 de ancho y al menos 44 de alto (${caja?.width}×${caja?.height})`);
  await buscar(ana, 'dentista');
  ok(await pronto(async () => (await textos(ana, 'Eventos')).some((t) => t.startsWith('Dentista de Sofía'))), '"dentista" encuentra el evento "Dentista de Sofía" en Eventos');
  ok(await pronto(async () => await grupo(ana, 'Notas').count() === 0 && await grupo(ana, 'Gastos').count() === 0), 'Los grupos sin resultados no se muestran');
  const fecha = (await textos(ana, 'Eventos'))[0];
  ok(/^Dentista de Sofía (Lun|Mar|Mié|Jue|Vie|Sáb|Dom) \d{1,2} de [a-z]+.*, \d{1,2}:\d{2}/.test(fecha), `Con su fecha y hora: ${fecha}`);
  ok(await campo(ana).getAttribute('role') === 'combobox' && await panelAbierto(ana), 'El campo se anuncia como combobox, con el panel abierto');
  await campo(ana).press('ArrowDown');
  const primera = opciones(ana, 'Eventos').first();
  ok(await pronto(async () => await primera.getAttribute('aria-selected') === 'true'
      && await campo(ana).getAttribute('aria-activedescendant') === await primera.getAttribute('id')),
    'Flecha abajo elige el primer resultado (aria-selected)');
  const alto = (await primera.boundingBox())?.height ?? 0;
  ok(alto >= 44, `Cada resultado mide al menos 44 de alto (${alto})`);
  await campo(ana).press('Enter');
  await ana.waitForURL(`**/calendario/${dentista}`);
  ok(true, 'Enter lo abre en /calendario/<id>');
  ok(await pronto(() => todosVacios(ana)), 'Al abrirlo se cierra el panel y se borra el texto');
  await irA(ana, 'Inicio');
  ok(await pronto(async () => await campo(ana).inputValue() === '' && !(await panelAbierto(ana))), 'Y así sigue al volver a Inicio');

  seccion('Acentos, mayúsculas y casillas');
  await buscar(ana, 'cafe');
  ok(await pronto(async () => (await textos(ana, 'Notas')).some((t) => t === 'Café para la oficina Familiar')),
    '"cafe" encuentra la nota "Café para la oficina", que dice si es Familiar');
  ok(await pronto(async () => (await textos(ana, 'Gastos')).some((t) => t.startsWith('Sin categoría · Café · $45.00'))), 'Y el gasto con la nota "Café"');
  await buscar(ana, 'SÚPER');
  ok(await pronto(async () => {
    const t = await textos(ana, 'Gastos');
    return t.length === 2 && t[0].startsWith('Súper · Dulces · $30.00') && t[1].startsWith('Súper · Despensa de la semana · $1,250.00');
  }), '"SÚPER" encuentra los gastos de la categoría Súper, el más reciente arriba');
  await buscar(ana, 'tornillos');
  ok(await pronto(async () => (await textos(ana, 'Notas')).some((t) => t.startsWith('Ferretería'))), 'Una palabra que solo está en una casilla encuentra esa nota');
  await opciones(ana, 'Notas').first().click();
  await ana.waitForURL(`**/notas/${notaCasillas}`);
  ok(await pronto(() => todosVacios(ana)), 'Con un clic también se abre, en /notas/<id>, y el buscador queda vacío');

  seccion('Lo que ve cada quien');
  await buscar(ana, 'sorpresa');
  ok(await pronto(async () => await mensaje(ana, 'Nada coincide con «sorpresa».').count() === 1 && await anunciado(ana, 'Nada coincide con «sorpresa».')),
    'Ana (Administradora) no encuentra la nota Personal de Luis con la palabra exacta');
  const luis = await entrar(correoLuis, 'casa1234', await contexto(ANCHO));
  await luis.waitForURL('**/inicio');
  await buscar(luis, 'sorpresa');
  ok(await pronto(async () => (await textos(luis, 'Notas')).some((t) => t === 'Regalo sorpresa para Ana Personal')), 'Luis sí la encuentra, y dice que es Personal');
  await buscar(luis, 'super');
  ok(await pronto(async () => (await textos(luis, 'Gastos')).length === 2), 'Luis (Miembro) encuentra los gastos de la familia, como en Finanzas');
  const sofi = await entrar(correoSofi, 'casa1234', await contexto(ANCHO));
  await sofi.waitForURL('**/inicio');
  await buscar(sofi, 'super');
  ok(await pronto(async () => { const t = await textos(sofi, 'Gastos'); return t.length === 1 && t[0].startsWith('Súper · Dulces'); }),
    'Sofía (Menor) solo encuentra sus gastos');
  await buscar(sofi, 'cafe');
  ok(await pronto(async () => (await textos(sofi, 'Notas')).length === 1 && await grupo(sofi, 'Gastos').count() === 0),
    'Y no los de Ana, aunque sí la nota familiar');

  seccion('Cuándo busca y el teclado');
  await irA(ana, 'Finanzas');
  await buscar(ana, 'c');
  await ana.waitForTimeout(800);
  ok(!(await panelAbierto(ana)) && await opciones(ana, 'Notas').count() === 0, 'Con una letra no se busca');
  await buscar(ana, 'zzqxw');
  ok(await pronto(async () => await mensaje(ana, 'Nada coincide con «zzqxw».').count() === 1 && await anunciado(ana, 'Nada coincide con «zzqxw».')), 'Con una palabra que no existe sale "Nada coincide con «…»."');
  await buscar(ana, 'cafe');
  await opciones(ana, 'Gastos').first().waitFor();
  await campo(ana).press('Escape');
  ok(await pronto(async () => !(await panelAbierto(ana)) && await campo(ana).inputValue() === 'cafe'), 'Escape cierra el panel y deja el texto');
  await campo(ana).press('Escape');
  ok(await pronto(async () => await campo(ana).inputValue() === ''), 'Con el panel cerrado, Escape borra el texto');
  await buscar(ana, 'cafe');
  await opciones(ana, 'Gastos').first().waitFor();
  await campo(ana).press('ArrowUp');
  ok(await pronto(async () => await opciones(ana, 'Gastos').last().getAttribute('aria-selected') === 'true'), 'Flecha arriba elige el último');
  await campo(ana).press('ArrowDown');
  ok(await pronto(async () => await opciones(ana, 'Notas').first().getAttribute('aria-selected') === 'true'), 'Y flecha abajo regresa al primero');
  await campo(ana).press('ArrowUp');
  await campo(ana).press('Enter');
  await ana.waitForURL(`**/finanzas/${gastoCafe}`);
  ok(true, 'Enter abre el gasto en /finanzas/<id>');

  seccion('Pantalla angosta');
  const tel = await entrar(correoLuis, 'casa1234', await contexto({ viewport: { width: 390, height: 844 } }));
  await tel.waitForURL('**/inicio');
  await campo(tel).waitFor();
  const titulo = await tel.getByRole('heading', { level: 1 }).filter({ visible: true }).boundingBox();
  const renglon = await campo(tel).locator('..').boundingBox();
  ok(!!titulo && !!renglon && renglon.y >= titulo.y + titulo.height && renglon.width >= 390 - 64,
    `En 390 de ancho el buscador baja a su renglón, a todo lo ancho, debajo del título (${renglon?.width} de ancho)`);
  await buscar(tel, 'super');
  await opciones(tel, 'Gastos').first().waitFor();
  const mas = tel.getByRole('button', { name: 'Agregar', exact: true }).filter({ visible: true }).first();
  const cajaMas = await mas.boundingBox();
  const encima = await tel.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-haspopup') ?? null,
    [cajaMas.x + cajaMas.width / 2, cajaMas.y + cajaMas.height / 2]);
  ok(encima === 'dialog', 'Con el panel abierto, el + de la barra inferior sigue a la vista y se puede tocar');
  await tel.screenshot({ path: join(SALIDA, 'buscador-telefono.png') });
  await ana.screenshot({ path: join(SALIDA, 'buscador.png') });
});
