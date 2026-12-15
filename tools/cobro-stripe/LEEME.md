# Cobro con tarjeta de los encargos (Stripe)

La página `encargos.html` ya trae el botón **Pagar con tarjeta**, pero oculto hasta que se conecte.
Mientras tanto todo sigue por WhatsApp como siempre.

## Lo que falta de Mar

1. **Su cuenta de Stripe**, verificada (DNI y cuenta del banco donde cobra). Que invite a Marc como Administrador.
2. **El importe mínimo del envío a domicilio.**

## Cómo se conecta (unos 15 minutos)

1. En Stripe → Desarrolladores → Claves de API: copiar la **clave secreta** (`sk_live_…`). Nunca por chat ni en el repositorio.
2. En Cloudflare (cuenta gratis) → Workers → Crear → pegar el contenido de `worker.js` → Desplegar.
3. En el Worker → Configuración → Variables: añadir `STRIPE_SECRET` como **Secret** con esa clave.
4. Copiar la dirección del Worker (`https://….workers.dev`) y ponerla en `encargos.html`:
   `const PAGO_TARJETA='https://….workers.dev';`
5. Poner el mínimo de envío: `const MINIMO_ENVIO=30;` (el que diga ella).
6. `node tools/generar-cobro.mjs` → volver a pegar el `worker.js` nuevo en Cloudflare (lleva el mínimo y los precios).
7. Commit y push a `main` y a `gh-pages`.
8. En Stripe → Configuración → Correos a clientes: activar **Pagos realizados con éxito** (el justificante que promete la página).
9. Hacer una compra de prueba pequeña y devolverla desde Stripe.

## Cada vez que cambie un precio o un producto

Editar `encargos.html`, ejecutar `node tools/generar-cobro.mjs` y volver a pegar `worker.js` en Cloudflare.
El Worker cobra **sus** precios, no los que mande el navegador.

## Si tiene dominio propio

Añadirlo a `ORIGENES` en `plantilla.js`, generar de nuevo y volver a pegar.

## Qué ve Mar cuando alguien paga

En Stripe → Pagos: el importe, los productos y, en los datos del pago, nombre, día, modalidad, dirección y notas.
El cliente además le puede avisar por WhatsApp con el pedido ya escrito.
