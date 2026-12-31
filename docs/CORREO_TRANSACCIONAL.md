# Correo de La Tienda de Cómics (Spacemail + Resend)

## Alcance
Rama de producción: `tienda-anterior`. Dominio: `latiendadecomics.com`. Mantener el registro del dominio en GoDaddy y el servicio web existente en Render. Spacemail es el buzón corporativo existente para recepción y respuestas manuales; Resend Free es el proveedor de correo transaccional autenticado. No se requiere migrar DNS ni contratar otro servicio. El comprador ve **La Tienda de Cómics <superpoder@latiendadecomics.com>** y responde a la misma dirección, no al Gmail personal.

El sistema cola una confirmación y una alerta administrativa al confirmar un pago verificado, aviso de despacho con guía y aviso de entrega. No manda mensajes de marketing ni de checkout sin pago: evita que el checkout público se use para enviar spam. No envía correos retroactivos automáticamente. Los estados "aceptado por proveedor" son aceptación de Resend, no prueba de que el cliente abrió el correo.

## DNS (GoDaddy), Spacemail y Resend
1. Mantener servidores de nombres, registros web (A, www y demás) y MX raíz del buzón Spacemail existentes. No activar recepción en Resend ni Cloudflare Email Routing. No cambiar el MX del dominio raíz ni usar una configuración automática que pueda sustituirlo.
2. Comprobar acceso a `superpoder@latiendadecomics.com` desde Spacemail; validar recepción y envío manual. Si se desea reenvío a una cuenta autorizada, conservar copia en el buzón y verificar el destino sin publicar direcciones privadas en el repositorio.
3. Verificar `latiendadecomics.com` en la cuenta Resend existente con una credencial de envío restringida al dominio. Añadir únicamente los registros exactos de DKIM y MAIL FROM que indica Resend para ese dominio; resolver conflictos con registros obsoletos del mismo proveedor antes de crear CNAME en el mismo nombre. No tocar registros de otros proveedores. Conservar solo un SPF por nombre y revisar los registros DMARC duplicados o contradictorios con el propietario antes de elegir la política.
4. Confirmar el estado Verified/Enabled de envío en Resend, y que la recepción por Spacemail sigue operativa. No publicar claves secretas, contraseñas ni tokens de API.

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
- Enviar un correo de prueba desde Resend al Gmail autorizado con nombre/remitente corporativo, pulsar Responder y comprobar recepción en el buzón Spacemail (y el reenvío si está habilitado).
- Crear pedido de prueba con pago autorizado, revisar que la compra no depende de la disponibilidad de Resend, comprobar confirmación y alerta. Repetir webhook sin duplicar.
- Marcar pedido pagado como despachado con guía y como entregado; revisar los avisos y el estado en el panel de pedidos.
- Probar una respuesta manual desde Spacemail. Comprobar From y Reply-To, autenticación y recepción. No se precisa habilitar SMTP de Resend en Gmail.
- Confirmar que el plan gratuito de Resend está activo y que no se habilitaron recursos pagos. Revisar límites de uso antes de enviar campañas; el módulo es exclusivamente transaccional.

Rollback: desactivar `EMAIL_DELIVERY_ENABLED` primero, conservar tabla/cola para diagnóstico. No eliminar datos de pedidos, notificaciones ni cambiar DNS sin evaluar impacto. Si se vuelve temporalmente al código anterior, evitar que coexistan ambos mecanismos de envío; reconciliar los pedidos de la transición.
