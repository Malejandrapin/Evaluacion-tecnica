import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeMovimientosGateway } from '@testing/fixtures/gateway-falso';
import { crearPagina } from '@testing/fixtures/movimientos.fixture';
import { ErrorConsultaMovimientos } from '@app/features/movimientos/domain/errores-consulta';
import { ResultadoConsulta } from '@app/features/movimientos/application/consulta';
import { ConsultarMovimientos } from '@app/features/movimientos/application/consultar-movimientos';
import { MovimientosGateway } from '@app/features/movimientos/application/puertos/salida/movimientos.gateway';

describe('ConsultarMovimientos', () => {
  let gateway: FakeMovimientosGateway;
  let caso: ConsultarMovimientos;
  const base = { cuentaId: 'CC-0001-4471' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: MovimientosGateway, useClass: FakeMovimientosGateway }],
    });
    gateway = TestBed.inject(MovimientosGateway) as FakeMovimientosGateway;
    caso = TestBed.inject(ConsultarMovimientos);
  });

  function ejecutar(parcial: Parameters<ConsultarMovimientos['ejecutar']>[0] = base) {
    const resultados: ResultadoConsulta[] = [];
    const errores: unknown[] = [];
    let completo = false;
    const sub = caso.ejecutar(parcial).subscribe({
      next: (r) => resultados.push(r),
      error: (e) => errores.push(e),
      complete: () => (completo = true),
    });
    return { resultados, errores, sub, completo: () => completo };
  }

  it('página con filas emite exitoso', () => {
    const { resultados } = ejecutar();
    const pagina = crearPagina();
    gateway.responder(pagina);
    expect(resultados).toEqual([{ tipo: 'exitoso', pagina }]);
  });

  it('sin filas y sin consolidación emite vacio', () => {
    const { resultados, completo } = ejecutar();
    const pagina = crearPagina({ movimientos: [], totalAproximado: 0 });
    gateway.responder(pagina);
    expect(resultados).toEqual([{ tipo: 'vacio', pagina }]);
    expect(completo()).toBe(true);
  });

  it('sin filas con consolidación en curso emite exitoso', () => {
    const { resultados } = ejecutar();
    const pagina = crearPagina({ movimientos: [], totalAproximado: 0, consolidacionEnCurso: true });
    gateway.responder(pagina);
    expect(resultados).toEqual([{ tipo: 'exitoso', pagina }]);
  });

  it('normaliza la consulta antes de llamar al gateway', () => {
    ejecutar();
    expect(gateway.consultas).toHaveLength(1);
    expect(gateway.consultas[0]).toMatchObject({ cuentaId: base.cuentaId, texto: null, cursor: null });
  });

  it('propaga el error del gateway sin transformarlo', () => {
    const { errores } = ejecutar();
    const error = new ErrorConsultaMovimientos({ tipo: 'SERVICIO_NO_DISPONIBLE' });
    gateway.fallar(error);
    expect(errores).toEqual([error]);
    expect(errores[0]).toBe(error);
  });

  it('parámetro inválido emite PARAMETRO_INVALIDO sin llamar al gateway', () => {
    const { errores, resultados } = ejecutar({ ...base, limite: 0 });
    expect(resultados).toEqual([]);
    expect(errores).toHaveLength(1);
    expect(errores[0]).toBeInstanceOf(ErrorConsultaMovimientos);
    expect((errores[0] as ErrorConsultaMovimientos).detalle.tipo).toBe('PARAMETRO_INVALIDO');
    expect(gateway.consultas).toHaveLength(0);
  });

  it('cancelar la suscripción se propaga al gateway', () => {
    const { sub } = ejecutar();
    expect(gateway.ultimaLlamada.observed).toBe(true);
    sub.unsubscribe();
    expect(gateway.ultimaLlamada.observed).toBe(false);
  });
});
