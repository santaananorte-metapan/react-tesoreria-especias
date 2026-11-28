// Marco de las pantallas públicas de acceso (mismo diseño que el inicio de sesión).
import { PageMeta } from "@/components/shared/page-meta";
import { cn } from "@/utils";
import type { ReactNode } from "react";

export function MarcoAcceso({ titulo, subtitulo, children, pie }: { titulo: string; subtitulo: string; children: ReactNode; pie?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-start bg-[#1c2434] px-4 pt-10">
      <PageMeta title={`${titulo} · Control de Especies`} description="Acceso al sistema de Control de Especies" />
      <img src="/images/logo/logoblanco.png" alt="Alcaldía Municipal de Santa Ana Norte" className="mb-4 h-40 w-auto sm:h-48" />
      <p className="mb-6 text-center text-sm text-gray-300">Control de Especies Municipales · Unidad de Tesorería</p>
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <h1 className="mb-2 text-2xl font-semibold text-gray-800">{titulo}</h1>
          <p className="text-sm text-gray-500">{subtitulo}</p>
        </div>
        {children}
      </div>
      {pie && <div className="mt-6 text-sm text-gray-300">{pie}</div>}
    </div>
  );
}

export const campoAcceso = (error?: string) => cn(
  "h-11 w-full rounded-lg border bg-white px-4 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:outline-none focus:ring-3",
  error ? "border-red-500 focus:border-red-300 focus:ring-red-500/10" : "border-gray-300 focus:border-brand-300 focus:ring-brand-500/10",
);

export const botonAcceso = "flex h-11 w-full items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600 disabled:opacity-60";
