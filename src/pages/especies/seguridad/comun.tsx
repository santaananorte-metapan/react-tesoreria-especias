// Piezas comunes de Usuarios y seguridad (mismo estilo que el panel de referencia).
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/utils";
import type { ReactNode } from "react";

// sin tildes ni mayúsculas, para buscar
export const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const btnVerde = "inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50";
export const btnGris = "rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50 dark:bg-gray-800 dark:text-gray-300";
export const btnAzulSuave = "rounded-md bg-blue-50 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-100 dark:bg-blue-500/10 dark:text-blue-400";
export const btnRojoSuave = "rounded-md bg-red-50 px-3 py-1.5 text-sm text-red-600 hover:bg-red-100 disabled:opacity-40 dark:bg-red-500/10 dark:text-red-400";
export const inputCls = "h-[42px] w-full rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-800 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
export const tablaCls = "overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-white/[0.03]";

export function Encabezado({ titulo, subtitulo, acciones }: { titulo: string; subtitulo?: string; acciones?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-white/90">{titulo}</h1>
        {subtitulo && <p className="text-sm text-gray-500 dark:text-gray-400">{subtitulo}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-3">{acciones}</div>}
    </div>
  );
}

export function Aviso({ aviso }: { aviso: { ok: boolean; texto: string } | null }) {
  if (!aviso) return null;
  return (
    <p className={cn("mb-4 rounded-lg p-3 text-sm", aviso.ok ? "bg-green-50 text-green-800 dark:bg-green-500/10 dark:text-green-300" : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300")}>
      {aviso.texto}
    </p>
  );
}

export function Modal({ abierto, alCerrar, titulo, descripcion, children }: {
  abierto: boolean; alCerrar: () => void; titulo: string; descripcion?: string; children: ReactNode;
}) {
  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && alCerrar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-gray-800 dark:text-white/90">{titulo}</DialogTitle>
          {descripcion && <DialogDescription>{descripcion}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

// Interruptor de encendido/apagado (parcial: el módulo tiene solo algunos permisos)
export function Interruptor({ encendido, parcial, deshabilitado, onCambiar, etiqueta }: {
  encendido: boolean; parcial?: boolean; deshabilitado?: boolean; onCambiar: () => void; etiqueta: string;
}) {
  return (
    <button type="button" role="switch" aria-checked={parcial ? "mixed" : encendido} aria-label={etiqueta}
      disabled={deshabilitado} onClick={onCambiar}
      className={cn("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        encendido ? "bg-green-500" : parcial ? "bg-amber-400" : "bg-gray-300 dark:bg-gray-700")}>
      <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
        encendido ? "translate-x-5" : parcial ? "translate-x-2.5" : "translate-x-0.5")} />
    </button>
  );
}
