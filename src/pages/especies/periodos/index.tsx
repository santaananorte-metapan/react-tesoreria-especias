import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { api, ApiError } from "@/lib/api";
import { obtenerArchivo } from "@/lib/archivos";
import { cn } from "@/utils";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { MESES, selectCls, tarjetaCls, useCatalogos } from "../comun/utiles";
import { Ayuda } from "../comun/ayuda";
import { AYUDA_CIERRE } from "../comun/textos-ayuda";
import { Modal } from "../seguridad/comun";

interface Mes {
  mes: number;
  estado: "abierto" | "cerrado";
  movimientos: number;
  cerrado_en: string | null;
  cerrado_por: string | null;
  pendientes: { borradores: number; errores: number; anteriores_abiertos: string[] };
  emitidos: { id: number; tipo: string; huella: string; created_at: string }[];
}

interface ResultadoTodos {
  distrito_id: number;
  nombre: string;
  resultado: "cerrado" | "ya_cerrado" | "error";
  mensaje: string;
}

// Cierre mensual por distrito: congela el mes y guarda los controles entregados a Contabilidad.
export default function PeriodosPage() {
  const catalogos = useCatalogos();
  const { hasPermission } = useAuth();
  const esAdmin = hasPermission("sistema.usar");
  const [params, setParams] = useSearchParams();
  const distritoId = Number(params.get("d")) || catalogos?.distritos[0]?.id || 0;
  const [anioActual] = useState(() => new Date().getFullYear());
  const anio = Number(params.get("a")) || anioActual;
  const [meses, setMeses] = useState<Mes[] | null>(null);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [trabajando, setTrabajando] = useState<number | null>(null);
  const [motivos, setMotivos] = useState<Record<number, string>>({});
  // cierre del mismo mes en todos los distritos
  const [mesTodos, setMesTodos] = useState(() => {
    const hoy = new Date();
    return hoy.getMonth() === 0 ? 12 : hoy.getMonth(); // mes anterior al actual
  });
  const [confirmarTodos, setConfirmarTodos] = useState(false);
  const [cerrandoTodos, setCerrandoTodos] = useState(false);
  const [resultados, setResultados] = useState<ResultadoTodos[] | null>(null);
  const [errorTodos, setErrorTodos] = useState<string | null>(null);

  const cargar = useCallback(() => {
    if (distritoId) void api<Mes[]>(`/periodos/${distritoId}?anio=${anio}`).then(setMeses);
  }, [distritoId, anio]);
  useEffect(cargar, [cargar]);

  const cambiar = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    p.set(k, v);
    setParams(p, { replace: true });
  };

  // cierra en orden todos los meses abiertos con movimientos hasta el indicado
  const cerrar = async (m: Mes) => {
    setTrabajando(m.mes);
    setMensaje(null);
    try {
      for (const ym of m.pendientes.anteriores_abiertos) {
        const [a, mm] = ym.split("-").map(Number);
        await api(`/periodos/${distritoId}/${a}/${mm}/cerrar`, { method: "POST" });
      }
      setMeses(await api<Mes[]>(`/periodos/${distritoId}/${anio}/${m.mes}/cerrar`, { method: "POST" }));
      setMensaje({ ok: true, texto: `${MESES[m.mes - 1]} ${anio} cerrado. Se guardaron Especies Realizadas y Control de Saldos tal como quedaron.` });
    } catch (e) {
      setMensaje({ ok: false, texto: e instanceof ApiError ? e.message : "Sin conexión con el servidor." });
      cargar();
    } finally {
      setTrabajando(null);
    }
  };

  const cerrarTodos = async () => {
    setCerrandoTodos(true);
    setErrorTodos(null);
    try {
      setResultados(await api<ResultadoTodos[]>(`/periodos-todos/${anio}/${mesTodos}/cerrar`, { method: "POST" }));
      cargar();
    } catch (e) {
      setErrorTodos(e instanceof ApiError ? e.message : "Sin conexión con el servidor.");
    } finally {
      setCerrandoTodos(false);
    }
  };
  const cerrarModalTodos = () => {
    if (cerrandoTodos) return;
    setConfirmarTodos(false);
    setResultados(null);
    setErrorTodos(null);
  };

  const reabrir = async (m: Mes) => {
    setTrabajando(m.mes);
    setMensaje(null);
    try {
      setMeses(await api<Mes[]>(`/periodos/${distritoId}/${anio}/${m.mes}/reabrir`, { method: "POST", body: { motivo: motivos[m.mes] ?? "" } }));
      setMensaje({ ok: true, texto: `${MESES[m.mes - 1]} ${anio} reabierto; el motivo quedó en la bitácora.` });
    } catch (e) {
      setMensaje({ ok: false, texto: e instanceof ApiError ? e.message : "Sin conexión con el servidor." });
    } finally {
      setTrabajando(null);
    }
  };

  const abrirEmitido = async (id: number) => {
    const { url } = await obtenerArchivo(`/emitidos/${id}`);
    window.open(url, "_blank", "noopener");
  };

  if (!catalogos) return <p className="p-6 text-gray-500">Cargando…</p>;

  return (
    <div className="space-y-4">
      <PageMeta title="Cierre de mes · Control de Especies" description="Cierre y reapertura de meses por distrito" />
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium text-gray-500">
          Distrito
          <select className={`${selectCls} block`} value={distritoId} onChange={(e) => cambiar("d", e.target.value)}>
            {catalogos.distritos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium text-gray-500">
          Año
          <input type="number" className={`${selectCls} block w-28`} value={anio} onChange={(e) => cambiar("a", e.target.value)} />
        </label>
        <h1 className="ms-auto text-lg font-semibold text-gray-800 dark:text-white/90">Cierre de mes</h1>
        <Ayuda ayuda={AYUDA_CIERRE} />
      </div>
      {esAdmin && (
        <div className={cn(tarjetaCls, "flex flex-wrap items-center gap-3 py-3")}>
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Cerrar en todos los distritos:</span>
          <select className={cn(selectCls, "min-w-48 pe-10 capitalize")} value={mesTodos} onChange={(e) => setMesTodos(Number(e.target.value))}>
            {MESES.map((n, i) => <option key={i} value={i + 1} className="capitalize">{n} {anio}</option>)}
          </select>
          <Button size="xs" disabled={trabajando !== null} onClick={() => setConfirmarTodos(true)}>Cerrar en todos</Button>
          <span className="text-xs text-gray-400">Cierra el mes en cada distrito; el que tenga filas pendientes queda abierto y se avisa.</span>
        </div>
      )}
      {mensaje && <p className={cn("text-sm", mensaje.ok ? "text-success-600" : "text-error-600")}>{mensaje.texto}</p>}
      {!esAdmin && <p className="text-sm text-gray-500">Su rol no tiene permiso para cerrar o reabrir meses.</p>}

      <div className={cn(tarjetaCls, "overflow-x-auto p-0")}>
        <table className="w-full text-sm">
          <thead className="text-left text-gray-500">
            <tr className="border-b border-gray-100 dark:border-gray-800">
              <th className="p-3">Mes</th><th>Movimientos</th><th>Estado</th><th>Pendientes</th><th>Emitidos al cerrar</th><th className="pe-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {meses?.map((m) => {
              const bloqueos = m.pendientes.borradores + m.pendientes.errores;
              return (
                <tr key={m.mes} className="border-b border-gray-100 align-top dark:border-gray-800">
                  <td className="p-3 font-medium capitalize">
                    <Link className="hover:text-brand-600" to={`/hoja?d=${distritoId}&m=${anio}-${String(m.mes).padStart(2, "0")}`}>{MESES[m.mes - 1]}</Link>
                  </td>
                  <td className="py-3 tabular-nums">{m.movimientos || "—"}</td>
                  <td className="py-3">
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium",
                      m.estado === "cerrado" ? "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300" : "bg-success-50 text-success-700")}>
                      {m.estado === "cerrado" ? "Cerrado" : "Abierto"}
                    </span>
                    {m.cerrado_en && <div className="mt-1 text-xs text-gray-400">{new Date(m.cerrado_en).toLocaleDateString("es-SV")} · {m.cerrado_por}</div>}
                  </td>
                  <td className="py-3 text-xs">
                    {bloqueos > 0 && <div className="text-error-600">{m.pendientes.borradores} incompleta(s), {m.pendientes.errores} rechazada(s)</div>}
                    {m.estado === "abierto" && m.pendientes.anteriores_abiertos.length > 0 && (
                      <div className="text-gray-500">
                        {m.pendientes.anteriores_abiertos.length === 1
                          ? `Antes se cierra ${m.pendientes.anteriores_abiertos[0]}`
                          : `Antes se cierran ${m.pendientes.anteriores_abiertos.length} meses, desde ${m.pendientes.anteriores_abiertos[0]}`}
                      </div>
                    )}
                  </td>
                  <td className="py-3 text-xs">
                    {m.emitidos.map((e) => (
                      <button key={e.id} className="me-2 block text-brand-600 hover:underline" title={`Huella SHA-256: ${e.huella}`}
                        onClick={() => void abrirEmitido(e.id)}>
                        {e.tipo === "realizadas" ? "Realizadas" : "Saldos"} · {new Date(e.created_at).toLocaleDateString("es-SV")}
                      </button>
                    ))}
                  </td>
                  <td className="py-3 pe-3 text-right">
                    {esAdmin && m.estado === "abierto" && (
                      <Button size="xs" disabled={bloqueos > 0 || trabajando !== null} onClick={() => void cerrar(m)}>
                        {trabajando === m.mes ? "Cerrando…" : m.pendientes.anteriores_abiertos.length ? `Cerrar hasta ${MESES[m.mes - 1]}` : "Cerrar mes"}
                      </Button>
                    )}
                    {esAdmin && m.estado === "cerrado" && (
                      <div className="flex justify-end gap-2">
                        <input className="h-8 w-48 rounded-lg border border-gray-300 px-2 text-xs dark:border-gray-700 dark:bg-gray-900"
                          placeholder="Motivo de la reapertura" value={motivos[m.mes] ?? ""}
                          onChange={(e) => setMotivos({ ...motivos, [m.mes]: e.target.value })} />
                        <Button size="xs" variant="outline" disabled={(motivos[m.mes] ?? "").trim().length < 5 || trabajando !== null}
                          onClick={() => void reabrir(m)}>Reabrir</Button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Modal abierto={confirmarTodos} alCerrar={cerrarModalTodos}
        titulo={`Cerrar ${MESES[mesTodos - 1]} ${anio} en todos los distritos`}
        descripcion={resultados ? undefined : "Cada distrito queda congelado y se emiten sus controles de Realizadas y Saldos. Si un distrito tiene meses anteriores abiertos con movimientos, se cierran antes, en orden."}>
        {resultados ? (
          <div className="space-y-3">
            <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
              {resultados.map((r) => (
                <li key={r.distrito_id} className="flex items-start gap-3 py-2">
                  <span className={cn("mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                    r.resultado === "cerrado" ? "bg-success-50 text-success-700"
                      : r.resultado === "ya_cerrado" ? "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                        : "bg-error-50 text-error-700")}>
                    {r.resultado === "cerrado" ? "Cerrado" : r.resultado === "ya_cerrado" ? "Ya cerrado" : "No se cerró"}
                  </span>
                  <div>
                    <div className="font-medium text-gray-800 dark:text-white/90">{r.nombre}</div>
                    <div className={cn("text-xs", r.resultado === "error" ? "text-error-600" : "text-gray-500")}>{r.mensaje}</div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex justify-end"><Button size="sm" onClick={cerrarModalTodos}>Listo</Button></div>
          </div>
        ) : (
          <div className="space-y-3">
            {errorTodos && <p className="text-sm text-error-600">{errorTodos}</p>}
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" disabled={cerrandoTodos} onClick={cerrarModalTodos}>Cancelar</Button>
              <Button size="sm" disabled={cerrandoTodos} onClick={() => void cerrarTodos()}>
                {cerrandoTodos ? "Cerrando…" : "Sí, cerrar en todos"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
      <p className="text-xs text-gray-400">
        Un mes cerrado no admite cambios. Se cierra en orden y se reabre del último hacia atrás; cada cierre y reapertura queda en la bitácora.
      </p>
    </div>
  );
}
