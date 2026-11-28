import {
  crearEstadoSimulacion,
  CSRF_TOKEN_INICIAL_SIMULADO,
  type EstadoSimulacion,
} from '@app/mock-api/estado-simulacion';
import { CSRF_TOKEN_SIMULADO, manejarRenovarSesion } from '@app/mock-api/handlers/sesion.handler';

const AHORA = new Date('2026-11-20T15:00:00.000Z');

function renovar(estado: EstadoSimulacion, token: string | null, ahora = AHORA) {
  return manejarRenovarSesion(
    { cabeceras: token === null ? {} : { 'X-CSRF-Token': token } },
    estado,
    ahora,
  );
}

describe('manejarRenovarSesion', () => {
  it('con el CSRF vigente devuelve el vencimiento y rota a un token distinto', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const respuesta = renovar(estado, estado.csrfToken);
    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo).toEqual({
      venceEn: '2026-11-20T10:05:00.000-05:00',
      csrfToken: 'DATO_SIMULADO-csrf-token-rotado-1',
    });
    expect(estado.csrfToken).toBe('DATO_SIMULADO-csrf-token-rotado-1');
    expect(respuesta.cabeceras).toEqual({});
  });

  it('cada éxito rota de nuevo e invalida inmediatamente el token anterior', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const primero = renovar(estado, estado.csrfToken);
    const tokenPrimero = (primero.cuerpo as { readonly csrfToken: string }).csrfToken;
    const segundo = renovar(estado, tokenPrimero, new Date(AHORA.getTime() + 1000));
    expect(segundo.cuerpo).toMatchObject({ csrfToken: 'DATO_SIMULADO-csrf-token-rotado-2' });
    expect(renovar(estado, tokenPrimero).estado).toBe(401);
  });

  it.each([
    ['ausente', null],
    ['incorrecto', 'token-incorrecto'],
    ['vacío', ''],
  ])('CSRF %s responde 401 SESION_VENCIDA sin rotar', (_caso, token) => {
    const estado = crearEstadoSimulacion(AHORA);
    const respuesta = renovar(estado, token);
    expect(respuesta.estado).toBe(401);
    expect(respuesta.cuerpo).toEqual({ codigo: 'SESION_VENCIDA' });
    expect(estado.csrfToken).toBe(CSRF_TOKEN_INICIAL_SIMULADO);
  });

  it('reconoce el nombre de la cabecera sin distinguir mayúsculas', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const respuesta = manejarRenovarSesion(
      { cabeceras: { 'x-csrf-token': estado.csrfToken } },
      estado,
      AHORA,
    );
    expect(respuesta.estado).toBe(200);
  });

  it('el token inicial compatible está claramente marcado como DATO_SIMULADO', () => {
    expect(CSRF_TOKEN_SIMULADO).toBe(CSRF_TOKEN_INICIAL_SIMULADO);
    expect(CSRF_TOKEN_SIMULADO).toContain('DATO_SIMULADO');
  });
});
