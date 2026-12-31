-- CreateTable
CREATE TABLE "TokenExtension" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL DEFAULT 'Extensión Chrome',
    "tokenHash" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "ultimoUso" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TokenExtension_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TokenExtension_tokenHash_key" ON "TokenExtension"("tokenHash");

-- CreateIndex
CREATE INDEX "TokenExtension_empresaId_activo_idx" ON "TokenExtension"("empresaId", "activo");

-- CreateIndex
CREATE INDEX "TokenExtension_usuarioId_idx" ON "TokenExtension"("usuarioId");

-- AddForeignKey
ALTER TABLE "TokenExtension" ADD CONSTRAINT "TokenExtension_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TokenExtension" ADD CONSTRAINT "TokenExtension_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
