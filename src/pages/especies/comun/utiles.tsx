import { api } from "@/lib/api";
import { num } from "@/lib/correlativos";
import type { Catalogos } from "@/lib/tipos";
import { useEffect, useState } from "react";
import type { ColumnDefinition } from "tabulator-tables";

export const selectCls =
  "h-10 rounded-[10px] border border-gray-300 bg-white px-3 text-sm text-gray-800 shadow-theme-xs outline-none focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export const tarjetaCls = "rounded-2xl border border-gray-200 bg-white p-4 text-sm dark:border-gray-800 dark:bg-white/[0.03]";

export function useCatalogos() {
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null);
  useEffect(() => {
    void api<Catalogos>("/catalogos").then(setCatalogos);
  }, []);
  return catalogos;
}

export type AvisoTexto = { ok: boolean; texto: string } | null;

// aviso de resultado: el de éxito se borra solo a los 3 segundos (el siguiente guardado vuelve a mostrarse); los errores quedan
export function useAviso() {
  const [aviso, setAviso] = useState<AvisoTexto>(null);
  useEffect(() => {
    if (!aviso?.ok) return;
    const t = setTimeout(() => setAviso(null), 3000);
    return () => clearTimeout(t);
  }, [aviso]);
  return [aviso, setAviso] as const;
}

export function mesActual(): string {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
}

export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// columna con lista desplegable de opciones {id, nombre}; guarda el id numérico
export function columnaLista(titulo: string, campo: string, opciones: { id: number; nombre: string }[], extra: Partial<ColumnDefinition> = {}): ColumnDefinition {
  const nombre = new Map(opciones.map((o) => [o.id, o.nombre]));
  return {
    title: titulo, field: campo, editor: "list",
    editorParams: { values: opciones.map((o) => ({ label: o.nombre, value: String(o.id) })), autocomplete: true, listOnEmpty: true, allowEmpty: true },
    mutatorEdit: (v) => (v === "" || v == null ? null : Number(v)),
    formatter: (c) => nombre.get(c.getValue() as number) ?? "",
    ...extra,
  };
}

export const entero = (v: unknown) => (v === "" || v == null || Number.isNaN(Number(v)) ? null : Math.trunc(Number(v)));

export const columnasRango = (editable = true): ColumnDefinition[] => [
  {
    title: "Serie", field: "serie", width: 74, hozAlign: "center", editor: editable ? "input" : undefined,
    mutatorEdit: (v) => (v == null || String(v).trim() === "" ? null : String(v).trim().toUpperCase()),
  },
  { title: "Del", field: "del", width: 116, hozAlign: "right", editor: editable ? "number" : undefined, mutatorEdit: entero, formatter: (c) => num(c.getValue()) },
  { title: "Al", field: "al", width: 116, hozAlign: "right", editor: editable ? "number" : undefined, mutatorEdit: entero, formatter: (c) => num(c.getValue()) },
  {
    title: "Cantidad", field: "cantidad", width: 96, hozAlign: "right", editable: false,
    formatter: (c) => {
      const d = c.getRow().getData() as { del: number | null; al: number | null };
      return d.del != null && d.al != null && d.al >= d.del ? num(d.al - d.del + 1) : "";
    },
  },
];

export const columnaFecha: ColumnDefinition = {
  title: "Fecha", field: "fecha", width: 120, editor: "date",
  formatter: (c) => ((c.getValue() as string | null) ?? "").split("-").reverse().join("/"),
};

export interface ExistenciaEspecie {
  especie_id: number;
  especie: string;
  cantidad: number;
  rangos: { serie: string | null; valor: number; del: number; al: number; cantidad: number }[];
}

// existencias a hoy de una bodega o receptor
export function PanelExistencias({ titulo, especies }: { titulo: string; especies: ExistenciaEspecie[] | null }) {
  return (
    <div className={tarjetaCls}>
      <h3 className="mb-2 font-semibold text-gray-800 dark:text-white/90">{titulo}</h3>
      {!especies && <p className="text-xs text-gray-400">Cargando…</p>}
      {especies?.length === 0 && <p className="text-xs text-gray-400">Sin existencias.</p>}
      <div className="max-h-[60vh] space-y-3 overflow-y-auto">
        {especies?.map((e) => (
          <div key={e.especie_id}>
            <div className="flex justify-between font-medium text-gray-700 dark:text-gray-300">
              <span>{e.especie}</span>
              <span className="tabular-nums">{num(e.cantidad)}</span>
            </div>
            {e.rangos.map((r, i) => (
              <div key={i} className="flex justify-between text-xs tabular-nums text-gray-500">
                <span>{r.serie ?? "—"} · ${r.valor.toFixed(2)}</span>
                <span>{num(r.del)}–{num(r.al)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// primer número disponible de una especie (para sugerir el Del de una entrega o un traslado)
export function primerDisponible(especies: ExistenciaEspecie[] | null, especieId: number | null, serie: string | null) {
  const e = especies?.find((x) => x.especie_id === especieId);
  if (!e) return null;
  return e.rangos.find((r) => !serie || r.serie === serie) ?? e.rangos[0] ?? null;
}
