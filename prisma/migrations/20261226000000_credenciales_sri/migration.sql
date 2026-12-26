-- CreateTable
CREATE TABLE "CredencialSri" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "usuario" TEXT NOT NULL,
    "ciAdicional" TEXT,
    "claveCifrada" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "ultimaConexion" TIMESTAMP(3),
    "ultimoError" TEXT,
    "subidoPorId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CredencialSri_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CredencialSri_empresaId_key" ON "CredencialSri"("empresaId");

-- CreateIndex
CREATE INDEX "CredencialSri_subidoPorId_idx" ON "CredencialSri"("subidoPorId");

-- AddForeignKey
ALTER TABLE "CredencialSri" ADD CONSTRAINT "CredencialSri_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CredencialSri" ADD CONSTRAINT "CredencialSri_subidoPorId_fkey" FOREIGN KEY ("subidoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
