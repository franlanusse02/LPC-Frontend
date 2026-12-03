import type { EstadoAsignacion } from "@/domain/enums/EstadoAsignacion";
import type { EstadoFactura } from "@/domain/enums/EstadoFactura";
import type { EstadoFila } from "@/domain/enums/EstadoFila";
import type { MedioPago } from "@/domain/enums/MedioPago";

export type ImportRowFacturaResponse = {
  id: number;
  rowIndex: number;
  estado: EstadoFila;
  version: number;
  estadoAsignacion: EstadoAsignacion;
  asignadoAId: number | null;
  asignadoANombre: string | null;
  asignadoEn: string | null;
  actualizadoPorId: number | null;
  actualizadoEn: string | null;
  aplicadoPorId: number | null;
  aplicadoEn: string | null;
  errors: string | null;
  excelId: string | null;
  fechaCargaRaw: string | null;
  fechaEmisionRaw: string | null;
  fechaPagoRaw: string | null;
  fechaFacturaRaw: string | null;
  montoRaw: string | null;
  fechaCarga: string | null;
  fechaEmision: string | null;
  fechaPago: string | null;
  fechaFactura: string | null;
  comedorNombre: string | null;
  comedorId: number | null;
  numeroFactura: string | null;
  proveedorNombre: string | null;
  proveedorId: number | null;
  monto: number | null;
  numeroOperacion: string | null;
  bancoPagadorRaw: string | null;
  bancoNombre: string | null;
  bancoSociedadNombre: string | null;
  bancoId: number | null;
  formaPagoRaw: string | null;
  medioPago: MedioPago | null;
  estadoFacturaFinal: EstadoFactura | null;
  facturaIdAplicada: number | null;
  // AutoFacturaImport (TEC5 OCR) rows only; null on Excel rows (App Back LPC-163).
  ocrSourceId: string | null;
  /** 0..100 as TEC5 sends it. */
  ocrConfidence: number | null;
  ocrUpdatedAt: string | null;
  proveedorCuitRaw: string | null;
  /** Drive folder the factura came from. */
  ocrSourceRaw: string | null;
  moneda: string | null;
  clienteCuitRaw: string | null;
  tieneArchivo: boolean | null;
  archivoTipo: string | null;
  puntoDeVentaComedorId: number | null;
};
