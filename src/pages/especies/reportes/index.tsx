import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { api, ApiError } from "@/lib/api";
import { descargar, obtenerArchivo } from "@/lib/archivos";
import { cn } from "@/utils";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { mesActual, selectCls, tarjetaCls, useCatalogos } from "../comun/utiles";
import { Ayuda } from "../comun/ayuda";
import { AYUDA_FIRMAS, AYUDA_REPORTES } from "../comun/textos-ayuda";
import Firmas from "./firmas";

interface Celda { v: string | number | null; span: number; tipo?: string }
interface Doc {
  codigo: string; version: string; vigencia: string; encabezado: string; titulo: string; lineas: string[];
  columnas: { titulo: string; tipo: string; ancho: number | null }[];
  filas: { estilo: string; celdas: Celda[] }[];
  pie: string | null; firmas: { nombre: string; cargo: string }[];
  formato_firmas?: { salto_pagina: boolean; espacio_mm: number };
}

const TIPOS = [
  { id: "libro", nombre: "Libro de Especies Municipales (TESO-008)", especie: true, distrito: true },
  { id: "existencias", nombre: "Libro de Existencias en bodega (TESO-010)", especie: true, distrito: true },
  { id: "realizadas", nombre: "Especies Realizadas (TESO-002)", especie: false, distrito: true },
  { id: "saldos", nombre: "Control de Saldos (TESO-004)", especie: false, distrito: true },
  { id: "global", nombre: "Consolidado para Contabilidad", especie: false, distrito: false },
];

// mismo formato que el PDF: 2 o 3 decimales en montos, enteros con separador de miles
function texto(v: Celda["v"], tipo: string): string {
  if (v === null || v === "") return "";
  const n = Number(v);
  switch (tipo) {
    case "entero": return n.toLocaleString("en-US");
    case "monto": {
      if (Math.abs(n) < 0.0005) return "-";
      const tres = Math.round(Math.abs(n) * 1000) % 10 !== 0;
      return n.toLocaleString("en-US", { minimumFractionDigits: tres ? 3 : 2, maximumFractionDigits: tres ? 3 : 2 });
    }
    case "precio": return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    case "fecha": return String(v).split("-").reverse().join("/");
    default: return String(v);
  }
}

// Reportes oficiales y, en su propia pestaña, quién firma cada uno
export default function ReportesPage() {
  const [params, setParams] = useSearchParams();
  const pestana = params.get("p") === "firmas" ? "firmas" : "reportes";
  const elegir = (p: string) => {
    const q = new URLSearchParams(params);
    if (p === "reportes") q.delete("p"); else q.set("p", p);
    setParams(q, { replace: true });
  };
  return (
    <div className="space-y-4">
      <PageMeta title="Reportes oficiales · Control de Especies" description="Formularios oficiales de Tesorería en PDF y Excel" />
      <div className="flex items-center gap-1 border-b border-gray-200 dark:border-gray-800">
        {[{ id: "reportes", nombre: "Reportes" }, { id: "firmas", nombre: "Firmas" }].map((p) => (
          <button key={p.id} onClick={() => elegir(p.id)}
            className={cn("border-b-2 px-3 py-2 text-sm font-medium", pestana === p.id ? "border-brand-500 text-brand-600" : "border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300")}>
            {p.nombre}
          </button>
        ))}
        {pestana === "firmas" && <span className="ms-auto pb-1"><Ayuda ayuda={AYUDA_FIRMAS} /></span>}
      </div>
      {pestana === "reportes" ? <Documentos /> : <Firmas />}
    </div>
  );
}

function Documentos() {
  const catalogos = useCatalogos();
  const { usuario } = useAuth();
  const [params, setParams] = useSearchParams();
  const [mesDef] = useState(mesActual);
  const tipo = TIPOS.find((t) => t.id === params.get("t")) ?? TIPOS[0];
  const mes = params.get("m") ?? mesDef;
  const distritoId = Number(params.get("d")) || catalogos?.distritos[0]?.id || 0;
  const distrito = catalogos?.distritos.find((d) => d.id === distritoId);
  const especies = catalogos?.especies.filter((e) => distrito?.especies.includes(e.id)) ?? [];
  const especieId = Number(params.get("e")) || especies[0]?.id || 0;
  const [doc, setDoc] = useState<Doc | null>(null);
  const [pdf, setPdf] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const [anio, m] = mes.split("-").map(Number);
  const consulta = new URLSearchParams({ anio: String(anio), mes: String(m) });
  if (tipo.distrito) consulta.set("distrito_id", String(distritoId));
  if (tipo.especie) consulta.set("especie_id", String(especieId));
  const ruta = `/reportes/${tipo.id}?${consulta.toString()}`;

  useEffect(() => {
    if (!catalogos || (tipo.distrito && !distritoId)) return;
    let vivo = true;
    setCargando(true);
    setError(null);
    setPdf(null);
    api<Doc>(ruta)
      .then((d) => vivo && setDoc(d))
      .catch((e) => vivo && setError(e instanceof ApiError ? e.message : "Sin conexión con el servidor."))
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [ruta, catalogos, tipo.distrito, distritoId]);

  const cambiar = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    p.set(k, v);
    if (k === "d") p.delete("e");
    setParams(p, { replace: true });
  };

  const verPdf = async () => {
    try {
      const { url } = await obtenerArchivo(`${ruta}&formato=pdf`);
      setPdf(url);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo generar el PDF.");
    }
  };

  if (!catalogos) return <p className="p-6 text-gray-500">Cargando…</p>;
  const tiposVisibles = TIPOS.filter((t) => t.id !== "global" || usuario?.distritos === null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium text-gray-500">
          Reporte
          <select className={`${selectCls} block min-w-80 pe-10`} value={tipo.id} onChange={(e) => cambiar("t", e.target.value)}>
            {tiposVisibles.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </label>
        {tipo.distrito && (
          <label className="text-xs font-medium text-gray-500">
            Distrito
            <select className={`${selectCls} block min-w-40 pe-10`} value={distritoId} onChange={(e) => cambiar("d", e.target.value)}>
              {catalogos.distritos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </select>
          </label>
        )}
        {tipo.especie && (
          <label className="text-xs font-medium text-gray-500">
            Especie
            <select className={`${selectCls} block min-w-56 pe-10`} value={especieId} onChange={(e) => cambiar("e", e.target.value)}>
              {especies.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select>
          </label>
        )}
        <label className="text-xs font-medium text-gray-500">
          Mes
          <input type="month" className={`${selectCls} block`} value={mes} onChange={(e) => e.target.value && cambiar("m", e.target.value)} />
        </label>
        <div className="ms-auto flex items-center gap-2">
          <Ayuda ayuda={AYUDA_REPORTES} />
          <Button variant="outline" onClick={() => void verPdf()} disabled={!doc}>Ver PDF</Button>
          <Button variant="outline" onClick={() => void descargar(`${ruta}&formato=xlsx`).catch(() => setError("No se pudo generar el Excel."))} disabled={!doc}>
            Descargar Excel
          </Button>
        </div>
      </div>

      {error && <p className="text-error-600">{error}</p>}
      {cargando && <p className="text-sm text-gray-500">Generando…</p>}

      {pdf && (
        <div className={cn(tarjetaCls, "p-0")}>
          <div className="flex justify-between p-3">
            <span className="text-sm font-medium">Vista del PDF</span>
            <div className="flex gap-3 text-sm">
              <a className="text-brand-600 underline" href={pdf} target="_blank" rel="noreferrer">Abrir en otra pestaña</a>
              <button className="text-gray-500" onClick={() => setPdf(null)}>Cerrar</button>
            </div>
          </div>
          <iframe title="PDF del reporte" src={pdf} className="h-[75vh] w-full rounded-b-2xl" />
        </div>
      )}

      {doc && !pdf && <VistaDocumento doc={doc} />}
    </div>
  );
}

// el documento en pantalla, con la misma estructura del formulario impreso
function VistaDocumento({ doc }: { doc: Doc }) {
  return (
    <div className={cn(tarjetaCls, "overflow-x-auto")}>
      <table className="mb-3 w-full border-collapse text-xs">
        <tbody>
          <tr>
            <td rowSpan={3} className="w-1/4 border border-gray-400 p-2 text-center font-semibold">ALCALDÍA MUNICIPAL DE SANTA ANA NORTE</td>
            <td rowSpan={3} className="border border-gray-400 p-2 text-center text-sm font-bold">{doc.encabezado}</td>
            <td className="w-28 border border-gray-400 px-2 font-semibold">Código:</td><td className="w-32 border border-gray-400 px-2">{doc.codigo}</td>
          </tr>
          <tr><td className="border border-gray-400 px-2 font-semibold">Versión:</td><td className="border border-gray-400 px-2">{doc.version}</td></tr>
          <tr><td className="border border-gray-400 px-2 font-semibold">Fecha de vigencia:</td><td className="border border-gray-400 px-2">{doc.vigencia}</td></tr>
        </tbody>
      </table>
      {doc.lineas.map((l, i) => <p key={i} className="text-center text-sm font-bold text-gray-800 dark:text-white/90">{l}</p>)}
      <table className="mt-3 w-full border-collapse text-xs tabular-nums">
        <thead>
          <tr>{doc.columnas.map((c, i) => <th key={i} className="border border-gray-400 bg-gray-100 px-2 py-1 dark:bg-gray-800">{c.titulo}</th>)}</tr>
        </thead>
        <tbody>
          {doc.filas.map((f, i) => {
            let col = 0;
            return (
              <tr key={i} className={cn(
                f.estilo === "seccion" && "bg-gray-50 font-semibold dark:bg-white/5",
                f.estilo === "total" && "font-semibold",
                f.estilo === "subtitulo" && "italic text-error-600",
              )}>
                {f.celdas.map((c, j) => {
                  const tipo = c.span > 1 ? "texto" : (c.tipo ?? doc.columnas[col]?.tipo ?? "texto");
                  col += c.span;
                  const num = ["entero", "monto", "precio"].includes(tipo);
                  return (
                    <td key={j} colSpan={c.span} className={cn("border border-gray-200 px-2 py-0.5 dark:border-gray-700", num && "text-right", f.estilo === "total" && "border-t-gray-500")}>
                      {texto(c.v, tipo)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {doc.formato_firmas?.salto_pagina && (
        <div className="mt-6 border-t-2 border-dashed border-gray-300 pt-1 text-center text-[10px] uppercase tracking-wide text-gray-400 dark:border-gray-600">Salto de página</div>
      )}
      {doc.pie && <p className="mt-4 text-xs font-semibold">{doc.pie}</p>}
      <div className="flex justify-around text-center text-xs font-semibold" style={{ marginTop: `${doc.formato_firmas?.espacio_mm ?? 15}mm` }}>
        {doc.firmas.map((f, i) => (
          <div key={i} className="w-64 border-t border-gray-500 pt-1">{f.nombre}<br />{f.cargo}</div>
        ))}
      </div>
    </div>
  );
}
