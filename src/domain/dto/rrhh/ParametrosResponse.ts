// Payroll settings from vigenteDesde on. comedorId null = every comedor; a comedor's own win.
export type ParametrosResponse = {
  id: number;
  comedorId: number | null;
  vigenteDesde: string; // yyyy-mm-dd
  recargoExtra: number; // 0.5 = 50%
  horasJornada: number;
  diasMes: number;
  createdBy: number;
  createdAt: string;
};
