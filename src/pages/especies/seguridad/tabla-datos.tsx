// Tabla de las pantallas de seguridad con el estilo del panel de referencia: columnas separadas por líneas,
// encabezado pequeño, filas alternadas, orden al tocar un encabezado y paginación al pie.
import { cn } from "@/utils";
import { useState, type ReactNode } from "react";

export interface Columna<T> {
  titulo: string;
  celda: (fila: T) => ReactNode;
  // valor para ordenar al tocar el encabezado (sin él, la columna no ordena)
  orden?: (fila: T) => string | number;
  ancho?: string;
  centro?: boolean;
}

const TAMANOS = [10, 15, 20, 25, 30];

export default function TablaDatos<T>({ columnas, filas, clave, vacio = "No hay registros para mostrar", atenuada }: {
  columnas: Columna<T>[];
  filas: T[];
  clave: (fila: T) => string | number;
  vacio?: string;
  atenuada?: (fila: T) => boolean;
}) {
  const [porPagina, setPorPagina] = useState(10);
  const [pagina, setPagina] = useState(0);
  const [orden, setOrden] = useState<{ col: number; asc: boolean } | null>(null);

  const ordenadas = orden && columnas[orden.col]?.orden
    ? [...filas].sort((a, b) => {
        const f = columnas[orden.col].orden as (fila: T) => string | number;
        const x = f(a), y = f(b);
        const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "es", { numeric: true });
        return orden.asc ? r : -r;
      })
    : filas;

  const paginas = Math.max(1, Math.ceil(ordenadas.length / porPagina));
  const actual = Math.min(pagina, paginas - 1);
  const visibles = ordenadas.slice(actual * porPagina, actual * porPagina + porPagina);
  const desde = ordenadas.length === 0 ? 0 : actual * porPagina + 1;
  const hasta = Math.min(ordenadas.length, (actual + 1) * porPagina);

  const ordenar = (i: number) => {
    if (!columnas[i].orden) return;
    setOrden((o) => (o?.col === i ? { col: i, asc: !o.asc } : { col: i, asc: true }));
    setPagina(0);
  };

  const flecha = "flex size-8 items-center justify-center rounded text-gray-500 hover:bg-gray-100 disabled:text-gray-300 disabled:hover:bg-transparent";

  return (
    <div className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] text-gray-700">
          <thead>
            <tr className="border-b border-gray-200">
              {columnas.map((c, i) => (
                <th key={c.titulo} style={c.ancho ? { width: c.ancho } : undefined}
                  className={cn("border-e border-gray-200 px-3.5 py-3.5 text-start text-xs font-medium text-gray-800 last:border-e-0",
                    c.centro && "text-center", c.orden && "cursor-pointer select-none hover:bg-gray-50")}
                  onClick={() => ordenar(i)} aria-sort={orden?.col === i ? (orden.asc ? "ascending" : "descending") : undefined}>
                  {c.titulo}
                  {orden?.col === i && <span className="ms-1 text-gray-400">{orden.asc ? "▲" : "▼"}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibles.map((f, i) => (
              <tr key={clave(f)} className={cn("border-b border-gray-100 hover:bg-gray-100/70", i % 2 === 1 && "bg-gray-50", atenuada?.(f) && "text-gray-400")}>
                {columnas.map((c) => (
                  <td key={c.titulo} className={cn("px-3.5 py-2.5 align-middle", c.centro && "text-center")}>{c.celda(f)}</td>
                ))}
              </tr>
            ))}
            {ordenadas.length === 0 && (
              <tr><td colSpan={columnas.length} className="py-6 text-center text-sm text-gray-500">{vacio}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* paginación */}
      <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-2 border-t border-gray-100 px-4 py-2.5 text-xs text-gray-500">
        <label className="flex items-center gap-2">
          Filas por página
          <select value={porPagina} onChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(0); }}
            className="h-8 rounded border border-gray-300 bg-white px-2 text-xs text-gray-700 focus:border-blue-400 focus:outline-none">
            {TAMANOS.map((n) => <option key={n} value={n}>{n}</option>)}
            <option value={100000}>Todos</option>
          </select>
        </label>
        <span>{desde}-{hasta} de {ordenadas.length}</span>
        <div className="flex items-center">
          <button type="button" className={flecha} disabled={actual === 0} onClick={() => setPagina(0)} aria-label="Primera página">|‹</button>
          <button type="button" className={flecha} disabled={actual === 0} onClick={() => setPagina(actual - 1)} aria-label="Página anterior">‹</button>
          <button type="button" className={flecha} disabled={actual >= paginas - 1} onClick={() => setPagina(actual + 1)} aria-label="Página siguiente">›</button>
          <button type="button" className={flecha} disabled={actual >= paginas - 1} onClick={() => setPagina(paginas - 1)} aria-label="Última página">›|</button>
        </div>
      </div>
    </div>
  );
}
