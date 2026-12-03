// The whole ficha: a field left out (or empty) is cleared.
export type FichaRequest = {
  puesto: string | null;
  categoria: string | null;
  cbu: string | null;
  alias: string | null;
  activo: boolean;
};
