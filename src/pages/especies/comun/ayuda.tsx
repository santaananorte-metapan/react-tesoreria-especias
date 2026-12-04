import { useState } from "react";
import { Modal } from "../seguridad/comun";

export interface TextoAyuda {
  titulo: string;
  intro: string;
  puntos: [string, string][];
}

// Botón «? ¿Cómo funciona?» junto al título de una pantalla: abre una ventana que explica cada campo o columna.
// `compacto`: solo un «?» redondo, para el encabezado de un panel.
export function Ayuda({ ayuda, compacto }: { ayuda: TextoAyuda; compacto?: boolean }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      {compacto ? (
        <button type="button" onClick={() => setAbierta(true)} title={`¿Cómo funciona «${ayuda.titulo}»?`} aria-label={`Ayuda: ${ayuda.titulo}`}
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-brand-200 bg-brand-50 text-[11px] font-semibold text-brand-600 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-500/10 dark:text-brand-400">
          ?
        </button>
      ) : (
        <button type="button" onClick={() => setAbierta(true)}
          className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-600 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-500/10 dark:text-brand-400">
          ? ¿Cómo funciona?
        </button>
      )}
      <Modal abierto={abierta} alCerrar={() => setAbierta(false)} titulo={ayuda.titulo} descripcion={ayuda.intro}>
        <dl className="max-h-[60vh] space-y-3 overflow-y-auto text-sm">
          {ayuda.puntos.map(([t, d]) => (
            <div key={t}>
              <dt className="font-medium text-gray-800 dark:text-white/90">{t}</dt>
              <dd className="text-gray-600 dark:text-gray-400">{d}</dd>
            </div>
          ))}
        </dl>
      </Modal>
    </>
  );
}
