// Tipos compartidos con la API de Control de Especies.

// usuario con sesión (tabla administradores): rol y permisos de spatie, distritos asignados (null = todos)
export interface Usuario {
  id: number;
  nombre: string;
  usuario: string;
  email: string | null;
  roles: string[];
  permissions: string[];
  distritos: number[] | null;
}

export interface Poseedor {
  id: number;
  tipo: "bodega" | "receptor";
  nombre: string;
  responsable?: string | null;
  cargo?: string | null;
}

export interface DistritoCat {
  id: number;
  codigo: string;
  nombre: string;
  poseedores: Poseedor[];
  especies: number[];
}

export interface EspecieCat {
  id: number;
  nombre: string;
  unidades: boolean;
  denominaciones: { id: number; valor: string; descripcion: string | null }[];
}

export interface Catalogos {
  distritos: DistritoCat[];
  especies: EspecieCat[];
}

export type TipoFila = "realizacion" | "nula";
export type EstadoFila = "guardada" | "borrador" | "error" | "guardando" | "pendiente" | "sugerida" | "conflicto";

export interface Fila {
  uuid: string;
  estado: EstadoFila;
  error: string | null;
  tipo: TipoFila;
  serie: string | null;
  del: number | null;
  al: number | null;
  cantidad: number | null;
  fecha: string | null;
  origen_id: number | null;
  origen?: string | null;
  denominacion?: number[];
  monto_venta: number | null;
  monto_costo: number | null;
  nota: string | null;
  orden: number | null;
  version: number | null;
  // solo en la interfaz: el siguiente correlativo saltó a otro rango (cambio de lote o serie)
  salto?: boolean;
  // solo en la interfaz: nulas escritas dentro de un tramo realizado (se separan en filas al confirmar)
  nulas?: string | null;
}

export interface RangoSaldo {
  serie: string | null;
  valor: number;
  del: number;
  al: number;
  cantidad: number;
}

export interface Cuadre {
  saldo_anterior: { cantidad: number; rangos: RangoSaldo[] };
  ingresos: number;
  realizadas: number;
  nulas: number;
  salidas: number;
  entregas_internas: number;
  venta: number;
  descargo: number;
  saldo_final: { cantidad: number; rangos: RangoSaldo[] };
  cuadra: boolean;
  continuar: { serie: string | null; del: number } | null;
  usables: { serie: string | null; rangos: [number, number][] }[];
}

export interface Hoja {
  distrito: { id: number; codigo: string; nombre: string };
  especie: { id: number; nombre: string; unidades: boolean };
  anio: number;
  mes: number;
  periodo: { estado: "abierto" | "cerrado" };
  fecha_defecto: string;
  puede_editar: boolean;
  poseedores: Poseedor[];
  filas: Fila[];
  cuadre: Cuadre;
}
