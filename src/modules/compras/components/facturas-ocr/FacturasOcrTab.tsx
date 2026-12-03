import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, FileText, Hand, Pencil, RefreshCw, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/hooks/useAuth";
import type { EstadoFila } from "@/domain/enums/EstadoFila";
import type { FacturaImportJobResponse } from "@/domain/dto/imports/facturas/ImportJobResponse";
import type { ImportRowFacturaResponse } from "@/domain/dto/imports/facturas/ImportRowFacturaResponse";
import type { AutoFacturaSyncResultado } from "@/domain/dto/imports/facturas/AutoFacturaSyncResultado";
import { DocumentoOcrDialog } from "./DocumentoOcrDialog";
import { FacturaOcrRowEditor } from "./FacturaOcrRowEditor";

const ENDPOINT = "/compras/import/facturas";

const ESTADO_STYLES: Record<EstadoFila, { label: string; bg: string; text: string }> = {
  READY: { label: "Lista", bg: "bg-emerald-100", text: "text-emerald-700" },
  INVALID: { label: "Incompleta", bg: "bg-red-100", text: "text-red-600" },
  CONFLICT: { label: "A revisar", bg: "bg-amber-100", text: "text-amber-700" },
  APPLIED: { label: "Aplicada", bg: "bg-blue-100", text: "text-blue-700" },
};

type Filtro = "revisar" | "listas" | "aplicadas" | "todas";

const FILTROS: { value: Filtro; label: string; estados: EstadoFila[] | null }[] = [
  { value: "revisar", label: "Por revisar", estados: ["CONFLICT", "INVALID"] },
  { value: "listas", label: "Listas", estados: ["READY"] },
  { value: "aplicadas", label: "Aplicadas", estados: ["APPLIED"] },
  { value: "todas", label: "Todas", estados: null },
];

/** A queue row plus the job it belongs to (every action goes through the job's path). */
type Fila = { row: ImportRowFacturaResponse; job: FacturaImportJobResponse };

const jobPath = (jobId: number) => `${ENDPOINT}/jobs/${jobId}`;

const fmtMonto = (monto: number | null, moneda: string | null) =>
  monto == null
    ? "—"
    : `${moneda && moneda !== "ARS" ? `${moneda} ` : "$"}${monto.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Compras → "Facturas OCR": the facturas TEC5 (AutoFacturaImport) read that still need a person.
 * They are rows of AUTOFACTURA_IMPORT jobs in App Back's factura import queue (LPC-163/165); this
 * merges every job's rows into one table. Same row rules as the generic import screen: only
 * CONFLICT/INVALID rows can be taken, and only the user who took a row acts on it.
 */
export function FacturasOcrTab() {
  const { get, post, del } = useApi();
  const { session } = useAuth();
  const isAdmin = session?.rol === "ADMIN";

  const [filtro, setFiltro] = useState<Filtro>("revisar");
  const [filas, setFilas] = useState<Fila[]>([]);
  const [loading, setLoading] = useState(true);
  const [meId, setMeId] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [editing, setEditing] = useState<Fila | null>(null);
  const [viendo, setViendo] = useState<Fila | null>(null);

  useEffect(() => {
    get("/identity/usuarios/me")
      .then((r) => r.json())
      .then((me) => setMeId(typeof me?.id === "number" ? me.id : null))
      .catch(() => setMeId(null));
  }, [get]);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const jobs = ((await (await get(`${ENDPOINT}/jobs`)).json()) as FacturaImportJobResponse[]).filter(
        (j) => j.origen === "AUTOFACTURA_IMPORT" && j.estado !== "CANCELADO",
      );
      const porJob = await Promise.all(
        jobs.map(async (job) => {
          const rows = (await (await get(`${jobPath(job.id)}/rows`)).json()) as ImportRowFacturaResponse[];
          return (Array.isArray(rows) ? rows : []).map((row) => ({ row, job }));
        }),
      );
      setFilas(
        porJob
          .flat()
          .sort((a, b) => (b.row.ocrUpdatedAt ?? "").localeCompare(a.row.ocrUpdatedAt ?? "")),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudieron cargar las facturas OCR.");
    } finally {
      setLoading(false);
    }
  }, [get]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const visibles = useMemo(() => {
    const estados = FILTROS.find((f) => f.value === filtro)?.estados;
    return estados ? filas.filter((f) => estados.includes(f.row.estado)) : filas;
  }, [filas, filtro]);

  const conteo = useMemo(
    () => ({
      revisar: filas.filter((f) => f.row.estado === "CONFLICT" || f.row.estado === "INVALID").length,
      listas: filas.filter((f) => f.row.estado === "READY").length,
    }),
    [filas],
  );

  const accion = async (run: () => Promise<unknown>, ok: string, fallo: string) => {
    try {
      await run();
      toast(ok);
      await cargar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : fallo);
    }
  };

  const version = (fila: Fila) => ({ version: fila.row.version });
  const rowPath = (fila: Fila) => `${jobPath(fila.job.id)}/rows/${fila.row.id}`;

  const handleSync = async () => {
    setSyncing(true);
    try {
      const r = (await (await post(`${ENDPOINT}/autofactura/sync`, {})).json()) as AutoFacturaSyncResultado;
      const resumen =
        r.nuevas + r.actualizadas === 0
          ? "No hay facturas nuevas en TEC5."
          : `${r.nuevas} nuevas, ${r.actualizadas} actualizadas: ${r.aplicadas} aplicadas, ${r.enRevision} a revisar.`;
      if (r.completa) toast("Sincronización terminada", { description: resumen });
      else toast.warning("Sincronización incompleta", { description: `${resumen} ${r.mensaje ?? ""}`.trim() });
      await cargar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo sincronizar con TEC5.");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Card className="py-6 border-0 shadow-md rounded-xl">
      <CardHeader className="border-b px-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg font-semibold text-gray-800">Facturas leídas por TEC5</CardTitle>
            <p className="text-sm text-gray-500 mt-1">
              {conteo.revisar} por revisar · {conteo.listas} listas para aplicar
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Button size="sm" onClick={handleSync} disabled={syncing} className="gap-1.5">
                {syncing ? <Spinner className="mr-1" /> : <RefreshCw className="h-4 w-4" />}
                Sincronizar con TEC5
              </Button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 pt-3">
          {FILTROS.map((f) => (
            <Button
              key={f.value}
              size="sm"
              variant={filtro === f.value ? "default" : "outline"}
              onClick={() => setFiltro(f.value)}
              className="text-xs"
            >
              {f.label}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : visibles.length === 0 ? (
          <p className="px-6 py-8 text-sm text-gray-400 text-center">
            {filtro === "revisar" ? "No hay facturas OCR pendientes" : "Sin facturas para mostrar"}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-left text-xs uppercase text-gray-500 tracking-wider">
                  <th className="px-4 py-3">N° factura</th>
                  <th className="px-4 py-3">Proveedor</th>
                  <th className="px-4 py-3 text-right">Monto</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3 text-center">Confianza</th>
                  <th className="px-4 py-3">Carpeta</th>
                  <th className="px-4 py-3 text-center">Estado</th>
                  <th className="px-4 py-3">Motivo</th>
                  <th className="px-4 py-3 w-44">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibles.map((fila) => {
                  const { row } = fila;
                  const st = ESTADO_STYLES[row.estado];
                  const aplicada = row.estado === "APPLIED";
                  return (
                    <tr
                      key={row.id}
                      className={cn("transition-colors", aplicada ? "bg-blue-50/30 text-gray-400" : "hover:bg-gray-50/80")}
                    >
                      <td className="px-4 py-3 font-mono">{row.numeroFactura ?? <span className="text-gray-300">—</span>}</td>
                      <td className="px-4 py-3 max-w-[200px]">
                        <div className="truncate">{row.proveedorNombre ?? "—"}</div>
                        <div className="text-xs text-gray-400 font-mono">{row.proveedorCuitRaw ?? ""}</div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">{fmtMonto(row.monto, row.moneda)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{row.fechaFactura ?? "—"}</td>
                      <td
                        className={cn(
                          "px-4 py-3 text-center font-mono",
                          row.ocrConfidence != null && row.ocrConfidence < 90 && "text-amber-600 font-semibold",
                        )}
                      >
                        {row.ocrConfidence != null ? `${row.ocrConfidence}%` : "—"}
                      </td>
                      <td className="px-4 py-3 max-w-[160px] truncate text-gray-600">
                        {row.ocrSourceRaw ?? <span className="text-gray-300">sin carpeta</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", st.bg, st.text)}>
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-red-500 max-w-[260px]">
                        <span className="line-clamp-2" title={row.errors ?? undefined}>
                          {row.errors ?? <span className="text-gray-300">—</span>}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {row.tieneArchivo && (
                            <IconButton title="Ver documento" className="text-gray-700 hover:bg-gray-100" onClick={() => setViendo(fila)}>
                              <FileText className="h-3.5 w-3.5" />
                            </IconButton>
                          )}
                          {!aplicada && fila.job.estado !== "COMPLETADO" && (
                            <RowActions
                              row={row}
                              meId={meId}
                              onTake={() => accion(() => post(`${rowPath(fila)}/asignar`, version(fila)), "Factura tomada", "No se pudo tomar la factura.")}
                              onRelease={() => accion(() => post(`${rowPath(fila)}/desasignar`, version(fila)), "Factura liberada", "No se pudo liberar la factura.")}
                              onEdit={() => setEditing(fila)}
                              onRevalidate={() => accion(() => post(`${rowPath(fila)}/revalidar`, version(fila)), "Factura revalidada", "No se pudo revalidar la factura.")}
                              onApply={() => accion(() => post(`${rowPath(fila)}/apply`, version(fila)), "Factura aplicada", "No se pudo aplicar la factura.")}
                              onDelete={() => accion(() => del(rowPath(fila), { body: JSON.stringify(version(fila)) }), "Factura descartada", "No se pudo descartar la factura.")}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      <FacturaOcrRowEditor
        jobPath={editing ? jobPath(editing.job.id) : null}
        row={editing?.row ?? null}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          cargar();
        }}
      />
      <DocumentoOcrDialog
        jobPath={viendo ? jobPath(viendo.job.id) : null}
        row={viendo?.row ?? null}
        onClose={() => setViendo(null)}
      />
    </Card>
  );
}

type RowActionsProps = {
  row: ImportRowFacturaResponse;
  meId: number | null;
  onTake: () => void;
  onRelease: () => void;
  onEdit: () => void;
  onRevalidate: () => void;
  onApply: () => void;
  onDelete: () => void;
};

/**
 * Mirrors the import screen: only CONFLICT/INVALID rows can be taken, and only the user who took a
 * row edits, revalidates, applies, deletes or releases it. A row the gate sent to review
 * ("Revisión manual: …") becomes READY on revalidate once someone has checked it.
 */
function RowActions({ row, meId, onTake, onRelease, onEdit, onRevalidate, onApply, onDelete }: RowActionsProps) {
  const takenBy = row.asignadoAId ?? null;
  const mine = takenBy != null && meId != null && takenBy === meId;
  const problem = row.estado === "INVALID" || row.estado === "CONFLICT";

  if (takenBy != null && !mine) {
    return <span className="text-xs text-gray-400">En revisión por {row.asignadoANombre ?? "otro usuario"}</span>;
  }
  if (!mine) {
    return problem ? (
      <IconButton title="Tomar para revisar" className="text-gray-700 hover:bg-gray-100" onClick={onTake}>
        <Hand className="h-3.5 w-3.5" />
      </IconButton>
    ) : null;
  }
  return (
    <>
      <IconButton title="Editar" className="text-gray-700 hover:bg-gray-100" onClick={onEdit}>
        <Pencil className="h-3.5 w-3.5" />
      </IconButton>
      {row.estado === "READY" ? (
        <IconButton title="Aplicar" className="text-emerald-600 hover:bg-emerald-50" onClick={onApply}>
          <Check className="h-3.5 w-3.5" />
        </IconButton>
      ) : (
        <IconButton title="Revalidar (ya la revisé)" className="text-blue-600 hover:bg-blue-50" onClick={onRevalidate}>
          <RotateCcw className="h-3.5 w-3.5" />
        </IconButton>
      )}
      {problem && (
        <IconButton title="Descartar" className="text-red-500 hover:bg-red-50" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" />
        </IconButton>
      )}
      <IconButton title="Soltar" className="text-gray-500 hover:bg-gray-100" onClick={onRelease}>
        <Undo2 className="h-3.5 w-3.5" />
      </IconButton>
    </>
  );
}

function IconButton({
  title,
  className,
  onClick,
  children,
}: {
  title: string;
  className: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button size="icon" variant="ghost" className={cn("h-7 w-7", className)} onClick={onClick} title={title}>
      {children}
    </Button>
  );
}
