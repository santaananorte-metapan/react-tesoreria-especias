import { api, ApiError } from "@/lib/api";
import { cn } from "@/utils";
import { useEffect, useState } from "react";
import { selectCls, tarjetaCls, useAviso } from "../comun/utiles";
import { btnAzulSuave, btnRojoSuave } from "../seguridad/comun";
import { Confirmar } from "../comun/confirmar";

interface Firmante { id: number; nombre: string; cargo: string; vigente_desde: string }
interface Cargo { id: number; nombre: string; actual: Firmante | null; historial: Firmante[]; usado_en: number }
interface Documento { tipo: string; codigo: string; nombre: string; cargos: (number | null)[]; salto_pagina: boolean; espacio_mm: number }
interface Datos { cargos: Cargo[]; documentos: Documento[] }

const errorDe = (e: unknown) => (e instanceof ApiError ? Object.values(e.errores)[0]?.[0] ?? e.message : "Sin conexión con el servidor.");
const fecha = (f: string) => f.slice(0, 10).split("-").reverse().join("/");
const inputCls = cn(selectCls, "w-full");

// Reportes oficiales → Firmas: qué cargos firma cada formulario y quién ocupa cada cargo desde qué fecha.
export default function Firmas() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [aviso, setAviso] = useAviso();
  const [nuevoCargo, setNuevoCargo] = useState("");

  useEffect(() => {
    void api<Datos>("/admin/firmas").then(setDatos);
  }, []);

  const ejecutar = async (accion: () => Promise<Datos>, ok: string) => {
    try {
      setDatos(await accion());
      setAviso({ ok: true, texto: ok });
      return true;
    } catch (e) {
      setAviso({ ok: false, texto: errorDe(e) });
      return false;
    }
  };

  const cambiarDocumento = (doc: Documento, posicion: number, valor: string) => {
    const cargos = [...doc.cargos];
    cargos[posicion] = valor ? Number(valor) : null;
    void ejecutar(() => api<Datos>(`/admin/firmas-documento/${doc.tipo}`, { method: "PUT", body: { cargos } }), `Firmas de ${doc.codigo} guardadas.`);
  };

  const guardarFormato = (doc: Documento, cambio: Partial<Pick<Documento, "salto_pagina" | "espacio_mm">>) => {
    const body = { salto_pagina: doc.salto_pagina, espacio_mm: doc.espacio_mm, ...cambio };
    void ejecutar(() => api<Datos>(`/admin/firmas-formato/${doc.tipo}`, { method: "PUT", body }), `Formato de firmas de ${doc.codigo} guardado.`);
  };

  const agregarCargo = async () => {
    if (await ejecutar(() => api<Datos>("/admin/cargos-firma", { method: "POST", body: { nombre: nuevoCargo.trim() } }), "Cargo agregado.")) setNuevoCargo("");
  };

  if (!datos) return <p className="text-sm text-gray-400">Cargando…</p>;

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
      <p className={cn("min-h-5 text-sm", aviso?.ok ? "text-success-600" : "text-error-600")}>{aviso?.texto}</p>

      <section className={tarjetaCls}>
        <h3 className="mb-1 font-semibold text-gray-800 dark:text-white/90">Quién firma cada documento</h3>
        <p className="mb-3 text-xs text-gray-500">
          Elija el cargo de cada firma. «Hoja aparte» pone el lugar y la fecha con las firmas en una página nueva; «Espacio arriba» es el lugar para firmar a mano. Todo se guarda al cambiarlo. Los PDF emitidos al cerrar un mes no cambian.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs text-gray-500 dark:border-gray-800">
                <th className="py-2 pe-3 font-medium">Documento</th>
                <th className="py-2 pe-3 font-medium">Firma izquierda</th>
                <th className="py-2 pe-3 font-medium">Firma derecha</th>
                <th className="py-2 pe-3 text-center font-medium">Hoja aparte</th>
                <th className="py-2 font-medium">Espacio arriba</th>
              </tr>
            </thead>
            <tbody>
              {datos.documentos.map((doc) => (
                <tr key={doc.tipo} className="border-b border-gray-100 last:border-0 dark:border-gray-800">
                  <td className="py-2 pe-3">
                    <div className="font-medium text-gray-800 dark:text-white/90">{doc.codigo}</div>
                    <div className="text-xs text-gray-500">{doc.nombre}</div>
                  </td>
                  {[0, 1].map((p) => (
                    <td key={p} className="py-2 pe-3">
                      <select className={cn(selectCls, "min-w-48 pe-10")} value={doc.cargos[p] ?? ""} onChange={(e) => cambiarDocumento(doc, p, e.target.value)}>
                        <option value="">— Sin firma —</option>
                        {datos.cargos.map((c) => <option key={c.id} value={c.id}>{c.nombre}{c.actual ? ` · ${c.actual.nombre}` : ""}</option>)}
                      </select>
                    </td>
                  ))}
                  <td className="py-2 pe-3 text-center">
                    <input type="checkbox" className="size-4" checked={doc.salto_pagina} title="Firmas en una página nueva"
                      onChange={(e) => guardarFormato(doc, { salto_pagina: e.target.checked })} />
                  </td>
                  <td className="py-2">
                    <EspacioMm key={`${doc.tipo}-${doc.espacio_mm}`} valor={doc.espacio_mm} onGuardar={(v) => guardarFormato(doc, { espacio_mm: v })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={tarjetaCls}>
        <h3 className="mb-1 font-semibold text-gray-800 dark:text-white/90">Cargos y personas</h3>
        <p className="mb-3 text-xs text-gray-500">
          Cuando cambie la persona de un cargo, regístrela con la fecha desde la que firma. Los reportes de meses anteriores siguen saliendo con quien firmaba entonces.
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          {datos.cargos.map((c) => <TarjetaCargo key={c.id} cargo={c} ejecutar={ejecutar} />)}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="text-xs text-gray-500">
            Nuevo cargo
            <input className={cn(selectCls, "block w-64")} placeholder="p. ej. Gerencia Financiera" value={nuevoCargo} onChange={(e) => setNuevoCargo(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && nuevoCargo.trim() && void agregarCargo()} />
          </label>
          <button className={btnAzulSuave} disabled={!nuevoCargo.trim()} onClick={() => void agregarCargo()}>Agregar cargo</button>
        </div>
      </section>
    </div>
  );
}

// milímetros de espacio sobre la línea de firma; se guarda al salir del campo o con Enter
function EspacioMm({ valor, onGuardar }: { valor: number; onGuardar: (v: number) => void }) {
  const [texto, setTexto] = useState(String(valor));
  const guardar = () => {
    const v = Math.round(Number(texto));
    if (texto.trim() === "" || Number.isNaN(v)) return setTexto(String(valor));
    if (v !== valor) onGuardar(v);
  };
  return (
    <div className="flex items-center gap-1">
      <input type="number" min={0} max={150} step={5} className={cn(selectCls, "w-20 text-right")} value={texto}
        onChange={(e) => setTexto(e.target.value)} onBlur={guardar} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
      <span className="text-xs text-gray-500">mm</span>
    </div>
  );
}

function TarjetaCargo({ cargo, ejecutar }: { cargo: Cargo; ejecutar: (a: () => Promise<Datos>, ok: string) => Promise<boolean> }) {
  const hoy = new Date().toISOString().slice(0, 10);
  const vacio = { nombre: "", cargo: cargo.actual?.cargo ?? "", vigente_desde: hoy };
  const [form, setForm] = useState<typeof vacio | null>(null);

  const guardar = async () => {
    if (form && await ejecutar(() => api<Datos>(`/admin/cargos-firma/${cargo.id}/firmantes`, { method: "POST", body: form }), `${cargo.nombre}: firmante guardado.`)) setForm(null);
  };
  // qué se va a borrar: una persona del historial o el cargo completo
  const [confirmar, setConfirmar] = useState<Firmante | "cargo" | null>(null);
  const borrar = () => {
    const c = confirmar;
    setConfirmar(null);
    if (c === "cargo") return ejecutar(() => api<Datos>(`/admin/cargos-firma/${cargo.id}`, { method: "DELETE" }), "Cargo eliminado.");
    if (c) return ejecutar(() => api<Datos>(`/admin/firmantes/${c.id}`, { method: "DELETE" }), "Firmante quitado.");
  };

  return (
    <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
      <Confirmar abierto={confirmar != null} titulo={confirmar === "cargo" ? "Eliminar cargo" : "Quitar del historial"}
        textoBoton={confirmar === "cargo" ? "Sí, eliminar" : "Sí, quitar"} alCancelar={() => setConfirmar(null)} alConfirmar={borrar}>
        {confirmar === "cargo"
          ? <>¿Eliminar el cargo <b>{cargo.nombre}</b>? No firma ningún documento.</>
          : confirmar && <>¿Quitar a <b>{confirmar.nombre}</b> (desde {fecha(confirmar.vigente_desde)}) del historial de {cargo.nombre}? Los reportes de esas fechas saldrán con la persona anterior.</>}
      </Confirmar>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="font-semibold text-gray-800 dark:text-white/90">{cargo.nombre}</h4>
        <div className="flex gap-2">
          {!form && <button className={btnAzulSuave} onClick={() => setForm(vacio)}>Cambiar firmante</button>}
          {cargo.usado_en === 0 && <button className={btnRojoSuave} onClick={() => setConfirmar("cargo")}>Eliminar</button>}
        </div>
      </div>
      {cargo.actual ? (
        <div className="rounded-lg bg-gray-50 p-2 text-center text-xs font-semibold uppercase text-gray-700 dark:bg-white/5 dark:text-gray-300">
          {cargo.actual.nombre}<br />{cargo.actual.cargo}
        </div>
      ) : <p className="text-xs text-gray-400">Nadie registrado.</p>}

      {form && (
        <div className="mt-3 space-y-2 rounded-lg border border-brand-200 p-3 dark:border-brand-500/30">
          <input className={inputCls} placeholder="Nombre como sale en la firma (p. ej. LIC. JUAN PÉREZ)" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
          <input className={inputCls} placeholder="Cargo bajo la firma (p. ej. TESORERO MUNICIPAL)" value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} />
          <label className="block text-xs text-gray-500">
            Firma desde
            <input type="date" className={cn(selectCls, "block")} value={form.vigente_desde} onChange={(e) => setForm({ ...form, vigente_desde: e.target.value })} />
          </label>
          <div className="flex gap-2">
            <button className={btnAzulSuave} disabled={!form.nombre.trim() || !form.cargo.trim() || !form.vigente_desde} onClick={() => void guardar()}>Guardar</button>
            <button className="text-sm text-gray-500" onClick={() => setForm(null)}>Cancelar</button>
          </div>
        </div>
      )}

      {cargo.historial.length > 0 && (
        <details className="mt-2 text-xs text-gray-500">
          <summary className="cursor-pointer">Historial ({cargo.historial.length})</summary>
          <ul className="mt-1 space-y-1">
            {cargo.historial.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2">
                <span><span className="tabular-nums">desde {fecha(f.vigente_desde)}</span> · {f.nombre} · {f.cargo}</span>
                {cargo.historial.length > 1 && <button className="text-red-500 hover:underline" onClick={() => setConfirmar(f)}>Quitar</button>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
