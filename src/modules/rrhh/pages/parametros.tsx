import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Combobox } from "@/components/ui/combobox";
import { Spinner } from "@/components/ui/spinner";
import { useApi } from "@/hooks/useApi";
import type { ComedorResponse } from "@/domain/dto/comedor/ComedorResponse";
import type { ParametrosRequest } from "@/domain/dto/rrhh/ParametrosRequest";
import type { ParametrosResponse } from "@/domain/dto/rrhh/ParametrosResponse";
import { fmtFecha, fmtMomento, hoyIso } from "../lib/format";

const GENERAL = "general";
const pct = (r: number) => `${Number((r * 100).toFixed(2)).toLocaleString("es-AR")}%`;
const num = (n: number) => Number(n).toLocaleString("es-AR");

// Payroll settings (LPC-242): recargo of extra hours, hours per jornada, days per month. Global,
// or a comedor's own (which win over the global ones). Never edited: a change is a new row.
export default function ParametrosPage() {
  const navigate = useNavigate();
  const { get, post } = useApi();

  const [filas, setFilas] = useState<ParametrosResponse[] | null>(null);
  const [comedores, setComedores] = useState<ComedorResponse[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [alcance, setAlcance] = useState(GENERAL);
  const [vigenteDesde, setVigenteDesde] = useState(hoyIso());
  const [recargo, setRecargo] = useState("50");
  const [horas, setHoras] = useState("8");
  const [dias, setDias] = useState("30");

  useEffect(() => {
    Promise.all([
      get("/rrhh/parametros").then((r) => r.json()),
      get("/catalogo/comedores").then((r) => r.json()),
    ])
      .then(([p, c]) => {
        setFilas(p);
        setComedores(c);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : "No se pudieron cargar los parámetros."));
  }, [get]);

  const nombreComedor = (id: number | null) =>
    id === null ? "General" : (comedores.find((c) => c.id === id)?.nombre ?? `Comedor ${id}`);

  const hoy = hoyIso();
  // In force today: the global row, and each comedor that has its own. Rows come newest first.
  const alcances = [...new Set((filas ?? []).map((f) => f.comedorId))];
  const vigentes = alcances
    .map((c) => (filas ?? []).find((f) => f.comedorId === c && f.vigenteDesde <= hoy))
    .filter((f): f is ParametrosResponse => f !== undefined)
    .sort((a, b) => (a.comedorId === null ? -1 : b.comedorId === null ? 1 : nombreComedor(a.comedorId).localeCompare(nombreComedor(b.comedorId))));

  const abrir = () => {
    const general = vigentes.find((v) => v.comedorId === null);
    setAlcance(GENERAL);
    setVigenteDesde(hoy);
    setRecargo(general ? String(Number((general.recargoExtra * 100).toFixed(2))) : "50");
    setHoras(general ? String(general.horasJornada) : "8");
    setDias(general ? String(general.diasMes) : "30");
    setAbierto(true);
  };

  const guardar = async () => {
    const body: ParametrosRequest = {
      comedorId: alcance === GENERAL ? null : Number(alcance),
      vigenteDesde,
      recargoExtra: Number(recargo.replace(",", ".")) / 100,
      horasJornada: Number(horas.replace(",", ".")),
      diasMes: Number(dias),
    };
    if (!vigenteDesde || [body.recargoExtra, body.horasJornada, body.diasMes].some((n) => Number.isNaN(n))) {
      toast.error("Completá todos los campos con números.");
      return;
    }
    setGuardando(true);
    try {
      await post("/rrhh/parametros", body);
      setFilas(await get("/rrhh/parametros").then((r) => r.json()));
      toast.success("Parámetros guardados");
      setAbierto(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudieron guardar los parámetros.");
    } finally {
      setGuardando(false);
    }
  };

  if (filas === null)
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );

  const encabezado = (
    <tr className="bg-gray-100/80 text-left text-xs uppercase tracking-wider text-gray-500">
      <th className="px-6 py-3">Alcance</th>
      <th className="px-6 py-3">Desde</th>
      <th className="px-6 py-3 text-right">Recargo horas extra</th>
      <th className="px-6 py-3 text-right">Horas por jornada</th>
      <th className="px-6 py-3 text-right">Días por mes</th>
    </tr>
  );
  const celdas = (f: ParametrosResponse) => (
    <>
      <td className="px-6 py-3 font-medium">{nombreComedor(f.comedorId)}</td>
      <td className="px-6 py-3">{fmtFecha(f.vigenteDesde)}</td>
      <td className="px-6 py-3 text-right font-mono">{pct(f.recargoExtra)}</td>
      <td className="px-6 py-3 text-right font-mono">{num(f.horasJornada)}</td>
      <td className="px-6 py-3 text-right font-mono">{f.diasMes}</td>
    </>
  );

  return (
    <div className="px-4 sm:px-8 lg:px-18 py-8">
      <div className="max-w-5xl mx-auto space-y-4">
        <Button variant="ghost" onClick={() => navigate("/rrhh")}>
          <ArrowLeft className="h-4 w-4" /> Volver
        </Button>

        <Card className="border-0 shadow-md">
          <CardHeader className="border-b px-6 py-4">
            <div className="flex items-center justify-between">
              <CardTitle>
                <h1 className="text-xl font-bold uppercase text-gray-800">Parámetros</h1>
                <p className="mt-1 text-sm font-normal text-gray-500">
                  Los valores con los que se liquida. Un comedor con parámetros propios usa los suyos.
                </p>
              </CardTitle>
              <Button size="sm" onClick={abrir} className="gap-2 font-bold">
                <Plus className="h-4 w-4" /> NUEVOS
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <p className="px-6 pt-4 text-xs font-semibold uppercase tracking-wide text-gray-400">En vigencia hoy</p>
            <table className="w-full text-sm">
              <thead>{encabezado}</thead>
              <tbody>
                {vigentes.map((f) => (
                  <tr key={f.id} className="border-b">
                    {celdas(f)}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-md">
          <CardHeader className="border-b px-6 py-4">
            <CardTitle className="text-base font-bold uppercase text-gray-700">Historial</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                {encabezado}
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.id} className="border-b" title={`Cargado ${fmtMomento(f.createdAt)}`}>
                    {celdas(f)}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      {abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-1 text-lg font-bold">Nuevos parámetros</h2>
            <p className="mb-4 text-sm text-gray-500">Rigen desde la fecha que elijas; las semanas anteriores no cambian.</p>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Alcance</label>
                <Combobox
                  options={[
                    { value: GENERAL, label: "General (todos los comedores)" },
                    ...comedores.map((c) => ({ value: String(c.id), label: c.nombre })),
                  ]}
                  value={alcance}
                  onChange={(v) => setAlcance(v || GENERAL)}
                  placeholder="General"
                  className="w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Desde</label>
                <Input type="date" value={vigenteDesde} onChange={(e) => setVigenteDesde(e.target.value)} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Recargo %</label>
                  <Input value={recargo} onChange={(e) => setRecargo(e.target.value)} inputMode="decimal" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Horas</label>
                  <Input value={horas} onChange={(e) => setHoras(e.target.value)} inputMode="decimal" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Días</label>
                  <Input value={dias} onChange={(e) => setDias(e.target.value.replace(/\D/g, ""))} inputMode="numeric" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setAbierto(false)}>
                  Cancelar
                </Button>
                <Button onClick={guardar} disabled={guardando}>
                  {guardando ? <Spinner className="mr-2 h-4 w-4" /> : null}
                  Guardar
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
