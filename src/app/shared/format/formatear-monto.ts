/** Formatea un monto decimal en texto ("-1234.56") como "COP -1.234,56", sin usar Number. */
export function formatearMonto(valor: string): string {
  const m = /^(-?)(\d+)\.(\d{2})$/.exec(valor);
  if (!m) {
    return `COP ${valor}`;
  }
  const [, signo, entero, decimales] = m;
  const miles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `COP ${signo}${miles},${decimales}`;
}
