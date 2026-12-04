import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Catalogos } from "@/lib/tipos";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { Ayuda } from "./comun/ayuda";
import { AYUDA_BUSCAR } from "./comun/textos-ayuda";

interface Resultado {
  serie: string | null;
  estado: string;
  historia: { fecha: string; tipo: string; origen: string | null; destino: string | null; rango: string; valor: number; factura: string }[];
}

const campo =
  "h-10 rounded-[10px] border border-gray-300 bg-white px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

// "¿Dónde está el número X?"
export default function BuscarPage() {
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null);
  const [especie, setEspecie] = useState("");
  const [params] = useSearchParams();
  const [numero, setNumero] = useState(params.get("n") ?? "");
  const [serie, setSerie] = useState("");
  const [resultados, setResultados] = useState<Resultado[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api<Catalogos>("/catalogos").then((c) => {
      setCatalogos(c);
      setEspecie(String(c.especies[0]?.id ?? ""));
    });
  }, []);

  const buscar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const q = new URLSearchParams({ especie_id: especie, numero: numero.replace(/\D/g, "") });
      if (serie.trim()) q.set("serie", serie.trim());
      setResultados(await api<Resultado[]>(`/buscar?${q}`));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      <PageMeta title="Buscar correlativo · Control de Especies" description="Historia de un número de especie" />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-semibold text-gray-800 dark:text-white/90">¿Dónde está el número…?</h1>
        <Ayuda ayuda={AYUDA_BUSCAR} />
      </div>
      <form onSubmit={buscar} className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-gray-500">
          Especie
          <select className={`${campo} block`} value={especie} onChange={(e) => setEspecie(e.target.value)}>
            {catalogos?.especies.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs text-gray-500">
          Número
          <input className={`${campo} block w-40`} inputMode="numeric" autoFocus value={numero} onChange={(e) => setNumero(e.target.value)} />
        </label>
        <label className="text-xs text-gray-500">
          Serie (opcional)
          <input className={`${campo} block w-24`} value={serie} onChange={(e) => setSerie(e.target.value)} />
        </label>
        <Button type="submit" disabled={!numero}>Buscar</Button>
      </form>
      {error && <p className="text-error-500">{error}</p>}
      {resultados && !resultados.length && <p className="text-gray-500">Ese número no aparece en ningún movimiento de esta especie.</p>}
      {resultados?.map((r) => (
        <div key={r.serie ?? "-"} className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="mb-3 flex justify-between">
            <span className="font-semibold text-gray-800 dark:text-white/90">Serie {r.serie ?? "(sin serie)"}</span>
            <span className="font-medium text-brand-600">{r.estado}</span>
          </div>
          <table className="w-full text-sm">
            <thead className="text-left text-gray-500">
              <tr><th className="py-1">Fecha</th><th>Movimiento</th><th>De</th><th>A</th><th>Rango</th><th>Factura</th></tr>
            </thead>
            <tbody className="text-gray-700 dark:text-gray-300">
              {r.historia.map((h, i) => (
                <tr key={i} className="border-t border-gray-100 dark:border-gray-800">
                  <td className="py-1">{h.fecha.split("-").reverse().join("/")}</td>
                  <td className="capitalize">{h.tipo}</td>
                  <td>{h.origen ?? "—"}</td>
                  <td>{h.destino ?? "—"}</td>
                  <td className="tabular-nums">{h.rango}</td>
                  <td>{h.factura}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
