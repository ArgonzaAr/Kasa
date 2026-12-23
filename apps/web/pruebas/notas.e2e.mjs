// Notas en el portal (Fase 3, Sprint 1): crear de texto y de casillas, Familiar o
// Personal, en vivo entre dos personas, permisos del Menor, editar con aviso de cambio
// ajeno, fijar y borrar. Contra Supabase local (base, Auth y Realtime).
// Requisitos y variables: ver comun.mjs.
// Uso: node apps/web/pruebas/notas.e2e.mjs
import { join } from 'node:path';
import { elegirCompleto, botonAgregar, WEB, SALIDA, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, irA, correr, sql, esperar, textoAlerta, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
// Solo lo visible: Inicio (oculto por cacheComponents) también muestra las tarjetas de las notas.
const tarjeta = (p, titulo) => p.getByRole('link', { name: new RegExp(titulo) }).filter({ visible: true });
const enNota = (p) => p.waitForURL(/\/notas\/[0-9a-f-]{36}$/);

await correr('Portal: notas', async () => {
  seccion('Sin notas');
  const ana = await conFamilia('Ana', 'Familia Notas', ANCHO);
  const familiaId = sql(`select m.familia_id from public.membresia m join auth.users u on u.id = m.usuario_id where u.email = '${correoDe('Ana')}'`);
  await irA(ana, 'Notas');
  await ana.getByRole('heading', { name: 'Todavía no hay notas' }).waitFor();
  ok(true, 'Notas sin nada muestra un estado vacío con una frase y una acción');

  seccion('Crear');
  await ana.getByRole('link', { name: 'Escribir una nota' }).click();
  await ana.waitForURL('**/notas/nueva');
  await ana.getByRole('button', { name: 'Guardar nota' }).click();
  ok(await pronto(async () => (await textoAlerta(ana)).includes('Escribe un título')), 'Una nota vacía no se guarda y dice por qué');
  ok(await pronto(async () => await ana.getByRole('radio', { name: 'Familiar' }).getAttribute('aria-checked') === 'true'), 'Una nota nueva es Familiar de entrada');
  await ana.getByLabel('Título').fill('Clave del wifi');
  await ana.getByLabel('Nota', { exact: true }).fill('Red: Casa\nClave: kasa1234');
  await ana.getByRole('button', { name: 'Guardar nota' }).click();
  await ana.waitForURL('**/notas');
  await ana.getByText('Nota guardada').waitFor();
  ok(await esperar(async () => await tarjeta(ana, 'Clave del wifi').count() > 0), 'Al guardar regresa a Notas con el aviso "Nota guardada" y la nota en la lista');

  await botonAgregar(ana).click();
  await elegirCompleto(ana, 'Nota');
  await ana.waitForURL('**/notas/nueva');
  await ana.getByLabel('Título').fill('Regalo sorpresa para Luis');
  await ana.getByLabel('Nota', { exact: true }).fill('Unos audífonos');
  await ana.getByRole('radio', { name: 'Personal' }).click();
  await ana.getByRole('button', { name: 'Guardar nota' }).click();
  await ana.waitForURL('**/notas');
  await tarjeta(ana, 'Regalo sorpresa').waitFor();
  ok(await pronto(async () => /Personal/.test(await tarjeta(ana, 'Regalo sorpresa').innerText())), 'Desde el + se crea una nota Personal, y la tarjeta lo dice');
  ok(sql(`select familia_id is null from public.nota where titulo = 'Regalo sorpresa para Luis' and duenio_id =
            (select id from auth.users where email = '${correoDe('Ana')}')`) === 't', 'Lo Personal se guarda sin familia (RN-15)');
  await ana.screenshot({ path: join(SALIDA, 'notas-lista.png') });

  // El portal oculta las páginas en lugar de cerrarlas (cacheComponents): la tercera vez
  // Nueva nota debe abrir vacía, no con lo de antes ni con el botón en "Un momento…".
  await ana.getByRole('link', { name: '+ Nueva nota' }).click();
  await ana.waitForURL('**/notas/nueva');
  const guardarNota = ana.getByRole('button', { name: 'Guardar nota' });
  ok(await pronto(async () => await ana.getByLabel('Título').inputValue() === ''
      && await ana.getByRole('radio', { name: 'Familiar' }).getAttribute('aria-checked') === 'true'
      && await guardarNota.count() === 1 && await guardarNota.isEnabled()),
    'Al volver a Nueva nota, el formulario está vacío, es Familiar y "Guardar nota" está disponible');
  await ana.getByRole('button', { name: 'Cancelar' }).click();
  await ana.waitForURL('**/notas');

  seccion('Otra persona de la familia');
  async function integrante(nombre, rol) {
    const correo = await cuentaConfirmada(nombre);
    sql(`insert into public.membresia (usuario_id, familia_id, rol) select id, '${familiaId}', '${rol}' from auth.users where email = '${correo}'`);
    const p = await entrar(correo, 'casa1234', await contexto(ANCHO));
    await p.waitForURL('**/inicio');
    return p;
  }
  const luis = await integrante('Luis', 'miembro');
  await irA(luis, 'Notas');
  await tarjeta(luis, 'Clave del wifi').waitFor();
  ok(await pronto(async () => await luis.getByText('Regalo sorpresa para Luis').count() === 0), 'Luis ve la nota familiar de Ana, no la personal');
  const idPersonal = sql(`select id from public.nota where titulo = 'Regalo sorpresa para Luis' and duenio_id =
                           (select id from auth.users where email = '${correoDe('Ana')}')`);
  await luis.goto(`${WEB}/notas/${idPersonal}`);
  await luis.getByRole('heading', { name: 'Esta nota ya no está' }).waitFor();
  ok(true, 'Ni abriendo su dirección: Luis no ve la nota personal de Ana');

  seccion('En vivo');
  await irA(luis, 'Notas');
  await tarjeta(luis, 'Clave del wifi').waitFor();
  await ana.getByRole('link', { name: '+ Nueva nota' }).click();
  await ana.getByLabel('Título').fill('Súper del sábado');
  await ana.getByRole('radio', { name: 'Casillas' }).click();
  await ana.getByLabel('Casilla 1', { exact: true }).fill('Leche');
  await ana.getByLabel('Casilla 1', { exact: true }).press('Enter');
  await ana.getByLabel('Casilla 2', { exact: true }).fill('Pan');
  await ana.getByRole('button', { name: 'Guardar nota' }).click();
  await ana.waitForURL('**/notas');
  ok(await esperar(async () => await tarjeta(luis, 'Súper del sábado').count() > 0), 'Luis ve la nota nueva de Ana sin recargar');
  ok(await pronto(async () => /0 de 2/.test(await tarjeta(luis, 'Súper del sábado').innerText())), 'La tarjeta dice cuántas casillas van hechas');

  seccion('Buscar en notas (SPEC 19)');
  const buscar = ana.getByRole('searchbox', { name: 'Buscar en notas' }).filter({ visible: true });
  await buscar.fill('WIFI');
  ok(await pronto(async () => await tarjeta(ana, 'Clave del wifi').count() === 1 && await tarjeta(ana, 'Súper del sábado').count() === 0),
    'Buscar "WIFI" deja solo la clave del wifi, sin importar mayúsculas');
  await buscar.fill('leche');
  ok(await pronto(async () => await tarjeta(ana, 'Súper del sábado').count() === 1 && await tarjeta(ana, 'Clave del wifi').count() === 0),
    'Una palabra que solo está en una casilla encuentra esa nota');
  await buscar.fill('pasaporte');
  ok(await pronto(async () => await ana.getByText('Ninguna nota tiene «pasaporte».').filter({ visible: true }).isVisible()), 'Sin resultados, lo dice');
  await buscar.fill('');
  const [cajaLista, cajaNota] = await Promise.all([
    ana.getByRole('region', { name: 'Tus notas' }).filter({ visible: true }).boundingBox(),
    ana.getByRole('main').filter({ visible: true }).getByRole('article').first().boundingBox(),
  ]);
  ok(Boolean(cajaLista && cajaNota && cajaNota.x > cajaLista.x + cajaLista.width), 'En la computadora, la nota abierta va a la derecha de Tus notas');

  await tarjeta(ana, 'Súper del sábado').click();
  await enNota(ana);
  await tarjeta(luis, 'Súper del sábado').click();
  await enNota(luis);
  await luis.getByRole('checkbox', { name: 'Leche' }).check();
  ok(await esperar(() => ana.getByRole('checkbox', { name: 'Leche' }).isChecked()), 'Luis marca "Leche" y Ana la ve marcada en vivo');
  ok(sql(`select contenido #>> '{casillas,0,hecha}' from public.nota where titulo = 'Súper del sábado' and familia_id = '${familiaId}'`) === 'true',
    'Y queda guardado en la base');

  seccion('Editar mientras otra persona cambia la nota');
  await ana.getByRole('button', { name: 'Editar' }).click();
  await ana.getByLabel('Casilla 2', { exact: true }).waitFor();
  await luis.getByRole('checkbox', { name: 'Pan' }).check();
  await ana.getByText('Alguien cambió esta nota mientras la editabas').waitFor();
  ok(await pronto(async () => await ana.getByLabel('Casilla 2', { exact: true }).inputValue() === 'Pan'), 'Ana ve el aviso y no pierde lo que estaba editando');
  await ana.getByRole('button', { name: 'Ver la versión nueva' }).click();
  ok(await esperar(() => ana.getByRole('checkbox', { name: 'Hecha: Pan' }).isChecked()), '"Ver la versión nueva" trae lo que marcó Luis');
  await ana.getByLabel('Casilla 2', { exact: true }).press('Enter');
  await ana.getByLabel('Casilla 3', { exact: true }).fill('Huevo');
  await ana.getByRole('button', { name: 'Guardar cambios' }).click();
  await ana.waitForURL('**/notas');
  await luis.getByRole('checkbox', { name: 'Huevo' }).waitFor();
  ok(await pronto(async () => await luis.getByRole('checkbox', { name: 'Leche' }).isChecked()), 'Ana agrega "Huevo", Luis lo ve en vivo y lo marcado se conserva');

  seccion('Menor');
  const sofi = await integrante('Sofia', 'menor');
  await irA(sofi, 'Notas');
  await tarjeta(sofi, 'Súper del sábado').click();
  await enNota(sofi);
  await sofi.getByRole('checkbox', { name: 'Huevo' }).waitFor();
  ok(await pronto(async () => await sofi.getByRole('checkbox', { name: 'Huevo' }).isDisabled()), 'Sofía (Menor) ve las casillas de una nota de Ana, pero no las marca');
  ok(await pronto(async () => await sofi.getByRole('button', { name: 'Editar' }).count() === 0 && await sofi.getByRole('button', { name: 'Borrar' }).count() === 0),
    'Ni ve Editar ni Borrar en la nota de otra persona');
  await irA(sofi, 'Notas');
  await sofi.getByRole('link', { name: '+ Nueva nota' }).click();
  await sofi.getByLabel('Título').fill('Material para la escuela');
  await sofi.getByLabel('Nota', { exact: true }).fill('Cartulina y pegamento');
  await sofi.getByRole('button', { name: 'Guardar nota' }).click();
  await sofi.waitForURL('**/notas');
  await tarjeta(sofi, 'Material para la escuela').click();
  await enNota(sofi);
  await sofi.getByRole('heading', { name: 'Material para la escuela' }).waitFor();
  ok(await pronto(async () => await sofi.getByRole('button', { name: 'Editar' }).isVisible()), 'Sofía escribe una nota familiar y sí puede editar la suya');

  seccion('Fijar, editar y borrar');
  await tarjeta(ana, 'Clave del wifi').click();
  await enNota(ana);
  await ana.getByRole('button', { name: 'Fijar', exact: true }).click();
  const fijada = ana.getByRole('button', { name: 'Fijada', exact: true });
  ok(await pronto(async () => await fijada.getAttribute('aria-pressed') === 'true'), 'Fijar se vuelve "Fijada" y se anuncia presionado (SPEC 19)');
  await irA(luis, 'Notas');
  const fijadas = luis.getByRole('region', { name: 'Fijadas' });
  ok(await esperar(async () => await tarjeta(fijadas, 'Clave del wifi').count() > 0), 'Ana fija la clave del wifi y a Luis le aparece en Fijadas');
  await ana.getByRole('button', { name: 'Editar' }).click();
  await ana.getByLabel('Título').fill('Clave del wifi de la casa');
  await ana.getByRole('button', { name: 'Guardar cambios' }).click();
  await ana.waitForURL('**/notas');
  ok(await esperar(async () => await tarjeta(luis, 'Clave del wifi de la casa').count() > 0), 'Ana le cambia el título y Luis lo ve en vivo');
  await luis.screenshot({ path: join(SALIDA, 'notas-en-vivo.png') });

  await tarjeta(ana, 'Clave del wifi de la casa').click();
  await enNota(ana);
  await ana.getByRole('heading', { name: 'Clave del wifi de la casa' }).waitFor();
  ok(await pronto(async () => await ana.getByRole('heading', { name: 'Editar nota' }).count() === 0 && await ana.getByRole('button', { name: 'Editar' }).isVisible()),
    'Al volver a abrir la nota que editó, Ana ve la nota y no el editor');
  await ana.getByRole('button', { name: 'Borrar' }).click();
  await ana.waitForURL('**/notas');
  await ana.getByText('Nota borrada').waitFor();
  ok(await esperar(async () => await tarjeta(luis, 'Clave del wifi').count() === 0), 'Ana la borra y desaparece en vivo de la pantalla de Luis');
  ok(sql(`select count(*) from public.nota where duenio_id = (select id from auth.users where email = '${correoDe('Ana')}') and visibilidad = 'personal'`) === '1',
    'La nota personal de Ana sigue ahí');
});
