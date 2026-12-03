// Formatting for the RRHH screens (LPC-242).

const PESOS = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** $ 1.234,56 */
export const fmtPesos = (n: number) => PESOS.format(n);

/** yyyy-mm-dd (a date, no time zone) → dd/mm/aaaa */
export function fmtFecha(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** An instant → dd/mm/aaaa hh:mm, local time. */
export function fmtMomento(iso: string) {
  return new Date(iso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Today as yyyy-mm-dd, local time. */
export function hoyIso() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const MODALIDADES = {
  POR_HORA: { label: "Por hora", campo: "valorHora", unidad: "por hora" },
  POR_DIA: { label: "Por día", campo: "valorDia", unidad: "por día" },
  MENSUAL: { label: "Mensual", campo: "sueldoMensual", unidad: "por mes" },
} as const;
