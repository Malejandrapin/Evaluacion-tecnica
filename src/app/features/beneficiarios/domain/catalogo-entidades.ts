import type { TipoCuenta } from './beneficiario';

export interface EntidadFinanciera {
  readonly codigoBanco: string;
  readonly nombre: string;
  readonly tiposCuenta: readonly TipoCuenta[];
}

export const CATALOGO_ENTIDADES: readonly EntidadFinanciera[] = [
  { codigoBanco: '0101', nombre: 'Banco Andino de Fomento', tiposCuenta: ['AHORROS', 'CORRIENTE'] },
  { codigoBanco: '0102', nombre: 'Banco Caribe Unido', tiposCuenta: ['AHORROS', 'CORRIENTE'] },
  { codigoBanco: '0103', nombre: 'Banco Llanos Orientales', tiposCuenta: ['AHORROS', 'CORRIENTE'] },
  { codigoBanco: '0104', nombre: 'Banco Altiplano', tiposCuenta: ['AHORROS', 'CORRIENTE'] },
  {
    codigoBanco: '0105',
    nombre: 'Banco Industrial del Cauca',
    tiposCuenta: ['AHORROS', 'CORRIENTE'],
  },
  { codigoBanco: '0106', nombre: 'Banco Mutual del Magdalena', tiposCuenta: ['AHORROS'] },
  { codigoBanco: '0107', nombre: 'Banco Sabana Digital', tiposCuenta: ['AHORROS'] },
  { codigoBanco: '0108', nombre: 'Cooperativa Financiera Guayacán', tiposCuenta: ['AHORROS'] },
  {
    codigoBanco: '0109',
    nombre: 'Financiera Cafetera del Quindío',
    tiposCuenta: ['AHORROS', 'CORRIENTE'],
  },
  {
    codigoBanco: '0110',
    nombre: 'Banco Cordillera Central',
    tiposCuenta: ['AHORROS', 'CORRIENTE'],
  },
  { codigoBanco: '0201', nombre: 'Billetera Colibrí', tiposCuenta: ['DEPOSITO_ELECTRONICO'] },
  { codigoBanco: '0202', nombre: 'Billetera Tucán', tiposCuenta: ['DEPOSITO_ELECTRONICO'] },
];

export const CATALOGO_TIPOS_CUENTA: ReadonlyMap<string, readonly TipoCuenta[]> = new Map(
  CATALOGO_ENTIDADES.map((entidad) => [entidad.codigoBanco, entidad.tiposCuenta]),
);

export function tiposCuentaDeBanco(codigoBanco: string): readonly TipoCuenta[] {
  return (
    CATALOGO_ENTIDADES.find((entidad) => entidad.codigoBanco === codigoBanco)?.tiposCuenta ?? []
  );
}
