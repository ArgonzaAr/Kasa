// Ayudas comunes para las pruebas de punta a punta del portal (`*.e2e.mjs`), contra Supabase local.
//
// Cada sección agrega su propio archivo `pruebas/<sección>.e2e.mjs` que importa de aquí;
// el trabajo "Flujos de punta a punta" de .github/workflows/ci.yml corre todos los archivos.
//
// Requiere (lo arma ese trabajo):
//   - supabase start, con el buzón local (Mailpit) en :54324 y la función menores servida.
//   - El portal en :3000 construido con apps/web/.env.local apuntando a la base local.
//   - psql en el PATH y Chromium de Playwright instalado.
// Variables (todas con valor local por omisión): SUPABASE_URL, SUPABASE_KEY, SERVICE_ROLE_KEY,
// DB_URL, WEB_URL, MAILPIT_URL, MENORES_URL (solo si la función corre aparte, p. ej. en :8000),
// SALIDA (carpeta para capturas).
//
// Nunca apunta a kasa-dev: se niega a correr con una URL que no sea local y aborta
// cualquier petición del navegador a *.supabase.co.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const { chromium } = createRequire(import.meta.url)('playwright');
const { createClient } = createRequire(new URL('../../../packages/compartido/package.json', import.meta.url))('@supabase/supabase-js');

const env = process.env;
export const URL_BASE = env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
export const KEY = env.SUPABASE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const SERVICIO = env.SERVICE_ROLE_KEY ?? null;
const DB = env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const WEB = env.WEB_URL ?? 'http://localhost:3000';
const BUZON = env.MAILPIT_URL ?? 'http://127.0.0.1:54324';
export const SALIDA = env.SALIDA ?? join(tmpdir(), 'kasa-e2e');
mkdirSync(SALIDA, { recursive: true });

export const esLocal = (u) => /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(u);
for (const [n, u] of [['SUPABASE_URL', URL_BASE], ['WEB_URL', WEB], ['DB_URL', DB.replace(/^postgres(ql)?:\/\/[^@]*@/, 'http://')]]) {
  if (!esLocal(u)) { console.error(`✗ ${n} no es local (${u}). Esta prueba solo corre contra Supabase local.`); process.exit(2); }
}

// ---------- Resultados ----------
const resumen = [];
export const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); resumen.push({ estado: c ? 'ok' : 'falla', m }); if (!c) process.exitCode = 1; };
/**
 * Defecto de la aplicación ya reportado y pendiente de decisión del dueño. No tumba el
 * trabajo, pero se ve en la salida, como advertencia en el PR y en el resumen del trabajo.
 * Si un día pasa, avisa para quitar la marca.
 */
export const falloConocido = (c, m, defecto) => {
  if (c) {
    console.log(`✓ ${m} (el fallo conocido "${defecto}" ya no ocurre: quita la marca)`);
    console.log(`::notice title=Fallo conocido resuelto::${defecto}: ${m}`);
    resumen.push({ estado: 'ok', m });
  } else {
    console.log(`⚠ FALLO CONOCIDO (${defecto}): ${m}`);
    console.log(`::warning title=Fallo conocido: ${defecto}::${m}`);
    resumen.push({ estado: 'conocido', m: `${m} (${defecto})` });
  }
};
export const seccion = (t) => { console.log(`\n== ${t} ==`); resumen.push({ estado: 'seccion', m: t }); };

// ---------- Ayudas ----------
export const sql = (q) => execFileSync('psql', [DB, '-Atc', q]).toString().trim();
/** Marca de tiempo de la corrida, para nombres únicos. */
export const t = Date.now();
/** Correo de prueba de una persona. Sin acentos: Auth rechaza "sofía…@prueba.mx". */
export const correoDe = (nombre) => `${nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()}${t}@prueba.mx`;
export const esperar = async (fn, ms = 15000, cada = 250) => {
  const fin = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > fin) return v; await new Promise((r) => setTimeout(r, cada)); }
};
/**
 * Lo que se comprueba en pantalla, con margen: la página tarda en ponerse al día después de
 * guardar, navegar o recibir un cambio en vivo. Regresa en cuanto se cumple (o a los `ms`);
 * si la comprobación lanza un error, cuenta como "todavía no".
 */
export const pronto = async (fn, ms = 5000) => Boolean(await esperar(async () => {
  try {
    return await fn();
  } catch {
    return false;
  }
}, ms));

/** Cuenta adulta ya confirmada, sin pasar por el correo (el flujo con correo se prueba en familia.e2e.mjs). */
export async function cuentaConfirmada(nombre) {
  const email = correoDe(nombre);
  if (SERVICIO) {
    const admin = createClient(URL_BASE, SERVICIO, { auth: { persistSession: false } });
    const { error } = await admin.auth.admin.createUser({ email, password: 'casa1234', email_confirm: true, user_metadata: { nombre } });
    if (error) throw new Error(`No se pudo crear la cuenta de ${nombre}: ${error.message}`);
  } else {
    const { error } = await createClient(URL_BASE, KEY, { auth: { persistSession: false } }).auth.signUp({ email, password: 'casa1234', options: { data: { nombre } } });
    if (error) throw new Error(`No se pudo crear la cuenta de ${nombre}: ${error.message}`);
    sql(`update auth.users set email_confirmed_at=now() where email='${email}'`);
  }
  return email;
}

/** Último correo que recibió `para` en el buzón local de Supabase (Mailpit). */
export async function correoRecibido(para) {
  const msj = await esperar(async () => {
    const r = await fetch(`${BUZON}/api/v1/search?query=${encodeURIComponent(`to:"${para}"`)}`).catch(() => null);
    if (!r?.ok) return null;
    const j = await r.json();
    return j.messages?.[0] ?? null;
  }, 20000, 500);
  if (!msj) return null;
  return (await fetch(`${BUZON}/api/v1/message/${msj.ID}`)).json();
}

export const navegador = await chromium.launch();
const paginas = [];
/** Pestaña nueva con su propia sesión. `opciones` va a newContext (por ejemplo, viewport). */
export async function contexto(opciones = {}) {
  const ctx = await navegador.newContext({ locale: 'es-MX', timezoneId: 'America/Mexico_City', ...opciones });
  ctx.setDefaultTimeout(15000);
  // Candado: nada del navegador sale hacia un proyecto de Supabase en la nube.
  await ctx.route(/^https:\/\/[^/]*\.supabase\.co\//, (r) => { ok(false, `El portal intentó llamar a ${r.request().url()}`); return r.abort(); });
  if (env.MENORES_URL) {
    await ctx.route('**/functions/v1/menores', async (r) => { const res = await r.fetch({ url: env.MENORES_URL }); await r.fulfill({ response: res }); });
  }
  const p = await ctx.newPage();
  p.on('dialog', (d) => d.accept());
  paginas.push(p);
  return p;
}
export async function entrar(usuario, contrasena = 'casa1234', p) {
  p ??= await contexto();
  await p.goto(WEB + '/entrar');
  await p.getByLabel('Correo o usuario').fill(usuario);
  await p.getByLabel('Contraseña').fill(contrasena);
  await p.getByRole('button', { name: 'Entrar' }).click();
  return p;
}
/** Persona nueva que entra y crea su familia desde el portal; queda en Inicio como Administrador. */
export async function conFamilia(nombre, nombreFamilia, opciones) {
  const p = await entrar(await cuentaConfirmada(nombre), 'casa1234', await contexto(opciones));
  await p.waitForURL('**/empezar');
  await p.getByRole('link', { name: 'Crear mi familia' }).click();
  await p.getByLabel('Nombre de la familia').fill(nombreFamilia);
  await p.getByRole('button', { name: 'Crear familia' }).click();
  await p.waitForURL('**/inicio');
  return p;
}
/** Navegación principal del portal (barra lateral, o inferior en pantallas angostas). */
export const navegacion = (p) => p.getByRole('navigation', { name: 'Principal' });
/**
 * Botón Agregar visible: en el escritorio vive en el encabezado de la página; en pantallas
 * angostas, en la barra inferior (SPEC 14).
 */
export const botonAgregar = (p) => p.getByRole('button', { name: 'Agregar', exact: true }).filter({ visible: true }).first();
/**
 * Con Agregar abierto, elige una acción del mosaico y abre su pantalla completa con Más
 * opciones (SPEC 15).
 */
export async function elegirCompleto(p, accion) {
  await p.getByRole('dialog').getByRole('button', { name: new RegExp(`^${accion}`) }).click();
  await p.getByRole('dialog').getByRole('link', { name: 'Más opciones' }).click();
}
/**
 * Va a una sección con la navegación principal y espera a que quede como actual: hasta
 * entonces la página anterior sigue a la vista, y con cacheComponents se queda oculta en el
 * DOM con sus propios enlaces (por ejemplo, Inicio muestra tarjetas de notas y eventos).
 */
export async function irA(p, nombre) {
  const enlace = navegacion(p).getByRole('link', { name: nombre, exact: true });
  await enlace.click();
  await enlace.and(navegacion(p).locator('[aria-current="page"]')).waitFor();
}
export const alerta = (p) => p.locator('p[role=alert]');
export const textoAlerta = async (p) => { await alerta(p).waitFor(); return alerta(p).innerText(); };

/** Corre `fn`; si algo truena, deja capturas de cada pestaña. Al final cierra y escribe el resumen. */
export async function correr(titulo, fn) {
  try {
    await fn();
  } catch (e) {
    ok(false, 'La prueba se detuvo: ' + String(e?.message ?? e).split('\n')[0]);
    console.error(e);
    for (const [i, p] of paginas.entries()) {
      if (p.isClosed()) continue;
      console.error(`  pestaña ${i}: ${p.url()}`);
      const nombre = titulo.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-');
      await p.screenshot({ path: join(SALIDA, `error-${nombre}-${i}.png`), fullPage: true }).catch(() => {});
    }
  } finally {
    await navegador.close();
    const cuenta = (e) => resumen.filter((r) => r.estado === e).length;
    console.log(`\n${cuenta('ok')} pasaron, ${cuenta('falla')} fallaron, ${cuenta('conocido')} fallos conocidos.`);
    if (env.GITHUB_STEP_SUMMARY) {
      const icono = { ok: '✅', falla: '❌', conocido: '⚠️' };
      const lineas = resumen.map((r) => (r.estado === 'seccion' ? `\n**${r.m}**\n` : `- ${icono[r.estado]} ${r.m}`));
      appendFileSync(env.GITHUB_STEP_SUMMARY, `### ${titulo}\n${lineas.join('\n')}\n\n${cuenta('ok')} pasaron, ${cuenta('falla')} fallaron, ${cuenta('conocido')} fallos conocidos.\n`);
    }
  }
}
