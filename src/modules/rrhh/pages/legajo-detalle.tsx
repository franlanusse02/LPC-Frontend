import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Pencil, Plus, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/modules/compras/components/ConfirmDialog";
import { useApi } from "@/hooks/useApi";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { LegajoResponse } from "@/domain/dto/legajo/LegajoResponse";
import type { FichaRequest } from "@/domain/dto/rrhh/FichaRequest";
import type { FichaResponse } from "@/domain/dto/rrhh/FichaResponse";
import type { Modalidad, ValorResponse } from "@/domain/dto/rrhh/ValorResponse";
import type { ValorRequest } from "@/domain/dto/rrhh/ValorRequest";
import { cbuEnmascarado, cbuValido } from "../lib/cbu";
import { fmtFecha, fmtMomento, fmtPesos, hoyIso, MODALIDADES } from "../lib/format";

const CBU_LENGTH = 22;

function Dato({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">{label}</p>
      <div className="mt-1 text-sm text-gray-800">{children}</div>
    </div>
  );
}

// One legajo for RRHH (LPC-242): its ficha and its valores over time.
export default function LegajoDetallePage() {
  const { id } = useParams();
  const legajoId = Number(id);
  const navigate = useNavigate();
  const { get, put, post } = useApi();

  const [legajo, setLegajo] = useState<LegajoResponse | null>(null);
  // undefined = loading, null = this legajo has no ficha yet
  const [ficha, setFicha] = useState<FichaResponse | null | undefined>(undefined);
  const [valores, setValores] = useState<ValorResponse[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [mostrarCbu, setMostrarCbu] = useState(false);
  const [fichaAbierta, setFichaAbierta] = useState(false);
  const [puesto, setPuesto] = useState("");
  const [categoria, setCategoria] = useState("");
  const [cbu, setCbu] = useState("");
  const [alias, setAlias] = useState("");
  const [activo, setActivo] = useState(true);
  const [confirmarBaja, setConfirmarBaja] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [valorAbierto, setValorAbierto] = useState(false);
  const [vigenteDesde, setVigenteDesde] = useState(hoyIso());
  const [modalidad, setModalidad] = useState<Modalidad>("POR_HORA");
  const [monto, setMonto] = useState("");

  const cargar = useCallback(async () => {
    try {
      const [l, v] = await Promise.all([
        get(`/rrhh/legajos/${legajoId}`).then((r) => r.json()),
        get(`/rrhh/legajos/${legajoId}/valores`).then((r) => r.json()),
      ]);
      setLegajo(l);
      setValores(v);
      try {
        setFicha(await get(`/rrhh/legajos/${legajoId}/ficha`).then((r) => r.json()));
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) setFicha(null);
        else throw err;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar el legajo.");
    }
  }, [get, legajoId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const hoy = hoyIso();
  // Newest first, as the API returns them: the first one not after today is the one in force.
  const vigente = valores?.find((v) => v.vigenteDesde <= hoy) ?? null;

  const abrirFicha = () => {
    setPuesto(ficha?.puesto ?? "");
    setCategoria(ficha?.categoria ?? "");
    setCbu(ficha?.cbu ?? "");
    setAlias(ficha?.alias ?? "");
    setActivo(ficha?.activo ?? true);
    setFichaAbierta(true);
  };

  const cbuError =
    cbu.length === 0
      ? null
      : cbu.length !== CBU_LENGTH
        ? `${cbu.length}/${CBU_LENGTH} dígitos`
        : cbuValido(cbu)
          ? null
          : "Los dígitos verificadores no coinciden: revisá el número";

  const guardarFicha = async () => {
    setGuardando(true);
    try {
      const body: FichaRequest = {
        puesto: puesto.trim() || null,
        categoria: categoria.trim() || null,
        cbu: cbu || null,
        alias: alias.trim() || null,
        activo,
      };
      setFicha(await (await put(`/rrhh/legajos/${legajoId}/ficha`, body)).json());
      toast.success(ficha ? (ficha.activo && !activo ? "Baja registrada" : "Ficha actualizada") : "Ficha creada");
      setFichaAbierta(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar la ficha.");
    } finally {
      setGuardando(false);
    }
  };

  const onGuardarFicha = () => {
    if (cbuError) {
      toast.error("Revisá el CBU.");
      return;
    }
    // A baja is confirmed first: the person stops showing in the weeks to come.
    if (ficha?.activo && !activo) setConfirmarBaja(true);
    else guardarFicha();
  };

  const abrirValor = () => {
    setVigenteDesde(hoy);
    setModalidad(vigente?.modalidad ?? "POR_HORA");
    setMonto("");
    setValorAbierto(true);
  };

  const guardarValor = async () => {
    const n = Number(monto.replace(",", "."));
    if (!vigenteDesde || !(n > 0)) {
      toast.error("Completá la fecha y un monto mayor a cero.");
      return;
    }
    setGuardando(true);
    try {
      const body: ValorRequest = { vigenteDesde, [MODALIDADES[modalidad].campo]: n };
      await post(`/rrhh/legajos/${legajoId}/valores`, body);
      setValores(await get(`/rrhh/legajos/${legajoId}/valores`).then((r) => r.json()));
      toast.success(valores?.length ? "Aumento registrado" : "Valor registrado");
      setValorAbierto(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar el valor.");
    } finally {
      setGuardando(false);
    }
  };

  if (error)
    return (
      <div className="px-4 py-16 text-center text-sm text-gray-500">
        <p>{error}</p>
        <Button variant="ghost" className="mt-4" onClick={() => navigate("/rrhh/legajos")}>
          <ArrowLeft className="h-4 w-4" /> Volver a legajos
        </Button>
      </div>
    );
  if (!legajo || valores === null || ficha === undefined)
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );

  return (
    <div className="px-4 sm:px-8 lg:px-18 py-8">
      <div className="max-w-5xl mx-auto space-y-4">
        <Button variant="ghost" onClick={() => navigate("/rrhh/legajos")}>
          <ArrowLeft className="h-4 w-4" /> Legajos
        </Button>

        <Card className="border-0 shadow-md">
          <CardHeader className="border-b px-6 py-4">
            <CardTitle>
              <h1 className="text-xl font-bold text-gray-800">{legajo.nombre}</h1>
              <p className="mt-1 text-sm font-normal text-gray-500">
                CUIL <span className="font-mono">{legajo.taxId}</span> · {legajo.comedorNombre ?? "Sin comedor asignado"}
                {ficha && !ficha.activo && (
                  <span className="ml-2 inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                    De baja
                  </span>
                )}
              </p>
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="border-0 shadow-md">
          <CardHeader className="border-b px-6 py-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-bold uppercase text-gray-700">Ficha</CardTitle>
              <Button size="sm" variant={ficha ? "outline" : "default"} onClick={abrirFicha} className="gap-2">
                {ficha ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {ficha ? "Editar" : "Crear ficha"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            {ficha === null ? (
              <p className="text-sm text-gray-500">
                Todavía no tiene ficha. Cargá puesto, categoría y datos bancarios para poder liquidarle.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                <Dato label="Puesto">{ficha.puesto ?? "—"}</Dato>
                <Dato label="Categoría">{ficha.categoria ?? "—"}</Dato>
                <Dato label="Estado">{ficha.activo ? "Activo" : "De baja"}</Dato>
                <Dato label="CBU">
                  {ficha.cbu ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="font-mono">{mostrarCbu ? ficha.cbu : cbuEnmascarado(ficha.cbu)}</span>
                      <button
                        type="button"
                        className="text-gray-400 hover:text-gray-600"
                        onClick={() => setMostrarCbu((m) => !m)}
                        aria-label={mostrarCbu ? "Ocultar CBU" : "Mostrar CBU"}
                      >
                        {mostrarCbu ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </span>
                  ) : (
                    "—"
                  )}
                </Dato>
                <Dato label="Alias">{ficha.alias ?? "—"}</Dato>
                <Dato label="Última modificación">{fmtMomento(ficha.updatedAt)}</Dato>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-md">
          <CardHeader className="border-b px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold uppercase text-gray-700">Valores</CardTitle>
                <p className="mt-1 text-sm text-gray-500">
                  {vigente
                    ? `Hoy: ${fmtPesos(vigente.monto)} ${MODALIDADES[vigente.modalidad].unidad}`
                    : "Sin valor vigente hoy: no se le puede liquidar."}
                </p>
              </div>
              <Button size="sm" onClick={abrirValor} className="gap-2">
                <TrendingUp className="h-4 w-4" />
                {valores.length ? "Aumento" : "Cargar valor"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {valores.length === 0 ? (
              <p className="px-6 py-6 text-sm text-gray-500">Sin valores cargados.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-100/80 text-left text-xs uppercase tracking-wider text-gray-500">
                    <th className="px-6 py-3">Desde</th>
                    <th className="px-6 py-3">Modalidad</th>
                    <th className="px-6 py-3 text-right">Monto</th>
                    <th className="px-6 py-3">Estado</th>
                    <th className="px-6 py-3">Cargado</th>
                  </tr>
                </thead>
                <tbody>
                  {valores.map((v) => {
                    const estado = v.vigenteDesde > hoy ? "Programado" : v.id === vigente?.id ? "Vigente" : "Anterior";
                    return (
                      <tr key={v.id} className={cn("border-b", estado === "Anterior" && "text-gray-400")}>
                        <td className="px-6 py-3">{fmtFecha(v.vigenteDesde)}</td>
                        <td className="px-6 py-3">{MODALIDADES[v.modalidad].label}</td>
                        <td className="px-6 py-3 text-right font-mono">{fmtPesos(v.monto)}</td>
                        <td className="px-6 py-3">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                              estado === "Vigente" && "bg-green-100 text-green-700",
                              estado === "Programado" && "bg-blue-100 text-blue-700",
                              estado === "Anterior" && "bg-gray-100 text-gray-500",
                            )}
                          >
                            {estado}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-xs text-gray-400">{fmtMomento(v.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>

      {fichaAbierta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold">{ficha ? "Editar" : "Nueva"} ficha</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Puesto</label>
                  <Input value={puesto} onChange={(e) => setPuesto(e.target.value)} placeholder="Ej. Cocinero" autoFocus />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Categoría</label>
                  <Input value={categoria} onChange={(e) => setCategoria(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">CBU</label>
                <Input
                  value={cbu}
                  onChange={(e) => setCbu(e.target.value.replace(/\D/g, "").slice(0, CBU_LENGTH))}
                  placeholder="22 dígitos"
                  inputMode="numeric"
                  className="font-mono"
                />
                {cbuError && <p className="mt-1 text-xs text-red-600">{cbuError}</p>}
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Alias</label>
                <Input value={alias} onChange={(e) => setAlias(e.target.value.trim())} placeholder="Opcional" />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
                Activo (sin marcar = dado de baja)
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setFichaAbierta(false)}>
                  Cancelar
                </Button>
                <Button onClick={onGuardarFicha} disabled={guardando}>
                  {guardando ? <Spinner className="mr-2 h-4 w-4" /> : null}
                  Guardar
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {valorAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-1 text-lg font-bold">{valores.length ? "Aumento" : "Valor"}</h2>
            <p className="mb-4 text-sm text-gray-500">
              Rige desde la fecha que elijas. Las semanas anteriores mantienen el valor que tenían.
            </p>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Desde</label>
                <Input type="date" value={vigenteDesde} onChange={(e) => setVigenteDesde(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Modalidad</label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(MODALIDADES) as Modalidad[]).map((m) => (
                    <Button
                      key={m}
                      type="button"
                      size="sm"
                      variant={modalidad === m ? "default" : "outline"}
                      onClick={() => setModalidad(m)}
                    >
                      {MODALIDADES[m].label}
                    </Button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Monto ({MODALIDADES[modalidad].unidad})</label>
                <Input
                  value={monto}
                  onChange={(e) => setMonto(e.target.value.replace(/[^0-9.,]/g, ""))}
                  placeholder="0,00"
                  inputMode="decimal"
                  className="font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setValorAbierto(false)}>
                  Cancelar
                </Button>
                <Button onClick={guardarValor} disabled={guardando}>
                  {guardando ? <Spinner className="mr-2 h-4 w-4" /> : null}
                  Guardar
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmarBaja}
        onOpenChange={setConfirmarBaja}
        title="Dar de baja"
        description={
          <>
            <strong>{legajo.nombre}</strong> deja de aparecer en las semanas que se carguen a partir de ahora. Su
            historial y sus valores se conservan, y se puede volver a dar de alta.
          </>
        }
        confirmLabel="Dar de baja"
        onConfirm={guardarFicha}
      />
    </div>
  );
}
