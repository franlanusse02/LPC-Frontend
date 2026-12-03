export type ParametrosRequest = {
  comedorId: number | null;
  vigenteDesde: string; // yyyy-mm-dd
  recargoExtra: number; // 0.5 = 50%
  horasJornada: number;
  diasMes: number;
};
