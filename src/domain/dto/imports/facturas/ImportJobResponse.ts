import type { EstadoJob } from "@/domain/enums/EstadoJob";
import type { OrigenImport } from "@/domain/enums/OrigenImport";

export type FacturaImportJobResponse = {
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
  origen: OrigenImport;
};
