// Prueba de la función avisos (SPEC 05) contra Supabase local y un Expo Push simulado.
// El Expo falso escucha en :54399 y la función lo encuentra con EXPO_PUSH_URL (CI la pone en
// supabase/functions/.env antes de `supabase start`: http://host.docker.internal:54399).
// Requiere psql en el PATH. Variables: SUPABASE_URL, SERVICE_ROLE_KEY, DB_URL.
// Corre en el trabajo "Flujos de punta a punta" de .github/workflows/ci.yml.
// Uso: node supabase/tests/funciones/avisos.mjs
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const URL_BASE = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SERVICIO = process.env.SERVICE_ROLE_KEY;
const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(URL_BASE)) { console.error('Solo corre contra Supabase local'); process.exit(2); }
if (!SERVICIO) { console.error('Falta SERVICE_ROLE_KEY'); process.exit(2); }
const sql = (q) => execFileSync('psql', [DB, '-Atc', q]).toString().trim();
const uno = (q) => sql(q).split('\n')[0];
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) process.exitCode = 1; };

// ---------- Expo Push falso ----------
const recibidos = [];         // mensajes que llegaron a /send
const recibosPedidos = [];    // ids que llegaron a /getReceipts
const muertos = new Set();    // tickets cuyo recibo dirá DeviceNotRegistered
let n = 0;
const servidor = createServer((req, res) => {
  let cuerpo = '';
  req.on('data', (c) => { cuerpo += c; });
  req.on('end', () => {
    const datos = JSON.parse(cuerpo || '{}');
    let respuesta;
    if (req.url.endsWith('/send')) {
      const lista = Array.isArray(datos) ? datos : [datos];
      recibidos.push(...lista);
      respuesta = { data: lista.map((m) => (String(m.to).includes('muerto')
        ? { status: 'error', message: 'no registrado', details: { error: 'DeviceNotRegistered' } }
        : { status: 'ok', id: `ticket-${++n}` })) };
    } else {
      recibosPedidos.push(...(datos.ids ?? []));
      respuesta = { data: Object.fromEntries((datos.ids ?? []).map((id) => [id, muertos.has(id)
        ? { status: 'error', message: 'no registrado', details: { error: 'DeviceNotRegistered' } }
        : { status: 'ok' }])) };
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(respuesta));
  });
});
await new Promise((h) => servidor.listen(54399, '0.0.0.0', h));

const llamar = (llave = SERVICIO) => fetch(`${URL_BASE}/functions/v1/avisos`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...(llave ? { apikey: llave } : {}) }, body: '{}',
});
const correr = async () => { const r = await llamar(); return r.ok ? r.json() : { estado: r.status, texto: await r.text() }; };
const paraTitulo = (t) => recibidos.filter((m) => m.title === t);

try {
  // ---------- Datos ----------
  const t = Date.now();
  const ana = randomUUID(), luis = randomUUID(), familia = randomUUID();
  sql(`insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
    ('${ana}', 'ana-avisos${t}@prueba.mx', now(), '{"nombre":"Ana"}', 'authenticated', 'authenticated'),
    ('${luis}', 'luis-avisos${t}@prueba.mx', now(), '{"nombre":"Luis"}', 'authenticated', 'authenticated')`);
  sql(`insert into public.familia (id, nombre) values ('${familia}', 'Familia Avisos')`);
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${ana}', '${familia}', 'administrador')`);
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${luis}', '${familia}', 'miembro')`);
  sql(`insert into public.dispositivo_push (usuario_id, token_expo, plataforma) values
    ('${ana}', 'ExponentPushToken[ana-${t}]', 'android'), ('${ana}', 'ExponentPushToken[muerto-${t}]', 'ios')`);

  // ---------- Llave ----------
  ok((await llamar(null)).status === 401 && (await llamar('otra-llave')).status === 401, 'La función rechaza llamadas sin la llave');

  // ---------- Recordatorio y familia ----------
  const evento = uno(`insert into public.evento (familia_id, duenio_id, visibilidad, titulo, inicio)
    values ('${familia}', '${ana}', 'familiar', 'Cena avisos ${t}', now() + interval '1 hour') returning id`);
  sql(`insert into public.recordatorio (usuario_id, evento_id, anticipacion, enviar_en) values ('${ana}', '${evento}', '1 hour', now() - interval '30 seconds')`);
  const r1 = await correr();
  ok(r1.preparados >= 1, `La función convierte el recordatorio vencido en aviso (${JSON.stringify(r1)})`);
  const cena = paraTitulo(`Cena avisos ${t}`);
  ok(cena.length === 2, `El aviso sale a los dos teléfonos de Ana (${cena.length})`);
  ok(cena.every((m) => m.channelId === 'kasa' && m.data?.ruta === `/calendario/${evento}` && /^Hoy|^Mañana/.test(m.body ?? '')),
    `Con el canal de Android, la ruta del evento y cuándo es: "${cena[0]?.body}"`);
  ok(paraTitulo('Familia').some((m) => m.to === `ExponentPushToken[ana-${t}]` && m.body === 'Luis se unió a la familia'),
    'Ana también recibe "Luis se unió a la familia"');
  ok(sql(`select count(*) from public.dispositivo_push where token_expo = 'ExponentPushToken[muerto-${t}]'`) === '0',
    'El teléfono que Expo no reconoce se borra');
  ok(sql(`select enviado from public.recordatorio where evento_id = '${evento}'`) === 't', 'El recordatorio queda enviado');
  ok(sql(`select count(*) from public.envio_push e join public.aviso a on a.id = e.aviso_id where a.usuario_id = '${ana}' and e.estado = 'enviado' and e.ticket like 'ticket-%'`) !== '0',
    'El ticket de Expo queda guardado para leer su recibo');
  await correr();
  ok(paraTitulo(`Cena avisos ${t}`).length === 2, 'Otra corrida no lo manda de nuevo');

  // ---------- Listas ----------
  const lista = uno(`insert into public.lista (familia_id, duenio_id, visibilidad, nombre, tipo) values ('${familia}', '${ana}', 'familiar', 'Súper ${t}', 'compras') returning id`);
  sql(`insert into public.articulo_lista (lista_id, texto, agregado_por) values ('${lista}', 'Leche', '${luis}'), ('${lista}', 'Pan', '${luis}')`);
  await correr();
  ok(paraTitulo(`Súper ${t}`).length === 0, 'Un aviso de lista espera un momento por si llegan más artículos');
  sql(`update public.aviso set actualizado_en = now() - interval '3 minutes' where agrupa like 'lista:${lista}:%'`);
  await correr();
  const lis = paraTitulo(`Súper ${t}`);
  ok(lis.length === 1 && lis[0].body === `Luis agregó 2 cosas a Súper ${t}` && lis[0].data?.ruta === `/listas/${lista}`,
    `Luego sale uno solo con lo que juntó: "${lis[0]?.body}"`);

  sql(`insert into public.preferencia_aviso (usuario_id, tipo, activo) values ('${ana}', 'lista', false)`);
  sql(`insert into public.articulo_lista (lista_id, texto, agregado_por) values ('${lista}', 'Huevo', '${luis}')`);
  sql(`update public.aviso set actualizado_en = now() - interval '3 minutes' where agrupa like 'lista:${lista}:%' and enviado_en is null`);
  await correr();
  ok(paraTitulo(`Súper ${t}`).length === 1, 'Con Listas apagado, a Ana no le llega el push del siguiente artículo');
  ok(sql(`select count(*) from public.aviso where agrupa like 'lista:${lista}:%' and usuario_id = '${ana}' and enviado_en is not null`) === '2',
    'Pero el aviso queda en su bandeja');
  const otro = uno(`insert into public.evento (familia_id, duenio_id, visibilidad, titulo, inicio)
    values ('${familia}', '${ana}', 'familiar', 'Junta avisos ${t}', now() + interval '10 minutes') returning id`);
  sql(`insert into public.recordatorio (usuario_id, evento_id, anticipacion, enviar_en) values ('${ana}', '${otro}', '10 minutes', now())`);
  await correr();
  ok(paraTitulo(`Junta avisos ${t}`).length === 1, 'Y los recordatorios le siguen llegando');

  // ---------- Dos corridas a la vez ----------
  const doble = uno(`insert into public.evento (familia_id, duenio_id, visibilidad, titulo, inicio)
    values ('${familia}', '${ana}', 'familiar', 'Doble ${t}', now() + interval '1 hour') returning id`);
  sql(`insert into public.recordatorio (usuario_id, evento_id, anticipacion, enviar_en) values ('${ana}', '${doble}', '1 hour', now())`);
  await Promise.all([correr(), correr(), correr()]);
  ok(paraTitulo(`Doble ${t}`).length === 1, 'Tres corridas al mismo tiempo mandan el aviso una sola vez');

  // ---------- Recibos ----------
  const ticket = uno(`select e.ticket from public.envio_push e join public.dispositivo_push d on d.id = e.dispositivo_id
    where d.usuario_id = '${ana}' and e.estado = 'enviado' order by e.creado_en limit 1`);
  muertos.add(ticket);
  sql(`update public.envio_push set creado_en = now() - interval '20 minutes' where dispositivo_id in (select id from public.dispositivo_push where usuario_id = '${ana}')`);
  const r2 = await correr();
  ok(recibosPedidos.includes(ticket) && r2.recibos >= 1, 'A los 15 minutos la función pide los recibos de Expo');
  ok(sql(`select count(*) from public.dispositivo_push where usuario_id = '${ana}'`) === '0',
    'Si el recibo dice DeviceNotRegistered, ese teléfono también se borra');
  ok(sql(`select count(*) from public.envio_push where ticket = '${ticket}' and estado = 'error' and detalle = 'DeviceNotRegistered'`) === '1',
    'Y el envío queda con su error');
} finally {
  servidor.close();
}
