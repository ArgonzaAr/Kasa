// Prueba de la función menores contra Supabase local (supabase start con la función servida).
// Requiere psql en el PATH. Variables opcionales: SUPABASE_URL, SUPABASE_KEY, DB_URL.
// Corre en el trabajo "Flujos de punta a punta" de .github/workflows/ci.yml.
// Uso: node supabase/tests/funciones/menores.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const { createClient } = createRequire(new URL('../../../packages/compartido/package.json', import.meta.url))('@supabase/supabase-js');
const URL_BASE=process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321', KEY=process.env.SUPABASE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const DB=process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(URL_BASE)) { console.error('Solo corre contra Supabase local'); process.exit(2); }
const sql=(q)=>execFileSync('psql',[DB,'-Atc',q]).toString().trim();
const nuevo=()=>createClient(URL_BASE,KEY,{auth:{persistSession:false}});
const ok=(c,m)=>{console.log((c?'✓ ':'✗ ')+m); if(!c) process.exitCode=1;};
const t=Date.now();
async function adulto(nombre){ const c=nuevo(); const email=`${nombre}${t}@prueba.mx`;
  await c.auth.signUp({email,password:'casa1234',options:{data:{nombre}}});
  sql(`update auth.users set email_confirmed_at=now() where email='${email}'`);
  await c.auth.signInWithPassword({email,password:'casa1234'}); return c; }
const ana=await adulto('ana'); const fam=(await ana.rpc('crear_familia',{p_nombre:'Familia Prueba'})).data; ok(!!fam,'Ana crea familia');
const usuario=`sofi${t%100000}`;
let r=await ana.functions.invoke('menores',{body:{accion:'crear',nombre:'Sofía',usuario,contrasena:'sofi1234'}});
ok(!r.error && r.data?.menorId,'Ana crea la cuenta de Sofía'); const sofiaId=r.data?.menorId;
r=await ana.functions.invoke('menores',{body:{accion:'crear',nombre:'Otra',usuario,contrasena:'sofi1234'}});
ok(r.error && (await r.error.context.json()).error.includes('ya existe'),'Usuario repetido se rechaza');
r=await ana.functions.invoke('menores',{body:{accion:'crear',nombre:'X',usuario:'ok_user',contrasena:'corta'}});
ok(!!r.error,'Contraseña débil se rechaza');
const sofia=nuevo(); let s=await sofia.auth.signInWithPassword({email:`${usuario}@menores.kasa.app`,password:'sofi1234'});
ok(!s.error,'Sofía entra con su usuario');
ok((await sofia.rpc('mi_rol',{p_familia:fam})).data==='menor','Sofía es Menor en la familia');
const perfil=(await sofia.from('usuario').select('nombre,color').eq('id',sofiaId).single()).data; ok(perfil.nombre==='Sofía' && perfil.color==='morado','Sofía tiene nombre y color libre ('+perfil.color+')');
r=await sofia.functions.invoke('menores',{body:{accion:'crear',nombre:'Hack',usuario:'hack'+t%1000,contrasena:'hack1234'}});
ok(!!r.error,'Un Menor no puede crear cuentas');
const luis=await adulto('luis'); const cod=(await ana.rpc('crear_invitacion',{p_rol:'miembro'})).data[0].codigo;
await luis.rpc('aceptar_invitacion',{p_codigo:cod});
r=await luis.functions.invoke('menores',{body:{accion:'cambiar_contrasena',menorId:sofiaId,contrasena:'nueva1234'}});
ok(!!r.error,'Un Miembro no puede cambiar la contraseña del Menor');
const beto=await adulto('beto'); await beto.rpc('crear_familia',{p_nombre:'Otra familia'});
r=await beto.functions.invoke('menores',{body:{accion:'eliminar',menorId:sofiaId}});
ok(!!r.error,'Admin de otra familia no puede eliminar a Sofía');
r=await ana.functions.invoke('menores',{body:{accion:'cambiar_contrasena',menorId:sofiaId,contrasena:'nueva1234'}});
ok(!r.error,'Ana cambia la contraseña de Sofía');
s=await nuevo().auth.signInWithPassword({email:`${usuario}@menores.kasa.app`,password:'nueva1234'}); ok(!s.error,'Sofía entra con la nueva');
r=await ana.functions.invoke('menores',{body:{accion:'eliminar',menorId:sofiaId}}); ok(!r.error,'Ana elimina la cuenta de Sofía');
ok(sql(`select count(*) from auth.users where id='${sofiaId}'`)==='0','La cuenta ya no existe');
