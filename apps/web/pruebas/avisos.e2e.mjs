// Avisos en el portal (SPEC 05): Perfil → Avisos con la bandeja y las preferencias; avisos
// de lista, de familia y de recordatorio (este último tras llamar a la función avisos);
// "Familia" solo para quien administra; tocar un aviso lo abre; marcar todo como leído.
// Contra Supabase local (base y la función avisos servida). Requisitos y variables: ver comun.mjs.
// Uso: node apps/web/pruebas/avisos.e2e.mjs
import { join } from 'node:path';
import { URL_BASE, SALIDA, ok, seccion, conFamilia, contexto, entrar, cuentaConfirmada, correoDe, irA, correr, sql, esperar, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
const idDe = (nombre) => sql(`select id from auth.users where email = '${correoDe(nombre)}'`);
const uno = (q) => sql(q).split('\n')[0];
const visible = (l) => l.filter({ visible: true });
/** Corre la función avisos como lo hace pg_cron (con la llave de servicio en local). */
async function llamarAvisos() {
  const llave = process.env.SERVICE_ROLE_KEY;
  if (!llave) throw new Error('Falta SERVICE_ROLE_KEY para llamar a la función avisos');
  const r = await fetch(`${URL_BASE}/functions/v1/avisos`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: llave }, body: '{}' });
  if (!r.ok) throw new Error(`La función avisos respondió ${r.status}: ${await r.text()}`);
  return r.json();
}
async function abrirAvisos(p) {
  await irA(p, 'Familia y ajustes');
  await p.getByRole('heading', { level: 1, name: 'Familia y ajustes' }).waitFor();
  await visible(p.getByRole('link', { name: /^Avisos/ })).click();
  await p.waitForURL('**/perfil/avisos');
  await visible(p.getByRole('heading', { level: 2, name: 'Recientes' })).waitFor();
}

await correr('Portal: avisos', async () => {
  const ana = await conFamilia('Ana', 'Familia Avisos', ANCHO);
  const anaId = idDe('Ana');
  const familiaId = sql(`select familia_id from public.membresia where usuario_id = '${anaId}'`);

  seccion('Bandeja vacía');
  await abrirAvisos(ana);
  ok(await pronto(async () => await visible(ana.getByRole('heading', { name: 'Sin avisos por ahora' })).isVisible()), 'Sin avisos, la bandeja lo dice con una frase');
  ok(await pronto(async () => await visible(ana.getByRole('switch', { name: /^Familia/ })).count() === 1), 'Quien administra ve la preferencia Familia');

  seccion('Avisos de familia y de listas');
  const correoLuis = await cuentaConfirmada('Luis');
  const luisId = idDe('Luis');
  sql(`insert into public.membresia (usuario_id, familia_id, rol) values ('${luisId}', '${familiaId}', 'miembro')`);
  const super_ = uno(`select id from public.lista where familia_id = '${familiaId}' and nombre = 'Súper'`);
  sql(`insert into public.articulo_lista (lista_id, texto, agregado_por) values ('${super_}', 'Leche', '${luisId}')`);
  await ana.reload();
  await visible(ana.getByText('Luis agregó Leche a Súper')).waitFor();
  ok(true, 'Luis agrega Leche a Súper y Ana lo ve en Avisos');
  ok(await pronto(async () => await visible(ana.getByText('Luis se unió a la familia')).isVisible()), 'Y ve que Luis se unió a la familia');
  ok(await pronto(async () => await visible(ana.getByText('2 sin leer')).isVisible() && await visible(ana.getByText('Nuevo', { exact: true })).count() === 2),
    'Lo no leído dice "Nuevo" y cuántos faltan, no solo con color');

  seccion('Recordatorio');
  const evento = uno(`insert into public.evento (familia_id, duenio_id, visibilidad, titulo, inicio)
    values ('${familiaId}', '${anaId}', 'familiar', 'Junta de la escuela', now() + interval '1 hour') returning id`);
  sql(`insert into public.recordatorio (usuario_id, evento_id, anticipacion, enviar_en) values ('${anaId}', '${evento}', '1 hour', now() - interval '10 seconds')`);
  const r = await llamarAvisos();
  await ana.reload();
  await visible(ana.getByText('Junta de la escuela')).waitFor();
  ok(r.preparados >= 1, 'Al llegar su hora, el recordatorio de Ana aparece en sus Avisos');

  seccion('Preferencias');
  const listas = visible(ana.getByRole('switch', { name: /^Listas/ }));
  ok(await pronto(async () => await listas.isChecked()), 'Listas está activo de entrada');
  await listas.click();
  ok(Boolean(await esperar(() => sql(`select activo from public.preferencia_aviso where usuario_id = '${anaId}' and tipo = 'lista'`) === 'f', 5000)),
    'Ana apaga Listas y queda guardado');
  await ana.reload();
  await visible(ana.getByRole('heading', { level: 2, name: 'Recientes' })).waitFor();
  ok(await pronto(async () => !(await visible(ana.getByRole('switch', { name: /^Listas/ })).isChecked())), 'Y sigue apagado al volver');

  seccion('Abrir y marcar como leído');
  await visible(ana.getByRole('link', { name: /Luis agregó Leche a Súper/ })).click();
  await ana.waitForURL(`**/listas/${super_}`);
  ok(Boolean(await esperar(() => sql(`select leido from public.aviso where usuario_id = '${anaId}' and tipo = 'lista'`) === 't', 5000)),
    'Tocar el aviso de la lista la abre y lo marca como leído');
  await abrirAvisos(ana);
  await visible(ana.getByRole('button', { name: 'Marcar todo como leído' })).click();
  await visible(ana.getByText('Todo leído')).waitFor();
  // La pantalla dice "Todo leído" antes de que la base termine de guardarlo.
  ok(Boolean(await esperar(() => sql(`select count(*) from public.aviso where usuario_id = '${anaId}' and not leido`) === '0', 5000)),
    '"Marcar todo como leído" deja todo leído');
  await ana.screenshot({ path: join(SALIDA, 'avisos-ana.png'), fullPage: true });

  seccion('Miembro');
  const luis = await entrar(correoLuis, 'casa1234', await contexto(ANCHO));
  await luis.waitForURL('**/inicio');
  await abrirAvisos(luis);
  ok(await pronto(async () => await visible(luis.getByRole('switch', { name: /^Familia/ })).count() === 0 && await visible(luis.getByRole('switch', { name: /^Listas/ })).count() === 1),
    'Un Miembro no ve la preferencia Familia');
  ok(await pronto(async () => !(await visible(luis.getByText('Junta de la escuela')).count())), 'Ni los avisos de Ana');

  seccion('Formulario de evento');
  await irA(ana, 'Calendario');
  await visible(ana.getByRole('link', { name: '+ Nuevo evento' })).click();
  await ana.waitForURL('**/calendario/nuevo');
  ok(await pronto(async () => await visible(ana.getByText(/Puedes apagar los avisos en Perfil, Avisos/)).isVisible()
    && await visible(ana.getByText(/llegan pronto/)).count() === 0), 'El formulario de evento ya no dice que los avisos llegan pronto');
});
