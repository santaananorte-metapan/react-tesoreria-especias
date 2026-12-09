import { ArrowLeftRightIcon, BoxIcon, CartIcon, CheckCircleIcon, ClockIcon, DocIcon, FilePdfIcon, GearIcon, LockIcon, SearchIcon, TableIcon, UserIcon, UsersIcon } from "@/icons";
import type { NavItem } from "./types";

// Menú del Control de Especies, en el orden del trabajo: compra → entrega → cuadre del mes.
// Cada opción pide un permiso (basta con uno de la lista); las etiquetas están en src/messages/*.json (sidebar.items).
export const navItems: NavItem[] = [
  { icon: <TableIcon className="size-6" />, key: "hojaCuadre", path: "/hoja", permissions: ["sistema.usar"] },
  { icon: <BoxIcon className="size-6" />, key: "entregas", path: "/entregas", permissions: ["sistema.usar"] },
  { icon: <ArrowLeftRightIcon className="size-6" />, key: "traslados", path: "/traslados", permissions: ["sistema.usar"] },
  { icon: <CartIcon className="size-6" />, key: "compras", path: "/compras", permissions: ["sistema.usar"] },
  { icon: <FilePdfIcon className="size-6" />, key: "reportes", path: "/reportes", permissions: ["sistema.usar"] },
  { icon: <LockIcon className="size-6" />, key: "periodos", path: "/periodos", permissions: ["sistema.usar"] },
  { icon: <CheckCircleIcon className="size-6" />, key: "paralelo", path: "/paralelo", permissions: ["sistema.usar"] },
  { icon: <SearchIcon className="size-6" />, key: "buscarCorrelativo", path: "/buscar", permissions: ["sistema.usar"] },
];

export const othersItems: NavItem[] = [
  { icon: <UsersIcon className="size-6" />, key: "receptores", path: "/receptores", permissions: ["sistema.usar"] },
  { icon: <GearIcon className="size-6" />, key: "catalogos", path: "/catalogos", permissions: ["sistema.usar"] },
  { icon: <DocIcon className="size-6" />, key: "manual", path: "/manual" },
];

// Usuarios y seguridad: roles, permisos por módulo y usuarios
export const supportItems: NavItem[] = [
  { icon: <LockIcon className="size-6" />, key: "roles", path: "/admin/roles", permissions: ["seguridad.gestionar"] },
  { icon: <UserIcon className="size-6" />, key: "usuarios", path: "/admin/usuarios", permissions: ["seguridad.gestionar"] },
  { icon: <ClockIcon className="size-6" />, key: "bitacora", path: "/admin/bitacora", permissions: ["seguridad.gestionar"] },
];

// primera pantalla a la que puede entrar el usuario (inicio después de iniciar sesión);
// las opciones sin permiso (el manual) no cuentan como pantalla de inicio
export function primeraPantalla(tiene: (permisos: string[]) => boolean): string {
  return [...navItems, ...othersItems, ...supportItems].find((i) => i.path && i.permissions && tiene(i.permissions))?.path ?? "/sin-acceso";
}
