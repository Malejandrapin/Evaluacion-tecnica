import { CSRF_TOKEN_SIMULADO, manejarRenovarSesion } from './sesion.handler';

const RELOJ = () => new Date('2026-11-20T15:00:00.000Z');

describe('manejarRenovarSesion', () => {
  it('con X-CSRF-Token responde 200 con venceEn y token simulado', () => {
    const r = manejarRenovarSesion({ cabeceras: { 'X-CSRF-Token': 't' } }, RELOJ);
    expect(r.estado).toBe(200);
    expect(r.cuerpo).toEqual({ venceEn: '2026-11-20T10:05:00.000-05:00', csrfToken: CSRF_TOKEN_SIMULADO });
    expect(r.cabeceras['X-Sesion-Vence-En']).toBe('2026-11-20T15:05:00.000Z');
  });

  it('el token constante está marcado como DATO_SIMULADO', () => {
    expect(CSRF_TOKEN_SIMULADO).toContain('DATO_SIMULADO');
  });

  it('sin la cabecera responde 401 SESION_VENCIDA', () => {
    const r = manejarRenovarSesion({ cabeceras: {} }, RELOJ);
    expect(r.estado).toBe(401);
    expect(r.cuerpo).toEqual({ codigo: 'SESION_VENCIDA' });
  });
});
