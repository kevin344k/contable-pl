# Pendientes para preguntar a la contadora

Estado al 24-12-2026: el catálogo de **Contabilidad → Retenciones** ya tiene
los **32 casilleros** del listado enviado. El impuesto (Renta/IVA) quedó vacío y
los porcentajes se cargaron según la imagen; los casilleros sin porcentaje se
muestran como **«Por definir»**. Todavía no se pueden usar en Ventas, Compras ni
Comprobantes SRI los casilleros que no tengan impuesto **y** porcentaje
asignados.

## Preguntas pendientes

- [ ] **Casillero 3440:** en el listado la descripción dice «OTRAS RETENCIONES
      2.75%», pero la columna `% RET` dice **3.00%**. Se dejó en **3%**.
      ¿Debe quedar en 3% (y corregir la descripción a 3%) o el porcentaje real
      es 2.75%?
- [ ] **Impuesto de cada casillero:** confirmar cuáles son **Renta** y cuáles
      **IVA** (actualmente los 32 están sin impuesto). Hasta asignarlo no se
      ofrecen en los formularios.
- [ ] **Porcentajes «Por definir»:** confirmar si los siguientes casilleros
      llevan porcentaje o se quedan sin valor / no se usan:
      `302`, `308`, `314`, `319`, `324`, `333`, `334` y `349`.
- [ ] **332 y 332B:** vienen con **0.00%**. ¿Se quedan en 0% y se usan como
      casilleros «no sujetos a retención», o solo son informativos?
- [ ] **Casilleros anteriores de IVA:** se eliminaron `721`, `723`, `725`,
      `727` y `729` porque no estaban en el nuevo listado. ¿Confirmar que ya no
      se usan?
- [ ] **Vigencia:** se quitó la columna y los campos de vigencia del catálogo;
      todos quedan permanentes. ¿Hay algún casillero con fecha de inicio/fin o
      se mantienen permanentes?
- [ ] **Listado completo:** confirmar que los 32 casilleros son todos los
      vigentes y que las descripciones están correctas (se corrigieron typos
      evidentes de la imagen: «SERVICISO» → «SERVICIOS», «DERECHIS» →
      «DERECHOS» y una coma en `312C`).

## Listado actual para completar con la contadora

| Casillero | Descripción | % actual | Impuesto (Renta/IVA) | Observación |
|---|---|---|---:|---|---|
| 302 | EN RELACION DE DEPENDENCIA | Por definir | | |
| 303 | HONORARIOS PROFESIONALES | 10% | | |
| 303A | Servicios Profesionales prestados por sociedades residentes | 5% | | |
| 304 | PREDOMINA EL INTELECTO | 10% | | |
| 304A | COMISIONES Y DEMAS PAGOS DONDE PREDOMINA EL INTELECTO | 10% | | |
| 307 | PREDOMINA LA MANO DE OBRA | 2% | | |
| 308 | UTILIZACION O COMPENSACION | Por definir | | |
| 309 | PUBLICIDAD | 3% | | |
| 310 | TRANSPORTE PRIVADO | 1% | | |
| 311 | A TRAVES DE LIQUIDACIONES DE COMPRA NIVEL CULTURAL | 3% | | |
| 312 | TRANSFERENCIA DE BIENES DE NATURALEZA CORPORAL | 2% | | |
| 312A | COMPRA DE BIENES DE NATURALEZA AGRICOLA ACUICOLA | 1% | | |
| 312C | Compras al comercializador de bienes origen bioacuatico, forestal, etc. | 1.75% | | |
| 314 | POR REGALIAS | Por definir | | |
| 319 | ARRENDAMIENTO MERCANTIL | Por definir | | |
| 320 | ARRENDAMIENTO BIENES INMUEBLES | 10% | | |
| 322 | SEGUROS Y REASEGUROS | 1% | | |
| 323 | Por rendimientos financieros pagados a naturales y sociedades (No a IFIs) | 2% | | |
| 323Q | RENDIMIENTOS FINANCIEROS | 2% | | |
| 324 | RENDIMIENTOS FINANCIEROS ENTRE INSTITUCIONES DEL SISTEMA FINANCIERO | Por definir | | |
| 332 | PAGOS DE BIENES Y SERVICIOS NO SUJETOS A RETENCION | 0% | | |
| 332B | COMPRA DE BIENES INMUEBLES | 0% | | |
| 333 | GANANCIA EN LA ENAJENACION DE DERECHOS DE REPRESENTACION | Por definir | | |
| 334 | CONTRAPRESTACION EN LA ENAJENACION DE DERECHOS REPRESENTATIVOS | Por definir | | |
| 343 | OTRAS RETENCIONES 1% | 1% | | |
| 343B | Actividades de construcción de obra material inmueble, urbanización, lotización o actividades similares | 2% | | |
| 344 | OTRAS RETENCIONES 2% | 2% | | |
| 3440 | OTRAS RETENCIONES 2.75% | 3% | | Descripción dice 2.75% / columna dice 3.00% |
| 346 | APLICABLES OTROS PORCENTAJES | 1.75% | | |
| 501 | Pago al exterior - Beneficios Empresariales | 25% | | |
| 349 | SUBTOTAL OPERACIONES EN EL PAIS | Por definir | | |
| 3481 | Autoretencion Gran contribuyente | 1.75% | | |

## Cómo se cargan las respuestas

Con las respuestas de la contadora se actualizan:

- `lib/retenciones.ts` (`RETENCIONES_BASE`) para nuevas empresas.
- El catálogo de cada empresa existente (por UI o migración) para asignar
  `impuesto` y corregir porcentajes/descripciones.
- `prisma/seed.ts` si cambian los documentos demo.
