# La Tienda de Comics · Reapertura

## Panel de Render

1. En el panel, abrir únicamente **latiendadecomics**. Si aparece **Suspended by Render**, leer el aviso. Si pide resolver un saldo, revisar Billing con el titular antes de aceptar cualquier cargo. Usar **Resume Service** cuando esté disponible. No cambiar otros proyectos.
2. Antes de publicar, comprobar el repositorio gptcatolicos-droid/latiendadecomics, rama main. La aplicación necesita Node.js. Si aparece Elixir, revisar el runtime antes de desplegar. Si Render exige crear un servicio Node nuevo, conservar el anterior, verificar costo y probar primero el nuevo sin mover el dominio.
3. Mantener la base latiendadecomics-db en Oregon y verificar que haya una copia recuperable. No restaurar, vaciar ni recrear la base. Conservar DATABASE_URL interna, JWT_SECRET y las credenciales del administrador. ADMIN_EMAIL y ADMIN_PASSWORD inicializan solo el primer administrador. Definir NEXT_PUBLIC_SITE_URL con el dominio HTTPS definitivo sin barra al final.
4. Usar npm ci && npm run build y npm start. El inicio aplica migraciones pendientes. En Manual Deploy elegir Deploy latest commit. Verificar la versión en Events y abrir la tienda y /admin. No habilitar pagos reales durante las primeras pruebas.
5. Mantener los valores privados dentro de Render. Para Jarvis configurar OPENAI_API_KEY y opcionalmente OPENAI_MODEL. Sin clave la búsqueda local sigue disponible. El envío de correos requiere RESEND_API_KEY y remitente verificado.

## Operación

- En Configuración revisar WhatsApp, envíos y margen. Para 48 % ingresar 48. Se conservan los ajustes anteriores. El botón de TRM recalcula el catálogo automático y respeta los precios fijos en pesos. La importación consulta la TRM correspondiente a la fecha colombiana. El catálogo anterior requiere ejecutar la actualización desde Configuración.
- En Importar pegar una URL de Midtown o Amazon por línea. Revisar los borradores y validar que la portada del proveedor cargue. Si falla, subir un archivo autorizado en Productos. Verificar derechos, edición, disponibilidad y precio antes de vender. Archivar catálogo retira los publicados y conserva el historial.
- En Productos revisar costo, margen o precio fijo COP, precio USD, existencias, descripción, título SEO y metadescripción. Las sugerencias de IA requieren revisión. Verificar la ficha pública y su portada.
- En Pedidos registrar transportadora, guía y estado. El cliente consulta Mis pedidos con número de pedido y correo. La página Contacto muestra el correo de la tienda y WhatsApp si está configurado. Verificar el buzón antes de abrir.
- Probar desde móvil y escritorio una búsqueda con resultados, otra sin resultados, bolsa, envío y compra. Comparar el mismo total en tienda, pasarela y pedido. Verificar confirmación y seguimiento con un correo correcto y otro incorrecto.

## Configuración de pagos

- Colombia usa COP. Para Bold configurar BOLD_IDENTITY_KEY y BOLD_SECRET_KEY de una integración autorizada para esta tienda. Registrar /api/payments/bold para la tienda sin sustituir la notificación de Mixing Music. Si solo se admite un destino, mantener la tienda deshabilitada en Bold y solicitar una integración independiente. Activar BOLD_ENABLED=true solo tras configurar el destino y verificar con credenciales de prueba.
- Mercado Pago requiere MP_ACCESS_TOKEN y MP_WEBHOOK_SECRET con /api/payments/webhook. Probar tanto aprobación como rechazo.
- PayPal internacional usa USD. Configurar PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET de pruebas. Verificar el retorno y la captura en /api/payments/paypal. Revisar pedidos pendientes si se cierra el navegador antes de volver. Pasar a PAYPAL_MODE=live únicamente con credenciales de producción y validación previa.
- Revisar /admin/pagos. La presencia de claves no demuestra una transacción exitosa. Confirmar importes, envío, inventario y notificaciones en cada proveedor.

## Recuperación en Google

Tras recuperar el dominio comprobar respuesta 200, robots.txt, sitemap.xml y páginas de producto. Validar datos de producto y oferta en la prueba de resultados enriquecidos. Revisar las URL históricas con tráfico en Search Console y conservarlas o preparar redirecciones 301 a equivalentes. Evitar redirigir en masa a la portada. Enviar sitemap.xml a Search Console, inspeccionar las páginas principales y revisar semanalmente indexación, errores y clics. La recuperación de posiciones no está garantizada.
