// Cobro con tarjeta de los encargos de La Mareta (Cloudflare Worker + Stripe Checkout).
// NO EDITAR worker.js a mano: se genera con `node tools/generar-cobro.mjs` desde los precios de encargos.html.
// Variables del Worker: STRIPE_SECRET (clave secreta de Stripe de la clienta, como "Secret").
// Los precios salen de aquí, nunca del navegador: nadie puede cambiar lo que paga.

const PRECIOS = {
 "regalo": [
  "Desayuno regalo (2-4 personas)",
  3500
 ],
 "turron-p": [
  "Tarta de queso de turrón · pequeña (2-3 porciones)",
  900
 ],
 "tarta-vina-g": [
  "Tarta de queso La Viña · grande (12-14 raciones)",
  3800
 ],
 "tarta-vina-p": [
  "Tarta de queso La Viña · pequeña (2-3 porciones)",
  800
 ],
 "tarta-dino-g": [
  "Tarta de queso Dinosaurio · grande (12-14 raciones)",
  4200
 ],
 "tarta-dino-p": [
  "Tarta de queso Dinosaurio · pequeña (2-3 porciones)",
  800
 ],
 "tarta-choco-g": [
  "Tarta de queso Choco flakes · grande (12-14 raciones)",
  4200
 ],
 "tarta-choco-p": [
  "Tarta de queso Choco flakes · pequeña (2-3 porciones)",
  800
 ],
 "tarta-tosta-g": [
  "Tarta de queso Tostarica · grande (12-14 raciones)",
  4200
 ],
 "tarta-tosta-p": [
  "Tarta de queso Tostarica · pequeña (2-3 porciones)",
  800
 ],
 "tarta-pista-g": [
  "Tarta de queso Pistacho · grande (12-14 raciones)",
  4500
 ],
 "tarta-pista-p": [
  "Tarta de queso Pistacho · pequeña (2-3 porciones)",
  800
 ],
 "tarta-lotus-g": [
  "Tarta de queso Lotus · grande (12-14 raciones)",
  4200
 ],
 "tarta-lotus-p": [
  "Tarta de queso Lotus · pequeña (2-3 porciones)",
  800
 ],
 "tarta-hippo-g": [
  "Tarta de queso Happy Hippo · grande (12-14 raciones)",
  5800
 ],
 "tarta-hippo-p": [
  "Tarta de queso Happy Hippo · pequeña (2-3 porciones)",
  800
 ],
 "cookies-4": [
  "Pack de 4 cookies crumble caseras",
  1400
 ],
 "cookies-6": [
  "Pack de 6 cookies crumble caseras",
  2000
 ],
 "cookies-8": [
  "Pack de 8 cookies crumble caseras",
  2800
 ],
 "carrot": [
  "Carrot cake",
  3500
 ],
 "coca": [
  "Coca llanda de chocolate y lacasitos",
  2500
 ],
 "molletes": [
  "Pack 5 molletes salados",
  1900
 ],
 "cruasanes": [
  "Pack 8 cruasanes rellenos dulces",
  2000
 ],
 "minis": [
  "Pack 24 mini cruasanes rellenos",
  2400
 ]
}; // clave -> [nombre, céntimos]
const MINIMO_ENVIO = 3500; // céntimos
const ORIGENES = ['https://marcserrano95-max.github.io']; // añadir aquí su dominio cuando lo tenga

const cors = (origen) => ({
  'Access-Control-Allow-Origin': ORIGENES.includes(origen) ? origen : ORIGENES[0],
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});
const json = (datos, estado, origen) =>
  new Response(JSON.stringify(datos), { status: estado, headers: { 'Content-Type': 'application/json', ...cors(origen) } });
const corta = (t, n = 450) => String(t || '').slice(0, n);

export default {
  async fetch(req, env) {
    const origen = req.headers.get('Origin') || '';
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(origen) });
    if (req.method !== 'POST') return json({ error: 'Solo POST' }, 405, origen);
    if (!ORIGENES.includes(origen)) return json({ error: 'Origen no permitido' }, 403, origen);
    if (!env.STRIPE_SECRET) return json({ error: 'Falta STRIPE_SECRET' }, 500, origen);

    let p;
    try { p = await req.json(); } catch { return json({ error: 'Pedido ilegible' }, 400, origen); }
    const items = Array.isArray(p.items) ? p.items : [];
    if (!items.length || items.length > 40) return json({ error: 'Pedido vacío' }, 400, origen);

    const f = new URLSearchParams();
    let total = 0, i = 0;
    for (const [clave, cant] of items) {
      const prod = PRECIOS[clave];
      const q = Math.floor(Number(cant));
      if (!prod || !(q >= 1 && q <= 30)) return json({ error: 'Producto no válido: ' + clave }, 400, origen);
      total += prod[1] * q;
      f.append(`line_items[${i}][quantity]`, q);
      f.append(`line_items[${i}][price_data][currency]`, 'eur');
      f.append(`line_items[${i}][price_data][unit_amount]`, prod[1]);
      f.append(`line_items[${i}][price_data][product_data][name]`, prod[0]);
      i++;
    }
    const envio = p.modo === 'envio';
    if (envio && MINIMO_ENVIO && total < MINIMO_ENVIO)
      return json({ error: 'No llega al mínimo para envío' }, 400, origen);

    const vuelta = ORIGENES.some((o) => String(p.vuelta || '').startsWith(o + '/')) ? p.vuelta : ORIGENES[0] + '/la-mareta/encargos.html';
    f.append('mode', 'payment');
    f.append('locale', 'es');
    f.append('success_url', vuelta + '?pago=ok');
    f.append('cancel_url', vuelta + '?pago=no');
    f.append('phone_number_collection[enabled]', 'true');
    f.append('custom_text[submit][message]', envio
      ? 'Pagas los dulces. El envío por Uber te lo confirmamos por WhatsApp.'
      : 'Recogida en La Mareta, C/ Albal 1, Paiporta, el día elegido.');
    const meta = {
      modalidad: envio ? 'Envío a domicilio (Uber)' : 'Recoger en tienda',
      nombre: corta(p.nombre, 100), dia: corta(p.fecha, 20),
      direccion: envio ? corta(p.direccion) : '', notas: corta(p.notas),
    };
    for (const [k, v] of Object.entries(meta)) if (v) {
      f.append(`metadata[${k}]`, v);
      f.append(`payment_intent_data[metadata][${k}]`, v);
    }
    f.append('payment_intent_data[description]', `Encargo ${meta.nombre} · ${meta.modalidad} · ${meta.dia}`);

    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.STRIPE_SECRET, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: f,
    });
    const s = await r.json();
    if (!r.ok) return json({ error: s.error?.message || 'Stripe ha fallado' }, 502, origen);
    return json({ url: s.url }, 200, origen);
  },
};
