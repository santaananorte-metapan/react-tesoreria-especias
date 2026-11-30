// SOLO PARA LA FASE DE PRUEBAS: borra todos los registros ingresados. Quitar en producción
// (este archivo, su uso en header/index.tsx y la ruta /pruebas/borrar-todo del backend).
import { Modal } from "@/pages/especies/seguridad/comun";
import { api, mensajeError } from "@/lib/api";
import { useState } from "react";

export default function BorrarTodo() {
  const [abierto, setAbierto] = useState(false);
  const [trabajando, setTrabajando] = useState<"vacio" | "recargar" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const borrar = async (recargar: boolean) => {
    setTrabajando(recargar ? "recargar" : "vacio");
    setError(null);
    try {
      const r = await api<{ message: string }>("/pruebas/borrar-todo", { method: "POST", body: { recargar } });
      window.alert(r.message);
      window.location.reload();
    } catch (err) {
      setError(mensajeError(err));
      setTrabajando(null);
    }
  };

  return (
    <>
      <button type="button" onClick={() => { setError(null); setAbierto(true); }}
        className="h-11 shrink-0 whitespace-nowrap rounded-lg border border-red-300 bg-red-50 px-4 text-sm font-medium text-red-700 hover:bg-red-100">
        Borrar todo
      </button>
      <Modal abierto={abierto} alCerrar={() => !trabajando && setAbierto(false)} titulo="Borrar todos los registros"
        descripcion="Solo para la fase de pruebas. Se borran hojas de cuadre, compras, entregas, actas, traslados, cierres de mes y reportes de todos los distritos. Se conservan catálogos, tarifas, cajas y receptores, y usuarios. No se puede deshacer.">
        <div className="space-y-3">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="button" disabled={!!trabajando} onClick={() => void borrar(true)}
            className="w-full rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">
            {trabajando === "recargar" ? "Borrando y recargando… (puede tardar)" : "Borrar todo y recargar los libros de Excel"}
          </button>
          <button type="button" disabled={!!trabajando} onClick={() => void borrar(false)}
            className="w-full rounded-lg border border-red-300 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">
            {trabajando === "vacio" ? "Borrando…" : "Borrar todo y dejarlo vacío (sin existencias)"}
          </button>
          <button type="button" disabled={!!trabajando} onClick={() => setAbierto(false)}
            className="w-full rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50">
            Cancelar
          </button>
        </div>
      </Modal>
    </>
  );
}
