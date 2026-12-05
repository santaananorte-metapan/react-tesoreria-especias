import { PageMeta } from "@/components/shared/page-meta";
import { DownloadIcon } from "@/icons";

// El PDF sale de docs/manual (php docs/manual/generar.php) y se copia a public/manual al regenerarlo.
const PDF = "/manual/manual-de-usuario.pdf";

// Manual de usuario: se lee dentro del sistema y se puede abrir aparte o descargar.
export default function ManualPage() {
  return (
    <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-3">
      <PageMeta title="Manual de usuario · Control de Especies" description="Manual de usuario del Control de Especies Municipales" />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-semibold text-gray-800 dark:text-white/90">Manual de usuario</h1>
        <div className="ms-auto flex gap-2">
          <a href={PDF} target="_blank" rel="noopener"
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]">
            Abrir en otra pestaña
          </a>
          <a href={PDF} download="Manual de usuario - Control de Especies.pdf"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-3 py-2 text-sm font-medium text-white hover:bg-brand-600">
            <DownloadIcon className="size-4" /> Descargar PDF
          </a>
        </div>
      </div>
      <iframe src={PDF} title="Manual de usuario"
        className="min-h-0 flex-1 rounded-2xl border border-gray-200 bg-white dark:border-gray-800" />
    </div>
  );
}
