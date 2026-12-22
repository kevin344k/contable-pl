# Documentación de Contable

Sistema contable multiempresa para contadores del Ecuador. La navegación y los
flujos siguen la estructura de **Contafácil** (ver `lib/menu.ts`, que replica su
menú lateral), con marca, código e identidad propias.

## Índice

| Documento | Para qué sirve |
|---|---|
| [`entorno-local.md`](./entorno-local.md) | Cómo está levantado el proyecto en esta máquina, cómo reproducirlo y cómo verificarlo. |
| [`modulos.md`](./modulos.md) | Catálogo de **todos los módulos**: para qué sirve cada uno, qué hace Contafácil, qué hay implementado y qué falta. |
| [`roadmap.md`](./roadmap.md) | Plan de implementación por fases para completar todas las funcionalidades, respetando el orden de dependencias. |
| [`requerimientos-cliente.md`](./requerimientos-cliente.md) | Requerimientos recibidos de L. Almeida (22-12-2026): plan de cuentas Super (R1 ✅ implementado), porcentajes de retención (R2), icono «Ver» (R3 ✅ implementado) y bandeja de comprobantes del SRI (R4). |
| [`bitacora.md`](./bitacora.md) | Registro cronológico de lo que se ha hecho, problemas encontrados y decisiones tomadas. |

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

## Estado resumen (al 2026-12-22)

- **Funcionando (fase 1):** login, multiempresa con roles, dashboard, ventas,
  compras, gastos, clientes, proveedores, selector de empresas.
- **Contabilidad — Plan de cuentas (R1) ✅:** catálogo oficial completo SCVS
  (445 cuentas) copiado por empresa, árbol editable con búsqueda/filtros,
  subcuentas propias, activar/desactivar y pestaña «Cuentas por defecto»
  (14 usos, 13 precargados). Ver [`modulos.md`](./modulos.md) §6.1.
- **Contabilidad — núcleo contable ✅:** centros de costo (§6.2), libro
  diario/mayor con asiento manual y anulación (§6.3) y generador de diarios
  (§6.4) conectado a «Contabilizar» de Ventas/Compras y al alta de Gastos; el
  dashboard calcula los «Asientos mayorizados» reales.
- **Icono «Ver» (R3) ✅:** ventana de solo lectura en Ventas, Compras y Gastos
  con el comprobante, montos, retenciones y su asiento contable real (badge
  «Cuadra»); disponible también para el cliente sin acciones de escritura.
- **Cascarón** (ruta y permisos listos, sin lógica de negocio): Retenciones,
  Asiento de cierre, Índices financieros y ATS; Declaraciones SRI, Nómina,
  Firmador PDF, Informes, Administración (parámetros y usuarios) y Soporte.
- **Siguiente paso:** ver [`requerimientos-cliente.md`](./requerimientos-cliente.md)
  y [`roadmap.md`](./roadmap.md) — **R2** (porcentajes de retención), **R4**
  (bandeja de comprobantes del SRI: Recibido → Procesado → Contabilizado) y
  **Fase 1.1–1.2** (parámetros de la empresa y usuarios).
