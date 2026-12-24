-- CreateTable
CREATE TABLE "CertificadoEmpresa" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "nombreArchivo" TEXT NOT NULL,
    "titular" TEXT,
    "identificacion" TEXT,
    "emisor" TEXT,
    "numeroSerie" TEXT,
    "huellaSha256" TEXT,
    "validoDesde" TIMESTAMP(3),
    "validoHasta" TIMESTAMP(3),
    "archivoCifrado" TEXT NOT NULL,
    "claveCifrada" TEXT NOT NULL,
    "subidoPorId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CertificadoEmpresa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CertificadoEmpresa_empresaId_key" ON "CertificadoEmpresa"("empresaId");

-- CreateIndex
CREATE INDEX "CertificadoEmpresa_subidoPorId_idx" ON "CertificadoEmpresa"("subidoPorId");

-- AddForeignKey
ALTER TABLE "CertificadoEmpresa" ADD CONSTRAINT "CertificadoEmpresa_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificadoEmpresa" ADD CONSTRAINT "CertificadoEmpresa_subidoPorId_fkey" FOREIGN KEY ("subidoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
