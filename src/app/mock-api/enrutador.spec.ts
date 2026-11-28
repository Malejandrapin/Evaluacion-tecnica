import { crearMovimiento } from '../../testing/fixtures/movimientos.fixture';
import { enrutar, type SolicitudSimulada } from './enrutador';

const RELOJ = () => new Date('2026-11-20T12:00:00.000Z');
const CONJUNTO = [crearMovimiento({ id: 'MV-20261101-000001', fecha: '2026-11-01T10:00:00-05:00', referencia: 'RF-000001' })];

function llamar(s: Partial<SolicitudSimulada>, escenario: 'normal' | 'sin-permiso' = 'normal') {
  return enrutar({ metodo: 'GET', ruta: '/', query: {}, cabeceras: {}, ...s }, CONJUNTO, RELOJ, escenario, 1);
}

describe('enrutar', () => {
  it('devuelve 404 para rutas desconocidas', () => {
    expect(llamar({ ruta: '/api/v1/otra' }).estado).toBe(404);
    expect(llamar({ ruta: '/otro/cuentas/CC-0001-4471/movimientos' }).estado).toBe(404);
  });

  it('devuelve 404 para método no soportado en una ruta conocida', () => {
    expect(llamar({ metodo: 'GET', ruta: '/api/v1/beneficiarios' }).estado).toBe(404);
    expect(llamar({ metodo: 'POST', ruta: '/api/v1/cuentas/CC-0001-4471/movimientos' }).estado).toBe(404);
  });

  it('enruta GET movimientos con el cuentaId de la ruta', () => {
    const ok = llamar({
      ruta: '/api/v1/cuentas/CC-0001-4471/movimientos',
      query: { desde: '2026-11-01', hasta: '2026-11-20' },
    });
    expect(ok.estado).toBe(200);
    expect((ok.cuerpo as { movimientos: unknown[] }).movimientos).toHaveLength(1);

    const otra = llamar({
      ruta: '/api/v1/cuentas/CC-9999-0000/movimientos',
      query: { desde: '2026-11-01', hasta: '2026-11-20' },
    });
    expect(otra.estado).toBe(403);
  });

  it('pasa el escenario al handler de movimientos', () => {
    const r = llamar({ ruta: '/api/v1/cuentas/CC-0001-4471/movimientos' }, 'sin-permiso');
    expect(r.estado).toBe(403);
  });

  it('enruta POST beneficiarios y sesión/renovar', () => {
    const cabeceras = { 'X-CSRF-Token': 't' };
    expect(llamar({ metodo: 'POST', ruta: '/api/v1/beneficiarios', cabeceras }).estado).toBe(201);
    expect(llamar({ metodo: 'POST', ruta: '/api/v1/beneficiarios' }).estado).toBe(403);
    expect(llamar({ metodo: 'POST', ruta: '/api/v1/sesion/renovar', cabeceras }).estado).toBe(200);
    expect(llamar({ metodo: 'POST', ruta: '/api/v1/sesion/renovar' }).estado).toBe(401);
  });
});
