import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { num } from "@/lib/correlativos";
import { useEffect, useState } from "react";
import { useParams } from "react-router";
import "./acta.css";

interface Acta {
  id: number; numero: number; anio: number; fecha: string; distrito: string; receptor: string;
  recibe_nombre: string; recibe_cargo: string | null; recibe_dui: string | null; entrega_nombre: string | null;
  comentarios: string | null; impresa_en: string | null;
  renglones: { especie: string; unidades: boolean; valor: number; serie: string | null; del: number; al: number; cantidad: number }[];
}

const MESES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
const fechaLarga = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} DE ${MESES[m - 1]} DE ${a}`;
};
const nombreEspecie = (r: Acta["renglones"][number]) =>
  (r.unidades ? r.especie : `${r.especie} de $${r.valor.toFixed(2)}`).toUpperCase();

// Acta de entrega con el formato que usa Tesorería. Los campos del receptor se editan aquí mismo y no salen al imprimir.
export default function ActaPage() {
  const { id } = useParams();
  const [acta, setActa] = useState<Acta | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Acta>(`/actas/${id}`).then(setActa).catch((e) => setError(e instanceof ApiError ? e.message : "No se pudo cargar el acta."));
  }, [id]);

  if (error) return <p className="p-10 text-error-500">{error}</p>;
  if (!acta) return <p className="p-10 text-gray-500">Cargando acta…</p>;

  const guardar = (campo: keyof Acta, valor: string) => {
    if ((acta[campo] ?? "") === valor) return;
    void api<Acta>(`/actas/${acta.id}`, { method: "PATCH", body: { [campo]: valor || null } }).then(setActa);
  };
  const imprimir = async () => {
    setActa(await api<Acta>(`/actas/${acta.id}`, { method: "PATCH", body: { impresa: true } }));
    window.print();
  };

  const total = acta.renglones.reduce((s, r) => s + r.cantidad, 0);
  const tipos = [...new Set(acta.renglones.map(nombreEspecie))];
  const cargo = (acta.recibe_cargo ?? "").toUpperCase();
  const cargoCompleto = cargo.includes("DISTRITO") ? cargo : [cargo, `DEL ${acta.distrito}`].filter(Boolean).join(" ");
  const campo = "w-full rounded border border-gray-300 px-2 py-1 text-sm";

  return (
    <div className="acta-pagina min-h-screen bg-gray-100 py-8 print:bg-white print:py-0">
      <PageMeta title={`Acta N° ${acta.numero}/${acta.anio} · Control de Especies`} description="Acta de entrega de especies" />

      <div className="no-imprimir mx-auto mb-4 flex max-w-[21cm] flex-wrap items-end gap-3 rounded-xl bg-white p-4 shadow">
        <label className="flex-1 text-xs text-gray-500">Recibe<input className={campo} defaultValue={acta.recibe_nombre} onBlur={(e) => guardar("recibe_nombre", e.target.value)} /></label>
        <label className="flex-1 text-xs text-gray-500">Cargo<input className={campo} defaultValue={acta.recibe_cargo ?? ""} onBlur={(e) => guardar("recibe_cargo", e.target.value)} /></label>
        <label className="w-32 text-xs text-gray-500">DUI<input className={campo} defaultValue={acta.recibe_dui ?? ""} onBlur={(e) => guardar("recibe_dui", e.target.value)} /></label>
        <label className="flex-1 text-xs text-gray-500">Entrega<input className={campo} defaultValue={acta.entrega_nombre ?? ""} onBlur={(e) => guardar("entrega_nombre", e.target.value)} /></label>
        <label className="w-full text-xs text-gray-500">Comentarios<input className={campo} defaultValue={acta.comentarios ?? ""} onBlur={(e) => guardar("comentarios", e.target.value)} /></label>
        <Button onClick={() => void imprimir()}>Imprimir acta</Button>
        {acta.impresa_en && <span className="text-xs text-gray-500">Impresa el {new Date(acta.impresa_en).toLocaleString("es-SV")}</span>}
      </div>

      <article className="acta mx-auto max-w-[21cm] bg-white p-[2cm] text-[12pt] leading-relaxed text-black shadow print:max-w-none print:p-0 print:shadow-none">
        <p className="mb-1 text-right text-[10pt]">ACTA N° {acta.numero}/{acta.anio}</p>
        <p className="mb-6 text-right">SANTA ANA NORTE, {fechaLarga(acta.fecha)}</p>
        <p className="mb-6 text-justify">
          YO: <b>{acta.recibe_nombre.toUpperCase()}</b>
          {acta.recibe_dui ? <>, CON NÚMERO DE DUI <b>{acta.recibe_dui}</b></> : null}
          {cargoCompleto ? `, ${cargoCompleto}` : ""}, HAGO CONSTAR QUE HE RECIBIDO A ENTERA SATISFACCIÓN DE LA UNIDAD DE TESORERÍA DE LA
          ALCALDÍA MUNICIPAL DE SANTA ANA NORTE LAS SIGUIENTES ESPECIES: <b>{num(total)} {tipos.join(", ")}</b>, LAS CUALES HAN SIDO
          REVISADAS EN EL MOMENTO DE LA ENTREGA DETALLÁNDOSE DE LA SIGUIENTE MANERA:
        </p>
        <table className="mb-10 w-full border-collapse text-[11pt]">
          <thead>
            <tr>
              <th className="border border-black px-2 py-1">CANTIDAD</th>
              <th className="border border-black px-2 py-1">TIPO DE ESPECIE</th>
              <th className="border border-black px-2 py-1">DEL</th>
              <th className="border border-black px-2 py-1">AL</th>
              <th className="border border-black px-2 py-1">SERIE</th>
              <th className="border border-black px-2 py-1">PAQUETE #</th>
            </tr>
          </thead>
          <tbody>
            {acta.renglones.map((r, i) => (
              <tr key={i}>
                <td className="border border-black px-2 py-1 text-right">{num(r.cantidad)}</td>
                <td className="border border-black px-2 py-1">{nombreEspecie(r)}</td>
                <td className="border border-black px-2 py-1 text-right">{num(r.del)}</td>
                <td className="border border-black px-2 py-1 text-right">{num(r.al)}</td>
                <td className="border border-black px-2 py-1 text-center">“{r.serie ?? "—"}”</td>
                <td className="border border-black px-2 py-1 text-center">S/N</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mb-10 grid grid-cols-2 gap-10 text-center">
          <div>
            <p className="mb-12 text-left">FIRMA DE RECIBIDO:</p>
            <p>F. ________________________</p>
            <p className="font-bold">{acta.recibe_nombre.toUpperCase()}</p>
          </div>
          <div>
            <p className="mb-12 text-left">FIRMA DE ENTREGADO:</p>
            <p>F. ________________________</p>
            <p className="font-bold">{(acta.entrega_nombre ?? "").toUpperCase()}</p>
          </div>
        </div>
        <p>COMENTARIOS: {acta.comentarios ?? ""}</p>
      </article>
    </div>
  );
}
