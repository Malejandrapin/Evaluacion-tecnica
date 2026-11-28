import type { TipoCuentaDto } from '../api-contracts/beneficiarios.dto';
import type { RespuestaSimulada } from './respuesta-simulada';

export const VIGENCIA_SESION_MS = 5 * 60 * 1000;
export const VENTANA_LIMITE_MS = 1000;
export const MAX_SOLICITUDES_POR_VENTANA = 10;
export const VIGENCIA_IDEMPOTENCIA_MS = 24 * 60 * 60 * 1000;
export const MAX_INTENTOS_CLAVE_DINAMICA = 3;
export const CLAVE_DINAMICA_SIMULADA = '123456';

/** DATO_SIMULADO: token inicial del mock; debe coincidir con `src/index.html`. */
export const CSRF_TOKEN_INICIAL_SIMULADO = 'DATO_SIMULADO-csrf-token-inicial';

/** Cuenta preexistente usada para producir el 409 contractual con un ID coherente. */
export const BENEFICIARIO_EXISTENTE_SIMULADO: BeneficiarioSimulado = {
  beneficiarioId: 'BEN-70311',
  codigoBanco: '0101',
  tipoCuenta: 'AHORROS',
  numeroCuenta: '9876543210',
};

export interface BeneficiarioSimulado {
  readonly beneficiarioId: string;
  readonly codigoBanco: string;
  readonly tipoCuenta: TipoCuentaDto;
  readonly numeroCuenta: string;
}

export interface RegistroIdempotencia {
  readonly creadoEnMs: number;
  readonly respuesta: RespuestaSimulada;
}

/** Estado mutable, exclusivamente en memoria, perteneciente a una instancia del interceptor. */
export interface EstadoSimulacion {
  sesionVenceEnMs: number;
  csrfToken: string;
  secuenciaCsrf: number;
  solicitudesRecientesMs: number[];
  intentosClaveDinamica: number;
  claveDinamicaBloqueada: boolean;
  readonly idempotencia: Map<string, RegistroIdempotencia>;
  readonly beneficiarios: Map<string, BeneficiarioSimulado>;
  siguienteBeneficiarioNumero: number;
  falloTransitorioConsumido: boolean;
}

export type ResultadoLimite =
  | { readonly permitida: true }
  | { readonly permitida: false; readonly retryAfterSegundos: number };

export type ResultadoClaveIncorrecta =
  | { readonly bloqueada: true }
  | { readonly bloqueada: false; readonly intentosRestantes: number };

export function claveUnicaBeneficiario(
  codigoBanco: string,
  tipoCuenta: TipoCuentaDto,
  numeroCuenta: string,
): string {
  return `${codigoBanco}|${tipoCuenta}|${numeroCuenta}`;
}

export function crearEstadoSimulacion(ahora: Date): EstadoSimulacion {
  const beneficiarios = new Map<string, BeneficiarioSimulado>();
  beneficiarios.set(
    claveUnicaBeneficiario(
      BENEFICIARIO_EXISTENTE_SIMULADO.codigoBanco,
      BENEFICIARIO_EXISTENTE_SIMULADO.tipoCuenta,
      BENEFICIARIO_EXISTENTE_SIMULADO.numeroCuenta,
    ),
    BENEFICIARIO_EXISTENTE_SIMULADO,
  );

  return {
    sesionVenceEnMs: ahora.getTime() + VIGENCIA_SESION_MS,
    csrfToken: CSRF_TOKEN_INICIAL_SIMULADO,
    secuenciaCsrf: 0,
    solicitudesRecientesMs: [],
    intentosClaveDinamica: 0,
    claveDinamicaBloqueada: false,
    idempotencia: new Map<string, RegistroIdempotencia>(),
    beneficiarios,
    siguienteBeneficiarioNumero: 77120,
    falloTransitorioConsumido: false,
  };
}

export function estaSesionVencida(estado: EstadoSimulacion, ahora: Date): boolean {
  return ahora.getTime() >= estado.sesionVenceEnMs;
}

export function calcularVencimientoSesion(ahora: Date): Date {
  return new Date(ahora.getTime() + VIGENCIA_SESION_MS);
}

export function renovarSesion(estado: EstadoSimulacion, ahora: Date): Date {
  const vencimiento = calcularVencimientoSesion(ahora);
  estado.sesionVenceEnMs = vencimiento.getTime();
  return vencimiento;
}

export function rotarTokenCsrf(estado: EstadoSimulacion): string {
  estado.secuenciaCsrf += 1;
  const token = `DATO_SIMULADO-csrf-token-rotado-${estado.secuenciaCsrf}`;
  estado.csrfToken = token;
  return token;
}

/** Registra una solicitud admitida en una ventana móvil de un segundo. */
export function registrarSolicitud(estado: EstadoSimulacion, ahora: Date): ResultadoLimite {
  const ahoraMs = ahora.getTime();
  const inicioVentana = ahoraMs - VENTANA_LIMITE_MS;
  estado.solicitudesRecientesMs = estado.solicitudesRecientesMs.filter(
    (marca) => marca > inicioVentana,
  );

  if (estado.solicitudesRecientesMs.length >= MAX_SOLICITUDES_POR_VENTANA) {
    const primera = estado.solicitudesRecientesMs.reduce((menor, marca) =>
      marca < menor ? marca : menor,
    );
    const esperaMs = primera + VENTANA_LIMITE_MS - ahoraMs;
    return {
      permitida: false,
      retryAfterSegundos: Math.max(1, Math.ceil(esperaMs / 1000)),
    };
  }

  estado.solicitudesRecientesMs.push(ahoraMs);
  return { permitida: true };
}

export function obtenerRespuestaIdempotente(
  estado: EstadoSimulacion,
  clave: string,
  ahora: Date,
): RespuestaSimulada | null {
  const registro = estado.idempotencia.get(clave);
  if (registro === undefined) return null;
  if (ahora.getTime() - registro.creadoEnMs >= VIGENCIA_IDEMPOTENCIA_MS) {
    estado.idempotencia.delete(clave);
    return null;
  }
  return registro.respuesta;
}

export function guardarRespuestaIdempotente(
  estado: EstadoSimulacion,
  clave: string,
  ahora: Date,
  respuesta: RespuestaSimulada,
): void {
  estado.idempotencia.set(clave, { creadoEnMs: ahora.getTime(), respuesta });
}

export function registrarClaveDinamicaIncorrecta(
  estado: EstadoSimulacion,
): ResultadoClaveIncorrecta {
  estado.intentosClaveDinamica += 1;
  if (estado.intentosClaveDinamica >= MAX_INTENTOS_CLAVE_DINAMICA) {
    estado.claveDinamicaBloqueada = true;
    return { bloqueada: true };
  }
  return {
    bloqueada: false,
    intentosRestantes: MAX_INTENTOS_CLAVE_DINAMICA - estado.intentosClaveDinamica,
  };
}

export function reiniciarIntentosClaveDinamica(estado: EstadoSimulacion): void {
  estado.intentosClaveDinamica = 0;
}

export function buscarBeneficiario(
  estado: EstadoSimulacion,
  codigoBanco: string,
  tipoCuenta: TipoCuentaDto,
  numeroCuenta: string,
): BeneficiarioSimulado | null {
  return estado.beneficiarios.get(claveUnicaBeneficiario(codigoBanco, tipoCuenta, numeroCuenta)) ?? null;
}

export function inscribirBeneficiario(
  estado: EstadoSimulacion,
  codigoBanco: string,
  tipoCuenta: TipoCuentaDto,
  numeroCuenta: string,
): BeneficiarioSimulado {
  const beneficiario: BeneficiarioSimulado = {
    beneficiarioId: `BEN-${String(estado.siguienteBeneficiarioNumero).padStart(5, '0')}`,
    codigoBanco,
    tipoCuenta,
    numeroCuenta,
  };
  estado.siguienteBeneficiarioNumero += 1;
  estado.beneficiarios.set(claveUnicaBeneficiario(codigoBanco, tipoCuenta, numeroCuenta), beneficiario);
  return beneficiario;
}

/** Devuelve true una sola vez, al primer GET bajo el escenario `fallo-transitorio`. */
export function consumirFalloTransitorio(estado: EstadoSimulacion): boolean {
  if (estado.falloTransitorioConsumido) return false;
  estado.falloTransitorioConsumido = true;
  return true;
}
