// Exactly one of the three amounts.
export type ValorRequest = {
  vigenteDesde: string; // yyyy-mm-dd
  valorHora?: number;
  valorDia?: number;
  sueldoMensual?: number;
};
