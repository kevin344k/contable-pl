-- AlterTable
ALTER TABLE "TipoRetencion" ALTER COLUMN "impuesto" DROP NOT NULL,
ALTER COLUMN "porcentaje" DROP NOT NULL;

-- Actualiza los casilleros base existentes de cada empresa al listado oficial.
-- El impuesto queda pendiente (NULL) y los porcentajes sin valor quedan NULL
-- (se muestran como «Por definir» en la pantalla de Retenciones).
WITH base(codigo, descripcion, porcentaje) AS (
    VALUES
        ('302', 'EN RELACION DE DEPENDENCIA', NULL::numeric),
        ('303', 'HONORARIOS PROFESIONALES', 10.00),
        ('303A', 'Servicios Profesionales prestados por sociedades residentes', 5.00),
        ('304', 'PREDOMINA EL INTELECTO', 10.00),
        ('304A', 'COMISIONES Y DEMAS PAGOS DONDE PREDOMINA EL INTELECTO', 10.00),
        ('307', 'PREDOMINA LA MANO DE OBRA', 2.00),
        ('308', 'UTILIZACION O COMPENSACION', NULL),
        ('309', 'PUBLICIDAD', 3.00),
        ('310', 'TRANSPORTE PRIVADO', 1.00),
        ('311', 'A TRAVES DE LIQUIDACIONES DE COMPRA NIVEL CULTURAL', 3.00),
        ('312', 'TRANSFERENCIA DE BIENES DE NATURALEZA CORPORAL', 2.00),
        ('312A', 'COMPRA DE BIENES DE NATURALEZA AGRICOLA ACUICOLA', 1.00),
        ('312C', 'Compras al comercializador de bienes origen bioacuatico, forestal, etc.', 1.75),
        ('314', 'POR REGALIAS', NULL),
        ('319', 'ARRENDAMIENTO MERCANTIL', NULL),
        ('320', 'ARRENDAMIENTO BIENES INMUEBLES', 10.00),
        ('322', 'SEGUROS Y REASEGUROS', 1.00),
        ('323', 'Por rendimientos financieros pagados a naturales y sociedades (No a IFIs)', 2.00),
        ('323Q', 'RENDIMIENTOS FINANCIEROS', 2.00),
        ('324', 'RENDIMIENTOS FINANCIEROS ENTRE INSTITUCIONES DEL SISTEMA FINANCIERO', NULL),
        ('332', 'PAGOS DE BIENES Y SERVICIOS NO SUJETOS A RETENCION', 0.00),
        ('332B', 'COMPRA DE BIENES INMUEBLES', 0.00),
        ('333', 'GANANCIA EN LA ENAJENACION DE DERECHOS DE REPRESENTACION', NULL),
        ('334', 'CONTRAPRESTACION EN LA ENAJENACION DE DERECHOS REPRESENTATIVOS', NULL),
        ('343', 'OTRAS RETENCIONES 1%', 1.00),
        ('343B', 'Actividades de construcción de obra material inmueble, urbanización, lotización o actividades similares', 2.00),
        ('344', 'OTRAS RETENCIONES 2%', 2.00),
        ('3440', 'OTRAS RETENCIONES 2.75%', 3.00),
        ('346', 'APLICABLES OTROS PORCENTAJES', 1.75),
        ('501', 'Pago al exterior - Beneficios Empresariales', 25.00),
        ('349', 'SUBTOTAL OPERACIONES EN EL PAIS', NULL),
        ('3481', 'Autoretencion Gran contribuyente', 1.75)
)
UPDATE "TipoRetencion" t
SET descripcion = b.descripcion,
    porcentaje = b.porcentaje,
    impuesto = NULL,
    "esBase" = true,
    "updatedAt" = CURRENT_TIMESTAMP
FROM base b
WHERE t."esBase" = true
  AND upper(t.codigo) = b.codigo;

-- Elimina casilleros base antiguos que ya no forman parte del listado
-- (los documentos conservan su monto y porcentaje; la FK queda en NULL).
DELETE FROM "TipoRetencion" t
WHERE t."esBase" = true
  AND upper(t.codigo) NOT IN (
    '302', '303', '303A', '304', '304A', '307', '308', '309', '310', '311',
    '312', '312A', '312C', '314', '319', '320', '322', '323', '323Q', '324',
    '332', '332B', '333', '334', '343', '343B', '344', '3440', '346', '501',
    '349', '3481'
  );

-- Crea en cada empresa los casilleros base que aún no existan.
WITH base(codigo, descripcion, porcentaje) AS (
    VALUES
        ('302', 'EN RELACION DE DEPENDENCIA', NULL::numeric),
        ('303', 'HONORARIOS PROFESIONALES', 10.00),
        ('303A', 'Servicios Profesionales prestados por sociedades residentes', 5.00),
        ('304', 'PREDOMINA EL INTELECTO', 10.00),
        ('304A', 'COMISIONES Y DEMAS PAGOS DONDE PREDOMINA EL INTELECTO', 10.00),
        ('307', 'PREDOMINA LA MANO DE OBRA', 2.00),
        ('308', 'UTILIZACION O COMPENSACION', NULL),
        ('309', 'PUBLICIDAD', 3.00),
        ('310', 'TRANSPORTE PRIVADO', 1.00),
        ('311', 'A TRAVES DE LIQUIDACIONES DE COMPRA NIVEL CULTURAL', 3.00),
        ('312', 'TRANSFERENCIA DE BIENES DE NATURALEZA CORPORAL', 2.00),
        ('312A', 'COMPRA DE BIENES DE NATURALEZA AGRICOLA ACUICOLA', 1.00),
        ('312C', 'Compras al comercializador de bienes origen bioacuatico, forestal, etc.', 1.75),
        ('314', 'POR REGALIAS', NULL),
        ('319', 'ARRENDAMIENTO MERCANTIL', NULL),
        ('320', 'ARRENDAMIENTO BIENES INMUEBLES', 10.00),
        ('322', 'SEGUROS Y REASEGUROS', 1.00),
        ('323', 'Por rendimientos financieros pagados a naturales y sociedades (No a IFIs)', 2.00),
        ('323Q', 'RENDIMIENTOS FINANCIEROS', 2.00),
        ('324', 'RENDIMIENTOS FINANCIEROS ENTRE INSTITUCIONES DEL SISTEMA FINANCIERO', NULL),
        ('332', 'PAGOS DE BIENES Y SERVICIOS NO SUJETOS A RETENCION', 0.00),
        ('332B', 'COMPRA DE BIENES INMUEBLES', 0.00),
        ('333', 'GANANCIA EN LA ENAJENACION DE DERECHOS DE REPRESENTACION', NULL),
        ('334', 'CONTRAPRESTACION EN LA ENAJENACION DE DERECHOS REPRESENTATIVOS', NULL),
        ('343', 'OTRAS RETENCIONES 1%', 1.00),
        ('343B', 'Actividades de construcción de obra material inmueble, urbanización, lotización o actividades similares', 2.00),
        ('344', 'OTRAS RETENCIONES 2%', 2.00),
        ('3440', 'OTRAS RETENCIONES 2.75%', 3.00),
        ('346', 'APLICABLES OTROS PORCENTAJES', 1.75),
        ('501', 'Pago al exterior - Beneficios Empresariales', 25.00),
        ('349', 'SUBTOTAL OPERACIONES EN EL PAIS', NULL),
        ('3481', 'Autoretencion Gran contribuyente', 1.75)
)
INSERT INTO "TipoRetencion" (
    "empresaId",
    codigo,
    descripcion,
    impuesto,
    porcentaje,
    activo,
    "esBase",
    "createdAt",
    "updatedAt"
)
SELECT
    e.id,
    b.codigo,
    b.descripcion,
    NULL,
    b.porcentaje,
    true,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Empresa" e
CROSS JOIN base b
WHERE NOT EXISTS (
    SELECT 1
    FROM "TipoRetencion" t
    WHERE t."empresaId" = e.id
      AND upper(t.codigo) = b.codigo
);
