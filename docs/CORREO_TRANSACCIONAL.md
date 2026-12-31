# Correo de La Tienda de Cómics (sin nuevos cargos)

## Alcance
Rama de producción: `tienda-anterior`. Dominio: `latiendadecomics.com`. Mantener el registro del dominio en GoDaddy y el servicio web existente en Render. Cloudflare Free solo para DNS y reenvío; Resend Free para envío autenticado. El comprador ve **La Tienda de Cómics <superpoder@latiendadecomics.com>** y responde a la misma dirección, no al Gmail personal.

El sistema cola una confirmación y una alerta administrativa al confirmar un pago verificado, aviso de despacho con guía y aviso de entrega. No manda mensajes de marketing ni de checkout sin pago: evita que el checkout público se use para enviar spam. No envía correos retroactivos automáticamente. Los estados "aceptado por proveedor" son aceptación de Resend, no prueba de que el cliente abrió el correo.

## Cloudflare
1. Inventariar y exportar todos los DNS actuales (A/AAAA/CNAME, MX, TXT, CAA, verificación de proveedores y DNSSEC). Añadir el dominio en el plan Free. Comparar la zona importada con la zona original y dejar los registros del servicio Render en DNS only hasta validar el SSL y el sitio. No cambiar nameservers hasta revisar que los valores sean correctos y confirmar con el propietario; si hay DNSSEC activo, seguir el procedimiento seguro de migración.
2. Sustituir solo los nameservers del dominio en GoDaddy por los indicados para esa zona. Esperar que la zona esté activa y comprobar el sitio, www, HTTPS, pagos y registros de servicios. No tocar otros dominios.
3. Cloudflare Dashboard > Compute > Email Service > Email Routing: habilitar para el dominio. Revisar MX existentes antes de sustituirlos. Si ya hay un buzón activo, detenerse y acordar la migración.
4. Crear la ruta exacta `superpoder@latiendadecomics.com` al Gmail autorizado por el propietario, verificar el destino desde Gmail y probar recepción desde otra cuenta. No activar catch-all. La dirección histórica de contacto se conserva.
5. Resend: verificar `latiendadecomics.com` para enviar desde la dirección existente. Añadir únicamente los registros proporcionados por Resend para DKIM y su subdominio MAIL FROM (MX/SPF), sin reemplazar los MX de recepción del dominio. Mantener un solo SPF por nombre DNS; verificar DMARC actual o acordar uno inicial de monitorización si no existe. No usar valores DNS genéricos ni publicar claves secretas.

## Render y envío
En el servicio existente `latiendadecomics`, confirmar que la credencial de Resend es de envío, autorizada para el dominio.

Variables (no poner secretos en GitHub):
- `RESEND_API_KEY` — clave de envío válida, ya existe una variable con ese nombre; comprobar acceso y dominio.
- `TRANSACTIONAL_FROM_EMAIL=superpoder@latiendadecomics.com`
- `TRANSACTIONAL_REPLY_TO_EMAIL=superpoder@latiendadecomics.com`
- `ADMIN_NOTIFY_EMAIL` — dirección autorizada; por defecto se envía alerta a la dirección corporativa.
- `NEXT_PUBLIC_SITE_URL=https://latiendadecomics.com` — verificar valor vigente.
- `EMAIL_DELIVERY_ENABLED=true` — habilitar solo tras verificar DNS, Resend y recepción; por defecto la cola no transmite nada.

Ejecutar CI y revisar el PR antes de desplegar. La migración 014 se aplica con el script actual de arranque; no cambia precios, stock ni configuración de pago. El worker consume la cola dentro del servicio actual, sin cron ni segundo servicio. Las filas aceptadas conservan ID del proveedor; el cuerpo del correo se elimina. Errores temporales se reintentan con espera creciente y la misma clave y cuerpo. Errores permanentes o intentos ambiguos tras 20 horas quedan para revisión; no reenviar sin comprobar el historial de Resend.

## Comprobación
- Enviar un correo de prueba desde Resend al Gmail autorizado con nombre/remitente corporativo, pulsar Responder y comprobar reenvío por Cloudflare.
- Crear pedido de prueba con pago autorizado, revisar que la compra no depende de la disponibilidad de Resend, comprobar confirmación y alerta. Repetir webhook sin duplicar.
- Marcar pedido pagado como despachado con guía y como entregado; revisar los avisos y el estado en el panel de pedidos.
- Probar una respuesta SMTP manual mediante Gmail > Configuración > Cuentas e importación > Enviar como > Añadir otra dirección. Utilizar SMTP de Resend (`smtp.resend.com`, usuario `resend`, puerto 587/TLS, clave de envío, ver valores actuales en Resend). Completar la confirmación que llega por la ruta Cloudflare. Comprobar visualmente los encabezados From y Reply-To. Si Gmail no admite esta configuración, no asumir que el Gmail personal queda oculto; mantener Resend para correos transaccionales y revisar alternativa de buzón.
- Confirmar que el plan gratuito de Resend está activo y que no se habilitaron recursos pagos. Revisar límites de uso antes de enviar campañas; el módulo es exclusivamente transaccional.

Rollback: desactivar `EMAIL_DELIVERY_ENABLED` primero, conservar tabla/cola para diagnóstico. No eliminar datos de pedidos, notificaciones ni cambiar DNS sin evaluar impacto. Si se vuelve temporalmente al código anterior, evitar que coexistan ambos mecanismos de envío; reconciliar los pedidos de la transición.
