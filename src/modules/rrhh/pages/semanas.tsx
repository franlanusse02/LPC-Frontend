import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Combobox } from "@/components/ui/combobox";
import { Spinner } from "@/components/ui/spinner";
import { useApi } from "@/hooks/useApi";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { ComedorResponse } from "@/domain/dto/comedor/ComedorResponse";
import type { FilaSemana, RegistroRequest, SemanaDeFecha, SemanaResponse } from "@/domain/dto/rrhh/SemanaResponse";
import { fmtFecha, fmtPesos, hoyIso, MODALIDADES } from "../lib/format";

const COMEDOR_KEY = "rrhh.semanas.comedor";
// Editable columns: the 7 days, then extra hours, adicionales, descuentos.
const DIAS = 7;
const COL_EXTRA = 7;
const COL_ADIC = 8;
const COL_DESC = 9;

type Borrador = string[]; // 10 cells as typed
type Estado = "guardando" | "guardado" | "error";

function sumarDias(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + n));
  return date.toISOString().slice(0, 10);
}

function diaCorto(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const nombre = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-AR", { weekday: "short", timeZone: "UTC" });
  return `${nombre.replace(".", "")} ${d}`;
}

const aTexto = (n: number) => (n === 0 ? "" : String(n).replace(".", ","));

function borradorDe(f: FilaSemana): Borrador {
  return [...f.horas.map(aTexto), aTexto(f.horasExtra), aTexto(f.adicionales), aTexto(f.descuentos)];
}

/** "8,5" → 8.5; "" → 0; null when it isn't a number with at most 2 decimals. */
function numero(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (t === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}

function celdaValida(col: number, texto: string) {
  const n = numero(texto);
  if (n === null) return false;
  return col < DIAS ? n <= 24 : true;
}

// A comedor's week of hours (LPC-283), worked like a sheet: a changed row saves when focus leaves it.
export default function SemanasPage() {
  const navigate = useNavigate();
  const { get, put } = useApi();

  const [comedores, setComedores] = useState<ComedorResponse[]>([]);
  const [comedorId, setComedorId] = useState<string>(() => {
    try {
      return localStorage.getItem(COMEDOR_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [inicio, setInicio] = useState<string | null>(null);
  const [semana, setSemana] = useState<SemanaResponse | null>(null);
  const [cargando, setCargando] = useState(false);
  const [borradores, setBorradores] = useState<Record<number, Borrador>>({});
  const [cambiadas, setCambiadas] = useState<Set<number>>(new Set());
  const [estados, setEstados] = useState<Record<number, Estado>>({});
  const tabla = useRef<HTMLTableElement>(null);

  useEffect(() => {
    get("/catalogo/comedores")
      .then((r) => r.json())
      .then(setComedores)
      .catch(() => toast.error("No se pudieron cargar los comedores."));
    get(`/rrhh/semanas/inicio?fecha=${hoyIso()}`)
      .then((r) => r.json() as Promise<SemanaDeFecha>)
      .then((s) => setInicio(s.inicio))
      .catch(() => toast.error("No se pudo saber qué semana es hoy."));
  }, [get]);

  const cargar = useCallback(
    async (conservar: Set<number> = new Set()) => {
      if (!comedorId || !inicio) return;
      setCargando(true);
      try {
        const s: SemanaResponse = await get(`/rrhh/comedores/${comedorId}/semanas/${inicio}`).then((r) => r.json());
        setSemana(s);
        // Rows still being edited keep what was typed; the rest show what was saved.
        setBorradores((prev) =>
          Object.fromEntries(s.filas.map((f) => [f.legajoId, conservar.has(f.legajoId) && prev[f.legajoId] ? prev[f.legajoId] : borradorDe(f)])),
        );
        setCambiadas((prev) => new Set([...prev].filter((id) => conservar.has(id))));
        setEstados({});
      } catch (err) {
        setSemana(null);
        toast.error(err instanceof Error ? err.message : "No se pudo cargar la semana.");
      } finally {
        setCargando(false);
      }
    },
    [comedorId, inicio, get],
  );

  useEffect(() => {
    cargar();
  }, [cargar]);

  const elegirComedor = (id: string) => {
    setComedorId(id);
    try {
      localStorage.setItem(COMEDOR_KEY, id);
    } catch {
      // only a convenience
    }
  };

  const editar = (legajoId: number, col: number, valor: string) => {
    setBorradores((prev) => {
      const fila = [...(prev[legajoId] ?? [])];
      fila[col] = valor;
      return { ...prev, [legajoId]: fila };
    });
    setCambiadas((prev) => new Set(prev).add(legajoId));
    setEstados((prev) => {
      const resto = { ...prev };
      delete resto[legajoId];
      return resto;
    });
  };

  const guardar = async (fila: FilaSemana) => {
    if (!cambiadas.has(fila.legajoId) || !semana) return;
    const b = borradores[fila.legajoId];
    if (b.some((t, col) => !celdaValida(col, t))) {
      setEstados((prev) => ({ ...prev, [fila.legajoId]: "error" }));
      toast.error(`Revisá los valores de ${fila.nombre}: horas de 0 a 24, hasta dos decimales.`);
      return;
    }
    const body: RegistroRequest = {
      horas: b.slice(0, DIAS).map((t) => numero(t)!),
      horasExtra: numero(b[COL_EXTRA])!,
      adicionales: numero(b[COL_ADIC])!,
      descuentos: numero(b[COL_DESC])!,
      observaciones: fila.observaciones,
      version: fila.version,
    };
    setEstados((prev) => ({ ...prev, [fila.legajoId]: "guardando" }));
    try {
      const guardada: FilaSemana = await (
        await put(`/rrhh/comedores/${semana.comedorId}/semanas/${semana.inicio}/registros/${fila.legajoId}`, body)
      ).json();
      setSemana((s) => (s ? recalcular({ ...s, filas: s.filas.map((f) => (f.legajoId === guardada.legajoId ? guardada : f)) }) : s));
      setBorradores((prev) => ({ ...prev, [guardada.legajoId]: borradorDe(guardada) }));
      setCambiadas((prev) => {
        const next = new Set(prev);
        next.delete(guardada.legajoId);
        return next;
      });
      setEstados((prev) => ({ ...prev, [guardada.legajoId]: "guardado" }));
    } catch (err) {
      setEstados((prev) => ({ ...prev, [fila.legajoId]: "error" }));
      toast.error(err instanceof Error ? err.message : "No se pudo guardar.");
      if (err instanceof ApiError && err.status === 409) {
        // Someone else saved this person's week: show theirs, keep the other rows being edited.
        const otras = new Set(cambiadas);
        otras.delete(fila.legajoId);
        cargar(otras);
      }
    }
  };

  // Enter moves down a row in the same column, like a sheet.
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, fila: number, col: number) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    tabla.current?.querySelector<HTMLInputElement>(`[data-celda="${fila + 1}-${col}"]`)?.focus();
  };

  const opciones = comedores.map((c) => ({ value: String(c.id), label: c.nombre }));
  const hayCambios = cambiadas.size > 0;

  return (
    <div className="px-4 sm:px-8 lg:px-18 py-8">
      <div className="max-w-[1400px] mx-auto space-y-4">
        <Button variant="ghost" onClick={() => navigate("/rrhh")}>
          <ArrowLeft className="h-4 w-4" /> Volver
        </Button>

        <Card className="border-0 shadow-md">
          <CardHeader className="border-b px-6 py-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <CardTitle>
                <h1 className="text-xl font-bold uppercase text-gray-800">Semana</h1>
                <p className="mt-1 text-sm font-normal text-gray-500">
                  Cargá las horas como en la planilla: cada fila se guarda al salir de ella.
                </p>
              </CardTitle>
              <div className="flex flex-wrap items-center gap-3">
                <Combobox options={opciones} value={comedorId} onChange={elegirComedor} placeholder="Elegí un comedor" className="w-64" />
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" disabled={!inicio || hayCambios} onClick={() => inicio && setInicio(sumarDias(inicio, -7))} aria-label="Semana anterior">
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="min-w-56 text-center text-sm font-medium text-gray-700">
                    {inicio ? `Semana del ${fmtFecha(inicio)} al ${fmtFecha(sumarDias(inicio, 6))}` : "…"}
                  </span>
                  <Button variant="outline" size="icon" disabled={!inicio || hayCambios} onClick={() => inicio && setInicio(sumarDias(inicio, 7))} aria-label="Semana siguiente">
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {!comedorId ? (
              <p className="px-6 py-10 text-center text-sm text-gray-500">Elegí un comedor para ver su semana.</p>
            ) : cargando && !semana ? (
              <div className="flex justify-center py-16">
                <Spinner />
              </div>
            ) : !semana ? null : semana.filas.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-gray-500">
                {semana.comedorNombre} no tiene personas con ficha activa. Cargalas desde Legajos.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table ref={tabla} className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-gray-100/80 text-left text-xs uppercase tracking-wider text-gray-500">
                      <th className="sticky left-0 bg-gray-100 px-4 py-3">Persona</th>
                      {Array.from({ length: DIAS }, (_, i) => (
                        <th key={i} className="px-1 py-3 text-center">
                          {diaCorto(sumarDias(semana.inicio, i))}
                        </th>
                      ))}
                      <th className="px-1 py-3 text-center">Extra</th>
                      <th className="px-1 py-3 text-center">Adicionales</th>
                      <th className="px-1 py-3 text-center">Descuentos</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {semana.filas.map((f, r) => {
                      const b = borradores[f.legajoId] ?? borradorDe(f);
                      const estado = estados[f.legajoId];
                      return (
                        <tr
                          key={f.legajoId}
                          className={cn("border-b", cambiadas.has(f.legajoId) && "bg-amber-50/60")}
                          onBlur={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) guardar(f);
                          }}
                        >
                          <td className="sticky left-0 bg-white px-4 py-2 align-top">
                            <div className="font-medium text-gray-800">{f.nombre}</div>
                            {f.sinValor ? (
                              <button
                                type="button"
                                className="mt-0.5 inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700 hover:underline"
                                onClick={() => navigate(`/rrhh/legajos/${f.legajoId}`)}
                                title="Cargar su valor"
                              >
                                SIN VALOR
                              </button>
                            ) : (
                              <div className="text-xs text-gray-400">
                                {fmtPesos(f.valor!)} {MODALIDADES[f.modalidad!].unidad}
                              </div>
                            )}
                            {f.error && <div className="mt-0.5 max-w-xs text-xs text-red-600">{f.error}</div>}
                          </td>
                          {b.map((texto, col) => (
                            <td key={col} className="px-1 py-2">
                              <input
                                data-celda={`${r}-${col}`}
                                value={texto}
                                onChange={(e) => editar(f.legajoId, col, e.target.value.replace(/[^0-9.,]/g, ""))}
                                onKeyDown={(e) => onKeyDown(e, r, col)}
                                inputMode="decimal"
                                aria-label={`${f.nombre}, columna ${col + 1}`}
                                className={cn(
                                  "h-8 rounded-md border px-1.5 text-right font-mono text-sm outline-none focus:border-gray-500",
                                  col < DIAS || col === COL_EXTRA ? "w-14" : "w-24",
                                  !celdaValida(col, texto) ? "border-red-400 bg-red-50" : "border-gray-200",
                                )}
                              />
                            </td>
                          ))}
                          <td className="px-4 py-2 text-right font-mono font-semibold">
                            {f.total !== null ? fmtPesos(f.total) : "—"}
                          </td>
                          <td className="px-2">
                            {estado === "guardando" && <Spinner className="h-4 w-4" />}
                            {estado === "guardado" && <Check className="h-4 w-4 text-green-600" aria-label="Guardado" />}
                            {estado === "error" && <AlertTriangle className="h-4 w-4 text-red-500" aria-label="No se guardó" />}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 font-semibold">
                      <td className="sticky left-0 bg-gray-50 px-4 py-3">
                        Total semana
                        {semana.totales.sinCalcular > 0 && (
                          <div className="text-xs font-normal text-amber-700">
                            {semana.totales.sinCalcular} sin calcular (sin valor o con un error)
                          </div>
                        )}
                      </td>
                      <td colSpan={DIAS} className="px-1 py-3 text-center text-xs font-normal text-gray-500">
                        {semana.totales.horas.toLocaleString("es-AR")} horas
                      </td>
                      <td colSpan={3} />
                      <td className="px-4 py-3 text-right font-mono">{fmtPesos(semana.totales.total)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
        {hayCambios && (
          <p className="text-center text-xs text-gray-400">Hay filas sin guardar: se guardan al salir de cada fila.</p>
        )}
      </div>
    </div>
  );
}

/** Totals over the rows rrhh-ms could calculate, as it does. */
function recalcular(s: SemanaResponse): SemanaResponse {
  const calculadas = s.filas.filter((f) => f.total !== null);
  const suma = (campo: (f: FilaSemana) => number | null) =>
    Math.round(calculadas.reduce((acc, f) => acc + (campo(f) ?? 0), 0) * 100) / 100;
  return {
    ...s,
    totales: {
      horas: suma((f) => f.horasTrabajadas),
      subtotal: suma((f) => f.subtotal),
      importeExtras: suma((f) => f.importeExtras),
      adicionales: suma((f) => f.adicionales),
      descuentos: suma((f) => f.descuentos),
      total: suma((f) => f.total),
      sinCalcular: s.filas.length - calculadas.length,
    },
  };
}
