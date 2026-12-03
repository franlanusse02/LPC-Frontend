import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useApi } from "@/hooks/useApi";
import type { ComedorResponse } from "@/domain/dto/comedor/ComedorResponse";
import type { PuntoDeVentaResponse } from "@/domain/dto/pto-venta/PuntoDeVentaResponse";
import type { ProveedorResponse } from "@/domain/dto/proveedor/ProveedorResponse";
import type { ImportRowFacturaResponse } from "@/domain/dto/imports/facturas/ImportRowFacturaResponse";
import type { PatchImportRowFacturaRequest } from "@/domain/dto/imports/facturas/PatchImportRowFacturaRequest";

type Props = {
  /** `/compras/import/facturas/jobs/{jobId}` of the row's job. */
  jobPath: string | null;
  row: ImportRowFacturaResponse | null;
  onClose: () => void;
  onSaved: () => void;
};

const str = (v: unknown) => (v == null ? "" : String(v));

/**
 * Edits an AutoFacturaImport row the user has taken. The backend PATCH replaces every field, so
 * whatever this form doesn't show (banco, medio de pago, dates, número de operación) is sent back
 * as the row has it. Saving PATCHes and then revalidates, so the user sees right away whether the
 * row can be applied.
 */
export function FacturaOcrRowEditor({ jobPath, row, onClose, onSaved }: Props) {
  const { get, patch, post } = useApi();
  const [proveedores, setProveedores] = useState<ProveedorResponse[]>([]);
  const [comedores, setComedores] = useState<ComedorResponse[]>([]);
  const [puntosDeVenta, setPuntosDeVenta] = useState<PuntoDeVentaResponse[]>([]);

  const [proveedorId, setProveedorId] = useState("");
  const [comedorId, setComedorId] = useState("");
  const [puntoDeVentaId, setPuntoDeVentaId] = useState("");
  const [numeroFactura, setNumeroFactura] = useState("");
  const [fechaFactura, setFechaFactura] = useState("");
  const [monto, setMonto] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!row) return;
    Promise.all([
      get("/compras/proveedores").then((r) => r.json()),
      get("/catalogo/comedores").then((r) => r.json()),
      get("/catalogo/comedores/puntos-de-venta").then((r) => r.json()),
    ])
      .then(([p, c, pv]) => {
        setProveedores(Array.isArray(p) ? p : []);
        setComedores(Array.isArray(c) ? c : []);
        setPuntosDeVenta(Array.isArray(pv) ? pv : []);
      })
      .catch(() => toast.error("No se pudieron cargar proveedores, comedores o puntos de venta."));
  }, [get, row]);

  useEffect(() => {
    if (!row) return;
    setProveedorId(str(row.proveedorId));
    setComedorId(str(row.comedorId));
    setPuntoDeVentaId(str(row.puntoDeVentaComedorId));
    setNumeroFactura(str(row.numeroFactura));
    setFechaFactura(str(row.fechaFactura));
    setMonto(str(row.monto));
  }, [row]);

  const puntosDelComedor = useMemo(
    () => puntosDeVenta.filter((pv) => String(pv.comedorId) === comedorId),
    [puntosDeVenta, comedorId],
  );

  const handleComedor = (value: string) => {
    setComedorId(value);
    if (!puntosDeVenta.some((pv) => String(pv.id) === puntoDeVentaId && String(pv.comedorId) === value)) {
      setPuntoDeVentaId("");
    }
  };

  const handleSave = async () => {
    if (!row || !jobPath) return;
    const montoNum = monto.trim() === "" ? null : Number(monto.replace(",", "."));
    if (montoNum != null && !Number.isFinite(montoNum)) {
      toast.error("El monto no es un número válido.");
      return;
    }
    const body: PatchImportRowFacturaRequest = {
      version: row.version,
      proveedorId: proveedorId ? Number(proveedorId) : null,
      comedorId: comedorId ? Number(comedorId) : null,
      puntoDeVentaComedorId: puntoDeVentaId ? Number(puntoDeVentaId) : null,
      numeroFactura: numeroFactura.trim() || null,
      fechaFactura: fechaFactura || null,
      monto: montoNum,
      // Not editable here; sent back unchanged because the PATCH replaces every field.
      bancoId: row.bancoId,
      medioPago: row.medioPago,
      fechaCarga: row.fechaCarga,
      fechaEmision: row.fechaEmision,
      fechaPago: row.fechaPago,
      numeroOperacion: row.numeroOperacion,
    };
    setSaving(true);
    try {
      const saved = (await (await patch(`${jobPath}/rows/${row.id}`, body)).json()) as ImportRowFacturaResponse;
      const revalidated = (await (
        await post(`${jobPath}/rows/${row.id}/revalidar`, { version: saved.version })
      ).json()) as ImportRowFacturaResponse;
      toast(revalidated.estado === "READY" ? "Factura lista para aplicar" : "Guardada, todavía tiene errores", {
        description: revalidated.estado === "READY" ? undefined : revalidated.errors ?? undefined,
      });
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar la factura.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={row != null} onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Revisar factura {row?.numeroFactura ?? ""}</DialogTitle>
          <DialogDescription>
            Corregí lo que TEC5 leyó mal. Al guardar se revalida; si queda lista, aplicala desde la tabla.
          </DialogDescription>
        </DialogHeader>

        {row && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-600">
            <dt className="font-medium">Proveedor leído</dt>
            <dd className="truncate">
              {row.proveedorNombre ?? "—"} {row.proveedorCuitRaw ? `(${row.proveedorCuitRaw})` : ""}
            </dd>
            <dt className="font-medium">CUIT cliente</dt>
            <dd>{row.clienteCuitRaw ?? "—"}</dd>
            <dt className="font-medium">Carpeta</dt>
            <dd className="truncate">{row.ocrSourceRaw ?? "sin carpeta"}</dd>
            <dt className="font-medium">Confianza / moneda</dt>
            <dd>
              {row.ocrConfidence != null ? `${row.ocrConfidence}%` : "—"} · {row.moneda ?? "—"}
            </dd>
          </dl>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1 text-sm sm:col-span-2">
            <span className="font-medium">Proveedor</span>
            <Combobox
              options={proveedores.map((p) => ({ value: String(p.id), label: `${p.nombre} (${p.taxId})` }))}
              value={proveedorId}
              onChange={setProveedorId}
              placeholder="Seleccionar proveedor..."
            />
          </div>
          <div className="space-y-1 text-sm">
            <span className="font-medium">Comedor</span>
            <Combobox
              options={comedores.map((c) => ({ value: String(c.id), label: c.nombre }))}
              value={comedorId}
              onChange={handleComedor}
              placeholder="Seleccionar comedor..."
            />
          </div>
          <div className="space-y-1 text-sm">
            <span className="font-medium">Punto de venta</span>
            <Combobox
              options={puntosDelComedor.map((pv) => ({ value: String(pv.id), label: pv.nombre }))}
              value={puntoDeVentaId}
              onChange={setPuntoDeVentaId}
              placeholder={comedorId ? "Seleccionar punto de venta..." : "Elegí un comedor primero"}
              disabled={!comedorId}
            />
          </div>
          <label className="space-y-1 text-sm">
            <span className="font-medium">N° factura</span>
            <Input value={numeroFactura} onChange={(e) => setNumeroFactura(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Fecha factura</span>
            <Input type="date" value={fechaFactura} onChange={(e) => setFechaFactura(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Monto</span>
            <Input value={monto} onChange={(e) => setMonto(e.target.value)} inputMode="decimal" />
          </label>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Spinner className="mr-1" /> : null}
            Guardar y revalidar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
