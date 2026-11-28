import type { Cuadre, TipoFila } from "@/lib/tipos";

export type Rango = [number, number];

// rangos que se pueden usar en el mes para una serie (saldo anterior + ingresos)
export function usablesDeSerie(cuadre: Cuadre | null, serie: string | null): Rango[] {
  if (!cuadre) return [];
  const s = cuadre.usables.find((u) => (u.serie ?? "") === (serie ?? ""));
  return s ? s.rangos : [];
}

// Siguiente correlativo después de `al`, como la fórmula =anterior+1 del Excel. Si al+1 ya no está
// en los rangos de la serie (se acabó el lote), salta al inicio del siguiente rango y lo marca.
export function siguiente(al: number, rangos: Rango[]): { del: number; salto: boolean } | null {
  const n = al + 1;
  if (!rangos.length) return { del: n, salto: false };
  if (rangos.some(([i, f]) => n >= i && n <= f)) return { del: n, salto: false };
  const proximo = rangos.filter(([i]) => i > al).sort((a, b) => a[0] - b[0])[0];
  return proximo ? { del: proximo[0], salto: true } : null;
}

// "162336, 162348-162350\n162391" → rangos ordenados y fusionados
export function leerNumeros(texto: string): Rango[] {
  const rangos: Rango[] = [];
  for (const parte of texto.split(/[\s,;]+/).filter(Boolean)) {
    const m = parte.replace(/\./g, "").match(/^(\d+)(?:[-–](\d+))?$/);
    if (!m) throw new Error(`No se entiende "${parte}"`);
    const i = Number(m[1]);
    const f = m[2] ? Number(m[2]) : i;
    rangos.push(i <= f ? [i, f] : [f, i]);
  }
  rangos.sort((a, b) => a[0] - b[0]);
  const res: Rango[] = [];
  for (const r of rangos) {
    const u = res[res.length - 1];
    if (u && r[0] <= u[1] + 1) u[1] = Math.max(u[1], r[1]);
    else res.push([r[0], r[1]]);
  }
  return res;
}

// Modo "solo nulas": del primer al último correlativo usado, todo es realizado salvo las nulas.
export function filasDesdeNulas(desde: number, hasta: number, nulas: Rango[]): { tipo: TipoFila; del: number; al: number }[] {
  if (hasta < desde) throw new Error("El último correlativo debe ser mayor o igual que el primero.");
  const fuera = nulas.find(([i, f]) => i < desde || f > hasta);
  if (fuera) throw new Error(`La nula ${fuera[0]}${fuera[1] !== fuera[0] ? `–${fuera[1]}` : ""} está fuera del rango usado.`);
  const filas: { tipo: TipoFila; del: number; al: number }[] = [];
  let cursor = desde;
  for (const [i, f] of nulas) {
    if (i > cursor) filas.push({ tipo: "realizacion", del: cursor, al: i - 1 });
    filas.push({ tipo: "nula", del: i, al: f });
    cursor = f + 1;
  }
  if (cursor <= hasta) filas.push({ tipo: "realizacion", del: cursor, al: hasta });
  return filas;
}

export const num = (n: number | null | undefined) => (n == null ? "" : n.toLocaleString("es-SV"));

export const dinero = (n: number | null | undefined) =>
  n == null || n === 0
    ? "—"
    : "$ " +
      n.toLocaleString("es-SV", {
        minimumFractionDigits: 2,
        maximumFractionDigits: Math.round(n * 1000) % 10 ? 3 : 2,
      });
