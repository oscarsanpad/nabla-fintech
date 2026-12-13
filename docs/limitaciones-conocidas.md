# Limitaciones conocidas

Puntos detectados durante el desarrollo que se dejaron así a propósito
(por ahora) y que conviene tener presentes.

## Pagos

- **Un QR puede pagarse más de una vez mientras no vence.** Así lo indica la
  documentación de pey. Nabla Pay marca la orden como pagada con el primer pago
  válido; si llega un segundo pago al mismo QR (con otro `transactionId`), solo
  queda registrado en los logs del servidor (`[webhooks/pey] la orden ya estaba
  pagada`) y no se refleja en el panel de ventas. El QR vence a los 10 minutos.

- **Expiración de órdenes global.** La función `expirar_ordenes_vencidas()` marca
  como `expirada` las órdenes pendientes vencidas de **todos** los negocios, no
  solo las del usuario que consulta. El resultado es correcto (solo afecta a
  órdenes realmente vencidas), pero la operación no está separada por negocio.

- **Límite de uso aproximado.** El máximo de 10 cobros por minuto por negocio se
  revisa contando órdenes en la base. Si llegan varios cobros exactamente al
  mismo tiempo, se puede exceder por muy poco, y los intentos en que pey falla
  no cuentan (esa orden se borra).

## Cuenta de demostración

- **La cuenta demo puede cambiar el nombre del negocio.** El nombre del negocio
  es el concepto que el cliente ve en su app bancaria al pagar. Como las
  credenciales demo son públicas, cualquiera con ellas puede cambiarlo, además
  de editar el catálogo.

- **Registro público de Supabase habilitado.** Pendiente de decidir si se
  desactiva antes de la entrega.

## Ticket público

- **El "no encontrado" del ticket responde con código HTTP 200, no 404.** Con
  Cache Components (Next.js 16), la respuesta empieza a enviarse antes de que la
  página consulte el token, y eso fija el código en 200. La página que se ve es
  la de "no encontrado", idéntica exista o no el token (sin pistas), y lleva
  `<meta name="robots" content="noindex">`. Un 404 real requeriría consultar la
  base desde `src/proxy.ts`; se decidió no hacerlo.

## Panel de ventas

- Lee como máximo 2,000 órdenes pagadas por periodo (suficiente para un negocio
  pequeño en 7 días).
