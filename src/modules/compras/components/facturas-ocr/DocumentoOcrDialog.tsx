import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useApi } from "@/hooks/useApi";
import { ApiError } from "@/lib/api-client";
import type { ImportRowFacturaResponse } from "@/domain/dto/imports/facturas/ImportRowFacturaResponse";

type Props = {
  /** `/compras/import/facturas/jobs/{jobId}` of the row's job. */
  jobPath: string | null;
  row: ImportRowFacturaResponse | null;
  onClose: () => void;
};

type Resultado =
  | { kind: "ok"; url: string; tipo: string }
  | { kind: "error"; message: string };

/**
 * The original PDF/image TEC5 read, streamed through App Back (`/archivo`, LPC-163). Fetched with
 * the session token, so it goes through a blob URL rather than a plain link.
 */
export function DocumentoOcrDialog({ jobPath, row, onClose }: Props) {
  const { get } = useApi();
  // Keyed by row: a result for another row means this one is still loading.
  const [resultado, setResultado] = useState<{ rowId: number; r: Resultado } | null>(null);
  const estado = row && resultado?.rowId === row.id ? resultado.r : null;

  useEffect(() => {
    if (!row || !jobPath) return;
    let url: string | null = null;
    let cancelled = false;
    get(`${jobPath}/rows/${row.id}/archivo`)
      .then((res) => res.blob())
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setResultado({ rowId: row.id, r: { kind: "ok", url, tipo: blob.type || row.archivoTipo || "" } });
      })
      .catch((err) => {
        if (cancelled) return;
        const message =
          err instanceof ApiError && err.status === 404
            ? "TEC5 no tiene el documento de esta factura."
            : err instanceof ApiError && err.status === 502
              ? "No se pudo obtener el documento de TEC5. Probá de nuevo en unos minutos."
              : err instanceof Error
                ? err.message
                : "No se pudo cargar el documento.";
        setResultado({ rowId: row.id, r: { kind: "error", message } });
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [get, jobPath, row]);

  const nombre = `factura-${row?.numeroFactura ?? row?.id ?? "ocr"}`;

  return (
    <Dialog open={row != null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Documento {row?.numeroFactura ? `— ${row.numeroFactura}` : ""}</DialogTitle>
          <DialogDescription>
            Lo que leyó TEC5. Compará proveedor, número, fecha y monto antes de aplicar.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-[60vh] rounded-md border bg-gray-50 flex items-center justify-center overflow-hidden">
          {estado == null && <Spinner />}
          {estado?.kind === "error" && (
            <p className="px-6 text-sm text-red-600 text-center">{estado.message}</p>
          )}
          {estado?.kind === "ok" &&
            (estado.tipo.startsWith("image/") ? (
              <img src={estado.url} alt={nombre} className="max-h-[70vh] max-w-full object-contain" />
            ) : (
              <iframe src={estado.url} title={nombre} className="h-[70vh] w-full" />
            ))}
        </div>
        {estado?.kind === "ok" && (
          <div className="flex justify-end">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <a href={estado.url} download={nombre}>
                <Download className="h-4 w-4" />
                Descargar
              </a>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
