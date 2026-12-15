// Genera tools/cobro-stripe/worker.js con los precios que hay ahora en encargos.html.
// Uso: node tools/generar-cobro.mjs   (repetir cada vez que cambie un precio o producto)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../encargos.html', import.meta.url), 'utf8');
const ini = html.indexOf('const PAGO_TARJETA');
const finMarca = 'OFICINA.forEach(o=>NAMES';
const fin = html.indexOf('\n', html.indexOf(finMarca));
if (ini < 0 || fin < 0) throw new Error('No encuentro el catálogo en encargos.html');
const ctx = {};
vm.runInNewContext(html.slice(ini, fin) + '\nthis.NAMES=NAMES;this.MINIMO_ENVIO=MINIMO_ENVIO;', ctx);

const precios = {};
for (const [k, [nombre, eur]] of Object.entries(ctx.NAMES)) precios[k] = [nombre, Math.round(eur * 100)];

const plantilla = readFileSync(new URL('./cobro-stripe/plantilla.js', import.meta.url), 'utf8');
const salida = plantilla
  .replace('/*PRECIOS*/{}', JSON.stringify(precios, null, 1))
  .replace('/*MINIMO*/0', String(Math.round((ctx.MINIMO_ENVIO || 0) * 100)));
mkdirSync(new URL('./cobro-stripe/', import.meta.url), { recursive: true });
writeFileSync(new URL('./cobro-stripe/worker.js', import.meta.url), salida);
console.log(`worker.js generado con ${Object.keys(precios).length} productos. Mínimo de envío: ${ctx.MINIMO_ENVIO || 0} €`);
