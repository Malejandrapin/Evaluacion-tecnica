import {
  BENEFICIARIO_EXISTENTE_SIMULADO,
  buscarBeneficiario,
  consumirFalloTransitorio,
  crearEstadoSimulacion,
  CSRF_TOKEN_INICIAL_SIMULADO,
  estaSesionVencida,
  guardarRespuestaIdempotente,
  inscribirBeneficiario,
  obtenerRespuestaIdempotente,
  registrarClaveDinamicaIncorrecta,
  registrarSolicitud,
  renovarSesion,
  rotarTokenCsrf,
  VIGENCIA_IDEMPOTENCIA_MS,
  VIGENCIA_SESION_MS,
} from '@app/mock-api/estado-simulacion';
import type { RespuestaSimulada } from '@app/mock-api/respuesta-simulada';

const AHORA = new Date('2026-11-20T20:00:00.000Z');
const RESPUESTA: RespuestaSimulada = {
  estado: 201,
  cabeceras: {},
  cuerpo: { beneficiarioId: 'BEN-77120' },
  retrasoMs: 0,
};

describe('estadoSimulacion', () => {
  it('nace con sesión activa por cinco minutos, CSRF inicial y beneficiario sembrado', () => {
    const estado = crearEstadoSimulacion(AHORA);
    expect(estado.sesionVenceEnMs).toBe(AHORA.getTime() + VIGENCIA_SESION_MS);
    expect(estado.csrfToken).toBe(CSRF_TOKEN_INICIAL_SIMULADO);
    expect(estaSesionVencida(estado, new Date(estado.sesionVenceEnMs - 1))).toBe(false);
    expect(estaSesionVencida(estado, new Date(estado.sesionVenceEnMs))).toBe(true);
    expect(buscarBeneficiario(estado, '0101', 'AHORROS', '9876543210')).toEqual(
      BENEFICIARIO_EXISTENTE_SIMULADO,
    );
  });

  it('renueva la sesión y rota un token diferente en cada éxito', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const despues = new Date(AHORA.getTime() + 60_000);
    expect(renovarSesion(estado, despues).getTime()).toBe(despues.getTime() + VIGENCIA_SESION_MS);
    const primero = rotarTokenCsrf(estado);
    const segundo = rotarTokenCsrf(estado);
    expect(primero).not.toBe(CSRF_TOKEN_INICIAL_SIMULADO);
    expect(segundo).not.toBe(primero);
    expect(estado.csrfToken).toBe(segundo);
  });

  it('admite diez solicitudes en la ventana móvil, limita la undécima y se recupera al segundo', () => {
    const estado = crearEstadoSimulacion(AHORA);
    for (let indice = 0; indice < 10; indice += 1) {
      expect(registrarSolicitud(estado, AHORA)).toEqual({ permitida: true });
    }
    expect(registrarSolicitud(estado, AHORA)).toEqual({
      permitida: false,
      retryAfterSegundos: 1,
    });
    expect(registrarSolicitud(estado, new Date(AHORA.getTime() + 999))).toEqual({
      permitida: false,
      retryAfterSegundos: 1,
    });
    expect(registrarSolicitud(estado, new Date(AHORA.getTime() + 1000))).toEqual({
      permitida: true,
    });
  });

  it('conserva respuestas idempotentes por menos de 24 horas y las expira a las 24 horas', () => {
    const estado = crearEstadoSimulacion(AHORA);
    guardarRespuestaIdempotente(estado, 'clave', AHORA, RESPUESTA);
    expect(
      obtenerRespuestaIdempotente(
        estado,
        'clave',
        new Date(AHORA.getTime() + VIGENCIA_IDEMPOTENCIA_MS - 1),
      ),
    ).toBe(RESPUESTA);
    expect(
      obtenerRespuestaIdempotente(
        estado,
        'clave',
        new Date(AHORA.getTime() + VIGENCIA_IDEMPOTENCIA_MS),
      ),
    ).toBeNull();
    expect(estado.idempotencia.has('clave')).toBe(false);
  });

  it('bloquea la clave dinámica al tercer fallo y crea IDs únicos deterministas', () => {
    const estado = crearEstadoSimulacion(AHORA);
    expect(registrarClaveDinamicaIncorrecta(estado)).toEqual({
      bloqueada: false,
      intentosRestantes: 2,
    });
    expect(registrarClaveDinamicaIncorrecta(estado)).toEqual({
      bloqueada: false,
      intentosRestantes: 1,
    });
    expect(registrarClaveDinamicaIncorrecta(estado)).toEqual({ bloqueada: true });
    expect(estado.claveDinamicaBloqueada).toBe(true);

    expect(inscribirBeneficiario(estado, '0102', 'CORRIENTE', '123456').beneficiarioId).toBe(
      'BEN-77120',
    );
    expect(inscribirBeneficiario(estado, '0102', 'CORRIENTE', '123457').beneficiarioId).toBe(
      'BEN-77121',
    );
  });

  it('consume fallo-transitorio solo cuando se solicita explícitamente', () => {
    const estado = crearEstadoSimulacion(AHORA);
    expect(consumirFalloTransitorio(estado)).toBe(true);
    expect(consumirFalloTransitorio(estado)).toBe(false);
  });
});
