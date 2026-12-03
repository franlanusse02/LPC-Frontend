// A CBU's two check digits (BCRA), the same rule rrhh-ms applies (LPC-241): each block's digits
// weighted 3,1,7,9 from the right; the check digit makes the sum a multiple of ten.

function digito(bloque: string) {
  const pesos = [3, 1, 7, 9];
  let suma = 0;
  for (let i = 0; i < bloque.length; i++) {
    suma += Number(bloque[i]) * pesos[(bloque.length - 1 - i) % 4];
  }
  return (10 - (suma % 10)) % 10;
}

export function cbuValido(cbu: string) {
  return (
    /^[0-9]{22}$/.test(cbu) &&
    digito(cbu.slice(0, 7)) === Number(cbu[7]) &&
    digito(cbu.slice(8, 21)) === Number(cbu[21])
  );
}

/** …5201 */
export const cbuEnmascarado = (cbu: string) => `…${cbu.slice(-4)}`;
