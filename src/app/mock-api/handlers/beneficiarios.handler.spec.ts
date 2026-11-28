import { manejarBeneficiarios } from './beneficiarios.handler';

const RELOJ = () => new Date('2026-11-20T20:30:00.000Z');

describe('manejarBeneficiarios', () => {
  it('con CSRF e Idempotency-Key responde 201 con el beneficiario pendiente', () => {
    const r = manejarBeneficiarios(
      { cabeceras: { 'X-CSRF-Token': 't', 'Idempotency-Key': 'k-1' }, cuerpo: {} },
      RELOJ,
    );
    expect(r.estado).toBe(201);
    expect(r.cuerpo).toEqual({
      beneficiarioId: 'BEN-77120',
      estado: 'PENDIENTE_ACTIVACION',
      activoDesde: '2026-11-20T15:30:00.000-05:00',
    });
    expect(r.cabeceras['X-Sesion-Vence-En']).toBe('2026-11-20T20:35:00.000Z');
  });

  it('sin X-CSRF-Token responde 403 CSRF_INVALIDO', () => {
    const r = manejarBeneficiarios({ cabeceras: { 'Idempotency-Key': 'k-1' } }, RELOJ);
    expect(r.estado).toBe(403);
    expect(r.cuerpo).toEqual({ codigo: 'CSRF_INVALIDO' });
  });

  it('no distingue mayúsculas en el nombre de la cabecera', () => {
    expect(manejarBeneficiarios({ cabeceras: { 'x-csrf-token': 't' } }, RELOJ).estado).toBe(201);
  });
});
