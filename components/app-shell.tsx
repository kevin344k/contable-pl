"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu as MenuIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  Moon,
  ChevronDown,
  LogOut,
  Building2,
  X,
  Landmark,
  CornerDownLeft,
} from "lucide-react";
import { MENU, menuPlano, rutaEmpresa, type MenuItem } from "@/lib/menu";
import { logoutAction } from "@/app/actions/auth";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/format";

type EmpresaResumen = {
  id: number;
  razonSocial: string;
  nombreComercial: string | null;
  identificacion: string;
};

export type UsuarioResumen = {
  nombres: string;
  correo: string;
  identificacion: string;
};

export type PlanEmpresaVista = "FACTURADOR" | "CONTABILIDAD";

const ETIQUETAS_EXTRA: Record<string, string> = {
  crear: "Nuevo registro",
  editar: "Editar",
  ver: "Detalle",
  validar: "Validar",
};

function iniciales(nombres: string) {
  return nombres
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function AppShell({
  usuario,
  empresa,
  rol,
  plan,
  children,
}: {
  usuario: UsuarioResumen;
  empresa: EmpresaResumen;
  rol: "CONTADOR" | "CLIENTE";
  plan: PlanEmpresaVista;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const esContador = rol === "CONTADOR";
  const esContabilidad = plan === "CONTABILIDAD";
  const puedeVerItem = React.useCallback(
    (item: MenuItem) =>
      (esContador || !item.soloContador) &&
      (esContabilidad || !item.soloContabilidad),
    [esContador, esContabilidad],
  );
  const prefijo = `/empresa/${empresa.id}/`;
  const slugActivo = pathname.startsWith(prefijo)
    ? pathname.slice(prefijo.length).replace(/\/+$/, "")
    : "";

  const gruposVisibles = React.useMemo(
    () =>
      MENU.map((g) => ({
        ...g,
        items: g.items?.filter(puedeVerItem),
      })).filter((g) => {
        if (!esContador && g.soloContador) return false;
        if (!esContabilidad && g.soloContabilidad) return false;
        if (g.items && g.items.length === 0) return false;
        return true;
      }),
    [esContador, esContabilidad, puedeVerItem],
  );

  const esActivo = React.useCallback(
    (item: MenuItem) => {
      return slugActivo === item.slug || slugActivo.startsWith(item.slug + "/");
    },
    [slugActivo],
  );

  const grupoActivo = React.useMemo(
    () =>
      gruposVisibles.find(
        (g) =>
          (g.slug && (slugActivo === g.slug || slugActivo.startsWith(g.slug + "/"))) ||
          g.items?.some((it) => esActivo(it)),
      )?.label,
    [gruposVisibles, slugActivo, esActivo],
  );

  // Overrides manuales del acordeón; por defecto solo el grupo activo está abierto.
  const primerExtra = gruposVisibles.findIndex((g) => Boolean(g.extra));

  const [abiertos, setAbiertos] = React.useState<Record<string, boolean>>({});
  const [movilAbierto, setMovilAbierto] = React.useState(false);
  const [colapsado, setColapsado] = React.useState(false);
  const [menuUsuario, setMenuUsuario] = React.useState(false);
  const [empresaModalAbierto, setEmpresaModalAbierto] = React.useState(false);
  const [busqueda, setBusqueda] = React.useState("");
  const [busquedaAbierta, setBusquedaAbierta] = React.useState(false);
  const inputBusqueda = React.useRef<HTMLInputElement>(null);
  const refUsuario = React.useRef<HTMLDivElement>(null);

  const tema = React.useSyncExternalStore(
    (cb) => {
      window.addEventListener("tema-cambiado", cb);
      return () => window.removeEventListener("tema-cambiado", cb);
    },
    () => (document.documentElement.classList.contains("dark") ? "dark" : "light"),
    () => "light",
  );

  function cerrarMenus() {
    setMovilAbierto(false);
    setBusquedaAbierta(false);
    setMenuUsuario(false);
    setEmpresaModalAbierto(false);
  }

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setBusquedaAbierta(true);
        inputBusqueda.current?.focus();
      }
      if (e.key === "Escape") {
        setBusquedaAbierta(false);
        setMenuUsuario(false);
        setMovilAbierto(false);
        setEmpresaModalAbierto(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      if (refUsuario.current && !refUsuario.current.contains(e.target as Node)) {
        setMenuUsuario(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function alternarTema() {
    const raiz = document.documentElement;
    const nuevo = raiz.classList.contains("dark") ? "light" : "dark";
    raiz.classList.toggle("dark", nuevo === "dark");
    try {
      document.cookie = `tema=${nuevo}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      /* noop */
    }
    window.dispatchEvent(new Event("tema-cambiado"));
  }

  const resultados = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return [];
    return menuPlano()
      .filter(({ item }) => puedeVerItem(item))
      .filter(
        ({ item, grupo }) =>
          item.label.toLowerCase().includes(q) ||
          grupo.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [busqueda, puedeVerItem]);

  // Breadcrumb
  const articulo = React.useMemo(() => {
    const candidatos = menuPlano().filter(
      ({ item }) => slugActivo === item.slug || slugActivo.startsWith(item.slug + "/"),
    );
    candidatos.sort((a, b) => b.item.slug.length - a.item.slug.length);
    return candidatos[0];
  }, [slugActivo]);

  const resto = articulo
    ? slugActivo.slice(articulo.item.slug.length).replace(/^\//, "")
    : "";
  const extra = resto ? (ETIQUETAS_EXTRA[resto] ?? resto) : null;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 border-b border-sidebar-border px-4">
        <Link
          href={
            esContabilidad
              ? `/empresa/${empresa.id}/dashboard`
              : `/empresa/${empresa.id}/facturacion`
          }
          onClick={cerrarMenus}
          className="flex items-center gap-2.5 overflow-hidden"
        >
          {colapsado ? (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Landmark className="size-4" />
            </span>
          ) : (
            <Image
              src="/short-logo-2.png"
              width={1395}
              height={310}
              alt="EasyContab"
              className="h-9 w-auto dark:brightness-0 dark:invert"
              priority
            />
          )}
        </Link>
        <button
          type="button"
          onClick={() => setColapsado((v) => !v)}
          className="ml-auto hidden size-8 place-items-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground md:grid"
          title={colapsado ? "Expandir menú" : "Contraer menú"}
          aria-label="Contraer menú lateral"
        >
          {colapsado ? (
            <PanelLeftOpen className="size-4" />
          ) : (
            <PanelLeftClose className="size-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMovilAbierto(false)}
          className="ml-auto grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-sidebar-accent md:hidden"
          aria-label="Cerrar menú"
        >
          <X className="size-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3">
        <ul className="flex flex-col gap-0.5">
          {gruposVisibles.map((grupo, index) => {
            const Icono = grupo.icon;
            const separadorExtra =
              index === primerExtra && primerExtra > 0 ? (
                <li
                  key={`separador-${grupo.label}`}
                  className={cn(
                    "mt-3 border-t border-sidebar-border pt-2",
                    colapsado && "mx-1",
                  )}
                >
                  {!colapsado && (
                    <p className="px-2.5 pb-1 text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Funcionalidades extra
                    </p>
                  )}
                </li>
              ) : null;

            // Entrada directa (sin submenú)
            if (!grupo.items) {
              const item: MenuItem = {
                label: grupo.label,
                slug: grupo.slug!,
                soloContador: grupo.soloContador,
              };
              const activo = esActivo(item);
              return (
                <React.Fragment key={grupo.label}>
                  {separadorExtra}
                  <li>
                    <Link
                      href={rutaEmpresa(empresa.id, item)}
                      onClick={cerrarMenus}
                      title={colapsado ? grupo.label : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                        activo
                          ? "bg-primary/10 text-primary"
                          : "text-sidebar-foreground hover:bg-sidebar-accent/60",
                        colapsado && "justify-center px-0",
                      )}
                    >
                      <Icono className="size-4 shrink-0" />
                      {!colapsado && (
                        <span className="truncate">{grupo.label}</span>
                      )}
                    </Link>
                  </li>
                </React.Fragment>
              );
            }

            const abierto = abiertos[grupo.label] ?? grupoActivo === grupo.label;

            return (
              <React.Fragment key={grupo.label}>
                {separadorExtra}
                <li>
                <button
                  type="button"
                  onClick={() =>
                    setAbiertos((prev) => ({
                      ...prev,
                      [grupo.label]: !abierto,
                    }))
                  }
                  title={colapsado ? grupo.label : undefined}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                    grupoActivo === grupo.label
                      ? "bg-sidebar-accent/80 text-sidebar-accent-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent/60",
                    colapsado && "justify-center px-0",
                  )}
                >
                  <Icono className="size-4 shrink-0" />
                  {!colapsado && (
                    <>
                      <span className="flex-1 truncate text-left">
                        {grupo.label}
                      </span>
                      <ChevronDown
                        className={cn(
                          "size-3.5 text-muted-foreground transition-transform",
                          abierto && "rotate-180",
                        )}
                      />
                    </>
                  )}
                </button>
                {abierto && !colapsado && (
                  <ul className="mt-0.5 mb-1 ml-3 flex flex-col gap-0.5 pl-2">
                    {grupo.items.map((item) => {
                      const activo = esActivo(item);
                      return (
                        <li key={item.slug}>
                          <Link
                            href={rutaEmpresa(empresa.id, item)}
                            onClick={cerrarMenus}
                            className={cn(
                              "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
                              activo
                                ? "bg-primary/10 font-medium text-primary"
                                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                            )}
                          >
                            <span className="truncate">{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-svh">
      {/* Sidebar escritorio */}
      <aside
        className={cn(
          "sidebar-glass sticky top-0 hidden h-svh shrink-0 flex-col border-r border-sidebar-border text-sidebar-foreground transition-[width] duration-200 md:flex",
          colapsado ? "w-[68px]" : "w-64",
        )}
      >
        {sidebar}
      </aside>

      {/* Drawer móvil */}
      {movilAbierto && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setMovilAbierto(false)}
          />
          <aside className="sidebar-glass animate-fade-in-up absolute inset-y-0 left-0 flex w-72 flex-col border-r border-sidebar-border text-sidebar-foreground shadow-2xl">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-subtle sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/70 px-3 md:px-5">
          <button
            type="button"
            onClick={() => setMovilAbierto(true)}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent md:hidden"
            aria-label="Abrir menú"
          >
            <MenuIcon className="size-5" />
          </button>

          {/* Empresa activa */}
          <button
            type="button"
            onClick={() => {
              setEmpresaModalAbierto(true);
              setBusquedaAbierta(false);
              setMenuUsuario(false);
            }}
            className="glass-subtle flex h-9 min-w-0 max-w-[120px] shrink items-center gap-2 rounded-lg px-2 text-left text-[13px] font-medium shadow-xs transition-colors hover:bg-accent sm:max-w-[220px] sm:px-2.5"
            title="Ver información de la empresa"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <Building2 className="size-3.5" />
            </span>
            <span className="min-w-0 flex-1 truncate">
              {empresa.nombreComercial || empresa.razonSocial}
            </span>
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
          </button>

          {/* Breadcrumb */}
          <nav
            aria-label="Ruta"
            className="hidden min-w-0 items-center gap-1.5 text-sm text-muted-foreground sm:flex"
          >
            <Link href="/empresas" onClick={cerrarMenus} className="hover:text-foreground">
              Empresas
            </Link>
            {articulo && (
              <>
                <span className="text-border">/</span>
                <span className="truncate">{articulo.grupo}</span>
                {articulo.item.label !== articulo.grupo && (
                  <>
                    <span className="text-border">/</span>
                    <span className="truncate font-medium text-foreground">
                      {articulo.item.label}
                    </span>
                  </>
                )}
                {extra && (
                  <>
                    <span className="text-border">/</span>
                    <span className="truncate">{extra}</span>
                  </>
                )}
              </>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            {/* Buscador global */}
            <div className="relative">
              <div
                className={cn(
                  "flex h-9 items-center gap-2 rounded-lg border border-input bg-card px-2.5 text-sm shadow-xs transition-all",
                  busquedaAbierta ? "w-56 sm:w-72" : "w-40 sm:w-56",
                )}
              >
                <Search className="size-4 shrink-0 text-muted-foreground" />
                <input
                  ref={inputBusqueda}
                  value={busqueda}
                  onChange={(e) => {
                    setBusqueda(e.target.value);
                    setBusquedaAbierta(true);
                  }}
                  onFocus={() => setBusquedaAbierta(true)}
                  onBlur={() =>
                    setTimeout(() => setBusquedaAbierta(false), 150)
                  }
                  placeholder="Buscar…"
                  className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
                />
                <kbd className="hidden shrink-0 items-center whitespace-nowrap rounded border border-border px-1.5 py-0.5 text-[10px] leading-none text-muted-foreground sm:inline-flex">
                  Ctrl + K
                </kbd>
              </div>
              {busquedaAbierta && busqueda.trim() !== "" && (
                <div className="glass-strong animate-fade-in-up absolute right-0 z-50 mt-1.5 w-72 rounded-xl p-1 text-popover-foreground">
                  {resultados.length === 0 ? (
                    <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                      Sin resultados para “{busqueda}”
                    </p>
                  ) : (
                    resultados.map(({ grupo, item }) => (
                      <Link
                        key={item.slug}
                        href={rutaEmpresa(empresa.id, item)}
                        onClick={cerrarMenus}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-accent"
                      >
                        <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />
                        <span className="flex-1 truncate">{item.label}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {grupo}
                        </span>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={alternarTema}
              className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Cambiar tema"
              title="Cambiar tema"
            >
              {tema === "dark" ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
            </button>

            <div className="relative" ref={refUsuario}>
              <button
                type="button"
                onClick={() => setMenuUsuario((v) => !v)}
                className="flex h-9 items-center gap-2 rounded-lg pr-1 pl-1 hover:bg-accent"
                aria-label="Menú de usuario"
              >
                <span className="grid size-7 place-items-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                  {iniciales(usuario.nombres)}
                </span>
                <ChevronDown className="size-3.5 text-muted-foreground" />
              </button>
              {menuUsuario && (
                <div className="glass-strong animate-fade-in-up absolute right-0 z-50 mt-1.5 w-60 rounded-xl p-1.5 text-popover-foreground">
                  <div className="border-b border-border px-2.5 pt-1 pb-2.5">
                    <p className="text-sm font-medium">{usuario.nombres}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {usuario.correo || "Sin correo"}
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {esContador ? "Contador" : "Cliente"} ·{" "}
                      {empresa.nombreComercial || empresa.razonSocial} ·{" "}
                      {esContabilidad ? "Contabilidad" : "Facturador Electrónico"}
                    </p>
                  </div>
                  <form action={logoutAction} className="pt-1">
                    <button
                      type="submit"
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-destructive hover:bg-destructive/10"
                    >
                      <LogOut className="size-4" />
                      Cerrar sesión
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>

      {empresaModalAbierto && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="empresa-modal-title"
        >
          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => setEmpresaModalAbierto(false)}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <div className="glass-strong relative my-4 w-full max-w-md overflow-hidden rounded-3xl shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Building2 className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                    Empresa activa
                  </p>
                  <h2
                    id="empresa-modal-title"
                    className="truncate text-base font-semibold tracking-tight"
                  >
                    {empresa.nombreComercial || empresa.razonSocial}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEmpresaModalAbierto(false)}
                aria-label="Cerrar"
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="px-5 py-4">
              <dl className="grid gap-x-4 gap-y-3 text-xs sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Razón social</dt>
                  <dd className="mt-0.5 font-medium">
                    {empresa.razonSocial}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">RUC</dt>
                  <dd className="mt-0.5 font-mono font-medium">
                    {empresa.identificacion}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Plan</dt>
                  <dd className="mt-0.5 font-medium">
                    {esContabilidad
                      ? "Contabilidad"
                      : "Facturador Electrónico"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Tu rol</dt>
                  <dd className="mt-0.5 font-medium">
                    {esContador ? "Contador" : "Cliente · solo lectura"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Usuario</dt>
                  <dd className="mt-0.5 truncate font-medium">
                    {usuario.nombres}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-col gap-2 border-t border-border/70 bg-card/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <Link
                href="/empresas"
                onClick={() => setEmpresaModalAbierto(false)}
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: "w-full sm:w-auto",
                })}
              >
                <Building2 />
                Ver mis empresas
              </Link>
              <form action={logoutAction} className="w-full sm:w-auto">
                <button
                  type="submit"
                  className={buttonVariants({
                    variant: "destructive",
                    size: "sm",
                    className: "w-full sm:w-auto",
                  })}
                >
                  <LogOut />
                  Cerrar sesión
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
