// Recorrido de la navegación del portal (Fase 3): barra lateral, Agregar, secciones que
// llegan pronto, Perfil y que sin familia no hay navegación. Contra Supabase local.
// Requisitos y variables: ver comun.mjs.
// Uso: node apps/web/pruebas/navegacion.e2e.mjs
import { join } from 'node:path';
import { WEB, SALIDA, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, navegacion, irA, correr } from './comun.mjs';

const SECCIONES = ['Inicio', 'Calendario', 'Listas', 'Notas', 'Finanzas', 'Perfil'];
const ACCIONES = ['Evento', 'Lista', 'Nota', 'Gasto'];
// Secciones ya construidas: ni su página ni su acción de Agregar dicen "llega pronto".
// Cada sección se prueba a fondo en su propio pruebas/<sección>.e2e.mjs.
const CONSTRUIDAS = { Calendario: 'Evento', Listas: 'Lista', Notas: 'Nota' };
const PRONTO = [['Calendario', 'El calendario llega pronto'], ['Listas', 'Las listas llegan pronto'], ['Notas', 'Las notas llegan pronto'],
  ['Finanzas', 'Las finanzas llegan pronto']].filter(([s]) => !(s in CONSTRUIDAS));
/** Nombre de la sección marcada como actual en la navegación. */
const actual = async (p) => (await navegacion(p).locator('[aria-current="page"]').innerText()).trim();

await correr('Portal: navegación', async () => {
  seccion('Sin familia no hay navegación');
  const sola = await entrar(await cuentaConfirmada('Nadia'));
  await sola.waitForURL('**/empezar');
  ok(await navegacion(sola).count() === 0, 'Empezar (sin familia) no muestra la navegación');
  await sola.goto(WEB + '/notas');
  await sola.waitForURL('**/empezar');
  ok(true, 'Sin familia, abrir una sección lleva a Empezar');
  await sola.context().close();
  const anonimo = await contexto();
  await anonimo.goto(WEB + '/entrar');
  ok(await navegacion(anonimo).count() === 0, 'Entrar (sin sesión) no muestra la navegación');
  await anonimo.goto(WEB + '/listas');
  await anonimo.waitForURL('**/entrar');
  ok(true, 'Sin sesión, abrir una sección lleva a Entrar');
  await anonimo.context().close();

  seccion('Barra lateral');
  const p = await conFamilia('Olga', 'Familia Recorrido', { viewport: { width: 1280, height: 800 } });
  const nombres = (await navegacion(p).getByRole('link').allInnerTexts()).map((x) => x.trim()).filter((x) => SECCIONES.includes(x));
  ok(JSON.stringify(nombres) === JSON.stringify(SECCIONES), 'La barra lateral tiene Inicio, Calendario, Listas, Notas, Finanzas y Perfil: ' + nombres.join(', '));
  ok(await actual(p) === 'Inicio', 'Inicio aparece como la sección actual (aria-current)');
  // Inicio ya está construido (SPEC 04): su resumen se prueba a fondo en inicio.e2e.mjs.
  await p.getByRole('heading', { level: 2, name: 'Calendario' }).or(p.getByRole('heading', { name: 'Tu familia empieza aquí' })).first().waitFor();
  ok(await p.getByText(/llegan? pronto/i).filter({ visible: true }).count() === 0, 'Inicio ya no dice "llega pronto"');
  const pesos = await navegacion(p).getByRole('link', { name: 'Inicio', exact: true }).evaluate((e) => getComputedStyle(e).fontWeight);
  ok(Number(pesos) >= 700, `La sección actual también se distingue por el peso del texto, no solo por color (${pesos})`);
  const chicos = [];
  for (const l of [...await navegacion(p).getByRole('link').all(), ...await navegacion(p).getByRole('button').all()]) {
    const c = await l.boundingBox();
    if (c && (c.width < 44 || c.height < 44)) chicos.push(`${(await l.innerText()).trim() || await l.getAttribute('aria-label')} ${c.width}×${c.height}`);
  }
  ok(chicos.length === 0, 'Todo lo tocable de la navegación mide al menos 44 × 44' + (chicos.length ? ': ' + chicos.join(', ') : ''));
  await p.screenshot({ path: join(SALIDA, 'navegacion-inicio.png') });

  for (const nombre of Object.keys(CONSTRUIDAS)) {
    await irA(p, nombre);
    await p.getByRole('heading', { level: 1, name: nombre }).waitFor();
    // Next.js 16 (cacheComponents) deja ocultas en el DOM las páginas ya visitadas: solo cuenta lo visible.
    ok(await actual(p) === nombre && await p.getByText(/llegan? pronto/i).filter({ visible: true }).count() === 0,
      `${nombre} abre su página, queda como actual y ya no dice "llega pronto"`);
  }
  for (const [nombre, aviso] of PRONTO) {
    await irA(p, nombre);
    await p.getByRole('heading', { name: aviso }).waitFor();
    ok(await actual(p) === nombre && await p.getByRole('heading', { level: 1, name: nombre }).isVisible(),
      `${nombre} abre su página, queda como actual y avisa: "${aviso}"`);
  }
  await p.screenshot({ path: join(SALIDA, 'navegacion-finanzas.png') });

  seccion('Agregar');
  const agregar = navegacion(p).getByRole('button', { name: 'Agregar' });
  await agregar.click();
  const dialogo = p.getByRole('dialog', { name: 'Agregar' });
  await dialogo.waitFor();
  const acciones = (await dialogo.getByRole('link').allInnerTexts()).map((x) => x.split('\n')[0].trim());
  ok(JSON.stringify(acciones) === JSON.stringify(ACCIONES), 'Agregar ofrece Evento, Lista, Nota y Gasto: ' + acciones.join(', '));
  const disponibles = Object.values(CONSTRUIDAS);
  for (const accion of ACCIONES) {
    const pronto = await dialogo.getByRole('link', { name: new RegExp(`^${accion}`) }).getByText('Llega pronto').count() === 1;
    ok(pronto === !disponibles.includes(accion), `${accion} ${disponibles.includes(accion) ? 'ya está disponible' : 'avisa que llega pronto'}`);
  }
  await p.screenshot({ path: join(SALIDA, 'navegacion-agregar.png') });
  await p.keyboard.press('Escape');
  await dialogo.waitFor({ state: 'hidden' });
  ok(await agregar.evaluate((e) => e === document.activeElement), 'Escape cierra el diálogo y el foco regresa a Agregar');
  await agregar.click();
  await dialogo.getByRole('button', { name: 'Cerrar' }).click();
  await dialogo.waitFor({ state: 'hidden' });
  ok(true, 'El botón Cerrar (con nombre accesible) cierra el diálogo');
  await agregar.click();
  await dialogo.getByRole('link', { name: /^Nota/ }).click();
  await p.waitForURL('**/notas/nueva');
  await p.getByRole('heading', { level: 1, name: 'Nueva nota' }).waitFor();
  ok(await dialogo.isHidden() && await actual(p) === 'Notas', 'Elegir Nota cierra el diálogo y abre una nota nueva, con Notas como sección actual');
  await agregar.click();
  await dialogo.getByRole('link', { name: /^Evento/ }).click();
  await p.waitForURL('**/calendario/nuevo');
  await p.getByRole('heading', { level: 1, name: 'Nuevo evento' }).waitFor();
  ok(await dialogo.isHidden() && await actual(p) === 'Calendario', 'Elegir Evento abre un evento nuevo, con Calendario como sección actual');

  seccion('Perfil');
  await irA(p, 'Perfil');
  await p.waitForURL('**/perfil');
  await p.getByRole('link', { name: /^Editar mi perfil/ }).waitFor();
  for (const fila of ['Editar mi perfil', 'Mi familia', 'Invitar']) {
    ok(await p.getByRole('link', { name: new RegExp(`^${fila}`) }).isVisible(), `Perfil da acceso a ${fila}`);
  }
  await p.getByRole('link', { name: /^Mi familia/ }).click();
  await p.waitForURL('**/familia');
  ok(await actual(p) === 'Perfil', 'Mi familia se abre desde Perfil y Perfil sigue marcado');
  await irA(p, 'Perfil');
  await p.getByRole('link', { name: /^Editar mi perfil/ }).click();
  await p.waitForURL('**/perfil/editar');
  await p.getByRole('link', { name: 'Cancelar' }).click();
  await p.waitForURL('**/perfil');
  ok(true, 'Editar mi perfil se abre desde Perfil y Cancelar regresa a Perfil');

  seccion('Pantalla angosta (teléfono en el navegador)');
  await p.setViewportSize({ width: 390, height: 844 });
  await irA(p, 'Inicio');
  const caja = await navegacion(p).boundingBox();
  ok(!!caja && caja.y + caja.height >= 844 - 1 && caja.width >= 389, 'En pantallas angostas la navegación es una barra inferior');
  const orden = await navegacion(p).locator('li').evaluateAll((li) => li
    .map((e) => ({ x: e.getBoundingClientRect().x, t: e.innerText.trim() || 'Agregar' }))
    .sort((a, b) => a.x - b.x).map((e) => e.t));
  ok(JSON.stringify(orden) === JSON.stringify(['Inicio', 'Calendario', 'Listas', 'Agregar', 'Notas', 'Finanzas', 'Perfil']),
    'La barra inferior tiene el + al centro, entre Listas y Notas: ' + orden.join(', '));
  await p.screenshot({ path: join(SALIDA, 'navegacion-angosta.png') });

  seccion('Cerrar sesión');
  await irA(p, 'Perfil');
  await p.getByRole('button', { name: 'Cerrar sesión' }).click();
  await p.waitForURL(WEB + '/');
  ok(await navegacion(p).count() === 0, 'Cerrar sesión regresa a la portada, sin navegación');
});
