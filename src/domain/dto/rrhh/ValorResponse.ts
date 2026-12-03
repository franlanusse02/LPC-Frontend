export type Modalidad = "POR_HORA" | "POR_DIA" | "MENSUAL";

// What a person earns from vigenteDesde on. Never edited: an aumento is a new one.
export type ValorResponse = {
  id: number;
  legajoId: number;
  vigenteDesde: string; // yyyy-mm-dd
  modalidad: Modalidad;
  monto: number;
  valorHora: number | null;
  valorDia: number | null;
  sueldoMensual: number | null;
  createdBy: number;
  createdAt: string;
};
