// Calendario en el portal (SPEC 03 y 17): Mes y Agenda, crear, Familiar o Personal, color por
// integrante, cumpleaños automáticos y manuales, recordatorio guardado, en vivo entre dos
// personas, permisos del Menor, el mes del prototipo con un punto por integrante, los pagos
// y el detalle del día al lado. Contra Supabase local (base, Auth y Realtime).
// Requisitos y variables: ver comun.mjs.
// Uso: node apps/web/pruebas/calendario.e2e.mjs
import { join } from 'node:path';
import { elegirCompleto, botonAgregar, WEB, SALIDA, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, irA, correr, sql, esperar, textoAlerta, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** El día que está a `n` días de hoy en la zona del navegador de prueba (Ciudad de México). */
function dia(n) {
  const [a, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date()).split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n));
}
const iso = (d) => d.toISOString().slice(0, 10);
// Solo lo visible: Inicio (oculto por cacheComponents) también muestra los eventos de hoy y mañana.
const evento = (p, titulo) => p.getByRole('link', { name: new RegExp(titulo) }).filter({ visible: true });
const fila = (p, titulo) => p.getByRole('listitem').filter({ hasText: titulo });
const colorDe = (p, titulo) => fila(p, titulo).locator('[data-color]').getAttribute('data-color');
const enEvento = (p) => p.waitForURL(/\/calendario\/[0-9a-f-]{36}$/);
const campo = (p, etiqueta) => p.getByLabel(etiqueta, { exact: true }).filter({ visible: true });
const idDe = (nombre) => sql(`select id from auth.users where email = '${correoDe(nombre)}'`);
const agenda = (p) => p.getByRole('radio', { name: 'Agenda' }).click();

/** Llena y guarda el formulario que ya está abierto. */
async function guardarEvento(p, { titulo, tipo, fecha, hora, horaFin, personal, aviso }) {
  await p.getByRole('textbox', { name: 'Título' }).fill(titulo);
  if (tipo) await p.getByRole('radio', { name: tipo }).click();
  if (fecha) await campo(p, 'Empieza').fill(fecha);
  if (hora) await campo(p, 'Hora de inicio').fill(hora);
  if (horaFin) await campo(p, 'Hora de fin').fill(horaFin);
  if (personal) await p.getByRole('radio', { name: 'Personal' }).click();
  if (aviso) await p.getByRole('combobox', { name: 'Avísame' }).selectOption({ label: aviso });
  await p.getByRole('button', { name: 'Guardar evento' }).click();
  await p.waitForURL('**/calendario');
}
async function nuevo(p, datos) {
  await p.getByRole('link', { name: '+ Nuevo evento' }).click();
  await p.waitForURL('**/calendario/nuevo');
  await guardarEvento(p, datos);
}

await correr('Portal: calendario', async () => {
  const ana = await conFamilia('Ana', 'Familia Calendario', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);
  async function integrante(nombre, rol, color) {
    const correo = await cuentaConfirmada(nombre);
    sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${idDe(nombre)}', '${familiaId}', '${rol}')`);
    sql(`update public.usuario set color = '${color}' where id = '${idDe(nombre)}'`);
    const p = await entrar(correo, 'casa1234', await contexto(ANCHO));
    await p.waitForURL('**/inicio');
    return p;
  }
  sql(`update public.usuario set color = 'morado' where id = '${anaId}'`);
  const luis = await integrante('Luis', 'miembro', 'verde');

  seccion('Mes y Agenda');
  await irA(ana, 'Calendario');
  await ana.getByRole('heading', { level: 1, name: 'Calendario' }).waitFor();
  const hoy = ana.locator('button[aria-current="date"]').filter({ visible: true });
  await hoy.waitFor();
  ok(await pronto(async () => await ana.getByRole('radio', { name: 'Mes' }).getAttribute('aria-checked') === 'true' && await hoy.getAttribute('aria-pressed') === 'true'),
    'Calendario abre en Mes, con hoy marcado y elegido');
  await agenda(ana);
  await ana.getByRole('heading', { name: 'No hay nada próximo' }).waitFor();
  ok(await pronto(async () => await hoy.count() === 0), 'Agenda sin eventos muestra un estado vacío');
  await ana.getByRole('radio', { name: 'Mes' }).click();
  await hoy.waitFor();
  ok(true, 'Y se puede volver a Mes');

  seccion('Crear y ver en vivo');
  await irA(luis, 'Calendario');
  await agenda(luis);
  await luis.getByRole('heading', { name: 'No hay nada próximo' }).waitFor();
  await botonAgregar(ana).click();
  await elegirCompleto(ana, 'Evento');
  await ana.waitForURL('**/calendario/nuevo');
  await ana.getByRole('button', { name: 'Guardar evento' }).click();
  ok(await pronto(async () => (await textoAlerta(ana)).includes('Escribe un título')), 'Un evento sin título no se guarda y dice por qué');
  await guardarEvento(ana, { titulo: 'Cena familiar', fecha: iso(dia(10)), hora: '20:00', horaFin: '22:00', aviso: '1 día antes' });
  await ana.getByRole('status').filter({ hasText: 'Evento guardado' }).waitFor();
  ok(true, 'Desde el + se crea un evento y al guardar regresa a Calendario con el aviso "Evento guardado"');
  ok(await esperar(async () => await evento(luis, 'Cena familiar').count() > 0), 'Luis ve el evento familiar de Ana sin recargar');
  ok(await pronto(async () => /8:00.*10:00/.test(await evento(luis, 'Cena familiar').innerText())), 'Con su horario');
  ok(sql(`select inicio = timestamptz '${iso(dia(10))} 20:00 America/Mexico_City' from public.evento where titulo = 'Cena familiar' and familia_id = '${familiaId}'`) === 't',
    'La hora escrita se guarda como el instante correcto');

  seccion('Recordatorio (solo la preferencia)');
  const recordatorio = () => sql(`select count(*) || '|' || min(r.anticipacion::text) || '|' || bool_and(r.enviar_en = e.inicio - interval '1 day') || '|' || bool_or(r.enviado)
    from public.recordatorio r join public.evento e on e.id = r.evento_id where e.titulo = 'Cena familiar' and e.familia_id = '${familiaId}' and r.usuario_id = '${anaId}'`);
  ok(recordatorio() === '1|1 day|true|false', '"1 día antes" guarda una fila en recordatorio con su antelación, pendiente: ' + recordatorio());
  await agenda(ana);
  await evento(ana, 'Cena familiar').click();
  await enEvento(ana);
  await ana.getByRole('heading', { level: 1, name: 'Cena familiar' }).waitFor();
  ok(await pronto(async () => await ana.getByText('1 día antes').filter({ visible: true }).count() > 0), 'Al abrir el evento, Ana ve su recordatorio');
  await evento(luis, 'Cena familiar').click();
  await enEvento(luis);
  await luis.getByRole('button', { name: 'Editar' }).waitFor();
  ok(await pronto(async () => await luis.getByText('1 día antes').filter({ visible: true }).count() === 0), 'Luis no ve el recordatorio de Ana: cada quien tiene el suyo');

  seccion('Personal');
  await irA(ana, 'Calendario');
  await nuevo(ana, { titulo: 'Regalo para Luis', fecha: iso(dia(5)), hora: '12:00', personal: true });
  await agenda(ana);
  await evento(ana, 'Regalo para Luis').waitFor();
  ok(await pronto(async () => /Personal/.test(await evento(ana, 'Regalo para Luis').innerText())), 'Ana ve su evento personal, y la fila lo dice');
  await luis.goto(`${WEB}/calendario`);
  await agenda(luis);
  await evento(luis, 'Cena familiar').waitFor();
  ok(await pronto(async () => await luis.getByText('Regalo para Luis').count() === 0), 'Luis ve lo familiar de Ana, no lo personal');
  await luis.goto(`${WEB}/calendario/${sql(`select id from public.evento where titulo = 'Regalo para Luis' and duenio_id = '${anaId}'`)}`);
  await luis.getByRole('heading', { name: 'Este evento ya no está' }).waitFor();
  ok(true, 'Ni abriendo su dirección: Luis no ve el evento personal de Ana');

  seccion('Color por integrante');
  await irA(luis, 'Calendario');
  await nuevo(luis, { titulo: 'Partido de Luis', tipo: 'Cita', fecha: iso(dia(6)), hora: '17:00' });
  await agenda(luis);
  await evento(luis, 'Partido de Luis').waitFor();
  ok(await pronto(async () => await colorDe(luis, 'Cena familiar') === 'morado' && await colorDe(luis, 'Partido de Luis') === 'verde'),
    'Lo de Ana sale en su color (morado) y lo de Luis en el suyo (verde)');

  seccion('Cumpleaños');
  const fiesta = dia(3);
  sql(`update public.usuario set fecha_nacimiento = '1988-${iso(fiesta).slice(5)}' where id = '${idDe('Luis')}'`);
  // 1952 es bisiesto: la prueba también sirve si cae en 29 de febrero.
  await nuevo(ana, { titulo: 'Cumpleaños de la abuela', tipo: 'Cumpleaños', fecha: `1952-${iso(fiesta).slice(5)}` });
  await agenda(ana);
  await fila(ana, 'Cumpleaños de Luis').waitFor();
  ok(await pronto(async () => await colorDe(ana, 'Cumpleaños de Luis') === 'verde'), 'El cumpleaños de Luis sale solo, con su color, sin haberlo creado');
  ok(await pronto(async () => await evento(ana, 'Cumpleaños de Luis').count() === 0), 'Y no se abre para editarlo: sale de su perfil');
  ok(await pronto(async () => await evento(ana, 'Cumpleaños de la abuela').count() === 1), 'Un cumpleaños creado a mano aparece este año aunque empezó en 1952');
  ok(sql(`select tipo || '|' || regla_repeticion || '|' || todo_el_dia from public.evento where titulo = 'Cumpleaños de la abuela' and familia_id = '${familiaId}'`) === 'cumpleanios|FREQ=YEARLY|true',
    'Se guarda como cumpleaños que se repite cada año');
  ok(sql(`select count(*) from public.evento where familia_id = '${familiaId}' and titulo = 'Cumpleaños de Luis'`) === '0', 'El automático no se guarda como fila');
  await ana.screenshot({ path: join(SALIDA, 'calendario-agenda.png'), fullPage: true });
  await ana.getByRole('radio', { name: 'Mes' }).click();
  const anio = fiesta.getUTCFullYear() + 1, mes = fiesta.getUTCMonth();
  const saltos = (anio - dia(0).getUTCFullYear()) * 12 + mes - dia(0).getUTCMonth();
  for (let i = 0; i < saltos; i++) await ana.getByRole('button', { name: 'Mes siguiente' }).click();
  await ana.getByRole('heading', { name: new RegExp(`^${MESES[mes]} de ${anio}$`, 'i') }).waitFor();
  const numero = mes === 1 && fiesta.getUTCDate() === 29 ? 28 : fiesta.getUTCDate();
  const otroAnio = ana.getByRole('button', { name: new RegExp(`\\b${numero} de ${MESES[mes]} de ${anio}, 2 eventos`) });
  await otroAnio.click();
  ok(await esperar(async () => await fila(ana, 'Cumpleaños de Luis').count() === 1 && await fila(ana, 'Cumpleaños de la abuela').count() === 1),
    'El año siguiente, los dos cumpleaños vuelven a salir en su día');
  await ana.screenshot({ path: join(SALIDA, 'calendario-mes.png'), fullPage: true });
  await ana.getByRole('button', { name: 'Hoy' }).click();

  seccion('El mes del prototipo (SPEC 17)');
  const hoyA = (hora) => `timestamptz '${iso(dia(0))} ${hora} America/Mexico_City'`;
  const ponerEvento = (duenio, titulo, hora) => sql(`insert into public.evento (familia_id, duenio_id, visibilidad, titulo, inicio, todo_el_dia)
    values ('${familiaId}', '${duenio}', 'familiar', '${titulo}', ${hoyA(hora)}, false)`);
  ponerEvento(anaId, 'Desayuno de Ana', '08:00');
  ponerEvento(anaId, 'Junta de Ana', '19:00');
  ponerEvento(idDe('Luis'), 'Entrenamiento de Luis', '18:00');
  sql(`insert into public.cuenta_por_pagar (familia_id, nombre, monto_centavos, fecha_limite) values ('${familiaId}', 'Luz', 62000, '${iso(dia(0))}')`);
  // Los pagos no llegan en vivo: se leen al abrir.
  await ana.reload();
  const hoyEnMes = ana.locator('button[aria-current="date"]').filter({ visible: true });
  ok(Boolean(await esperar(async () => /3 eventos, 1 pago$/.test(await hoyEnMes.getAttribute('aria-label') ?? ''), 10000)),
    'El día de hoy dice que tiene 3 eventos y 1 pago');
  ok(await pronto(async () => await hoyEnMes.locator('[data-punto]').count() === 2 && await hoyEnMes.locator('[data-pago]').count() === 1),
    'Dos eventos de Ana y uno de Luis dan dos puntos, más el aro del pago');
  const detalle = ana.getByRole('region', { name: 'Eventos del día' }).filter({ visible: true });
  ok(await pronto(async () => /^Hoy, /.test(await detalle.getByRole('heading').innerText())), 'El detalle del día elegido está al lado y empieza con "Hoy"');
  ok(await pronto(async () => /19:00[\s\S]*Junta de Ana/.test(await fila(ana, 'Junta de Ana').filter({ visible: true }).innerText())), 'Cada fila lleva su hora en su columna');
  const luz = detalle.getByRole('link', { name: /Luz/ });
  ok(await pronto(async () => /\$620\.00/.test(await luz.innerText())), 'El pago sale en el detalle con su monto');
  ok(await pronto(async () => await ana.getByRole('list', { name: 'Colores' }).filter({ visible: true }).getByText('Pagos').isVisible()), 'La leyenda tiene los colores y Pagos');
  const [cajaMes, cajaDia] = await Promise.all([ana.getByRole('group', { name: /^Días de/ }).filter({ visible: true }).boundingBox(), detalle.boundingBox()]);
  ok(Boolean(cajaMes && cajaDia && cajaDia.x > cajaMes.x + cajaMes.width), 'En la computadora, el detalle va a la derecha del mes');
  await ana.screenshot({ path: join(SALIDA, 'calendario-mes-dia.png'), fullPage: true });
  await luz.click();
  await ana.waitForURL(/\/finanzas\/por-pagar\/[0-9a-f-]{36}$/);
  ok(true, 'Tocar el pago abre la cuenta');
  await irA(ana, 'Calendario');
  await ana.getByRole('group', { name: /^Días de/ }).filter({ visible: true }).getByRole('button', { name: /sin eventos$/ }).first().click();
  // Si el día es de otro mes, primero se carga ese mes.
  ok(Boolean(await esperar(() => detalle.getByText('Día libre. Usa Agregar para poner algo.').isVisible(), 10000)), 'Un día sin nada dice "Día libre"');
  ok((await pronto(async () => await ana.getByRole('group', { name: /^Días de/ }).filter({ visible: true }).locator('button').evaluateAll((bs) => bs.every((b) => {
    const r = b.getBoundingClientRect();
    return r.width >= 44 && r.height >= 44;
  })))), 'Cada día mide al menos 44 × 44');

  seccion('Menor');
  const sofi = await integrante('Sofia', 'menor', 'rosa');
  await irA(sofi, 'Calendario');
  await sofi.locator('button[aria-current="date"]').filter({ visible: true }).waitFor();
  ok(await pronto(async () => await sofi.getByRole('list', { name: 'Colores' }).filter({ visible: true }).getByText('Pagos').count() === 0
    && await sofi.locator('[data-pago]').count() === 0), 'Sofía (Menor) no ve pagos ni "Pagos" en la leyenda');
  await agenda(sofi);
  await evento(sofi, 'Cena familiar').click();
  await enEvento(sofi);
  await sofi.getByText('Solo quien lo creó o un adulto de la familia puede cambiar este evento.').waitFor();
  ok(await pronto(async () => await sofi.getByRole('button', { name: 'Editar' }).count() === 0 && await sofi.getByRole('button', { name: 'Borrar' }).count() === 0),
    'Sofía (Menor) ve el evento de Ana, pero no Editar ni Borrar');
  await irA(sofi, 'Calendario');
  await nuevo(sofi, { titulo: 'Festival de la escuela', fecha: iso(dia(7)), hora: '09:00' });
  await agenda(sofi);
  await evento(sofi, 'Festival de la escuela').click();
  await enEvento(sofi);
  await sofi.getByRole('button', { name: 'Editar' }).click();
  await sofi.getByRole('textbox', { name: 'Título' }).fill('Festival de primavera');
  await sofi.getByRole('button', { name: 'Guardar cambios' }).click();
  await sofi.waitForURL('**/calendario');
  await agenda(luis);
  ok(await esperar(async () => await evento(luis, 'Festival de primavera').count() > 0), 'Sofía crea un evento familiar, lo edita y Luis lo ve en vivo');

  seccion('Editar y borrar');
  await agenda(ana);
  await evento(ana, 'Cena familiar').click();
  await enEvento(ana);
  await ana.getByRole('button', { name: 'Editar' }).click();
  ok(await pronto(async () => await ana.getByRole('combobox', { name: 'Avísame' }).inputValue() === '1dia' && await campo(ana, 'Hora de inicio').inputValue() === '20:00'),
    'El formulario trae la hora y el recordatorio guardados');
  await evento(luis, 'Cena familiar').click();
  await enEvento(luis);
  await luis.getByRole('button', { name: 'Editar' }).click();
  ok(await pronto(async () => await luis.getByRole('radio', { name: 'Personal' }).count() === 0), 'Luis edita el evento de Ana, pero no puede volverlo Personal');
  await luis.getByRole('textbox', { name: 'Título' }).fill('Cena de fin de año');
  await luis.getByRole('button', { name: 'Guardar cambios' }).click();
  await luis.waitForURL('**/calendario');
  await ana.getByText('Alguien cambió este evento mientras lo editabas').waitFor();
  ok(true, 'A Ana, que lo estaba editando, se le avisa en vivo');
  await ana.getByRole('button', { name: 'Ver la versión nueva' }).click();
  ok(await esperar(async () => await ana.getByRole('textbox', { name: 'Título' }).inputValue() === 'Cena de fin de año'), '"Ver la versión nueva" trae lo que cambió Luis');
  await ana.getByRole('combobox', { name: 'Avísame' }).selectOption({ label: 'Ninguno' });
  await ana.getByRole('button', { name: 'Guardar cambios' }).click();
  await ana.waitForURL('**/calendario');
  ok(sql(`select count(*) from public.recordatorio where usuario_id = '${anaId}'`) === '0', 'Elegir "Ninguno" quita el recordatorio');
  await agenda(ana);
  await agenda(luis);
  await evento(luis, 'Cena de fin de año').waitFor();
  ok(await pronto(async () => await colorDe(luis, 'Cena de fin de año') === 'morado'), 'Aunque lo editó Luis, conserva el color de Ana');
  await evento(ana, 'Cena de fin de año').click();
  await enEvento(ana);
  await ana.getByRole('button', { name: 'Borrar' }).click();
  await ana.waitForURL('**/calendario');
  await ana.getByRole('status').filter({ hasText: 'Evento borrado' }).waitFor();
  ok(await esperar(async () => await evento(luis, 'Cena de fin de año').count() === 0), 'Ana lo borra y desaparece en vivo de la pantalla de Luis');
  ok(await pronto(async () => await evento(luis, 'Partido de Luis').count() === 1), 'Lo demás sigue ahí');
});
