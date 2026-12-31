import "server-only";

export type VersionInfo = {
  version: string;
  build: string;
};

/**
 * Versión visible y build de despliegue. `APP_BUILD` lo genera el script de
 * despliegue en cada release y permite detectar actualizaciones sin reiniciar
 * la sesión del usuario.
 */
export function getVersionInfo(): VersionInfo {
  const version = (process.env.APP_VERSION ?? "1.0.0").trim() || "1.0.0";
  const build = (process.env.APP_BUILD ?? "dev").trim() || "dev";
  return { version, build };
}
