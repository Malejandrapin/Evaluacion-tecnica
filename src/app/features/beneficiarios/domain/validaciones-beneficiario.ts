import type { TipoCuenta } from './beneficiario';
import { CATALOGO_ENTIDADES, tiposCuentaDeBanco } from './catalogo-entidades';

const SOLO_DIGITOS = /^\d+$/;
const NOMBRE_PERMITIDO = /^[\p{L}\p{N} .&-]+$/u;
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function esTipoDocumentoValido(valor: string): boolean {
  return ['NIT', 'CC', 'CE', 'PPT'].includes(valor);
}

export function esNumeroDocumentoValido(valor: string): boolean {
  return SOLO_DIGITOS.test(valor) && valor.length >= 5 && valor.length <= 15;
}

export function esNombreBeneficiarioValido(valor: string): boolean {
  const longitud = Array.from(valor).length;
  return (
    longitud >= 3 && longitud <= 60 && NOMBRE_PERMITIDO.test(valor) && /[\p{L}\p{N}]/u.test(valor)
  );
}

export function esBancoValido(valor: string): boolean {
  return CATALOGO_ENTIDADES.some((entidad) => entidad.codigoBanco === valor);
}

export function esTipoCuentaValido(
  codigoBanco: string,
  tipoCuenta: string,
): tipoCuenta is TipoCuenta {
  return tiposCuentaDeBanco(codigoBanco).some((tipoPermitido) => tipoPermitido === tipoCuenta);
}

export function esNumeroCuentaValido(valor: string, tipoCuenta: string): boolean {
  if (tipoCuenta === 'DEPOSITO_ELECTRONICO') {
    return /^3\d{9}$/.test(valor);
  }
  return SOLO_DIGITOS.test(valor) && valor.length >= 6 && valor.length <= 17;
}

export function esCorreoValido(valor: string): boolean {
  return CORREO_VALIDO.test(valor);
}

export function esClaveDinamicaValida(valor: string): boolean {
  return /^\d{6}$/.test(valor);
}
