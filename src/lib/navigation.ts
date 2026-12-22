export type PanelNavKey =
  | "inicio"
  | "agenda"
  | "servicios"
  | "barberos"
  | "horarios"
  | "perfil"
  | "marca"
  | "avisos"
  | "promociones"
  | "ajustes";

export type AdminNavKey = "barberias" | "auditoria";

export interface NavItem<Key extends string = string> {
  key: Key;
  label: string;
  href: string;
}

export interface MobileNav<Key extends string = string> {
  primary: NavItem<Key>[];
  more: NavItem<Key>[];
}

export type PanelNavGroupKey = "operacion" | "tu_negocio" | "cuenta";

export interface NavGroup<Key extends string = string> {
  key: PanelNavGroupKey;
  label: string;
  items: NavItem<Key>[];
}

const PANEL_NAV: NavItem<PanelNavKey>[] = [
  { key: "inicio", label: "Inicio", href: "/panel" },
  { key: "agenda", label: "Agenda", href: "/panel/agenda" },
  { key: "servicios", label: "Servicios", href: "/panel/servicios" },
  { key: "barberos", label: "Barberos", href: "/panel/barberos" },
  { key: "horarios", label: "Horarios", href: "/panel/horarios" },
  { key: "perfil", label: "Perfil", href: "/panel/perfil" },
  { key: "marca", label: "Marca", href: "/panel/marca" },
  { key: "avisos", label: "Avisos", href: "/panel/avisos" },
  { key: "promociones", label: "Promociones", href: "/panel/promociones" },
  { key: "ajustes", label: "Ajustes", href: "/panel/ajustes" },
];

const PANEL_NAV_SOLO_DUENO: ReadonlySet<PanelNavKey> = new Set([
  "servicios",
  "barberos",
  "marca",
  "avisos",
  "promociones",
  "ajustes",
]);

const PANEL_MOBILE_DUENO: readonly PanelNavKey[] = [
  "inicio",
  "agenda",
  "servicios",
  "horarios",
];

const PANEL_MOBILE_BARBERO: readonly PanelNavKey[] = [
  "inicio",
  "agenda",
  "horarios",
];

const PANEL_GROUP_DEFS: readonly {
  key: PanelNavGroupKey;
  label: string;
  keys: readonly PanelNavKey[];
}[] = [
  {
    key: "operacion",
    label: "Operación",
    keys: ["agenda", "servicios", "barberos", "horarios"],
  },
  {
    key: "tu_negocio",
    label: "Tu negocio",
    keys: ["marca", "avisos", "promociones", "ajustes"],
  },
  {
    key: "cuenta",
    label: "Cuenta",
    keys: ["perfil"],
  },
];

const ADMIN_NAV: NavItem<AdminNavKey>[] = [
  { key: "barberias", label: "Barberías", href: "/admin" },
  { key: "auditoria", label: "Auditoría", href: "/admin/auditoria" },
];

/**
 * Secciones del panel visibles según el rol. Las secciones de gestión solo
 * aparecen para el dueño; la autorización real vive en el servidor.
 */
export function panelNavItems(esDueno: boolean): NavItem<PanelNavKey>[] {
  if (esDueno) {
    return [...PANEL_NAV];
  }

  return PANEL_NAV.filter((item) => !PANEL_NAV_SOLO_DUENO.has(item.key));
}

/**
 * Distribución de la barra inferior móvil: tres accesos principales y el resto
 * dentro de la hoja "Más".
 */
export function panelMobileNav(esDueno: boolean): MobileNav<PanelNavKey> {
  const items = panelNavItems(esDueno);
  const primaryKeys = esDueno ? PANEL_MOBILE_DUENO : PANEL_MOBILE_BARBERO;

  return {
    primary: items.filter((item) => primaryKeys.includes(item.key)),
    more: items.filter((item) => !primaryKeys.includes(item.key)),
  };
}

/**
 * Grupos del menú lateral (drawer móvil y sidebar de escritorio). Es la única
 * definición de secciones agrupadas; los ítems de gestión se filtran por rol
 * y los grupos vacíos se omiten.
 */
export function panelNavGroups(esDueno: boolean): NavGroup<PanelNavKey>[] {
  const items = panelNavItems(esDueno);

  return PANEL_GROUP_DEFS.map((def) => ({
    key: def.key,
    label: def.label,
    items: def.keys.flatMap((key) => {
      const item = items.find((candidate) => candidate.key === key);
      return item ? [item] : [];
    }),
  })).filter((group) => group.items.length > 0);
}

/** Enlace de Inicio, que vive fuera de los grupos como acceso principal. */
export function panelInicioItem(esDueno: boolean): NavItem<PanelNavKey> | null {
  return panelNavItems(esDueno).find((item) => item.key === "inicio") ?? null;
}

export function adminNavItems(): NavItem<AdminNavKey>[] {
  return [...ADMIN_NAV];
}

export function adminMobileNav(): MobileNav<AdminNavKey> {
  return { primary: adminNavItems(), more: [] };
}

/**
 * Marca activa una ruta. Las rutas raíz solo coinciden exactamente para no
 * encender "Barberías" cuando se está en "Auditoría".
 */
export function esRutaActiva(pathname: string, href: string): boolean {
  if (href === "/panel" || href === "/admin") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export type AgendaVista = "dia" | "semana";

export function hrefAgenda(
  fecha: string,
  vista: AgendaVista,
  barberoId?: string
): string {
  const params = new URLSearchParams({ fecha, vista });
  if (barberoId) {
    params.set("barbero", barberoId);
  }
  return `/panel/agenda?${params.toString()}`;
}
