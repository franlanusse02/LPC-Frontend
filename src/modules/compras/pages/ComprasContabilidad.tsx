import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useApi } from "@/hooks/useApi";
import { cn, fmtCurrency } from "@/lib/utils";
import { StatCard } from "@/modules/cierres/components/CierreStat";
import {
  ArrowLeft,
  Ban,
  ChevronDown,
  ChevronUp,
  CircleDollarSign,
  Download,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Undo2,
} from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DataTable, SortableTh } from "@/components/data-table";
import { Pagination } from "@/components/Pagination";
import { FacturasStatusFilter } from "../components/filters/FacturasStatusFilter";
import { EmitirFacturaModal } from "../components/EmitirFacturaModal";
import { AnularFacturaModal } from "../components/AnularFacturaModal";
import { PagarFacturaModal } from "../components/PagarFacturaModal";
import { toast } from "sonner";
import { useExpandableRows } from "@/hooks/useExpandableRows";
import { useRowSelection } from "@/hooks/useRowSelection";
import { BulkActionModal } from "@/components/BulkActionModal";
import { handleBulkResponse } from "@/lib/bulk-utils";
import type { BulkActionResponse } from "@/domain/dto/shared/BulkActionResponse";
import type { Page } from "@/domain/dto/shared/Page";
import { exportToXlsx, type ExportColumn } from "@/lib/exportXlsx";
import { flattenWithLines, groupedColumns, isParentRow } from "@/lib/exportGrouped";
import type { OrdenDeCompraItemResponse } from "@/domain/dto/orden-compra/OrdenDeCompraItemResponse";
import type { FacturaProveedorResponse } from "@/domain/dto/compra/FacturaProveedorResponse";
import type { FacturaPuntoDeVentaMontoResponse } from "@/domain/dto/compra/FacturaPuntoDeVentaMontoResponse";
import type { FacturaProveedorStatsResponse } from "@/domain/dto/compra/FacturaProveedorStatsResponse";
import type { OrdenDeCompraStatsResponse } from "@/domain/dto/orden-compra/OrdenDeCompraStatsResponse";
import type { ComedorResponse } from "@/domain/dto/comedor/ComedorResponse";
import {
  ListFilters,
  type ListFilterState,
} from "@/components/ListFilters";
import { defaultFilters } from "@/components/list-filter-defaults";
import { FacturasOcrTab } from "../components/facturas-ocr/FacturasOcrTab";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { KpiCard } from "@/components/KpiCard";
import { OrdenesDeCompraTable } from "../components/OrdenesDeCompraTable";
import { downloadPdf } from "@/lib/download";
import type { OrdenDeCompraResponse } from "@/domain/dto/orden-compra/OrdenDeCompraResponse";
import { buildQuery } from "@/lib/query-string";
import { useExportAll } from "@/hooks/useExportAll";

const ESTADO_STYLES: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  ANULADA: { label: "Anulada", bg: "bg-red-100", text: "text-red-600" },
  EMITIDA: { label: "Emitida", bg: "bg-blue-100", text: "text-blue-700" },
  PAGADA: { label: "Pagada", bg: "bg-emerald-100", text: "text-emerald-700" },
  PENDIENTE: { label: "Pendiente", bg: "bg-amber-100", text: "text-amber-700" },
};

type StatusFilter = "all" | "PENDIENTE" | "EMITIDA" | "PAGADA" | "ANULADA";

const SORT_KEY_TO_ENTITY: Record<string, string> = {
  numero: "numeroFactura",
};

export default function ComprasContabilidad() {
  const navigate = useNavigate();
  const { get, post, patch, del } = useApi();

  const [emitirFactura, setEmitirFactura] =
    useState<FacturaProveedorResponse | null>(null);
  const [anularFactura, setAnularFactura] =
    useState<FacturaProveedorResponse | null>(null);
  const [pagarFactura, setPagarFactura] =
    useState<FacturaProveedorResponse | null>(null);

  const [proveedores, setProveedores] = useState<
    { id: number; nombre: string; taxId: string }[]
  >([]);
  const [comedores, setComedores] = useState<ComedorResponse[]>([]);
  const [activeTab, setActiveTab] = useState<"facturas" | "ordenes" | "ocr">("facturas");

  const [listFilters, setListFiltersRaw] = useState<ListFilterState>(defaultFilters);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [sortKey, setSortKey] = useState("fechaFactura");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const [pageData, setPageData] = useState<Page<FacturaProveedorResponse> | null>(null);
  const [stats, setStats] = useState<FacturaProveedorStatsResponse | null>(null);

  const facturas = pageData?.content ?? [];
  const { exporting, fetchAll } = useExportAll<FacturaProveedorResponse>("/compras/facturas/proveedor");

  const [ordenPageData, setOrdenPageData] = useState<Page<OrdenDeCompraResponse> | null>(null);
  const [ordenStats, setOrdenStats] = useState<OrdenDeCompraStatsResponse | null>(null);
  const { exporting: exportingOrdenes, fetchAll: fetchAllOrdenes } =
    useExportAll<OrdenDeCompraResponse>("/compras/ordenes-de-compra");
  const [ordenStatusFilter, setOrdenStatusFilter] = useState<"all" | "PENDIENTE" | "APROBADA" | "ENVIADA" | "CANCELADA">("all");
  const [ordenSearchInput, setOrdenSearchInput] = useState("");
  const [ordenSearch, setOrdenSearch] = useState("");
  const [ordenPage, setOrdenPage] = useState(0);
  const [ordenSize, setOrdenSize] = useState(20);
  const [ordenSortKey, setOrdenSortKey] = useState("fecha");
  const [ordenSortDir, setOrdenSortDir] = useState<"asc" | "desc">("desc");

  const ordenes = ordenPageData?.content ?? [];

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const t = setTimeout(() => {
      setOrdenSearch(ordenSearchInput);
      setOrdenPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [ordenSearchInput]);

  const handleOrdenStatusChange = (next: "all" | "PENDIENTE" | "APROBADA" | "ENVIADA" | "CANCELADA") => {
    setOrdenStatusFilter(next);
    setOrdenPage(0);
  };

  const handleOrdenSizeChange = (next: number) => {
    setOrdenSize(next);
    setOrdenPage(0);
  };

  const handleOrdenSort = (key: string) => {
    if (key === ordenSortKey) setOrdenSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setOrdenSortKey(key);
      setOrdenSortDir("asc");
    }
    setOrdenPage(0);
  };

  const fetchOrdenes = useCallback(() => {
    const qs = buildQuery({
      comedorId: listFilters.comedorId || undefined,
      fechaInicio: listFilters.desde,
      fechaFin: listFilters.hasta,
      search: ordenSearch || undefined,
      estado: ordenStatusFilter === "all" ? undefined : ordenStatusFilter,
      page: ordenPage,
      size: ordenSize,
      sort: `${ordenSortKey},${ordenSortDir}`,
    });
    return get(`/compras/ordenes-de-compra${qs}`).then((r) => r.json()).then(setOrdenPageData);
  }, [get, listFilters.comedorId, listFilters.desde, listFilters.hasta, ordenSearch, ordenStatusFilter, ordenPage, ordenSize, ordenSortKey, ordenSortDir]);

  const fetchOrdenStats = useCallback(() => {
    const qs = buildQuery({
      comedorId: listFilters.comedorId || undefined,
      fechaInicio: listFilters.desde,
      fechaFin: listFilters.hasta,
      search: ordenSearch || undefined,
    });
    return get(`/compras/ordenes-de-compra/stats${qs}`).then((r) => r.json()).then(setOrdenStats);
  }, [get, listFilters.comedorId, listFilters.desde, listFilters.hasta, ordenSearch]);

  useEffect(() => {
    fetchOrdenes();
  }, [fetchOrdenes]);

  useEffect(() => {
    fetchOrdenStats();
  }, [fetchOrdenStats]);

  const handleDownloadPdf = async (o: OrdenDeCompraResponse) => {
    try {
      await downloadPdf(get, `/compras/ordenes-de-compra/${o.id}/pdf`, `orden-${o.nroOrden}.pdf`);
    } catch {
      toast.error("No se pudo descargar el PDF");
    }
  };

  const applyOrdenAction = async (
    o: OrdenDeCompraResponse,
    action: "aprobar" | "enviar" | "cancelar",
    successMsg: string,
  ) => {
    try {
      await patch(`/compras/ordenes-de-compra/${o.id}/${action}`, {});
      toast(successMsg);
      fetchOrdenes();
      fetchOrdenStats();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo realizar la acción");
    }
  };

  const handleFiltersChange = (next: ListFilterState) => {
    setListFiltersRaw(next);
    setPage(0);
  };

  const handleStatusChange = (next: StatusFilter) => {
    setStatusFilter(next);
    setPage(0);
  };

  const handleSizeChange = (next: number) => {
    setSize(next);
    setPage(0);
  };

  const handleSort = (key: string) => {
    if (key === sortKey) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(0);
  };

  const fetchList = useCallback(() => {
    const qs = buildQuery({
      comedorId: listFilters.comedorId || undefined,
      fechaInicio: listFilters.desde,
      fechaFin: listFilters.hasta,
      dateField: listFilters.dateField,
      search: search || undefined,
      estado: statusFilter === "all" ? undefined : statusFilter,
      page,
      size,
      sort: `${SORT_KEY_TO_ENTITY[sortKey] ?? sortKey},${sortDir}`,
    });
    return get(`/compras/facturas/proveedor${qs}`).then((r) => r.json()).then(setPageData);
  }, [get, listFilters.comedorId, listFilters.desde, listFilters.hasta, listFilters.dateField, search, statusFilter, page, size, sortKey, sortDir]);

  const fetchStats = useCallback(() => {
    const qs = buildQuery({
      comedorId: listFilters.comedorId || undefined,
      fechaInicio: listFilters.desde,
      fechaFin: listFilters.hasta,
      dateField: listFilters.dateField,
      search: search || undefined,
    });
    return get(`/compras/facturas/proveedor/stats${qs}`).then((r) => r.json()).then(setStats);
  }, [get, listFilters.comedorId, listFilters.desde, listFilters.hasta, listFilters.dateField, search]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleEmitir = async (
    facturaId: number,
    fechaEmision: string,
    fechaPago: string | null,
  ) => {
    try {
      await patch(`/compras/facturas/proveedor/${facturaId}/emitir`, {
        fechaEmision,
        fechaPago,
      });
      toast("Factura emitida");
      fetchList();
      fetchStats();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo emitir la factura");
      throw err;
    }
  };

  const handleAnular = async (facturaId: number, motivo: string) => {
    try {
      await del(`/compras/facturas/proveedor/${facturaId}`, {
        body: JSON.stringify({ motivo }),
      });
      toast("Factura anulada");
      fetchList();
      fetchStats();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo anular la factura");
      throw err;
    }
  };

  const handlePagar = async (
    facturaId: number,
    fechaPago: string,
    numeroOperacion: string,
  ) => {
    try {
      await patch(`/compras/facturas/proveedor/${facturaId}/pagar`, {
        fechaPago,
        numeroOperacion,
      });
      toast("Pago registrado");
      fetchList();
      fetchStats();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo registrar el pago");
      throw err;
    }
  };

  const handleRevertirPago = async (facturaId: number) => {
    try {
      await patch(`/compras/facturas/proveedor/${facturaId}/revertir-pago`, {});
      toast("Pago revertido");
      fetchList();
      fetchStats();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo revertir el pago");
    }
  };

  const handleDesanular = async (facturaId: number) => {
    try {
      await patch(`/compras/facturas/proveedor/${facturaId}/desanular`, {});
      toast("Factura desanulada");
      fetchList();
      fetchStats();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo desanular la factura");
    }
  };

  useEffect(() => {
    get("/compras/proveedores")
      .then((r) => r.json())
      .then(setProveedores);
  }, [get]);

  useEffect(() => {
    get("/catalogo/comedores")
      .then((r) => r.json())
      .then(setComedores);
  }, [get]);

  const proveedorNameById = useMemo(
    () => Object.fromEntries(proveedores.map((p) => [p.id, p.nombre])),
    [proveedores],
  );

  const proveedorTaxById = useMemo(
    () => Object.fromEntries(proveedores.map((p) => [p.id, p.taxId])),
    [proveedores],
  );

  const comedorNameById = useMemo(
    () => Object.fromEntries(comedores.map((c) => [c.id, c.nombre])),
    [comedores],
  );

  const posNameById = useMemo(() => {
    const map: Record<number, string> = {};
    for (const c of comedores) {
      for (const pv of c.puntosDeVenta ?? []) {
        map[pv.id] = pv.nombre;
      }
    }
    return map;
  }, [comedores]);

  const sortProps = { sortKey, sortDir, onSort: handleSort };

  const expansion = useExpandableRows();
  const selection = useRowSelection();

  const [bulkEmitir, setBulkEmitir] = useState(false);
  const [bulkPagar, setBulkPagar] = useState(false);
  const [bulkAnular, setBulkAnular] = useState(false);
  const [bulkFechaEmision, setBulkFechaEmision] = useState("");
  const [bulkFechaPago, setBulkFechaPago] = useState("");
  const [bulkNumeroOp, setBulkNumeroOp] = useState("");
  const [bulkMotivo, setBulkMotivo] = useState("");

  const selectedFacturas = facturas.filter((f) => selection.selected.has(f.id));

  const bulkPagarPrefill = useMemo(() => {
    const ops = selectedFacturas.map((f) => f.numeroOperacion ?? "");
    const fechas = selectedFacturas.map((f) => f.fechaPago ?? "");
    const opAllSame = ops.every((o) => o === ops[0]);
    const fechaAllSame = fechas.every((d) => d === fechas[0]);
    return {
      op: opAllSame ? ops[0] : "",
      fecha: fechaAllSame ? fechas[0] : "",
      opDiffer: !opAllSame,
      fechaDiffer: !fechaAllSame,
    };
  }, [selectedFacturas]);

  const openBulkPagar = () => {
    setBulkFechaPago(bulkPagarPrefill.fecha);
    setBulkNumeroOp(bulkPagarPrefill.op);
    setBulkPagar(true);
  };
  const allPendiente = selectedFacturas.length > 0 && selectedFacturas.every((f) => f.estado === "PENDIENTE");
  const allEmitida = selectedFacturas.length > 0 && selectedFacturas.every((f) => f.estado === "EMITIDA");
  const allAnulable = selectedFacturas.length > 0 && selectedFacturas.every((f) => f.estado === "PENDIENTE" || f.estado === "EMITIDA");

  const selectableIds = facturas
    .filter((f) => f.estado !== "ANULADA" && f.estado !== "PAGADA")
    .map((f) => f.id);

  const isFiltered = !!stats && stats.montoTotalActivo !== stats.montoFiltradoActivo;

  const analyticsFilters = useMemo(
    () => ({
      fechaInicio: listFilters.desde || undefined,
      fechaFin: listFilters.hasta || undefined,
      comedorId: listFilters.comedorId || undefined,
      puntoDeVentaIds: listFilters.puntoDeVentaIds.length ? listFilters.puntoDeVentaIds : undefined,
    }),
    [listFilters],
  );

  const handleBulkEmitir = async () => {
    const res = await post("/compras/facturas/proveedor/bulk/emitir", {
      ids: [...selection.selected],
      fechaEmision: bulkFechaEmision || null,
      fechaPago: bulkFechaPago || null,
      numeroOperacion: bulkNumeroOp || null,
    }).then((r) => r.json() as Promise<BulkActionResponse>);
    handleBulkResponse(res, "Emisión");
    selection.clear();
    fetchList();
    fetchStats();
    setBulkFechaEmision("");
    setBulkFechaPago("");
    setBulkNumeroOp("");
  };

  const handleBulkPagar = async () => {
    const res = await post("/compras/facturas/proveedor/bulk/pagar", {
      ids: [...selection.selected],
      fechaPago: bulkFechaPago || null,
      numeroOperacion: bulkNumeroOp.trim() || null,
    }).then((r) => r.json() as Promise<BulkActionResponse>);
    handleBulkResponse(res, "Pago");
    selection.clear();
    fetchList();
    fetchStats();
    setBulkFechaPago("");
    setBulkNumeroOp("");
  };

  const handleBulkAnular = async () => {
    const res = await post("/compras/facturas/proveedor/bulk/anular", {
      ids: [...selection.selected],
      motivo: bulkMotivo,
    }).then((r) => r.json() as Promise<BulkActionResponse>);
    handleBulkResponse(res, "Anulación");
    selection.clear();
    fetchList();
    fetchStats();
    setBulkMotivo("");
  };

  const exportColumns: ExportColumn<FacturaProveedorResponse>[] = [
    { key: (f) => new Date(f.creadoEn).toLocaleString("es-AR", {
      timeZone: "America/Argentina/Buenos_Aires",
      day: "2-digit", month: "2-digit", year: "2-digit",
      hour: "2-digit", minute: "2-digit",
      hour12: false,
    }), header: "Fecha de Carga" },
    { key: "id", header: "ID" },
    { key: "numero", header: "Nº Factura" },
    { key: (f) => proveedorNameById[f.proveedorId] ?? f.proveedorId, header: "Proveedor" },
    { key: (f) => proveedorTaxById[f.proveedorId] ?? "", header: "CUIT" },
    { key: (f) => comedorNameById[f.comedorId] ?? f.comedorId, header: "Comedor" },
    { key: "fechaFactura", header: "Fecha Factura" },
    { key: "monto", header: "Monto" },
    { key: "estado", header: "Estado" },
    { key: "medioPago", header: "Medio de Pago" },
    { key: "fechaEmision", header: "Fecha Emisión" },
    { key: "fechaPago", header: "Fecha Pago" },
    { key: "numeroOperacion", header: "Nº Operación" },
    { key: "bancoNombre", header: "Banco" },
    { key: "comentarios", header: "Comentarios" },
    { key: (f) => (f.puntoDeVentaComedor ?? []).map((s) => posNameById[s.puntoDeVentaId] ?? `Punto de venta #${s.puntoDeVentaId}`).join(", "), header: "Puntos de Venta" },
    { key: "creadoPorNombre", header: "Creado por" },
  ];

  // One bold row per factura (with its Monto), then one row per punto de venta
  // split repeating the factura's identifying columns. See lib/exportGrouped.ts.
  const facturaGroupedColumns = groupedColumns<FacturaProveedorResponse, FacturaPuntoDeVentaMontoResponse>(
    exportColumns,
    {
      replace: "Puntos de Venta",
      repeat: ["ID", "Nº Factura", "Proveedor", "Comedor", "Fecha Factura"],
      lineColumns: [
        { header: "Punto de Venta", value: (s) => posNameById[s.puntoDeVentaId] ?? `Punto de venta #${s.puntoDeVentaId}` },
        { header: "Monto PdV", value: (s) => s.monto },
      ],
    },
  );

  // Anuladas only go in the export when the user is looking at the Anuladas view.
  const exportFacturas = (data: FacturaProveedorResponse[], filename: string) =>
    exportToXlsx({
      data: flattenWithLines(
        statusFilter === "ANULADA" ? data : data.filter((f) => f.estado !== "ANULADA"),
        (f) => f.puntoDeVentaComedor ?? [],
      ),
      columns: facturaGroupedColumns,
      filename,
      boldRow: isParentRow,
    });

  const handleExport = async () => {
    const segments = ["compras"];
    if (statusFilter !== "all") segments.push(statusFilter);
    if (listFilters.comedorId) segments.push(`comedor-${listFilters.comedorId}`);
    if (listFilters.desde) segments.push(`desde-${listFilters.desde}`);
    if (listFilters.hasta) segments.push(`hasta-${listFilters.hasta}`);

    if (selection.count > 0) {
      const data = facturas.filter((f) => selection.selected.has(f.id));
      exportFacturas(data, segments.join("-"));
      return;
    }

    try {
      const data = await fetchAll({
        comedorId: listFilters.comedorId || undefined,
        fechaInicio: listFilters.desde,
        fechaFin: listFilters.hasta,
        dateField: listFilters.dateField,
        search: search || undefined,
        estado: statusFilter === "all" ? undefined : statusFilter,
      });
      exportFacturas(data, segments.join("-"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo exportar");
    }
  };

  const ordenExportColumns: ExportColumn<OrdenDeCompraResponse>[] = [
    { key: "nroOrden", header: "Nº Orden" },
    { key: "fecha", header: "Fecha" },
    { key: "proveedorNombre", header: "Proveedor" },
    { key: "proveedorCuit", header: "CUIT Proveedor" },
    { key: "comedorName", header: "Sucursal" },
    { key: "sociedadNombre", header: "Empresa Solicitante" },
    { key: "sociedadCuit", header: "CUIT Empresa Solicitante" },
    { key: "solicitante", header: "Solicitante" },
    { key: "fechaEstimadaEntrega", header: "Fecha Estimada Entrega" },
    { key: "fechaRecepcion", header: "Fecha Recepción" },
    { key: "plazoEntrega", header: "Plazo Entrega" },
    { key: "condicionEntrega", header: "Condición Entrega" },
    { key: "tipoFactura", header: "Tipo Factura" },
    { key: "estado", header: "Estado" },
    { key: "subtotal", header: "Subtotal" },
    { key: "descuento", header: "Descuento" },
    { key: "total", header: "Total" },
    { key: "observaciones", header: "Observaciones" },
    { key: (o) => o.items.map((i) => `${i.nombre} x${i.cantidad}`).join(", "), header: "Items" },
  ];

  // One bold row per orden (with its totals), then one row per item repeating
  // the orden's identifying columns. See lib/exportGrouped.ts.
  const ordenGroupedColumns = groupedColumns<OrdenDeCompraResponse, OrdenDeCompraItemResponse>(
    ordenExportColumns,
    {
      replace: "Items",
      repeat: ["Nº Orden", "Fecha", "Proveedor", "Sucursal"],
      lineColumns: [
        { header: "Código", value: (i) => i.codigo },
        { header: "Item", value: (i) => i.nombre },
        { header: "Cantidad", value: (i) => i.cantidad },
        { header: "Precio unitario", value: (i) => i.precioUnitario },
        { header: "Subtotal item", value: (i) => i.total },
      ],
    },
  );

  const handleExportOrdenes = async () => {
    const segments = ["ordenes-de-compra"];
    if (ordenStatusFilter !== "all") segments.push(ordenStatusFilter);
    if (listFilters.comedorId) segments.push(`comedor-${listFilters.comedorId}`);
    if (listFilters.desde) segments.push(`desde-${listFilters.desde}`);
    if (listFilters.hasta) segments.push(`hasta-${listFilters.hasta}`);
    try {
      const data = await fetchAllOrdenes({
        comedorId: listFilters.comedorId || undefined,
        fechaInicio: listFilters.desde,
        fechaFin: listFilters.hasta,
        search: ordenSearch || undefined,
        estado: ordenStatusFilter === "all" ? undefined : ordenStatusFilter,
      });
      // Canceladas only go in the export when the user is looking at the Canceladas view.
      exportToXlsx({
        data: flattenWithLines(
          ordenStatusFilter === "CANCELADA" ? data : data.filter((o) => o.estado !== "CANCELADA"),
          (o) => o.items,
        ),
        columns: ordenGroupedColumns,
        filename: segments.join("-"),
        boldRow: isParentRow,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo exportar");
    }
  };

  return (
    <div className="px-4 sm:px-8 lg:px-18 py-8">
      <div className="max-w-7xl mx-auto">
        <Button variant="ghost" onClick={() => navigate("/contabilidad")}>
          <ArrowLeft className="h-4 w-4" />
          Volver
        </Button>
      </div>

      {activeTab === "facturas" ? (
        <div className="mx-auto max-w-7xl grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-3 pb-4">
          <StatCard label="Total facturas" value={stats?.total ?? 0} />
          <StatCard label="Activas" value={(stats?.total ?? 0) - (stats?.anuladas ?? 0)} accent="emerald" />
          <StatCard label="Anuladas" value={stats?.anuladas ?? 0} accent="red" />
          <StatCard label="Monto total" value={fmtCurrency(stats?.montoTotalActivo ?? 0)} />
          <StatCard
            label={isFiltered ? "Monto filtrado" : "Monto activo"}
            value={fmtCurrency(stats?.montoFiltradoActivo ?? 0)}
            accent={isFiltered ? "blue" : undefined}
          />
          <KpiCard
            title="Monto estimado OC"
            endpoint="/analytics/contabilidad/ordenes-compra/monto-estimado"
            filters={analyticsFilters}
            format="currency"
            valueExtractor={(d) =>
              typeof d === "number" ? d : ((d as { total?: number })?.total ?? 0)
            }
          />
        </div>
      ) : activeTab === "ordenes" ? (
        <div className="mx-auto max-w-7xl grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-3 pb-4">
          <StatCard label="Total órdenes" value={ordenStats?.total ?? 0} />
          <StatCard label="Pendientes" value={ordenStats?.pendientes ?? 0} accent="blue" />
          <StatCard label="Enviadas" value={ordenStats?.enviadas ?? 0} accent="emerald" />
          <StatCard label="Canceladas" value={ordenStats?.canceladas ?? 0} accent="red" />
          <StatCard label="Monto total" value={fmtCurrency(ordenStats?.montoTotalActivo ?? 0)} />
        </div>
      ) : null}

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "facturas" | "ordenes" | "ocr")} className="mx-auto max-w-7xl">
        <TabsList className="mb-4 px-1">
          <TabsTrigger value="facturas">Facturas</TabsTrigger>
          <TabsTrigger value="ordenes">Órdenes de Compra</TabsTrigger>
          <TabsTrigger value="ocr">Facturas OCR</TabsTrigger>
        </TabsList>

        {/* LPC-290: facturas read by TEC5 (AutoFacturaImport) that need a person. */}
        <TabsContent value="ocr">
          <FacturasOcrTab />
        </TabsContent>

        <TabsContent value="ordenes">
          <Card className="py-6 border-0 shadow-md rounded-xl">
            <CardHeader className="border-b px-6 py-4">
              <div className="w-full flex flex-row justify-between">
                <CardTitle className="text-xl font-bold text-gray-800">
                  Órdenes de Compra
                </CardTitle>
                <Button
                  size="sm"
                  onClick={() => navigate("/contabilidad/compras/ordenes/nueva")}
                  className="gap-2 px-4 py-2 text-sm font-semibold uppercase tracking-wide hover:scale-105 transition"
                >
                  <Plus className="h-4 w-4" /> Nueva Orden
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <OrdenesDeCompraTable
                ordenes={ordenes}
                toolbarRight={
                  <Button variant="outline" size="sm" onClick={handleExportOrdenes} disabled={exportingOrdenes}>
                    {exportingOrdenes ? <Loader2 className="size-4 mr-1.5 animate-spin" /> : <Download className="size-4 mr-1.5" />}
                    Exportar Excel
                  </Button>
                }
                onDownloadPdf={handleDownloadPdf}
                onEdit={(o) => navigate(`/contabilidad/compras/ordenes/${o.id}/editar`)}
                onAprobar={(o) => applyOrdenAction(o, "aprobar", "Orden aprobada")}
                onEnviar={(o) => applyOrdenAction(o, "enviar", "Orden enviada")}
                onCancelar={(o) => applyOrdenAction(o, "cancelar", "Orden cancelada")}
                sortKey={ordenSortKey}
                sortDir={ordenSortDir}
                onSort={handleOrdenSort}
                search={ordenSearchInput}
                onSearchChange={setOrdenSearchInput}
                status={ordenStatusFilter}
                onStatusChange={handleOrdenStatusChange}
                page={ordenPageData?.number ?? 0}
                size={ordenPageData?.size ?? ordenSize}
                totalPages={ordenPageData?.totalPages ?? 0}
                totalElements={ordenPageData?.totalElements ?? 0}
                onPageChange={setOrdenPage}
                onSizeChange={handleOrdenSizeChange}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="facturas">
      <Card className="py-6 border-0 shadow-md rounded-xl">
        <CardHeader className="border-b px-6 py-4">
          <CardTitle className="text-xl font-bold text-gray-800">
            Facturas de Compras
          </CardTitle>
          <div className="flex flex-row items-start justify-between gap-4 pt-3">
            <ListFilters
              filters={listFilters}
              onChange={handleFiltersChange}
              comedores={comedores}
              showSociedad={false}
              dateFieldOptions={[
                { value: "fechaFactura", label: "Fecha Factura" },
                { value: "creadoEn", label: "Fecha de Carga" },
              ]}
            />
            <Button
              size="sm"
              onClick={() => navigate("/contabilidad/compras/facturas/nueva")}
              className="gap-2 px-4 py-2 text-sm font-semibold uppercase tracking-wide hover:scale-105 transition shrink-0"
            >
              <Plus className="h-4 w-4" /> Nueva Factura
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <DataTable
            displayedCount={pageData?.numberOfElements ?? 0}
            selectionToolbar={
              selection.count > 0 ? (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-blue-700">
                    {selection.count} seleccionada{selection.count !== 1 ? "s" : ""}
                  </span>
                  {allPendiente && (
                    <Button size="sm" variant="outline" className="gap-1.5 text-blue-600 border-blue-200 hover:bg-blue-50" onClick={() => setBulkEmitir(true)}>
                      <Send className="h-3.5 w-3.5" /> Emitir
                    </Button>
                  )}
                  {allEmitida && (
                    <Button size="sm" variant="outline" className="gap-1.5 text-emerald-600 border-emerald-200 hover:bg-emerald-50" onClick={openBulkPagar}>
                      <CircleDollarSign className="h-3.5 w-3.5" /> Pagar
                    </Button>
                  )}
                  {allAnulable && (
                    <Button size="sm" variant="outline" className="gap-1.5 text-red-600 border-red-200 hover:bg-red-50" onClick={() => setBulkAnular(true)}>
                      <Ban className="h-3.5 w-3.5" /> Anular
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={handleExport} disabled={exporting}>
                    {exporting ? <Loader2 className="size-4 mr-1.5 animate-spin" /> : <Download className="size-4 mr-1.5" />}
                    Exportar ({selection.count})
                  </Button>
                  <Button size="sm" variant="ghost" className="text-gray-500 text-xs" onClick={selection.clear}>
                    Deseleccionar
                  </Button>
                </div>
              ) : undefined
            }
            toolbarLeft={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Buscar..."
                    className="h-8 w-52 pl-8 pr-8 text-sm bg-gray-50 border border-gray-200 rounded-md"
                  />
                </div>
                <FacturasStatusFilter
                  value={statusFilter}
                  onChange={handleStatusChange}
                />
              </div>
            }
            toolbarRight={
              <Button variant="outline" size="sm" onClick={handleExport} disabled={exporting}>
                {exporting ? <Loader2 className="size-4 mr-1.5 animate-spin" /> : <Download className="size-4 mr-1.5" />}
                {selection.count > 0 ? `Exportar (${selection.count})` : "Exportar Excel"}
              </Button>
            }
            columns={
              <>
                <th className="px-4 py-3 w-8">
                  <input
                    type="checkbox"
                    checked={selection.isAllSelected(selectableIds)}
                    onChange={() => selection.toggleAll(selectableIds)}
                    className="h-4 w-4 rounded border-gray-300"
                  />
                </th>
                <th className="px-4 py-3 w-8" />
                <SortableTh label="N° Factura" col="numero" {...sortProps} />
                <SortableTh label="Fecha" col="fechaFactura" {...sortProps} />
                <th className="px-4 py-3">Proveedor</th>
                <th className="px-4 py-3">Comedor</th>
                <SortableTh
                  label="Monto"
                  col="monto"
                  {...sortProps}
                  className="text-right"
                />
                <SortableTh
                  label="Fecha Emision"
                  col="fechaEmision"
                  {...sortProps}
                />
                <SortableTh
                  label="Fecha Pago"
                  col="fechaPago"
                  {...sortProps}
                />
                <SortableTh
                  label="Nº Operación"
                  col="numeroOperacion"
                  {...sortProps}
                />
                <SortableTh label="Estado" col="estado" {...sortProps} />
                <th className="px-4 py-3 w-12">Acciones</th>
              </>
            }
            rows={
              <>
                {facturas.map((factura) => {
                  const isExpanded = expansion.expandedRows.has(factura.id);
                  const isAnulada = factura.estado === "ANULADA";
                  const styles = ESTADO_STYLES[factura.estado];
                  const proveedor = proveedorNameById[factura.proveedorId];
                  const comedor = comedorNameById[factura.comedorId];
                  const posSplits = factura.puntoDeVentaComedor ?? [];

                  return (
                    <Fragment key={factura.id}>
                      <tr
                        className={cn(
                          "border-b transition-colors",
                          isAnulada
                            ? "bg-red-50/30 text-gray-400"
                            : "hover:bg-gray-50/80",
                          selection.selected.has(factura.id) && "bg-blue-50/40",
                        )}
                      >
                        <td className="px-4 py-4" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selection.selected.has(factura.id)}
                            onChange={() => selection.toggle(factura.id)}
                            disabled={isAnulada || factura.estado === "PAGADA"}
                            className="h-4 w-4 rounded border-gray-300 disabled:opacity-30"
                          />
                        </td>
                        <td
                          className="px-4 py-4 cursor-pointer text-gray-400 hover:text-gray-600"
                          onClick={() => expansion.toggleRow(factura.id)}
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </td>
                        <td className="px-4 py-4 font-medium whitespace-nowrap cursor-pointer" onClick={() => expansion.toggleRow(factura.id)}>
                          {factura.numero}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap cursor-pointer" onClick={() => expansion.toggleRow(factura.id)}>
                          {factura.fechaFactura}
                        </td>
                        <td className="px-4 py-4 cursor-pointer" onClick={() => expansion.toggleRow(factura.id)}>
                          {proveedor || factura.proveedorId}
                        </td>
                        <td className="px-4 py-4 cursor-pointer" onClick={() => expansion.toggleRow(factura.id)}>
                          {comedor || factura.comedorId}
                        </td>
                        <td className="px-4 py-4 text-right font-mono cursor-pointer" onClick={() => expansion.toggleRow(factura.id)}>
                          {fmtCurrency(factura.monto)}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap cursor-pointer" onClick={() => expansion.toggleRow(factura.id)}>
                          {factura.fechaEmision || (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap cursor-pointer" onClick={() => expansion.toggleRow(factura.id)}>
                          {factura.fechaPago || (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap cursor-pointer" onClick={() => expansion.toggleRow(factura.id)}>
                          {factura.numeroOperacion || (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                        <td className="px-4 py-4 cursor-pointer" onClick={() => expansion.toggleRow(factura.id)}>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                              styles.bg,
                              styles.text,
                            )}
                          >
                            {isAnulada && <Ban className="h-3 w-3" />}
                            {styles.label}
                          </span>
                        </td>
                        <td
                          className="px-4 py-4"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              asChild
                            >
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                                aria-label="Acciones"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="w-44 rounded-xl shadow-lg border-gray-100"
                            >
                              {factura.estado === "PENDIENTE" && (
                                <DropdownMenuItem
                                  onClick={() => setEmitirFactura(factura)}
                                  className="gap-2.5 cursor-pointer rounded-lg text-blue-600 focus:text-blue-700 focus:bg-blue-50"
                                >
                                  <Send className="h-4 w-4" />
                                  Emitir
                                </DropdownMenuItem>
                              )}
                              {factura.estado === "EMITIDA" && (
                                <DropdownMenuItem
                                  onClick={() => setPagarFactura(factura)}
                                  className="gap-2.5 cursor-pointer rounded-lg text-emerald-600 focus:text-emerald-700 focus:bg-emerald-50"
                                >
                                  <CircleDollarSign className="h-4 w-4" />
                                  Pagar
                                </DropdownMenuItem>
                              )}
                              {factura.estado === "PAGADA" && (
                                <DropdownMenuItem
                                  onClick={() => handleRevertirPago(factura.id)}
                                  className="gap-2.5 cursor-pointer rounded-lg text-amber-600 focus:text-amber-700 focus:bg-amber-50"
                                >
                                  <Undo2 className="h-4 w-4" />
                                  Revertir Pago
                                </DropdownMenuItem>
                              )}
                              {factura.estado !== "ANULADA" && (
                                <DropdownMenuItem
                                  onClick={() =>
                                    navigate(
                                      `/contabilidad/compras/${factura.id}/editar`,
                                    )
                                  }
                                  className="gap-2.5 cursor-pointer rounded-lg text-gray-700 focus:text-gray-900"
                                >
                                  <Pencil className="h-4 w-4 text-gray-400" />
                                  Editar
                                </DropdownMenuItem>
                              )}
                              {factura.estado !== "ANULADA" && factura.estado !== "PAGADA" && (
                                <>
                                  <DropdownMenuSeparator className="my-1" />
                                  <DropdownMenuItem
                                    onClick={() => setAnularFactura(factura)}
                                    className="gap-2.5 cursor-pointer rounded-lg text-red-600 focus:text-red-700 focus:bg-red-50"
                                  >
                                    <Ban className="h-4 w-4" />
                                    Anular
                                  </DropdownMenuItem>
                                </>
                              )}
                              {factura.estado === "ANULADA" && (
                                <DropdownMenuItem
                                  onClick={() => handleDesanular(factura.id)}
                                  className="gap-2.5 cursor-pointer rounded-lg text-blue-600 focus:text-blue-700 focus:bg-blue-50"
                                >
                                  <RotateCcw className="h-4 w-4" />
                                  Desanular
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-gray-50/60">
                          <td colSpan={12} className="px-8 py-4">
                            <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3 lg:grid-cols-4 mb-3">
                              {factura.numeroOperacion && (
                                <div className="flex flex-col gap-0.5">
                                  <span className="text-xs font-medium uppercase tracking-wide text-gray-400">Nº Operación</span>
                                  <span className="text-sm text-gray-700">{factura.numeroOperacion}</span>
                                </div>
                              )}
                              {factura.bancoNombre && (
                                <div className="flex flex-col gap-0.5">
                                  <span className="text-xs font-medium uppercase tracking-wide text-gray-400">Banco</span>
                                  <span className="text-sm text-gray-700">{factura.bancoNombre}</span>
                                </div>
                              )}
                              {factura.medioPago && (
                                <div className="flex flex-col gap-0.5">
                                  <span className="text-xs font-medium uppercase tracking-wide text-gray-400">Medio de Pago</span>
                                  <span className="text-sm text-gray-700">{factura.medioPago}</span>
                                </div>
                              )}
                              {factura.comentarios && (
                                <div className="flex flex-col gap-0.5">
                                  <span className="text-xs font-medium uppercase tracking-wide text-gray-400">Comentarios</span>
                                  <span className="text-sm text-gray-700">{factura.comentarios}</span>
                                </div>
                              )}
                              <div className="flex flex-col gap-0.5">
                                <span className="text-xs font-medium uppercase tracking-wide text-gray-400">Fecha de Carga</span>
                                <span className="text-sm text-gray-700">
                                  {new Date(factura.creadoEn).toLocaleString("es-AR", {
                                    timeZone: "America/Argentina/Buenos_Aires",
                                    day: "2-digit", month: "2-digit", year: "2-digit",
                                    hour: "2-digit", minute: "2-digit",
                                    hour12: false,
                                  })}
                                </span>
                              </div>
                              <div className="flex flex-col gap-0.5">
                                <span className="text-xs font-medium uppercase tracking-wide text-gray-400">Creado por</span>
                                <span className="text-sm text-gray-700">{factura.creadoPorNombre}</span>
                              </div>
                            </div>

                            {posSplits.length > 0 && (
                              <div className="rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                                <table className="w-full text-sm">
                                  <thead>
                                    <tr className="bg-gray-100 text-left text-xs uppercase text-gray-500 tracking-wider">
                                      <th className="px-4 py-2.5">Punto de Venta</th>
                                      <th className="px-4 py-2.5 text-right">Monto</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-100">
                                    {posSplits.map((split) => (
                                      <tr key={split.puntoDeVentaId} className="hover:bg-white transition-colors">
                                        <td className="px-4 py-2.5 text-gray-700">
                                          {posNameById[split.puntoDeVentaId] ?? `Punto de venta #${split.puntoDeVentaId}`}
                                        </td>
                                        <td className="px-4 py-2.5 text-right font-mono text-gray-700">
                                          {fmtCurrency(split.monto)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </>
            }
          />
          <Pagination
            page={pageData?.number ?? 0}
            size={pageData?.size ?? size}
            totalPages={pageData?.totalPages ?? 0}
            totalElements={pageData?.totalElements ?? 0}
            onPageChange={setPage}
            onSizeChange={handleSizeChange}
          />
        </CardContent>
      </Card>
        </TabsContent>
      </Tabs>

      <EmitirFacturaModal
        open={!!emitirFactura}
        onClose={() => setEmitirFactura(null)}
        factura={emitirFactura}
        onConfirm={handleEmitir}
      />

      <AnularFacturaModal
        open={!!anularFactura}
        onClose={() => setAnularFactura(null)}
        factura={anularFactura}
        onConfirm={handleAnular}
      />

      <PagarFacturaModal
        open={!!pagarFactura}
        onClose={() => setPagarFactura(null)}
        factura={pagarFactura}
        onConfirm={handlePagar}
      />

      <BulkActionModal
        open={bulkEmitir}
        onClose={() => setBulkEmitir(false)}
        title="Emitir facturas"
        description="Se emitirán"
        confirmLabel="Emitir"
        confirmColor="blue"
        count={selection.count}
        onConfirm={handleBulkEmitir}
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-500">Fecha emisión</label>
            <Input type="date" value={bulkFechaEmision} onChange={(e) => setBulkFechaEmision(e.target.value)} className="bg-card" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-500">Fecha pago</label>
            <Input type="date" value={bulkFechaPago} onChange={(e) => setBulkFechaPago(e.target.value)} className="bg-card" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-500">Nº operación</label>
            <Input value={bulkNumeroOp} onChange={(e) => setBulkNumeroOp(e.target.value)} className="bg-card" placeholder="Opcional" />
          </div>
        </div>
      </BulkActionModal>

      <BulkActionModal
        open={bulkPagar}
        onClose={() => setBulkPagar(false)}
        title="Pagar facturas"
        description="Se registrará el pago de"
        confirmLabel="Pagar"
        confirmColor="emerald"
        count={selection.count}
        onConfirm={handleBulkPagar}
      >
        <div className="space-y-3">
          {bulkPagarPrefill.fechaDiffer && (
            <p className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-700">
              Las compras seleccionadas tienen diferentes fecha de pago. Reconciliar la fecha, realizar la acción por separado, o dejar vacío para mantener las anteriores.
            </p>
          )}
          {bulkPagarPrefill.opDiffer && (
            <p className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-700">
              Las compras seleccionadas tienen diferentes número de operación. Reconciliar el número, realizar la acción por separado, o dejar vacío para mantener los anteriores.
            </p>
          )}
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-500">Fecha pago</label>
            <Input type="date" value={bulkFechaPago} onChange={(e) => setBulkFechaPago(e.target.value)} className="bg-card" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-500">Nº operación</label>
            <Input value={bulkNumeroOp} onChange={(e) => setBulkNumeroOp(e.target.value)} className="bg-card" placeholder="Opcional" />
          </div>
        </div>
      </BulkActionModal>

      <BulkActionModal
        open={bulkAnular}
        onClose={() => setBulkAnular(false)}
        title="Anular facturas"
        description="Se anularán"
        confirmLabel="Anular"
        confirmColor="red"
        count={selection.count}
        canConfirm={!!bulkMotivo.trim()}
        onConfirm={handleBulkAnular}
      >
        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-500">Motivo *</label>
          <Input value={bulkMotivo} onChange={(e) => setBulkMotivo(e.target.value)} className="bg-card" placeholder="Motivo de anulación" />
        </div>
      </BulkActionModal>
    </div>
  );
}
