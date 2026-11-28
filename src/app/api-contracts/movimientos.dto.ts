export interface MovimientoDto {
  id: string;
  fecha: string;
  descripcion: string;
  referencia: string;
  naturaleza: 'CREDITO' | 'DEBITO';
  valor: string;
  moneda: string;
  estado: 'APLICADO' | 'REVERSADO';
  saldoPosterior: string;
}

export interface PaginaMovimientosDto {
  cuentaId: string;
  movimientos: MovimientoDto[];
  siguienteCursor: string | null;
  totalAproximado: number;
  consolidacionEnCurso: boolean;
}