/** Response of POST /compras/import/facturas/autofactura/sync (App Back LPC-165). */
export type AutoFacturaSyncResultado = {
  jobId: number | null;
  nuevas: number;
  actualizadas: number;
  aplicadas: number;
  enRevision: number;
  omitidas: number;
  /** False when the run stopped before catching up (rate limit, TEC5 down, page cap). */
  completa: boolean;
  mensaje: string | null;
};
