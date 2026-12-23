// Recorrido de la navegación del portal (Fase 3): barra lateral, Agregar, las
// secciones, Perfil y que sin familia no hay navegación. Contra Supabase local.
// Requisitos y variables: ver comun.mjs.
// Uso: node apps/web/pruebas/navegacion.e2e.mjs
import { join } from 'node:path';
import { elegirCompleto, botonAgregar, WEB, SALIDA, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, navegacion, irA, correr, pronto } from './comun.mjs';

// En el escritorio, Perfil se llama "Familia y ajustes" (SPEC 14); en la barra inferior, Perfil.
const SECCIONES = ['Inicio', 'Calendario', 'Listas', 'Notas', 'Finanzas', 'Familia y ajustes'];
// Por pagar (SPEC 11) solo la ven los adultos; quien corre esta prueba administra su familia.
// El mosaico (SPEC 15) y, debajo, lo que abre su pantalla.
const ACCIONES = ['Evento', 'Artículo de lista', 'Nota', 'Gasto', 'Por pagar', 'Nueva lista'];
// Secciones ya construidas: ni su página ni su acción de Agregar dicen "llega pronto".
// Cada sección se prueba a fondo en su propio pruebas/<sección>.e2e.mjs.
const CONSTRUIDAS = { Calendario: 'Evento', Listas: 'Lista', Notas: 'Nota', Finanzas: 'Gasto' };
/** Nombre de la sección marcada como actual en la navegación. */
const actual = async (p) => (await navegacion(p).locator('[aria-current="page"]').innerText()).trim();

await correr('Portal: navegación', async () => {
  seccion('Sin familia no hay navegación');
  const sola = await entrar(await cuentaConfirmada('Nadia'));
  await sola.waitForURL('**/empezar');
  ok(await pronto(async () => await navegacion(sola).count() === 0), 'Empezar (sin familia) no muestra la navegación');
  await sola.goto(WEB + '/notas');
  await sola.waitForURL('**/empezar');
  ok(true, 'Sin familia, abrir una sección lleva a Empezar');
  await sola.context().close();
  const anonimo = await contexto();
  await anonimo.goto(WEB + '/entrar');
  ok(await pronto(async () => await navegacion(anonimo).count() === 0), 'Entrar (sin sesión) no muestra la navegación');
  await anonimo.goto(WEB + '/listas');
  await anonimo.waitForURL('**/entrar');
  ok(true, 'Sin sesión, abrir una sección lleva a Entrar');
  await anonimo.context().close();

  seccion('Barra lateral');
  const p = await conFamilia('Olga', 'Familia Recorrido', { viewport: { width: 1280, height: 800 } });
  const nombres = (await navegacion(p).getByRole('link').allInnerTexts()).map((x) => x.trim()).filter((x) => SECCIONES.includes(x));
  ok(JSON.stringify(nombres) === JSON.stringify(SECCIONES), 'La barra lateral tiene Inicio, Calendario, Listas, Notas, Finanzas y Familia y ajustes: ' + nombres.join(', '));
  ok(await pronto(async () => await actual(p) === 'Inicio'), 'Inicio aparece como la sección actual (aria-current)');
  // Inicio ya está construido (SPEC 04): su resumen se prueba a fondo en inicio.e2e.mjs.
  await p.getByRole('heading', { level: 2, name: 'Calendario' }).or(p.getByRole('heading', { name: 'Tu familia empieza aquí' })).first().waitFor();
  ok(await pronto(async () => await p.getByText(/llegan? pronto/i).filter({ visible: true }).count() === 0), 'Inicio ya no dice "llega pronto"');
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
    ok(await pronto(async () => await actual(p) === nombre && await p.getByText(/llegan? pronto/i).filter({ visible: true }).count() === 0),
      `${nombre} abre su página, queda como actual y ya no dice "llega pronto"`);
  }
  await p.screenshot({ path: join(SALIDA, 'navegacion-finanzas.png') });

  seccion('Agregar');
  const agregar = botonAgregar(p);
  await agregar.click();
  const dialogo = p.getByRole('dialog', { name: 'Agregar' });
  await dialogo.waitFor();
  const acciones = (await dialogo.locator('button:not([aria-label="Cerrar"]), a').allInnerTexts()).map((x) => x.split('\n')[0].trim()).filter(Boolean);
  ok(JSON.stringify(acciones) === JSON.stringify(ACCIONES), 'Agregar ofrece el mosaico y, debajo, Por pagar y Nueva lista: ' + acciones.join(', '));
  ok(await pronto(async () => await dialogo.getByText('Llega pronto').count() === 0), 'Ninguna acción dice "Llega pronto"');
  await p.screenshot({ path: join(SALIDA, 'navegacion-agregar.png') });
  await p.keyboard.press('Escape');
  await dialogo.waitFor({ state: 'hidden' });
  ok(await agregar.evaluate((e) => e === document.activeElement), 'Escape cierra el diálogo y el foco regresa a Agregar');
  await agregar.click();
  await dialogo.getByRole('button', { name: 'Cerrar' }).click();
  await dialogo.waitFor({ state: 'hidden' });
  ok(true, 'El botón Cerrar (con nombre accesible) cierra el diálogo');
  await agregar.click();
  await elegirCompleto(p, 'Nota');
  await p.waitForURL('**/notas/nueva');
  await p.getByRole('heading', { level: 1, name: 'Nueva nota' }).waitFor();
  ok(await pronto(async () => await dialogo.isHidden() && await actual(p) === 'Notas'), 'Elegir Nota cierra el diálogo y abre una nota nueva, con Notas como sección actual');
  await agregar.click();
  await elegirCompleto(p, 'Evento');
  await p.waitForURL('**/calendario/nuevo');
  await p.getByRole('heading', { level: 1, name: 'Nuevo evento' }).waitFor();
  ok(await pronto(async () => await dialogo.isHidden() && await actual(p) === 'Calendario'), 'Elegir Evento abre un evento nuevo, con Calendario como sección actual');

  seccion('Perfil');
  await irA(p, 'Familia y ajustes');
  await p.waitForURL('**/perfil');
  await p.getByRole('link', { name: /^Editar mi perfil/ }).waitFor();
  for (const fila of ['Editar mi perfil', 'Mi familia', 'Invitar']) {
    ok(await pronto(async () => await p.getByRole('link', { name: new RegExp(`^${fila}`) }).isVisible()), `Perfil da acceso a ${fila}`);
  }
  const seccionPerfil = (nombre) => p.getByRole('region', { name: nombre, exact: true }).filter({ visible: true });
  ok(await pronto(async () => /Se unió el/.test(await seccionPerfil('Integrantes').innerText()) && /Administrador/.test(await seccionPerfil('Integrantes').innerText())),
    'Integrantes dice cuándo se unió cada quien y su rol (SPEC 21)');
  ok(await pronto(async () => await seccionPerfil('Mi perfil').getByRole('link', { name: 'Editar mi perfil' }).isVisible()
    && /Modo oscuro\s+Como el equipo/.test(await seccionPerfil('Ajustes').innerText())),
  'Mi perfil y Ajustes van al lado, con Modo oscuro "Como el equipo"');
  const chicosPerfil = [];
  for (const l of await p.getByRole('main').filter({ visible: true }).locator('a, button').all()) {
    const c = await l.boundingBox();
    if (c && (c.width < 44 || c.height < 44)) chicosPerfil.push(`${(await l.innerText()).trim()} ${c.width}×${c.height}`);
  }
  ok(chicosPerfil.length === 0, 'Todo lo tocable de Familia y ajustes mide al menos 44 × 44' + (chicosPerfil.length ? ': ' + chicosPerfil.join(', ') : ''));
  await p.getByRole('link', { name: /^Mi familia/ }).click();
  await p.waitForURL('**/familia');
  ok(await pronto(async () => await actual(p) === 'Familia y ajustes'), 'Mi familia se abre desde Perfil y Perfil sigue marcado');
  await irA(p, 'Familia y ajustes');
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
  ok(await pronto(async () => await navegacion(p).count() === 0), 'Cerrar sesión regresa a la portada, sin navegación');
});
