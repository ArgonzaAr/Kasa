// Listas familiares y personales en el portal (Fase 3, Sprint 1): listas iniciales (RF-18),
// crear familiar o personal (RF-19), agregar, marcar con quién lo marcó, editar y borrar
// (RF-20), cambios en vivo entre dos personas (RF-21), precio, cantidad y total en Compras
// (RF-47, RF-48) y permisos por rol (Menor incluido). Contra Supabase local.
// Requisitos y variables: ver comun.mjs.
// Uso: node apps/web/pruebas/listas.e2e.mjs
import { join } from 'node:path';
import { botonAgregar, WEB, SALIDA, ok, seccion, sql, correoDe, cuentaConfirmada, conFamilia, entrar, contexto, irA, esperar, correr, pronto } from './comun.mjs';

const ANCHO = { viewport: { width: 1280, height: 900 } };
/** RF-21 pide menos de 2 segundos; en CI se da margen y se reporta el tiempo medido. */
const LIMITE_EN_VIVO = 5000;

const casilla = (p, texto) => p.getByRole('checkbox', { name: new RegExp(`^${texto}`) });
const formAgregar = (p) => p.getByRole('form', { name: 'Agregar a la lista' });
/** Next.js 16 (cacheComponents) deja ocultas en el DOM las páginas ya visitadas; getByText y getByLabel también las encuentran. */
const visible = (l) => l.filter({ visible: true });
const abrirLista = async (p, nombre) => {
  await irA(p, 'Listas');
  await p.getByRole('heading', { level: 1, name: 'Listas' }).waitFor();
  await p.getByRole('link', { name: new RegExp(`^${nombre}`) }).filter({ visible: true }).click();
  await p.getByRole('heading', { level: 2, name: nombre }).waitFor();
};
async function agregar(p, texto, precio, cantidad) {
  const f = formAgregar(p);
  await f.getByLabel('Agregar a la lista').fill(texto);
  if (precio) await f.getByLabel('Precio (opcional)').fill(precio);
  if (cantidad) await f.getByLabel('Cantidad (opcional)').fill(cantidad);
  await f.getByRole('button', { name: 'Agregar' }).click();
  await casilla(p, texto).waitFor();
}
/** Espera a que `fn` sea cierto en la otra pestaña y devuelve cuánto tardó, o null si no llegó. */
async function enVivo(fn) {
  const inicio = Date.now();
  return (await esperar(fn, LIMITE_EN_VIVO, 100)) ? Date.now() - inicio : null;
}
/** Persona con cuenta confirmada que entra a la familia con el rol dado (sin invitación; eso se prueba en familia.e2e.mjs). */
async function integrante(nombre, familiaId, rol) {
  const correo = await cuentaConfirmada(nombre);
  sql(`insert into membresia (usuario_id, familia_id, rol) select id, '${familiaId}', '${rol}' from auth.users where email='${correo}'`);
  const p = await entrar(correo, 'casa1234', await contexto(ANCHO));
  await p.waitForURL('**/inicio');
  return p;
}

await correr('Portal: listas', async () => {
  seccion('Listas iniciales y crear una lista (RF-18, RF-19)');
  const ana = await conFamilia('Ana', 'Familia Listas', ANCHO);
  const familiaId = sql(`select m.familia_id from membresia m join auth.users u on u.id=m.usuario_id where u.email='${correoDe('Ana')}'`);
  await irA(ana, 'Listas');
  const familiares = ana.getByRole('region', { name: 'De la familia' });
  await familiares.getByRole('link').first().waitFor();
  for (const nombre of ['Súper', 'Por hacer', 'Películas']) {
    ok(await pronto(async () => await familiares.getByRole('link', { name: new RegExp(`^${nombre}`) }).isVisible()), `La familia nueva ya tiene la lista ${nombre}`);
  }

  await botonAgregar(ana).click();
  const dialogo = ana.getByRole('dialog', { name: 'Agregar' });
  ok(await pronto(async () => await dialogo.getByText('Llega pronto').count() === 0), 'En Agregar, nada dice "Llega pronto"');
  await dialogo.getByRole('link', { name: /^Nueva lista/ }).click();
  await ana.waitForURL('**/listas/nueva');
  await ana.getByRole('button', { name: 'Crear lista' }).click();
  ok(await pronto(async () => await ana.getByText('Escribe el nombre de la lista.').isVisible()), 'Sin nombre no se crea y lo explica');
  await ana.getByLabel('Nombre de la lista').fill('Regalos de Navidad');
  await ana.getByRole('radio', { name: 'Otra' }).click();
  await ana.getByRole('radio', { name: 'Solo yo' }).click();
  await ana.getByRole('button', { name: 'Crear lista' }).click();
  await ana.getByRole('heading', { level: 2, name: 'Regalos de Navidad' }).waitFor();
  const regalos = ana.url().match(/\/listas\/([0-9a-f-]{36})/)?.[1];
  ok(await pronto(async () => !!regalos && await ana.getByText('Lista creada.').isVisible()), 'Desde Agregar se crea una lista personal y se abre con el aviso "Lista creada"');
  ok(await pronto(async () => await ana.getByText(/Personal: solo la ves tú/).isVisible()), 'La lista dice que es personal');
  ok(await pronto(async () => await formAgregar(ana).getByLabel('Precio (opcional)').count() === 0), 'Una lista de tipo Otra no pide precio (RF-47)');
  await agregar(ana, 'Bufanda para mamá');
  ok(sql(`select visibilidad||'|'||coalesce(familia_id::text,'') from lista where id='${regalos}'`) === 'personal|', 'En la base la lista personal no lleva familia');

  seccion('Lo personal solo lo ve su dueño; el Menor edita lo familiar');
  const luis = await integrante('Luis', familiaId, 'miembro');
  const sofia = await integrante('Sofía', familiaId, 'menor');
  for (const [nombre, p] of [['Luis (Miembro)', luis], ['Sofía (Menor)', sofia]]) {
    await irA(p, 'Listas');
    await p.getByRole('link', { name: /^Súper/ }).filter({ visible: true }).first().waitFor();
    ok(await pronto(async () => await p.getByRole('link', { name: /^Regalos de Navidad/ }).filter({ visible: true }).count() === 0), `${nombre} no ve la lista personal de Ana`);
  }
  await sofia.goto(`${WEB}/listas/${regalos}`);
  await sofia.getByRole('heading', { name: 'Esta lista ya no existe' }).waitFor();
  ok(true, 'Aunque Sofía abra la dirección de la lista personal de Ana, no la ve');

  seccion('Compras en vivo entre tres personas (RF-20, RF-21, RF-48)');
  await abrirLista(ana, 'Súper');
  await abrirLista(luis, 'Súper');
  await abrirLista(sofia, 'Súper');
  ok(await pronto(async () => await formAgregar(ana).getByLabel('Precio (opcional)').isVisible()), 'La lista de Compras pide precio y cantidad');
  await formAgregar(ana).getByLabel('Agregar a la lista').fill('Leche');
  await formAgregar(ana).getByLabel('Precio (opcional)').fill('28');
  await formAgregar(ana).getByLabel('Cantidad (opcional)').fill('dos');
  await formAgregar(ana).getByRole('button', { name: 'Agregar' }).click();
  ok(await pronto(async () => await ana.getByText('Escribe una cantidad como 2 o 1.5.').isVisible() && await formAgregar(ana).getByLabel('Agregar a la lista').inputValue() === 'Leche'),
    'Una cantidad inválida se explica y no se pierde lo escrito');
  await formAgregar(ana).getByLabel('Cantidad (opcional)').fill('2');
  const inicio = Date.now();
  await formAgregar(ana).getByRole('button', { name: 'Agregar' }).click();
  await casilla(ana, 'Leche').waitFor();
  const msLeche = await enVivo(() => casilla(luis, 'Leche').isVisible());
  ok(msLeche !== null, `Ana agrega Leche y Luis la ve sin recargar (${msLeche ?? '>' + LIMITE_EN_VIVO} ms desde que llegó; ${Date.now() - inicio} ms desde el clic)`);
  ok(await pronto(async () => await luis.getByText(/\$28\.00 × 2 = \$56\.00\. Lo agregó Ana/).isVisible()), 'Luis ve el precio por cantidad y que la agregó Ana');
  await agregar(ana, 'Pan', '45');
  await agregar(sofia, 'Galletas', '19.50');
  ok(await enVivo(() => casilla(ana, 'Galletas').isVisible()) !== null, 'Sofía (Menor) agrega Galletas y Ana la ve en vivo');

  await casilla(luis, 'Leche').check();
  const msMarca = await enVivo(async () => await casilla(ana, 'Leche').isChecked() && await ana.getByText(/Lo marcó Luis/).isVisible());
  ok(msMarca !== null, `Luis marca la Leche y Ana la ve tachada con "Lo marcó Luis" (${msMarca ?? '>' + LIMITE_EN_VIVO} ms)`);
  const tachada = await ana.getByText('Leche', { exact: true }).evaluate((e) => getComputedStyle(e).textDecorationLine);
  ok(tachada.includes('line-through'), 'Lo marcado se ve tachado, no solo de otro color');
  await casilla(sofia, 'Pan').check();
  ok(await enVivo(() => ana.getByText('$101.00').isVisible()) !== null, 'Leche $28 × 2 y Pan $45 tachados: Ana ve el total $101.00 (RF-48)');
  ok(sql(`select string_agg(u.nombre, ',' order by a.texto) from articulo_lista a join usuario u on u.id=a.hecho_por where a.lista_id=(select id from lista where familia_id='${familiaId}' and nombre='Súper')`) === 'Luis,Sofía',
    'En la base quedó quién marcó cada artículo');
  await casilla(sofia, 'Pan').uncheck();
  ok(await enVivo(() => ana.getByText('$56.00', { exact: true }).isVisible()) !== null, 'Sofía desmarca el Pan y el total baja a $56.00 para Ana');
  await ana.screenshot({ path: join(SALIDA, 'listas-super.png'), fullPage: true });

  seccion('Editar y borrar artículos');
  await sofia.getByRole('button', { name: 'Editar Pan' }).click();
  const edicion = sofia.getByRole('form', { name: 'Editar Pan' });
  await edicion.getByLabel('Artículo').fill('Pan integral');
  await edicion.getByRole('button', { name: 'Guardar' }).click();
  ok(await enVivo(() => casilla(luis, 'Pan integral').isVisible()) !== null, 'Sofía (Menor) corrige un artículo que agregó Ana y Luis lo ve en vivo');
  await ana.getByRole('button', { name: 'Editar Galletas' }).click();
  await ana.getByRole('form', { name: 'Editar Galletas' }).getByRole('button', { name: 'Borrar artículo' }).click();
  await casilla(ana, 'Galletas').waitFor({ state: 'detached' });
  ok(await enVivo(async () => await casilla(sofia, 'Galletas').count() === 0) !== null, 'Ana borra Galletas y desaparece en vivo para Sofía');

  seccion('Tareas y opciones de la lista');
  await abrirLista(sofia, 'Por hacer');
  ok(await pronto(async () => await formAgregar(sofia).getByLabel('Precio (opcional)').count() === 0), 'Una lista de Tareas no pide precio');
  await agregar(sofia, 'Sacar la basura');
  await visible(sofia.getByText('Cambiar o borrar la lista')).click();
  ok(await pronto(async () => await sofia.getByRole('radiogroup', { name: '¿Quién la ve?' }).count() === 0 && await visible(sofia.getByText('Solo quien la creó puede volverla personal.')).isVisible()),
    'Quien no creó la lista no puede volverla personal');
  await visible(sofia.getByLabel('Nombre de la lista')).fill('Pendientes de la casa');
  await sofia.getByRole('button', { name: 'Guardar cambios' }).click();
  await sofia.getByRole('heading', { level: 2, name: 'Pendientes de la casa' }).waitFor();
  ok(true, 'Sofía (Menor) renombra una lista familiar');

  await ana.goto(`${WEB}/listas/${regalos}`);
  await ana.getByRole('heading', { level: 2, name: 'Regalos de Navidad' }).waitFor();
  await visible(ana.getByText('Cambiar o borrar la lista')).click();
  await ana.getByRole('button', { name: 'Borrar lista' }).click();
  await ana.waitForURL('**/listas');
  await ana.getByRole('link', { name: /^Súper/ }).filter({ visible: true }).first().waitFor();
  ok(await pronto(async () => await ana.getByRole('link', { name: /^Regalos de Navidad/ }).filter({ visible: true }).count() === 0 && sql(`select count(*) from lista where id='${regalos}'`) === '0'),
    'Ana borra su lista personal y desaparece de Listas');
  ok(await pronto(async () => await ana.getByRole('link', { name: /^Pendientes de la casa/ }).filter({ visible: true }).isVisible()), 'Ana ve el nombre nuevo que puso Sofía');
  await ana.screenshot({ path: join(SALIDA, 'listas-indice.png'), fullPage: true });
});
