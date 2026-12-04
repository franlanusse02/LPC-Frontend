import type { Modalidad } from "./ValorResponse";

// One person in a comedor's week (rrhh-ms, LPC-282). Amounts are null when they can't be
// calculated: sinValor, or error says why. version is null until the row is first saved.
export type FilaSemana = {
  legajoId: number;
  nombre: string;
  sinValor: boolean;
  modalidad: Modalidad | null;
  valor: number | null;
  horas: number[]; // the 7 days from the week's first day
  horasExtra: number;
  adicionales: number;
  descuentos: number;
  observaciones: string | null;
  version: number | null;
  diasTrabajados: number | null;
  horasTrabajadas: number | null;
  subtotal: number | null;
  valorHoraExtra: number | null;
  importeExtras: number | null;
  total: number | null;
  error: string | null;
};

export type SemanaResponse = {
  comedorId: number;
  comedorNombre: string;
  inicio: string; // yyyy-mm-dd
  fin: string;
  parametros: { recargoExtra: number; horasJornada: number; diasMes: number };
  filas: FilaSemana[];
  totales: {
    horas: number;
    subtotal: number;
    importeExtras: number;
    adicionales: number;
    descuentos: number;
    total: number;
    sinCalcular: number;
  };
};

export type RegistroRequest = {
  horas: number[];
  horasExtra: number;
  adicionales: number;
  descuentos: number;
  observaciones: string | null;
  version: number | null;
};

export type SemanaDeFecha = { inicio: string; fin: string };
