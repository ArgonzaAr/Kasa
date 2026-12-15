// Flujos 1, 2 y 7 de la especificación, de punta a punta en el portal, contra Supabase local.
//
//   1. Crear cuenta (con la liga del correo), crear familia e invitar a una persona;
//      la invitación vence a las 24 horas y la usa una sola persona.
//   2. Crear la cuenta de un Menor (usuario y contraseña) y entrar como Menor.
//   7. Cambiar el rol de un integrante y el color propio, con la regla de la inicial
//      si el color ya lo tiene otra persona (RN-18).
//
// Al final repite lo demás del hito 3 (perfil con foto, quitar y salir).
//
// Requiere (lo arma el trabajo "Flujos de punta a punta" de .github/workflows/ci.yml):
//   - supabase start, con el buzón local (Mailpit) en :54324 y la función menores servida.
//   - El portal en :3000 construido con apps/web/.env.local apuntando a la base local.
//   - psql en el PATH y Chromium de Playwright instalado.
// Variables (todas con valor local por omisión): SUPABASE_URL, SUPABASE_KEY, SERVICE_ROLE_KEY,
// DB_URL, WEB_URL, MAILPIT_URL, MENORES_URL (solo si la función corre aparte, p. ej. en :8000),
// SALIDA (carpeta para capturas).
// Uso: node apps/web/pruebas/familia.e2e.mjs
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
const URL_BASE = env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const KEY = env.SUPABASE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const SERVICIO = env.SERVICE_ROLE_KEY ?? null;
const DB = env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const WEB = env.WEB_URL ?? 'http://localhost:3000';
const BUZON = env.MAILPIT_URL ?? 'http://127.0.0.1:54324';
const SALIDA = env.SALIDA ?? join(tmpdir(), 'kasa-e2e');
mkdirSync(SALIDA, { recursive: true });

const esLocal = (u) => /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(u);
for (const [n, u] of [['SUPABASE_URL', URL_BASE], ['WEB_URL', WEB], ['DB_URL', DB.replace(/^postgres(ql)?:\/\/[^@]*@/, 'http://')]]) {
  if (!esLocal(u)) { console.error(`✗ ${n} no es local (${u}). Esta prueba solo corre contra Supabase local.`); process.exit(2); }
}

// ---------- Resultados ----------
const resumen = [];
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); resumen.push({ estado: c ? 'ok' : 'falla', m }); if (!c) process.exitCode = 1; };
/**
 * Defecto de la aplicación ya reportado y pendiente de decisión del dueño. No tumba el
 * trabajo, pero se ve en la salida, como advertencia en el PR y en el resumen del trabajo.
 * Si un día pasa, avisa para quitar la marca.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- se usa solo mientras haya un fallo conocido
const falloConocido = (c, m, defecto) => {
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
const seccion = (t) => { console.log(`\n== ${t} ==`); resumen.push({ estado: 'seccion', m: t }); };

// ---------- Ayudas ----------
const sql = (q) => execFileSync('psql', [DB, '-Atc', q]).toString().trim();
const t = Date.now();
const correoDe = (nombre) => `${nombre.toLowerCase()}${t}@prueba.mx`;
const esperar = async (fn, ms = 15000, cada = 250) => {
  const fin = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > fin) return v; await new Promise((r) => setTimeout(r, cada)); }
};

/** Cuenta adulta ya confirmada, sin pasar por el correo (el flujo con correo se prueba con Ana). */
async function cuentaConfirmada(nombre) {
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
async function correoRecibido(para) {
  const msj = await esperar(async () => {
    const r = await fetch(`${BUZON}/api/v1/search?query=${encodeURIComponent(`to:"${para}"`)}`).catch(() => null);
    if (!r?.ok) return null;
    const j = await r.json();
    return j.messages?.[0] ?? null;
  }, 20000, 500);
  if (!msj) return null;
  return (await fetch(`${BUZON}/api/v1/message/${msj.ID}`)).json();
}

const b = await chromium.launch();
const paginas = [];
async function contexto() {
  const ctx = await b.newContext({ locale: 'es-MX', timezoneId: 'America/Mexico_City' });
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
async function entrar(usuario, contrasena = 'casa1234', p) {
  p ??= await contexto();
  await p.goto(WEB + '/entrar');
  await p.getByLabel('Correo o usuario').fill(usuario);
  await p.getByLabel('Contraseña').fill(contrasena);
  await p.getByRole('button', { name: 'Entrar' }).click();
  return p;
}
const alerta = (p) => p.locator('p[role=alert]');
const textoAlerta = async (p) => { await alerta(p).waitFor(); return alerta(p).innerText(); };
const familiaDe = (nombre) => `(select m.familia_id from membresia m join usuario u on u.id=m.usuario_id where u.nombre='${nombre}' order by m.desde desc limit 1)`;
const rolDe = (nombre, familiaDeQuien) => sql(`select m.rol from membresia m join usuario u on u.id=m.usuario_id where u.nombre='${nombre}' and m.familia_id=${familiaDe(familiaDeQuien)} limit 1`);
const colorDe = (nombre) => sql(`select coalesce(color::text,'') from usuario where nombre='${nombre}' order by creado_en desc limit 1`);
/** Espera a que el formulario de perfil termine de cargar (nombre y colores ocupados). */
const perfilListo = async (p) => {
  await esperar(async () => (await p.getByLabel('Nombre', { exact: true }).inputValue()) !== '');
  await p.waitForLoadState('networkidle');
};
const esLecturaDePerfil = (u) => u.pathname.endsWith('/rest/v1/usuario') && (u.searchParams.get('select') ?? '').startsWith('id,nombre');
const avatar = (p, nombre) => p.getByRole('img', { name: `Foto de ${nombre}`, exact: true });
const fondo = (l) => l.evaluate((e) => getComputedStyle(e).backgroundColor);
const VERDE = 'rgb(46, 125, 50)'; // coloresIntegrante.verde #2E7D32

try {
  // =====================================================================
  seccion('Flujo 1: crear cuenta, crear familia e invitar');
  // =====================================================================
  const anaCorreo = correoDe('Ana');
  const ana = await contexto();
  await ana.goto(WEB + '/crear-cuenta');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.getByLabel('Correo').fill(anaCorreo);
  await ana.getByLabel('Contraseña').fill('corta');
  await ana.getByRole('button', { name: 'Crear cuenta' }).click();
  ok(await ana.getByRole('alert').first().isVisible(), 'Crear cuenta rechaza una contraseña débil');
  await ana.getByLabel('Contraseña').fill('casa1234');
  await ana.getByRole('button', { name: 'Crear cuenta' }).click();
  await ana.waitForURL('**/revisa-tu-correo**');
  ok(await ana.getByText(anaCorreo).isVisible(), 'Ana crea su cuenta y se le pide revisar su correo');

  // Antes de confirmar no puede entrar (en otra pestaña, para no perder el verificador PKCE).
  const anaSinConfirmar = await entrar(anaCorreo);
  const msjSinConfirmar = await textoAlerta(anaSinConfirmar);
  ok(anaSinConfirmar.url().includes('/entrar'), 'Sin confirmar el correo no puede entrar: ' + msjSinConfirmar);
  await anaSinConfirmar.context().close();

  const correo = await correoRecibido(anaCorreo);
  ok(!!correo, 'Llega el correo de confirmación al buzón local');
  ok(correo?.Subject === 'Confirma tu correo en Kasa', 'El correo está en español: ' + correo?.Subject);
  const liga = (correo?.HTML ?? '').match(/href="([^"]*\/auth\/v1\/verify[^"]*)"/)?.[1]?.replaceAll('&amp;', '&');
  ok(!!liga && esLocal(liga), 'El correo trae la liga de confirmación: ' + liga?.replace(/token=[^&]+/, 'token=…'));
  await ana.goto(liga);
  await ana.waitForURL('**/confirmado**');
  await ana.getByRole('heading', { name: 'Correo confirmado' }).waitFor();
  ok(true, 'La liga confirma el correo y abre la sesión');
  await ana.getByRole('link', { name: 'Continuar' }).click();
  await ana.waitForURL('**/empezar');
  ok(true, 'Ana, sin familia, llega a Empezar');

  // Con el correo ya confirmado, Supabase no manda nada: no debe pedir "Revisa tu correo".
  const otraVez = await contexto();
  await otraVez.goto(WEB + '/crear-cuenta');
  await otraVez.getByLabel('Tu nombre').fill('Ana');
  await otraVez.getByLabel('Correo').fill(anaCorreo);
  await otraVez.getByLabel('Contraseña').fill('otra1234');
  await otraVez.getByRole('button', { name: 'Crear cuenta' }).click();
  const msjExiste = await textoAlerta(otraVez);
  ok(msjExiste === 'Ya existe una cuenta con ese correo.' && otraVez.url().includes('/crear-cuenta'),
    'Crear cuenta con un correo ya confirmado avisa y no manda a Revisa tu correo: ' + msjExiste);
  ok(await otraVez.getByRole('link', { name: 'Iniciar sesión' }).isVisible()
    && await otraVez.getByRole('link', { name: 'Recuperar contraseña' }).isVisible(),
  'El aviso ofrece Iniciar sesión y Recuperar contraseña');
  ok(await otraVez.getByLabel('Correo').inputValue() === anaCorreo && await otraVez.getByRole('button', { name: 'Crear cuenta' }).isEnabled(),
    'Lo escrito se conserva y el botón deja de cargar');
  await otraVez.getByRole('link', { name: 'Recuperar contraseña' }).click();
  await otraVez.waitForURL('**/recuperar');
  ok(true, 'Recuperar contraseña abre su pantalla');
  await otraVez.context().close();

  await ana.getByRole('link', { name: 'Crear mi familia' }).click();
  await ana.getByLabel('Nombre de la familia').fill('Familia Prueba');
  await ana.getByRole('button', { name: 'Crear familia' }).click();
  await ana.waitForURL('**/inicio');
  await ana.getByRole('heading', { name: 'Familia Prueba' }).waitFor();
  ok(true, 'Ana crea la familia y ve su inicio');
  ok(await ana.getByText(/^Eres Administrador/).isVisible(), 'Quien crea la familia es Administrador');

  await ana.getByRole('link', { name: /Invitar/ }).click();
  ok(await ana.getByText(/una sola persona y vence en 24 horas/).waitFor().then(() => true, () => false), 'Invitar explica que el código vence en 24 horas y es para una persona');
  await ana.getByRole('button', { name: 'Crear invitación' }).click();
  const codigo = await ana.locator('[data-codigo]').getAttribute('data-codigo');
  ok(/^[A-HJ-NP-Z2-9]{6}$/.test(codigo ?? ''), 'Código creado: ' + codigo);
  const segundos = Number(sql(`select extract(epoch from vence_en - creada_en)::int from invitacion where codigo='${codigo}'`));
  ok(segundos === 86400, `La invitación vence a las 24 horas de crearse (${segundos} s)`);
  ok(await ana.getByText(/^Vence el /).isVisible(), 'La pantalla muestra cuándo vence: ' + await ana.getByText(/^Vence el /).innerText());

  const luis = await entrar(await cuentaConfirmada('Luis'));
  await luis.waitForURL('**/empezar');
  await luis.goto(WEB + '/unirme');
  await luis.getByLabel('Código').fill('ZZZZ22');
  await luis.getByRole('button', { name: 'Unirme' }).click();
  ok(true, 'Código inexistente explica el error: ' + await textoAlerta(luis));
  await luis.goto(WEB + '/i/' + codigo);
  await luis.waitForURL('**/unirme?codigo=' + codigo);
  ok(await luis.getByLabel('Código').inputValue() === codigo, 'El enlace /i/CÓDIGO llena el código');
  await luis.getByRole('button', { name: 'Unirme' }).click();
  await luis.waitForURL('**/inicio');
  await luis.getByRole('heading', { name: 'Familia Prueba' }).waitFor();
  ok(await luis.getByText(/^Eres Miembro/).isVisible(), 'Luis se une como Miembro');
  ok(!(await luis.getByRole('link', { name: /Invitar/ }).isVisible()), 'Un Miembro no ve Invitar');

  const beto = await entrar(await cuentaConfirmada('Beto'));
  await beto.waitForURL('**/empezar');
  await beto.goto(WEB + '/unirme?codigo=' + codigo);
  await beto.getByRole('button', { name: 'Unirme' }).click();
  const msjUsada = await textoAlerta(beto);
  ok(msjUsada.includes('ya la usó otra persona'), 'La invitación la usa una sola persona: ' + msjUsada);
  const estadoInv = sql(`select i.estado||'|'||coalesce(u.nombre,'') from invitacion i left join usuario u on u.id=i.aceptada_por where i.codigo='${codigo}'`);
  ok(estadoInv === 'aceptada|Luis', 'La invitación queda aceptada por Luis: ' + estadoInv);

  // Vencimiento: una invitación nueva se lleva a 24 horas y 1 minuto después de crearse.
  await ana.getByRole('button', { name: 'Crear otra invitación' }).click();
  await ana.getByRole('button', { name: 'Crear invitación' }).click();
  const codigo2 = await esperar(async () => {
    const c = await ana.locator('[data-codigo]').getAttribute('data-codigo').catch(() => null);
    return c && c !== codigo ? c : null;
  });
  sql(`update invitacion set creada_en = now() - interval '24 hours 1 minute', vence_en = now() - interval '1 minute' where codigo='${codigo2}'`);
  await beto.goto(WEB + '/i/' + codigo2);
  await beto.waitForURL('**/unirme?codigo=' + codigo2);
  await beto.getByRole('button', { name: 'Unirme' }).click();
  const msjVencida = await textoAlerta(beto);
  ok(msjVencida.includes('ya venció'), 'Después de 24 horas la invitación ya no sirve: ' + msjVencida);
  await beto.goto(WEB + '/inicio');
  await beto.waitForURL('**/empezar');
  ok(true, 'Beto sigue sin familia');

  // =====================================================================
  seccion('Flujo 2: cuenta de un Menor y entrar como Menor');
  // =====================================================================
  await ana.goto(WEB + '/familia');
  await ana.getByRole('link', { name: 'Agregar a un Menor' }).click();
  const usr = 'sofi' + (t % 100000);
  await ana.getByLabel('Nombre', { exact: true }).fill('Sofía');
  await ana.getByLabel('Usuario').fill('So');
  await ana.getByLabel('Contraseña').fill('sofi1234');
  await ana.getByRole('button', { name: 'Crear cuenta' }).click();
  ok(await ana.getByText(/De 3 a 30 letras/).isVisible(), 'Un usuario de 2 letras se rechaza');
  await ana.getByLabel('Usuario').fill(usr);
  await ana.getByRole('button', { name: 'Crear cuenta' }).click();
  await ana.waitForURL('**/familia');
  await ana.getByRole('button', { name: /Sofía/ }).waitFor();
  ok(await ana.getByRole('button', { name: /Sofía.*Menor/ }).isVisible(), 'Ana crea la cuenta de Sofía con usuario y contraseña; aparece como Menor');
  const colores = { ana: colorDe('Ana'), luis: colorDe('Luis'), sofia: colorDe('Sofía') };
  ok(!!colores.sofia && colores.sofia !== colores.ana && colores.sofia !== colores.luis,
    `Sin elegir color, Sofía recibe uno que nadie usa (RN-18): ${JSON.stringify(colores)}`);

  const sofia = await entrar(usr, 'mala1234');
  ok(true, 'Contraseña equivocada del Menor explica el error: ' + await textoAlerta(sofia));
  await entrar(usr, 'sofi1234', sofia);
  await sofia.waitForURL('**/inicio');
  await sofia.getByText(/^Eres Menor/).waitFor();
  ok(true, 'Sofía entra con su usuario (sin correo) y es Menor');
  ok(!(await sofia.getByRole('link', { name: /Invitar/ }).isVisible()), 'El Menor no ve Invitar');
  await sofia.goto(WEB + '/familia');
  await sofia.getByRole('img', { name: 'Foto de Ana' }).waitFor();
  ok(!(await sofia.getByRole('link', { name: 'Agregar a un Menor' }).isVisible()) && !(await sofia.getByRole('link', { name: 'Invitar a alguien' }).isVisible()),
    'En Mi familia el Menor no ve Invitar ni Agregar a un Menor');
  ok(await sofia.getByRole('button', { name: /Ana/ }).count() === 0, 'El Menor no puede abrir las acciones de otros integrantes');
  // La interfaz solo oculta: la base y la función son la barrera.
  await sofia.goto(WEB + '/familia/invitar');
  await sofia.getByRole('button', { name: 'Crear invitación' }).click();
  ok((await textoAlerta(sofia)).length > 0 && await sofia.locator('[data-codigo]').count() === 0, 'Aunque abra la dirección, el Menor no puede crear invitaciones');
  await sofia.goto(WEB + '/familia/agregar-menor');
  await sofia.getByLabel('Nombre', { exact: true }).fill('Hack');
  await sofia.getByLabel('Usuario').fill('hack' + (t % 1000));
  await sofia.getByLabel('Contraseña').fill('hack1234');
  await sofia.getByRole('button', { name: 'Crear cuenta' }).click();
  ok((await textoAlerta(sofia)).length > 0 && sql(`select count(*) from usuario where nombre='Hack'`) === '0', 'Aunque abra la dirección, el Menor no puede crear cuentas');

  await ana.getByRole('button', { name: /Sofía/ }).click();
  await ana.getByRole('link', { name: 'Cambiar contraseña' }).click();
  await ana.getByLabel('Contraseña nueva').fill('nueva1234');
  await ana.getByRole('button', { name: 'Guardar' }).click();
  await ana.waitForURL('**/familia');
  const sofia2 = await entrar(usr, 'nueva1234');
  await sofia2.waitForURL('**/inicio');
  ok(true, 'Ana cambia la contraseña de Sofía y Sofía entra con la nueva');
  await sofia2.context().close();

  // =====================================================================
  seccion('Flujo 7: cambiar el rol de un integrante y el color propio (RN-18)');
  // =====================================================================
  await ana.goto(WEB + '/familia');
  await ana.getByRole('button', { name: /Luis/ }).click();
  await ana.getByRole('button', { name: 'Hacer Administrador' }).click();
  await ana.getByRole('button', { name: /Luis.*Administrador/ }).waitFor();
  ok(rolDe('Luis', 'Ana') === 'administrador', 'Ana hace Administrador a Luis');
  await luis.reload();
  await luis.getByText(/^Eres Administrador/).waitFor();
  ok(await luis.getByRole('link', { name: /Invitar/ }).isVisible(), 'Luis ve su nuevo rol al recargar y ya puede invitar');
  await ana.getByRole('button', { name: /Luis/ }).click();
  await ana.getByRole('button', { name: 'Hacer Miembro' }).click();
  await ana.getByRole('button', { name: /Luis.*Miembro/ }).waitFor();
  ok(rolDe('Luis', 'Ana') === 'miembro', 'Ana lo regresa a Miembro');
  await luis.reload();
  await luis.getByText(/^Eres Miembro/).waitFor();
  ok(!(await luis.getByRole('link', { name: /Invitar/ }).isVisible()), 'Luis vuelve a ser Miembro y ya no ve Invitar');
  await ana.getByRole('button', { name: /Ana/ }).click();
  await ana.getByRole('button', { name: 'Hacer Miembro' }).click();
  const msjAdmin = await textoAlerta(ana);
  ok(msjAdmin.includes('al menos un Administrador'), 'La única Administradora no puede dejar de serlo: ' + msjAdmin);

  // Regresión de la carrera en Editar mi perfil: antes el formulario se llenaba con una lectura
  // del perfil al llegar la sesión y con otra al llegar la familia, y si la segunda tardaba pisaba
  // lo que la persona ya había escrito o elegido. Se retrasa cualquier segunda lectura; no se guarda nada.
  {
    let lecturas = 0;
    const retrasar = async (r) => {
      if (r.request().method() === 'GET' && ++lecturas === 2) await new Promise((res) => setTimeout(res, 2000));
      await r.continue();
    };
    await ana.route(esLecturaDePerfil, retrasar);
    await ana.goto(WEB + '/perfil');
    await esperar(async () => (await ana.getByLabel('Nombre', { exact: true }).inputValue().catch(() => '')) !== '');
    await ana.getByLabel('Nombre', { exact: true }).fill('Nombre recién escrito');
    await ana.getByRole('radio', { name: /^Turquesa/ }).click();
    await ana.waitForTimeout(2500);
    const quedo = { lecturas, nombre: await ana.getByLabel('Nombre', { exact: true }).inputValue(), turquesa: await ana.getByRole('radio', { name: /^Turquesa/ }).getAttribute('aria-checked') };
    await ana.unroute(esLecturaDePerfil, retrasar);
    ok(quedo.lecturas === 1, `Editar mi perfil lee el perfil una sola vez al abrir (${quedo.lecturas})`);
    ok(quedo.nombre === 'Nombre recién escrito' && quedo.turquesa === 'true',
      `Editar mi perfil conserva lo que se escribe mientras carga (nombre "${quedo.nombre}", Turquesa elegido: ${quedo.turquesa})`);
  }

  // Color propio: Ana elige Verde; Luis ve que Verde ya lo usa alguien y aun así lo elige.
  await ana.goto(WEB + '/perfil');
  await perfilListo(ana);
  await ana.getByRole('radio', { name: /^Verde/ }).click();
  ok(await ana.getByRole('radio', { name: /^Verde/ }).getAttribute('aria-checked') === 'true', 'Ana elige Verde como su color');
  await ana.getByRole('button', { name: 'Guardar' }).click();
  await ana.waitForURL('**/inicio');
  ok(colorDe('Ana') === 'verde', 'El color de Ana queda guardado');

  await luis.goto(WEB + '/perfil');
  await perfilListo(luis);
  const verdeOcupado = luis.getByRole('radio', { name: 'Verde, ya lo usa alguien' });
  await verdeOcupado.waitFor();
  ok(true, 'Luis ve que Verde ya lo usa alguien de su familia');
  ok(await luis.getByText('Puedes repetir; se distinguen por la inicial o la foto.').isVisible(), 'Se le explica que puede repetirlo y que se distinguen por la inicial');
  await verdeOcupado.click();
  await luis.getByRole('button', { name: 'Guardar' }).click();
  await luis.waitForURL('**/inicio');
  ok(colorDe('Luis') === 'verde', 'Luis también queda con Verde (el color se puede repetir)');

  for (const [quien, p] of [['Ana', ana], ['Luis', luis]]) {
    await p.goto(WEB + '/familia');
    const aAna = avatar(p, 'Ana'), aLuis = avatar(p, 'Luis');
    await aAna.waitFor(); await aLuis.waitFor();
    const [fa, fl, ia, il] = [await fondo(aAna), await fondo(aLuis), (await aAna.innerText()).trim(), (await aLuis.innerText()).trim()];
    ok(fa === VERDE && fl === VERDE, `${quien} ve a Ana y a Luis con el mismo verde (${fa}, ${fl})`);
    ok(ia === 'A' && il === 'L', `Con el color repetido, ${quien} los distingue por la inicial: Ana "${ia}", Luis "${il}" (RN-18)`);
  }
  await ana.screenshot({ path: join(SALIDA, 'flujo7-color-repetido.png'), fullPage: true });

  // =====================================================================
  seccion('Resto del hito 3: perfil con foto, eliminar al Menor, quitar y salir');
  // =====================================================================
  const foto = join(SALIDA, 'foto.png');
  const lienzo = await b.newPage({ viewport: { width: 800, height: 600 } });
  await lienzo.setContent('<body style="margin:0;background:linear-gradient(90deg,#0960AE,#C2337A)"></body>');
  await lienzo.screenshot({ path: foto });
  await lienzo.context().close();

  await ana.goto(WEB + '/perfil');
  await perfilListo(ana);
  await ana.getByLabel('Nombre', { exact: true }).fill('Ana María');
  await ana.getByLabel('Día').fill('31'); await ana.getByLabel('Mes').fill('2'); await ana.getByLabel('Año').fill('1985');
  await ana.getByRole('button', { name: 'Guardar' }).click();
  ok(await ana.getByText('Revisa la fecha de tu cumpleaños.').isVisible(), 'El 31 de febrero se rechaza');
  await ana.getByLabel('Día').fill('14');
  await ana.locator('input[type=file]').setInputFiles(foto);
  await ana.getByRole('button', { name: 'Cambiar foto' }).waitFor();
  await ana.getByRole('button', { name: 'Guardar' }).click();
  await ana.waitForURL('**/inicio');
  const perfil = sql(`select nombre||'|'||color||'|'||fecha_nacimiento||'|'||coalesce(foto_ruta,'') from usuario where nombre='Ana María' order by creado_en desc limit 1`);
  ok(perfil.startsWith('Ana María|verde|1985-02-14|') && perfil.endsWith('/avatar.jpg'), 'Perfil guardado: ' + perfil);
  await luis.goto(WEB + '/familia');
  const img = avatar(luis, 'Ana María').locator('img');
  await img.waitFor();
  ok(await esperar(() => img.evaluate((i) => i.complete && i.naturalWidth === 512)), 'Luis ve la foto de Ana (512 px)');

  await ana.goto(WEB + '/familia');
  await ana.getByRole('button', { name: /Sofía/ }).click();
  await ana.getByRole('button', { name: 'Eliminar su cuenta' }).click();
  ok(await esperar(async () => !(await ana.getByRole('button', { name: /Sofía/ }).isVisible())), 'Ana elimina la cuenta de Sofía');
  ok(sql(`select count(*) from auth.users where email='${usr}@menores.kasa.app'`) === '0', 'La cuenta del Menor ya no existe');
  await ana.getByRole('button', { name: /Luis/ }).click();
  await ana.getByRole('button', { name: 'Quitar de la familia' }).click();
  ok(await esperar(async () => !(await ana.getByRole('button', { name: /Luis/ }).isVisible())), 'Ana quita a Luis');
  await luis.goto(WEB + '/inicio');
  await luis.waitForURL('**/empezar');
  ok(true, 'Luis, ya fuera, vuelve a Empezar');
  await ana.getByRole('button', { name: 'Salir de esta familia' }).click();
  await ana.waitForURL('**/empezar');
  ok(true, 'Ana, la última persona, sale y vuelve a Empezar');
} catch (e) {
  ok(false, 'La prueba se detuvo: ' + String(e?.message ?? e).split('\n')[0]);
  console.error(e);
  for (const [i, p] of paginas.entries()) {
    if (p.isClosed()) continue;
    console.error(`  pestaña ${i}: ${p.url()}`);
    await p.screenshot({ path: join(SALIDA, `error-${i}.png`), fullPage: true }).catch(() => {});
  }
} finally {
  await b.close();
  const cuenta = (e) => resumen.filter((r) => r.estado === e).length;
  console.log(`\n${cuenta('ok')} pasaron, ${cuenta('falla')} fallaron, ${cuenta('conocido')} fallos conocidos.`);
  if (env.GITHUB_STEP_SUMMARY) {
    const icono = { ok: '✅', falla: '❌', conocido: '⚠️' };
    const lineas = resumen.map((r) => (r.estado === 'seccion' ? `\n**${r.m}**\n` : `- ${icono[r.estado]} ${r.m}`));
    appendFileSync(env.GITHUB_STEP_SUMMARY, `### Portal: flujos 1, 2 y 7\n${lineas.join('\n')}\n\n${cuenta('ok')} pasaron, ${cuenta('falla')} fallaron, ${cuenta('conocido')} fallos conocidos.\n`);
  }
}
