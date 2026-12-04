import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { ColaGuardado, type EstadoCola } from "@/lib/cola-guardado";
import { dinero, filasDesdeNulas, leerNumeros, num } from "@/lib/correlativos";
import type { Catalogos, Cuadre, Fila, Hoja } from "@/lib/tipos";
import { cn } from "@/utils";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import HojaGrid, { type GridApi } from "./hoja-grid";
import { Ayuda } from "../comun/ayuda";
import { AYUDA_CUADRE_MES, AYUDA_CUADRE_RAPIDO, AYUDA_HOJA } from "../comun/textos-ayuda";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const selectCls =
  "h-10 rounded-[10px] border border-gray-300 bg-white px-3 text-sm text-gray-800 shadow-theme-xs outline-none focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export default function HojaCuadrePage() {
  const [params, setParams] = useSearchParams();
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Catalogos>("/catalogos").then(setCatalogos).catch((e) => setError((e as Error).message));
  }, []);

  const distritoId = Number(params.get("d")) || catalogos?.distritos[0]?.id || 0;
  const distrito = catalogos?.distritos.find((d) => d.id === distritoId);
  const [mesActual] = useState(() => {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  });
  const mesTexto = params.get("m") ?? mesActual;
  const [anio, mes] = mesTexto.split("-").map(Number);
  const especiesDistrito = useMemo(
    () => (catalogos && distrito ? catalogos.especies.filter((e) => distrito.especies.includes(e.id)) : []),
    [catalogos, distrito],
  );
  const especieId = Number(params.get("e")) || especiesDistrito[0]?.id || 0;

  const cambiar = (clave: string, valor: string) => {
    const p = new URLSearchParams(params);
    p.set(clave, valor);
    if (clave === "d") p.delete("e");
    setParams(p, { replace: true });
  };

  if (error) return <p className="text-error-500">{error}</p>;
  if (!catalogos) return <p className="p-6 text-gray-500">Cargando catálogos…</p>;

  return (
    <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-3">
      <PageMeta title="Hoja de cuadre · Control de Especies" description="Cuadre mensual de especies municipales" />

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Distrito</label>
          <select className={selectCls} value={distritoId} onChange={(e) => cambiar("d", e.target.value)}>
            {catalogos.distritos.map((d) => (
              <option key={d.id} value={d.id}>{d.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Mes</label>
          <input type="month" className={selectCls} value={mesTexto} onChange={(e) => e.target.value && cambiar("m", e.target.value)} />
        </div>
        <h1 className="ms-auto text-lg font-semibold text-gray-800 dark:text-white/90">
          Hoja de cuadre · {MESES[mes - 1]} {anio}
        </h1>
        <Ayuda ayuda={AYUDA_HOJA} />
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-gray-200 dark:border-gray-800">
        {especiesDistrito.map((e) => (
          <button
            key={e.id}
            onClick={() => cambiar("e", String(e.id))}
            className={cn(
              "whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium",
              e.id === especieId
                ? "border-brand-500 text-brand-600 dark:text-brand-400"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400",
            )}
          >
            {e.nombre}
          </button>
        ))}
      </div>

      {distritoId && especieId ? (
        <HojaMes key={`${distritoId}-${anio}-${mes}-${especieId}`} ruta={`/hojas/${distritoId}/${anio}/${mes}/${especieId}`} />
      ) : (
        <p className="text-gray-500">Este distrito no tiene especies configuradas.</p>
      )}
    </div>
  );
}

function HojaMes({ ruta }: { ruta: string }) {
  const [hoja, setHoja] = useState<Hoja | null>(null);
  const [cuadre, setCuadre] = useState<Cuadre | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoCola>({ pendientes: 0, enviando: false, sinConexion: false, ultimoGuardado: null });
  const [aviso, setAviso] = useState<string | null>(null);
  const cuadreRef = useRef<Cuadre | null>(null);
  const gridRef = useRef<GridApi | null>(null);
  const colaRef = useRef<ColaGuardado | null>(null);

  const ponerCuadre = useCallback((c: Cuadre | null) => {
    if (!c) return;
    cuadreRef.current = c;
    setCuadre(c);
  }, []);

  useEffect(() => {
    let vivo = true;
    const cola = new ColaGuardado(ruta, {
      guardada: (uuid, fila, c) => {
        if (fila) gridRef.current?.actualizar(uuid, { ...fila, salto: false });
        ponerCuadre(c);
      },
      rechazada: (uuid, mensaje, fila) => {
        gridRef.current?.actualizar(uuid, { ...(fila ?? {}), estado: "error", error: mensaje });
        setAviso(mensaje);
      },
      conflicto: (uuid, mensaje) => {
        gridRef.current?.actualizar(uuid, { estado: "conflicto", error: mensaje });
        setAviso(mensaje + " Recargue la hoja para ver el valor actual.");
      },
      eliminada: (uuid, c) => {
        gridRef.current?.quitar(uuid);
        ponerCuadre(c);
      },
      estado: setEstado,
    });
    colaRef.current = cola;

    api<Hoja>(ruta)
      .then(async (h) => {
        // cambios que quedaron sin enviar en otra sesión: se muestran y se reenvían
        const previos = await cola.restaurar();
        for (const p of previos) {
          const f = h.filas.find((x) => x.uuid === p.uuid);
          if (p.accion === "guardar" && p.datos) {
            if (f) Object.assign(f, p.datos, { estado: "pendiente" });
            else h.filas.push({ ...(p.datos as unknown as Fila), uuid: p.uuid, estado: "pendiente", error: null, cantidad: null, monto_venta: null, monto_costo: null });
          }
        }
        if (!vivo) return;
        cuadreRef.current = h.cuadre;
        setCuadre(h.cuadre);
        setHoja(h);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : (e as Error).message));

    const antesDeSalir = (e: BeforeUnloadEvent) => {
      if (cola.pendientes()) e.preventDefault();
    };
    window.addEventListener("beforeunload", antesDeSalir);
    return () => {
      vivo = false;
      cola.detener();
      window.removeEventListener("beforeunload", antesDeSalir);
    };
  }, [ruta, ponerCuadre]);

  const alCambiar = useCallback((f: Fila) => {
    setAviso(null);
    colaRef.current?.guardar(f.uuid, {
      tipo: f.tipo, serie: f.serie, del: f.del, al: f.al, fecha: f.fecha, origen_id: f.origen_id,
      nota: f.nota, orden: f.orden, version: f.version,
    });
  }, []);

  const alEliminar = useCallback((f: Fila) => {
    colaRef.current?.eliminar(f.uuid, f.version);
  }, []);

  if (error) return <p className="text-error-500">{error}</p>;
  if (!hoja) return <p className="p-6 text-gray-500">Cargando hoja…</p>;

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <BarraEstado estado={estado} hoja={hoja} aviso={aviso} />
        <div className="min-h-0 flex-1">
          <HojaGrid hoja={hoja} cuadreRef={cuadreRef} apiRef={gridRef} onCambio={alCambiar} onEliminar={alEliminar} />
        </div>
        <p className="text-xs text-gray-400">
          Escriba el número <b>Al</b> de cada tramo y presione Enter: la fila siguiente se propone sola (como =anterior+1). Si hubo anuladas en el tramo, presione Tab y escríbalas en <b>Nulas</b>: el tramo se separa solo.
          Enter confirma una propuesta · Ctrl+C / Ctrl+V copia y pega bloques · Ctrl+Z deshace · Clic derecho o Ctrl+Supr elimina la fila.
        </p>
      </div>
      <aside className="w-80 shrink-0 space-y-4 overflow-y-auto">
        <PanelCuadre cuadre={cuadre} unidades={hoja.especie.unidades} />
        {hoja.puede_editar && <SoloNulas cuadre={cuadre} fecha={hoja.fecha_defecto} gridRef={gridRef} />}
      </aside>
    </div>
  );
}

function BarraEstado({ estado, hoja, aviso }: { estado: EstadoCola; hoja: Hoja; aviso: string | null }) {
  let texto = "Todo guardado";
  let color = "text-success-600";
  if (estado.sinConexion) {
    texto = `Sin conexión: ${estado.pendientes} cambio(s) pendiente(s), se reintentará`;
    color = "text-error-600";
  } else if (estado.pendientes || estado.enviando) {
    texto = `Guardando ${estado.pendientes}…`;
    color = "text-gray-500";
  } else if (estado.ultimoGuardado) {
    texto = `Guardado ${estado.ultimoGuardado.toLocaleTimeString("es-SV", { hour: "2-digit", minute: "2-digit" })}`;
  }
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span className={cn("font-medium", color)}>● {texto}</span>
      {hoja.periodo.estado === "cerrado" && <span className="rounded bg-gray-100 px-2 py-0.5 text-gray-600">Mes cerrado: solo lectura</span>}
      {!hoja.puede_editar && hoja.periodo.estado !== "cerrado" && (
        <span className="rounded bg-gray-100 px-2 py-0.5 text-gray-600">Solo lectura</span>
      )}
      {aviso && <span className="text-error-600">{aviso}</span>}
    </div>
  );
}

function PanelCuadre({ cuadre, unidades }: { cuadre: Cuadre | null; unidades: boolean }) {
  if (!cuadre) return null;
  const fila = (etiqueta: string, valor: number, signo = "") => (
    <div className="flex justify-between py-1">
      <span className="text-gray-500 dark:text-gray-400">{etiqueta}</span>
      <span className="font-medium tabular-nums text-gray-800 dark:text-white/90">{signo}{num(valor)}</span>
    </div>
  );
  const siguientes = new Map<string, number>();
  for (const r of cuadre.saldo_final.rangos) {
    const k = `${r.serie ?? "sin serie"}${unidades ? "" : ` · $${r.valor.toFixed(2)}`}`;
    if (!siguientes.has(k)) siguientes.set(k, r.del);
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 text-sm dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold text-gray-800 dark:text-white/90">Cuadre del mes <Ayuda ayuda={AYUDA_CUADRE_MES} compacto /></h3>
        <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium",
          cuadre.cuadra ? "bg-success-50 text-success-700" : "bg-error-50 text-error-700")}>
          {cuadre.cuadra ? "Cuadra" : "No cuadra"}
        </span>
      </div>
      {fila("Saldo anterior", cuadre.saldo_anterior.cantidad)}
      {fila("Ingresos (compras y traslados)", cuadre.ingresos, "+ ")}
      {fila("Realizadas", cuadre.realizadas, "− ")}
      {fila("Nulas", cuadre.nulas, "− ")}
      {cuadre.salidas > 0 && fila("Traslados enviados", cuadre.salidas, "− ")}
      <div className="mt-1 border-t border-gray-200 pt-1 dark:border-gray-700">{fila("Saldo a nueva cuenta", cuadre.saldo_final.cantidad, "= ")}</div>
      <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-800"><div className="text-gray-500">Venta</div><div className="font-semibold">{dinero(cuadre.venta)}</div></div>
        <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-800"><div className="text-gray-500">Descargo</div><div className="font-semibold">{dinero(cuadre.descargo)}</div></div>
      </div>

      <h4 className="mt-4 mb-1 font-medium text-gray-700 dark:text-gray-300">Siguiente disponible</h4>
      {[...siguientes].map(([k, v]) => (
        <div key={k} className="flex justify-between text-xs"><span className="text-gray-500">{k}</span><span className="tabular-nums">{num(v)}</span></div>
      ))}

      <h4 className="mt-4 mb-1 font-medium text-gray-700 dark:text-gray-300">Saldo a nueva cuenta</h4>
      <div className="max-h-48 overflow-y-auto">
        {cuadre.saldo_final.rangos.map((r, i) => (
          <div key={i} className="flex justify-between text-xs tabular-nums">
            <span className="text-gray-500">{r.serie ?? "—"}{unidades ? "" : ` $${r.valor.toFixed(2)}`}</span>
            <span>{num(r.del)}–{num(r.al)}</span>
            <span className="text-gray-500">{num(r.cantidad)}</span>
          </div>
        ))}
        {!cuadre.saldo_final.rangos.length && <p className="text-xs text-gray-400">Sin existencias.</p>}
      </div>
    </div>
  );
}

// Modo "solo nulas": primer y último correlativo usados + lista de nulas → todas las filas del cuadre
function SoloNulas({ cuadre, fecha, gridRef }: { cuadre: Cuadre | null; fecha: string; gridRef: React.RefObject<GridApi | null> }) {
  const [abierto, setAbierto] = useState(false);
  const [serie, setSerie] = useState("");
  const [desde, setDesde] = useState("");

  // al abrir: continúa desde el siguiente correlativo disponible de la serie en uso
  const abrir = () => {
    if (!abierto && cuadre) {
      const s = cuadre.continuar?.serie ?? cuadre.saldo_final.rangos[0]?.serie ?? null;
      const r = cuadre.saldo_final.rangos.find((x) => x.serie === s) ?? cuadre.saldo_final.rangos[0];
      setSerie(r?.serie ?? "");
      setDesde(r ? String(r.del) : "");
    }
    setAbierto(!abierto);
  };
  const [hasta, setHasta] = useState("");
  const [nulas, setNulas] = useState("");
  const [mensaje, setMensaje] = useState<string | null>(null);

  const generar = () => {
    try {
      const filas = filasDesdeNulas(Number(desde), Number(hasta), leerNumeros(nulas));
      gridRef.current?.agregarAlFinal(
        filas.map((f) => ({ ...f, serie: serie.trim().toUpperCase() || null, fecha, origen_id: null, nota: null, estado: "pendiente" as const })),
      );
      setMensaje(`${filas.length} filas agregadas.`);
      setHasta("");
      setNulas("");
    } catch (e) {
      setMensaje((e as Error).message);
    }
  };

  const campo = "h-9 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900";
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 text-sm dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-center gap-2">
        <button className="flex flex-1 justify-between font-semibold text-gray-800 dark:text-white/90" onClick={abrir}>
          Cuadre rápido por nulas <span className="text-gray-400">{abierto ? "−" : "+"}</span>
        </button>
        <Ayuda ayuda={AYUDA_CUADRE_RAPIDO} compacto />
      </div>
      {abierto && (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-gray-500">Todo lo que está entre el primero y el último usado se registra como realizado, menos las nulas.</p>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs text-gray-500">Serie<input className={campo} value={serie} onChange={(e) => setSerie(e.target.value)} /></label>
            <label className="text-xs text-gray-500">Primero<input className={campo} inputMode="numeric" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
            <label className="text-xs text-gray-500">Último<input className={campo} inputMode="numeric" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
          </div>
          <label className="block text-xs text-gray-500">
            Nulas (sueltas o rangos: 162336, 162348-162350)
            <textarea className={cn(campo, "h-20 py-1")} value={nulas} onChange={(e) => setNulas(e.target.value)} />
          </label>
          <Button size="sm" onClick={generar} disabled={!desde || !hasta}>Generar filas</Button>
          {mensaje && <p className="text-xs text-gray-600 dark:text-gray-400">{mensaje}</p>}
        </div>
      )}
    </div>
  );
}
