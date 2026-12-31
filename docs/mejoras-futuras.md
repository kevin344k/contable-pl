# Mejoras futuras — EasyContab

Documento vivo de ideas, pendientes y nuevos módulos solicitados después de la
implementación base. Fecha de creación: **31-12-2026**.

---

## Prioridad alta — Módulo SOLPED y Órdenes de Compra

### Necesidad

Se requiere un módulo para gestionar **Solicitudes de Pedido (SOLPED)** y su
conversión en **Órdenes de Compra (OC)**, de modo que las compras tengan un
flujo controlado desde que un área solicita un bien o servicio hasta que llega
la factura del proveedor y se vincula con el comprobante recibido del SRI.

Hoy **Compras** registra directamente el comprobante recibido; falta el paso
previo de solicitud, aprobación, orden al proveedor y recepción.

### Flujo propuesto

```text
SOLPED (borrador)
  → Enviada para aprobación
  → Aprobada / Rechazada
  → Convertida en Orden de Compra
  → OC enviada al proveedor
  → Recepción parcial o total
  → Factura recibida del SRI (ComprobanteSri / Compra)
  → Compra contabilizada
```

Reglas clave:

- Una SOLPED aprobada puede generar una o varias órdenes de compra (o una OC
  consolidando varias SOLPED, configurable).
- Una OC puede recibirse **parcialmente**; el saldo pendiente queda abierto.
- Al recibir la factura del proveedor se puede **vincular la OC** con el
  comprobante recibido del SRI y hacer una comparación de 3 vías:
  **SOLPED/OC ↔ Recepción ↔ Factura** (cantidades, precios, IVA y totales).
- Las diferencias de precio/cantidad quedan como aviso para revisión del
  contador antes de contabilizar.
- La OC no genera asiento contable por sí sola; el asiento nace al contabilizar
  la compra/factura recibida (respetando el flujo actual de Compras y SRI).

### Modelo de datos sugerido

- **`SolicitudCompra` (SOLPED)**
  - `id`, `empresaId`, `numero` (secuencial por empresa), `fecha`,
    `fechaRequerida`, `estado` (`BORRADOR`, `ENVIADA`, `APROBADA`,
    `RECHAZADA`, `CONVERTIDA`, `ANULADA`), `prioridad`
    (`BAJA`, `NORMAL`, `ALTA`, `URGENTE`), `solicitanteId`, `centroCostoId`,
    `proveedorSugeridoId?`, `justificacion`, `observaciones`, `subtotal`,
    `iva`, `total`, `creadoPorId`, `aprobadoPorId?`, `fechaAprobacion?`,
    `motivoRechazo?`.
  - Relación con `Empresa`, `Usuario`, `CentroCosto`, `Proveedor` y
    `DetalleSolicitudCompra`.
- **`DetalleSolicitudCompra`**
  - `solicitudId`, `descripcion`, `codigoInterno?`, `unidadMedida`,
    `cantidad`, `precioReferencia`, `subtotal`, `observacion`.
  - En el futuro enlazar con catálogo de ítems/inventario.
- **`OrdenCompra`**
  - `id`, `empresaId`, `numero`, `fecha`, `estado` (`BORRADOR`, `APROBADA`,
    `ENVIADA`, `RECIBIDA_PARCIAL`, `RECIBIDA`, `CERRADA`, `ANULADA`),
    `proveedorId`, `solicitudId?` (o tabla puente si una OC consolida varias
    SOLPED), `fechaEntregaEstimada`, `condicionPago`, `moneda` (inicialmente
    USD), `subtotal`, `iva`, `total`, `observaciones`.
  - Relación opcional con `Compra`/`ComprobanteSri` al recibir la factura.
- **`DetalleOrdenCompra`**
  - `ordenId`, `descripcion`, `detalleSolicitudId?`, `cantidad`,
    `cantidadRecibida` (inicialmente 0), `precioUnitario`, `subtotal`, `iva`,
    `total`, `centroCostoId?`.
- **`RecepcionCompra` / `DetalleRecepcion`** (fase 2)
  - Fecha, quién recibió, observaciones, cantidades recibidas por línea,
    estado (`PARCIAL`/`TOTAL`), documento de respaldo.
- **`HistorialEstadoCompra`** (opcional pero recomendado)
  - `documentoTipo` (`SOLPED`/`OC`), `documentoId`, estado anterior/nuevo,
    usuario, fecha, comentario. Sirve para trazabilidad y auditoría.

### Pantallas y menú

Dentro del grupo **Compras** del sidebar:

1. **Solicitudes (SOLPED)** — `empresa/{id}/compras/solicitudes`
   - Listado con filtros por número, solicitante, estado, fechas, prioridad y
     texto; tarjetas de resumen por estado.
   - Alta/edición con líneas dinámicas, proveedor sugerido, centro de costo,
     justificación y totales automáticos.
   - Acciones: enviar a aprobación, aprobar, rechazar (con motivo), editar
     mientras esté en borrador/enviada, anular, convertir en OC.
2. **Órdenes de compra** — `empresa/{id}/compras/ordenes`
   - Listado con filtros por proveedor, estado, fechas, SOLPED de origen y
     texto; indicador de recepción parcial/total y saldo pendiente.
   - Detalle con líneas, recepciones, facturas vinculadas y comparación
     3 vías (ordenado vs recibido vs facturado).
   - Acciones: aprobar, marcar enviada, registrar recepción parcial/total,
     vincular factura/comprobante SRI, cerrar, anular (con validaciones).
   - Exportación **PDF/Excel** de la OC para enviar al proveedor (fase 2).
3. **Recepciones** (fase 2) — `empresa/{id}/compras/recepciones`
   - Registro y consulta de recepciones por OC.

### Permisos y roles

- En la primera fase, **CONTADOR** administra todo el módulo y **CLIENTE**
  queda en solo lectura si se habilita la vista (o sin acceso si se define
  `soloContador`).
- Fase futura: roles específicos `SOLICITANTE`, `APROBADOR` y `COMPRADOR`, o
  permisos por usuario/empresa (`puedeSolicitar`, `puedeAprobar`,
  `puedeComprar`).
- Validaciones de servidor: pertenencia a la empresa, transiciones de estado
  permitidas, no editar líneas de una OC ya enviada/recibida, no recibir más
  cantidad que la ordenada (salvo ajuste autorizado), no anular documentos con
  recepción o factura vinculada.

### Integración con lo existente

- **Compras / Comprobantes SRI:** al procesar o revisar una factura recibida
  se podrá elegir una **OC abierta** del proveedor; se guarda el vínculo y se
  muestra la comparación de montos/cantidades.
- **Retenciones R2:** se mantienen las retenciones de renta/IVA de la compra;
  la OC usa los mismos totales de referencia.
- **Centros de costo:** se pueden asignar por cabecera o por línea para el
  generador de asientos.
- **Generador contable:** sin cambios en la contabilización actual; la compra
  sigue generando el asiento al contabilizarse.
- **Proveedores:** selector con datos tributarios y retenciones por defecto.
- **Inventario (futura fase):** la recepción de OC podrá generar ingresos a
  bodega cuando exista el módulo de inventarios.

### Criterios de aceptación — fase 1

- Se crea una SOLPED con líneas, totales automáticos y numeración por empresa;
  se envía, aprueba/rechaza y se convierte en OC.
- La OC conserva trazabilidad de la SOLPED de origen, proveedor, fecha de
  entrega y estado; no se puede editar libremente después de enviada.
- Se registra una **recepción parcial o total** y la OC refleja cantidades
  pendientes y estado correspondiente.
- Un comprobante recibido de Compras SRI puede vincularse a una OC y muestra
  la comparación de 3 vías; una diferencia queda visible como advertencia.
- Todas las acciones validan `empresaId`, rol y transiciones de estado; los
  errores se muestran claros y sin romper el flujo de Compras actual.
- Pruebas: `tsc`, ESLint, build y e2e del flujo completo SOLPED → OC →
  recepción → factura → contabilización.

---

## Otras mejoras futuras

### Comprobantes SRI — recibidos

- **Extensión de navegador (tipo Colmena Descarga XML):** ejecutar la consulta
  de recibidos dentro de un Chrome real con sesión del SRI (ahí el captcha
  invisible se resuelve en el navegador), descargar XML/TXT/PDF y enviarlos a
  la bandeja de Comprobantes SRI mediante un endpoint seguro. Es la única vía
  para automatizar recibidos por rango de fechas sin intervención manual.
- **Completar XML desde reporte TXT:** al subir el reporte TXT de recibidos del
  SRI, descargar automáticamente el XML de cada clave reciente usando el
  servicio público de autorización (`AutorizacionComprobantesOffline`).
- **Traer comprobante por clave de acceso:** pegar una o varias claves de 49
  dígitos y descargar el XML del SRI automáticamente (recibidos o emitidos).
- **Envío/consulta SOAP con `.p12`:** recepción y autorización de comprobantes
  emitidos desde el sistema, y descarga de RIDE/XML cuando aplique.

### Compras y contabilidad

- **Comprobante de retención** como documento contable propio y su asiento.
- **ATS** (Anexo Transaccional Simplificado) y **Formulario 103 / DIMM**.
- **Anulados con motivo** y trazabilidad completa en ventas/compras.
- **Inventario / bodegas** vinculado a compras, ventas y costos.
- **Importación de Excel/CSV** (clientes, proveedores, ventas, compras,
  gastos) y exportaciones a Excel/PDF.
- **Balances, libros y estados financieros** (balance de comprobación, estado
  de resultados, asiento de cierre, índices financieros).
- **Nómina**: empleados, roles de pago, IESS, préstamos, anticipos.
- **Firmador PDF** con certificado `.p12` (firmar/validar).

### Facturación electrónica SaaS

- Notas de crédito/débito, retenciones y guías en UI.
- Anulación, envío por correo/WhatsApp y publicación del subdominio.
- Upgrade/cobro de planes `FACTURADOR` y `CONTABILIDAD`.

### Portal y operación

- Recuperación de clave, verificación de correo y auditoría de cambios.
- Soporte / mesa de ayuda y centro de notificaciones.
