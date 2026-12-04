import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { api, ApiError } from "@/lib/api";
import { dinero, num } from "@/lib/correlativos";
import { cn } from "@/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CellComponent, ColumnDefinition } from "tabulator-tables";
import { Ayuda, type TextoAyuda } from "../comun/ayuda";
import { Modal } from "../seguridad/comun";
import GrillaEditable, { type FilaBase, type GrillaApi } from "../comun/grilla-editable";
import { columnaLista, columnasRango, selectCls, tarjetaCls, useCatalogos } from "../comun/utiles";

interface FilaCompra extends FilaBase {
  especie_id: number | null;
  denominacion_id: number | null;
  serie: string | null;
  del: number | null;
  al: number | null;
}

interface Compra {
  id: number; numero_factura: string; fecha: string; destino: string; cantidad: number; valor: number;
  especies: string[]; anulada: boolean; motivo_anulacion: string | null; observaciones: string | null;
  filas?: { especie: string; valor: number; serie: string | null; del: number; al: number; cantidad: number }[];
}

const AYUDA: TextoAyuda = {
  titulo: "Compras al Ministerio de Hacienda",
  intro: "Aquí entran las especies al sistema: cada compra (o el saldo inicial) ingresa los correlativos a una bodega. Desde esa bodega se entregan después a las cajas.",
  puntos: [
    ["N° de factura", "Número de la factura del M.H. No se puede repetir. Para cargar lo que ya hay en bodega al empezar a usar el sistema, use por ejemplo «SALDO-INICIAL»."],
    ["Fecha", "Día en que ingresaron las especies. No puede ser posterior a hoy ni caer en un mes ya cerrado del distrito."],
    ["Ingresa a", "Bodega que recibe las especies: la del distrito (p. ej. Bodega Metapán) o la bodega general, si se usa."],
    ["Observaciones", "Nota libre que queda guardada con la compra (opcional)."],
    ["Especie", "Doble clic o escriba para elegirla de la lista. Solo salen las especies activas."],
    ["Valor", "Precio impreso de la especie. Si tiene un solo valor se pone solo; si tiene varios, elíjalo de la lista."],
    ["Serie", "Letra o serie impresa en el documento (p. ej. C). Déjela vacía si no tiene."],
    ["Del / Al", "Primer y último número del rango que entra. Al debe ser mayor o igual que Del. Un mismo número no puede entrar dos veces en la misma especie y serie, ni en esta compra ni en otra."],
    ["Cantidad", "Se calcula sola: cuántos documentos hay en el rango (Al − Del + 1)."],
    ["Valor total", "Se calcula solo: Cantidad × Valor. Abajo de la tabla sale el total de documentos y de dinero de toda la compra."],
    ["Pegar desde Excel", "Puede copiar Serie, Del y Al de la factura en Excel y pegarlos con Ctrl+V; la Especie se elige de la lista."],
    ["Registrar compra", "Guarda la compra completa. Se activa cuando hay factura, bodega y al menos una fila con números."],
    ["Compras registradas", "Lista de compras del año. Haga clic en la factura para ver su detalle."],
    ["Anular compra", "Dentro del detalle. Solo se puede mientras ninguna especie de esa compra se haya entregado o movido; pide el motivo y queda en la bitácora."],
  ],
};

interface Bodega { id: number; nombre: string; tipo: string; distrito_id: number | null }

// Compras al M.H.: el administrador elige si ingresan a la bodega general o a la de un distrito.
export default function ComprasPage() {
  const catalogos = useCatalogos();
  const { hasPermission } = useAuth();
  const esAdmin = hasPermission("sistema.usar");
  const [anio, setAnio] = useState(() => new Date().getFullYear());
  const [compras, setCompras] = useState<Compra[] | null>(null);
  const [bodegas, setBodegas] = useState<Bodega[]>([]);
  const [abierta, setAbierta] = useState<Compra | null>(null);
  const [factura, setFactura] = useState("");
  const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [destino, setDestino] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [totales, setTotales] = useState({ cantidad: 0, valor: 0 });
  const grilla = useRef<GrillaApi<FilaCompra> | null>(null);
  const [claveGrilla, setClaveGrilla] = useState(0);
  // ventana para anular: la compra elegida, el motivo escrito y el error del servidor
  const [anulando, setAnulando] = useState<Compra | null>(null);
  const [motivo, setMotivo] = useState("");
  const [errorAnular, setErrorAnular] = useState<string | null>(null);

  const cargar = useCallback(() => void api<Compra[]>(`/compras?anio=${anio}`).then(setCompras), [anio]);
  useEffect(cargar, [cargar]);
  useEffect(() => {
    void api<Bodega[]>("/poseedores").then((p) => setBodegas(p.filter((x) => x.tipo === "bodega")));
  }, []);

  if (!catalogos) return <p className="p-6 text-gray-500">Cargando…</p>;
  const especies = catalogos.especies;
  const valorDe = (f: FilaCompra) => Number(especies.find((e) => e.id === f.especie_id)?.denominaciones.find((d) => d.id === f.denominacion_id)?.valor ?? 0);

  const recalcular = () => {
    const filas = grilla.current?.filas() ?? [];
    let cantidad = 0;
    let valor = 0;
    for (const f of filas) {
      if (f.del != null && f.al != null && f.al >= f.del) {
        cantidad += f.al - f.del + 1;
        valor += (f.al - f.del + 1) * valorDe(f);
      }
    }
    setTotales({ cantidad, valor });
  };

  const columnas: ColumnDefinition[] = [
    columnaLista("Especie", "especie_id", especies.map((e) => ({ id: e.id, nombre: e.nombre })), { minWidth: 220, widthGrow: 2 }),
    {
      title: "Valor", field: "denominacion_id", width: 100, editor: "list", hozAlign: "right",
      editorParams: (cell: CellComponent) => {
        const e = especies.find((x) => x.id === (cell.getRow().getData() as FilaCompra).especie_id);
        return { values: (e?.denominaciones ?? []).map((d) => ({ label: `$${Number(d.valor).toFixed(2)}`, value: String(d.id) })), listOnEmpty: true };
      },
      mutatorEdit: (v) => (v === "" || v == null ? null : Number(v)),
      formatter: (c) => {
        const v = valorDe(c.getRow().getData() as FilaCompra);
        return v ? `$${v.toFixed(2)}` : "";
      },
    },
    ...columnasRango(),
    {
      title: "Valor total", field: "total", width: 120, hozAlign: "right", editable: false,
      formatter: (c) => {
        const f = c.getRow().getData() as FilaCompra;
        return f.del != null && f.al != null && f.al >= f.del ? dinero((f.al - f.del + 1) * valorDe(f)) : "";
      },
    },
  ];

  const registrar = async () => {
    const filas = (grilla.current?.filas() ?? []).filter((f) => f.especie_id || f.del || f.al);
    setEnviando(true);
    setMensaje(null);
    try {
      const c = await api<Compra>("/compras", {
        method: "POST",
        body: {
          numero_factura: factura, fecha, poseedor_destino_id: Number(destino), observaciones: observaciones || null,
          filas: filas.map((f) => ({ especie_id: f.especie_id, denominacion_id: f.denominacion_id, serie: f.serie, del: f.del, al: f.al })),
        },
      });
      setMensaje({ ok: true, texto: `Compra ${c.numero_factura} registrada: ${num(c.cantidad)} documentos ingresaron a ${c.destino}.` });
      setFactura("");
      setObservaciones("");
      setClaveGrilla((k) => k + 1);
      setTotales({ cantidad: 0, valor: 0 });
      cargar();
    } catch (e) {
      setMensaje({ ok: false, texto: e instanceof ApiError ? e.message : "Sin conexión con el servidor." });
    } finally {
      setEnviando(false);
    }
  };

  const pedirAnular = (c: Compra) => {
    setMotivo("");
    setErrorAnular(null);
    setAnulando(c);
  };
  const anular = async () => {
    if (!anulando || motivo.trim().length < 5) return;
    setEnviando(true);
    setErrorAnular(null);
    try {
      await api(`/compras/${anulando.id}?motivo=${encodeURIComponent(motivo.trim())}`, { method: "DELETE" });
      setMensaje({ ok: true, texto: `Compra ${anulando.numero_factura} anulada.` });
      setAnulando(null);
      setAbierta(null);
      cargar();
    } catch (e) {
      setErrorAnular(e instanceof ApiError ? Object.values(e.errores)[0]?.[0] ?? e.message : "No se pudo anular.");
    } finally {
      setEnviando(false);
    }
  };

  const campo = "h-10 rounded-[10px] border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

  return (
    <div className="space-y-5">
      <PageMeta title="Compras al M.H. · Control de Especies" description="Registro de compras de especies al Ministerio de Hacienda" />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-semibold text-gray-800 dark:text-white/90">Compras al Ministerio de Hacienda</h1>
        <Ayuda ayuda={AYUDA} />
      </div>

      {esAdmin && (
        <div className={cn(tarjetaCls, "space-y-3")}>
          <h2 className="font-semibold text-gray-800 dark:text-white/90">Nueva compra</h2>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-gray-500">N° de factura<input className={`${campo} block w-36`} value={factura} onChange={(e) => setFactura(e.target.value)} /></label>
            <label className="text-xs text-gray-500">Fecha<input type="date" className={`${campo} block`} value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
            <label className="text-xs text-gray-500">
              Ingresa a
              <select className={`${selectCls} block`} value={destino} onChange={(e) => setDestino(e.target.value)}>
                <option value="">Elija la bodega…</option>
                {bodegas.map((b) => <option key={b.id} value={b.id}>{b.nombre}</option>)}
              </select>
            </label>
            <label className="min-w-60 flex-1 text-xs text-gray-500">Observaciones<input className={`${campo} block w-full`} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} /></label>
          </div>
          <div className="h-64">
            <GrillaEditable<FilaCompra>
              key={claveGrilla}
              local
              columnas={columnas}
              filas={[]}
              puedeEditar
              apiRef={grilla}
              filaNueva={() => ({ especie_id: null, denominacion_id: null, serie: null, del: null, al: null })}
              completar={(f, c) => {
                if (c === "especie_id") {
                  const dens = especies.find((e) => e.id === f.especie_id)?.denominaciones ?? [];
                  return { denominacion_id: dens.length === 1 ? dens[0].id : null };
                }
                return null;
              }}
              onCambio={() => recalcular()}
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Button onClick={() => void registrar()} disabled={enviando || !factura || !destino || !totales.cantidad}>
              {enviando ? "Registrando…" : "Registrar compra"}
            </Button>
            <span className="text-sm text-gray-600 dark:text-gray-400">{num(totales.cantidad)} documentos · {dinero(totales.valor)}</span>
            {mensaje && <span className={cn("text-sm", mensaje.ok ? "text-success-600" : "text-error-600")}>{mensaje.texto}</span>}
          </div>
          <p className="text-xs text-gray-400">Puede pegar las filas desde la factura en Excel (Especie se elige de la lista; Serie, Del y Al se pegan).</p>
        </div>
      )}

      <div className={tarjetaCls}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-gray-800 dark:text-white/90">Compras registradas</h2>
          <input type="number" className={`${campo} w-28`} value={anio} onChange={(e) => setAnio(Number(e.target.value))} />
        </div>
        <table className="w-full text-sm">
          <thead className="text-left text-gray-500">
            <tr><th className="py-1">Factura</th><th>Fecha</th><th>Ingresó a</th><th>Especies</th><th className="text-right">Documentos</th><th className="text-right">Valor</th><th /></tr>
          </thead>
          <tbody className="text-gray-700 dark:text-gray-300">
            {compras?.map((c) => (
              <tr key={c.id} className={cn("border-t border-gray-100 dark:border-gray-800", c.anulada && "text-gray-400 line-through")}>
                <td className="py-1">
                  <button className="text-brand-600 hover:underline" onClick={() => void api<Compra>(`/compras/${c.id}`).then(setAbierta)}>{c.numero_factura}</button>
                </td>
                <td>{c.fecha.split("-").reverse().join("/")}</td>
                <td>{c.destino}</td>
                <td className="max-w-80 truncate">{c.especies.join(", ")}</td>
                <td className="text-right tabular-nums">{num(c.cantidad)}</td>
                <td className="text-right tabular-nums">{dinero(c.valor)}</td>
                <td className="text-right">{c.anulada ? "Anulada" : ""}</td>
              </tr>
            ))}
            {compras?.length === 0 && <tr><td colSpan={7} className="py-3 text-gray-400">No hay compras en {anio}.</td></tr>}
          </tbody>
        </table>
      </div>

      {abierta && (
        <div className={tarjetaCls}>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold text-gray-800 dark:text-white/90">
              Factura {abierta.numero_factura} · {abierta.fecha.split("-").reverse().join("/")} · {abierta.destino}
            </h2>
            <div className="flex gap-2">
              {esAdmin && !abierta.anulada && <Button size="sm" variant="outline" onClick={() => pedirAnular(abierta)}>Anular compra</Button>}
              <Button size="sm" variant="ghost" onClick={() => setAbierta(null)}>Cerrar</Button>
            </div>
          </div>
          {abierta.anulada && <p className="mb-2 text-sm text-error-600">Anulada: {abierta.motivo_anulacion}</p>}
          <table className="w-full text-sm">
            <thead className="text-left text-gray-500"><tr><th>Especie</th><th>Valor</th><th>Serie</th><th className="text-right">Del</th><th className="text-right">Al</th><th className="text-right">Cantidad</th></tr></thead>
            <tbody className="text-gray-700 tabular-nums dark:text-gray-300">
              {abierta.filas?.map((f, i) => (
                <tr key={i} className="border-t border-gray-100 dark:border-gray-800">
                  <td className="py-1">{f.especie}</td><td>${f.valor.toFixed(2)}</td><td>{f.serie ?? "—"}</td>
                  <td className="text-right">{num(f.del)}</td><td className="text-right">{num(f.al)}</td><td className="text-right">{num(f.cantidad)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal abierto={!!anulando} alCerrar={() => setAnulando(null)} titulo={`Anular la compra ${anulando?.numero_factura ?? ""}`}
        descripcion="Sus especies salen de la bodega como si nunca hubieran entrado. Solo se puede mientras ninguna se haya entregado o movido. Queda en la bitácora con el motivo.">
        {anulando && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void anular(); }}>
            <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700 dark:bg-white/5 dark:text-gray-300">
              {anulando.fecha.split("-").reverse().join("/")} · {anulando.destino} · {num(anulando.cantidad)} documentos · {dinero(anulando.valor)}
            </div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Motivo de la anulación
              <textarea autoFocus rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)}
                placeholder="Por ejemplo: se registró con la fecha equivocada"
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-normal focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white/90" />
            </label>
            {errorAnular && <p className="text-sm text-error-600">{errorAnular}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAnulando(null)}>Cancelar</Button>
              <Button type="submit" disabled={enviando || motivo.trim().length < 5} className="bg-error-600 hover:bg-error-700">
                {enviando ? "Anulando…" : "Anular compra"}
              </Button>
            </div>
            <p className="text-xs text-gray-400">Escriba al menos 5 letras.</p>
          </form>
        )}
      </Modal>
    </div>
  );
}
