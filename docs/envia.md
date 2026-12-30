# Despachos nacionales desde Chía

Mantener ENVIA_ENABLED desactivado mientras se usa el envío configurado en la tienda. Activarlo únicamente si todos los pedidos nacionales se despachan desde Chía 250002, incluidos los libros importados. La integración no compra guías.

1. Crear cuenta colombiana en Envia.com y confirmar códigos de departamento y transportadoras con cobertura en origen y destino.
2. Configurar en el servicio de la tienda ENVIA_API_KEY, ENVIA_ORIGIN_NAME, ENVIA_ORIGIN_PHONE, ENVIA_ORIGIN_STREET, ENVIA_ORIGIN_STATE (predeterminado CUN) y ENVIA_CARRIERS (códigos separados por coma). Validar los códigos de los destinos con la cuenta.
3. ENVIA_BOXES contiene un objeto JSON por cantidad de ejemplares. Cada entrada exige kg, length, width y height numéricos en kg y cm para el paquete completo. Medir antes de activar. Si las ediciones difieren de tamaño o peso, implementar perfiles por producto antes de habilitar. Un pedido sin perfil o sin tarifa COP queda bloqueado.
4. Probar con ENVIA_ENABLED=true en pruebas. Comparar con el panel la tarifa a dos ciudades y probar una ruta sin cobertura, cupón de envío gratuito y cambios de dirección y cantidad. Verificar que el total en Mercado Pago coincide. Una segunda cotización valida el servicio y total al crear el pedido.
5. Después del pago aprobado, emitir la guía en Envia.com y registrar Envia.com y su número en el pedido. Comprobar Mis pedidos con correo y número del pedido. El estado del transportista se consulta bajo demanda.
6. Volver a ENVIA_ENABLED=false para recuperar la tarifa anterior.
