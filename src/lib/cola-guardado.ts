import { api, ApiError, SinConexion } from "@/lib/api";
import type { Cuadre, Fila } from "@/lib/tipos";
import { del, get, set } from "idb-keyval";

// Cola de guardado automático de una hoja.
// - Cada fila se identifica por su uuid: reenviar el mismo cambio no duplica nada (idempotente).
// - Los envíos van de uno en uno y en orden: la validez de una fila puede depender de la anterior.
// - Los cambios pendientes se guardan en IndexedDB: sobreviven a cortes de red y a recargar la página.
// - Sin conexión se reintenta con espera creciente (2 s, 4 s, 8 s… hasta 30 s).

// datos de la fila que se envían; `version` es la última que confirmó el servidor (control de conflictos)
export type CambioFila = Record<string, unknown> & { version?: number | null };

interface Pendiente {
  uuid: string;
  accion: "guardar" | "eliminar";
  datos?: CambioFila;
}

export interface EventosCola<F = Fila> {
  guardada: (uuid: string, fila: F | null, cuadre: Cuadre | null) => void;
  rechazada: (uuid: string, mensaje: string, fila: F | null) => void;
  conflicto: (uuid: string, mensaje: string) => void;
  eliminada: (uuid: string, cuadre: Cuadre | null) => void;
  estado: (e: EstadoCola) => void;
}

export interface EstadoCola {
  pendientes: number;
  enviando: boolean;
  sinConexion: boolean;
  ultimoGuardado: Date | null;
}

export class ColaGuardado<F = Fila> {
  private cola: Pendiente[] = [];
  private enviando = false;
  private sinConexion = false;
  private ultimoGuardado: Date | null = null;
  private espera = 0;
  private temporizador: number | null = null;
  private detenida = false;
  private readonly claveIdb: string;
  private readonly eventos: EventosCola<F>;
  private readonly urlFila: (uuid: string) => string;

  // `clave` identifica la hoja (y su copia en IndexedDB); `urlFila` da la URL de la API de cada fila
  constructor(clave: string, eventos: EventosCola<F>, urlFila?: (uuid: string) => string) {
    this.eventos = eventos;
    this.claveIdb = `cola:${clave}`;
    this.urlFila = urlFila ?? ((uuid) => `${clave}/filas/${uuid}`);
  }

  // cambios que quedaron sin enviar en una sesión anterior
  async restaurar(): Promise<Pendiente[]> {
    const previos = ((await get(this.claveIdb)) as Pendiente[] | undefined) ?? [];
    this.cola = previos;
    this.notificar();
    if (previos.length) this.programar(0);
    return previos;
  }

  guardar(uuid: string, datos: CambioFila) {
    // solo importa el último estado de cada fila: se reemplaza el pendiente anterior
    this.cola = this.cola.filter((p) => p.uuid !== uuid || (p === this.cola[0] && this.enviando));
    this.cola.push({ uuid, accion: "guardar", datos });
    this.persistir();
    this.programar(400);
  }

  eliminar(uuid: string, version: number | null) {
    this.cola = this.cola.filter((p) => p.uuid !== uuid || (p === this.cola[0] && this.enviando));
    this.cola.push({ uuid, accion: "eliminar", datos: { version } as CambioFila });
    this.persistir();
    this.programar(0);
  }

  pendientes(): number {
    return this.cola.length;
  }

  detener() {
    this.detenida = true;
    if (this.temporizador) window.clearTimeout(this.temporizador);
  }

  // la versión que el servidor asignó a una fila: los cambios en cola la usan para detectar conflictos
  actualizarVersion(uuid: string, version: number | null) {
    for (const p of this.cola) if (p.uuid === uuid && p.datos && p.accion === "guardar") p.datos.version = version;
  }

  private programar(ms: number) {
    if (this.detenida) return;
    if (this.temporizador) window.clearTimeout(this.temporizador);
    this.temporizador = window.setTimeout(() => void this.procesar(), ms);
  }

  private async procesar() {
    if (this.enviando || this.detenida || !this.cola.length) return;
    this.enviando = true;
    this.notificar();
    const p = this.cola[0];

    try {
      if (p.accion === "guardar") {
        const r = await api<{ fila: F | null; cuadre?: Cuadre | null }>(this.urlFila(p.uuid), {
          method: "PUT",
          body: p.datos,
        });
        this.quitar(p);
        // el servidor ya guardó: un fallo al refrescar la pantalla no debe tomarse como rechazo
        try {
          this.eventos.guardada(p.uuid, r.fila, r.cuadre ?? null);
        } catch (err) {
          console.error(err);
        }
      } else {
        const v = p.datos?.version;
        const r = await api<{ cuadre?: Cuadre | null } | undefined>(
          `${this.urlFila(p.uuid)}${v != null ? `?version=${v}` : ""}`,
          { method: "DELETE" },
        );
        this.quitar(p);
        try {
          this.eventos.eliminada(p.uuid, r?.cuadre ?? null);
        } catch (err) {
          console.error(err);
        }
      }
      this.sinConexion = false;
      this.espera = 0;
      this.ultimoGuardado = new Date();
    } catch (e) {
      if (e instanceof SinConexion || (e instanceof ApiError && e.status >= 500)) {
        // se conserva en la cola y se reintenta
        this.sinConexion = e instanceof SinConexion;
        this.espera = Math.min(this.espera ? this.espera * 2 : 2000, 30000);
        this.enviando = false;
        this.notificar();
        this.programar(this.espera);
        return;
      }
      this.quitar(p);
      if (e instanceof ApiError && e.status === 409) {
        this.eventos.conflicto(p.uuid, e.message);
      } else if (e instanceof ApiError) {
        this.eventos.rechazada(p.uuid, e.message, (e.data?.fila as F) ?? null);
      } else {
        this.eventos.rechazada(p.uuid, (e as Error).message, null);
      }
    }

    this.enviando = false;
    this.notificar();
    if (this.cola.length) this.programar(0);
  }

  private quitar(p: Pendiente) {
    this.cola = this.cola.filter((x) => x !== p);
    this.persistir();
  }

  private persistir() {
    const copia = this.cola.map((p) => ({ ...p, datos: p.datos ? { ...p.datos } : undefined }));
    void (copia.length ? set(this.claveIdb, copia) : del(this.claveIdb));
    this.notificar();
  }

  private notificar() {
    this.eventos.estado({
      pendientes: this.cola.length,
      enviando: this.enviando,
      sinConexion: this.sinConexion,
      ultimoGuardado: this.ultimoGuardado,
    });
  }
}
