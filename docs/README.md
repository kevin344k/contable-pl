# Documentación de EasyContab

EasyContab — sistema de facturación electrónica y contabilidad multiempresa para el Ecuador. La navegación y los
flujos siguen la estructura de **Contafácil** (ver `lib/menu.ts`, que replica su
menú lateral), con marca, código e identidad propias.

## Índice

| Documento | Para qué sirve |
|---|---|
| [`entorno-local.md`](./entorno-local.md) | Cómo está levantado el proyecto en esta máquina, cómo reproducirlo y cómo verificarlo. |
| [`modulos.md`](./modulos.md) | Catálogo de **todos los módulos**: para qué sirve cada uno, qué hace Contafácil, qué hay implementado y qué falta. |
| [`roadmap.md`](./roadmap.md) | Plan de implementación por fases para completar todas las funcionalidades, respetando el orden de dependencias. |
| [`requerimientos-cliente.md`](./requerimientos-cliente.md) | Requerimientos recibidos de L. Almeida (22-12-2026): plan de cuentas Super (R1 ✅), porcentajes de retención (R2 ✅), icono «Ver» (R3 ✅) y bandeja de comprobantes del SRI (R4 ✅ base; descarga SOAP pendiente de Fase 6). |
| [`pendientes-contadora.md`](./pendientes-contadora.md) | Cosas pendientes por confirmar con la contadora: casillero 3440, impuesto Renta/IVA, porcentajes «Por definir», vigencia y listado completo de casilleros. |
| [`bitacora.md`](./bitacora.md) | Registro cronológico de lo que se ha hecho, problemas encontrados y decisiones tomadas. |
| [`mejoras-futuras.md`](./mejoras-futuras.md) | Documento vivo de mejoras futuras: módulo **SOLPED / Órdenes de Compra**, automatización de recibidos del SRI (extensión/por clave/TXT), y pendientes de otras fases. |
| [`extension-sri-pasos.md`](./extension-sri-pasos.md) | Plan detallado para continuar la **extensión de Chrome para comprobantes recibidos del SRI** (token/endpoint, content script, pruebas y publicación en Chrome Web Store). |

## Reglas del proyecto

1. **Seguir la funcionalidad de Contafácil**: el menú de `lib/menu.ts` es el
   contrato de navegación. Cada módulo nuevo debe cubrir el mismo flujo y
   alcance que su equivalente en Contafácil (listado con filtros → alta/edición
   → contabilización → reportes/exportación).
2. **Multiempresa (multi-tenant)**: toda consulta y toda acción filtra por
   `empresaId` y pasa por `requireEmpresa()` (`lib/auth.ts`). Nunca confiar en
   ids que llegan del cliente sin validar pertenencia.
3. **Roles**: `CONTADOR` administra y escribe; `CLIENTE` solo lectura de su
   empresa. Los módulos `soloContador` devuelven 404 al cliente.
4. **Patrón para un módulo nuevo** (documentado en el README):
   1. Modelo en `prisma/schema.prisma` + migración (`npm run db:migrate`).
   2. Server actions en `app/actions/<modulo>.ts` con Zod y `requireEmpresa`.
   3. Página en `app/(app)/empresa/[empresa]/<slug>/page.tsx` (al existir la
      ruta real, deja de aplicar el catch-all `[...seccion]`).
5. **Cada avance se registra** en `docs/bitacora.md` y se actualiza el estado
   del módulo en `docs/modulos.md`.

## Estado resumen (al 2026-12-28)

- **Funcionando (fase 1):** login, multiempresa con roles, dashboard, ventas,
  compras, gastos, clientes, proveedores, selector de empresas.
- **Administración ✅ (Fase 1.1–1.2):** **Parámetros de la empresa** (razón
  social, nombre comercial, régimen, contacto, logo y flags tributarios:
  obligado a contabilidad, contribuyente especial, agente de retención; solo
  contador), **Usuarios** (listado de miembros, invitar/crear usuario nuevo o
  vincular existente por correo, cambiar rol, activar/desactivar acceso y
  quitar de la empresa, con guardas de último contador) y **alta de empresas**
  desde `/empresas` con provisioning completo del plan de cuentas elegido. Ver
  [`modulos.md`](./modulos.md) §2.
- **Contabilidad — Plan de cuentas (R1) ✅:** **plan simplificado por defecto**
  (81 cuentas base derivadas del SCVS, editable: renombrar, desactivar,
  subcuentas propias) con opción de ampliar al **catálogo SCVS completo**
  (445 cuentas) desde la propia página («Cargar plan completo SCVS») o al crear
  la empresa con `--plan COMPLETO_SCVS`; árbol con búsqueda/filtros y pestaña
  «Cuentas por defecto» (14 usos, 13 precargados). Ver
  [`modulos.md`](./modulos.md) §6.1.
- **Contabilidad — núcleo contable ✅:** centros de costo (§6.2), libro
  diario/mayor con asiento manual y anulación (§6.3) y generador de diarios
  (§6.4) conectado a «Contabilizar» de Ventas/Compras y al alta de Gastos; el
  dashboard calcula los «Asientos mayorizados» reales.
- **Icono «Ver» (R3) ✅:** ventana de solo lectura en Ventas, Compras y Gastos
  con el comprobante, montos, retenciones (con tipo y porcentaje aplicado) y su
  asiento contable real (badge «Cuadra»); disponible también para el cliente
  sin acciones de escritura.
- **Retenciones — R2 ✅:** catálogo configurable de casilleros de retención
  (32 casilleros base del listado oficial, impuesto Renta/IVA pendiente de
  asignar, porcentajes «Por definir» cuando no tienen valor, CRUD con guardas),
  cálculo automático `base × %` editable en Ventas y Compras con porcentaje
  aplicado guardado en cada documento, y reportes de retención de ventas y
  compras (pestañas en Retenciones e informes) que cuadran con los valores
  guardados. Pendientes a confirmar con la contadora en
  [`pendientes-contadora.md`](./pendientes-contadora.md). Ver
  [`modulos.md`](./modulos.md) §6.5.
- **Informes de retención ✅:** `informes/retenciones-ventas` e
  `informes/retenciones-compras` funcionales (filtros, resumen por tipo y
  detalle); el resto de Informes sigue en cascarón.
- **Comprobantes SRI — R4 ✅ (base):** bandeja única de comprobantes
  electrónicos recibidos y emitidos en `comprobantes-sri` (nueva entrada de
  menú, también legible por el cliente): importación XML/CSV/TXT del SRI con
  clasificación por RUC, deduplicación y reporte de errores; filtros por
  vista/tipo/estado SRI/fase; flujo **Recibido → Procesado** (crea o vincula
  Compra/Venta con retenciones R2) **→ Contabilizado** (asiento en la misma
  transacción, bloqueado), **Revisar y contabilizar** para ajustar el borrador
  (tercero, montos, retenciones, forma de pago, sustento, tipo de ingreso)
  antes de contabilizar, notas de crédito como asiento de reverso, anulados
  bloqueados y ventana «Ver» con el asiento. Incluye un **indicador de plazo de
  retención** para todas las empresas (prioridad alta / media / baja según
  venza el plazo de 5 días hábiles, con días hábiles restantes) sobre compras
  recibidas pendientes de procesar. El botón **Sincronizar con SRI** descarga
  automáticamente los comprobantes **emitidos** del portal por rango de fechas
  (día por día, hasta ayer, XML original, sin captcha); los recibidos se pueden
traer con la **extensión de navegador** (`extension/`, token + endpoint seguro,
recorrido por rango y envío automático de XML) o manualmente por XML/CSV/TXT; el
envío SOAP queda para Fase 6.
  Ver [`modulos.md`](./modulos.md) §12.
- **Firma electrónica — certificado `.p12` y carga XML ✅ (24-12-2026):** nuevo
  apartado en el sidebar **Firma electrónica** (solo contador) donde se sube el
  `.p12`/`.pfx` de la empresa con su contraseña (validado con `node-forge` y
  guardado cifrado con AES-256-GCM), se ve su titular, RUC/cédula, emisor,
  vigencia y huella, se reemplaza o elimina, y se cargan comprobantes XML/CSV
  del SRI en la misma pantalla. El `.p12` es la firma electrónica; las
  credenciales de SRI en Línea habilitan la descarga automática de emitidos
  (30-12-2026; recibidos pendientes por captcha y envío SOAP en Fase 6). Ver
  [`modulos.md`](./modulos.md) §9.1.
- **SaaS Facturador — plan Facturador / Contabilidad 🚧 MVP (28-12-2026):**
  landing pública `/facturador` (host `facturador.labsproductivity.com` vía
  `FACTURADOR_HOST` + Caddy), registro con `?plan=FACTURADOR`, planes
  `FACTURADOR` y `CONTABILIDAD` (gating de menú, páginas y acciones), emisión
  de facturas electrónicas con `@betalyx/facturacion-ec` (XML XAdES-BES con el
  `.p12`, envío/autorización SRI, RIDE PDF/QR, listado y descargas XML/RIDE) y
  configuración SRI por empresa (ambiente, establecimiento, punto de emisión).
  En plan Contabilidad la factura autorizada crea Venta + ComprobanteSri para
  revisión contable. Pendientes: upgrade/cobro de planes, NC/ND/retenciones/
  guías en UI, anulación, envío por correo/WhatsApp y publicar el subdominio.
- **Declaraciones SRI — Formulario 104 (IVA) ✅ Fase 1 (28-12-2026):**
  cálculo mensual desde ventas, compras, gastos y retenciones de IVA;
  borrador guardado, registro de declaración presentada, sustitutivas
  vinculadas, historial y exportación PDF/CSV. Pendiente: Formulario 103,
  DIMM y envío automático al SRI.
- **Cascarón** (ruta y permisos listos, sin lógica de negocio): comprobantes de
  retención como documento, Asiento de cierre, Índices financieros y ATS;
  Nómina, Firmador PDF (firmar/validar), resto de Informes y Soporte.
- **Siguiente paso:** ver [`requerimientos-cliente.md`](./requerimientos-cliente.md)
  y [`roadmap.md`](./roadmap.md) — resto de Fase 3 (comprobante de retención
  como documento, ATS, formulario 103/DIMM, anulados con motivo), descarga
  automática SOAP del SRI (Fase 6; el `.p12` ya se sube cifrado, faltan las
  credenciales de SRI en Línea y el ambiente) y resto de Fase 2 (asiento de
  cierre, índices financieros).
