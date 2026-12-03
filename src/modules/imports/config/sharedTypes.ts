import type { EstadoJob } from "@/domain/enums/EstadoJob";
import type { EstadoFila } from "@/domain/enums/EstadoFila";
import type { OrigenImport } from "@/domain/enums/OrigenImport";

export type ImportJob = {
  id: number;
  tipo: string;
  estado: EstadoJob;
  nombreArchivo: string | null;
  totalFilas: number;
  filasListas: number;
  filasConflicto: number;
  filasInvalidas: number;
  filasAplicadas: number;
  creadoEn: string;
  /** Factura jobs only (App Back LPC-163); other import types omit it. */
  origen?: OrigenImport;
};

export type ImportRow = {
  id: number;
  rowIndex: number;
  estado: EstadoFila;
  version: number;
  errors: string | null;
  asignadoAId?: number | null;
  asignadoANombre?: string | null;
  [key: string]: unknown;
};
