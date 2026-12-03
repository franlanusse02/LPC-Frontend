// rrhh-ms (LPC-241). For RRHH and ADMIN only: it carries the CBU.
export type FichaResponse = {
  legajoId: number;
  puesto: string | null;
  categoria: string | null;
  cbu: string | null;
  alias: string | null;
  activo: boolean;
  updatedBy: number;
  updatedAt: string;
};
