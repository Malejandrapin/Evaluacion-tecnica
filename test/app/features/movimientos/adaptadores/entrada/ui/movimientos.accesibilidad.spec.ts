import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { FakeMovimientosGateway } from '@testing/fixtures/gateway-falso';
import { crearPagina } from '@testing/fixtures/movimientos.fixture';
import { MovimientosGateway } from '@app/features/movimientos/application/puertos/salida/movimientos.gateway';
import { MovimientosPage } from '@app/features/movimientos/adaptadores/entrada/ui/movimientos.page';

describe('Accesibilidad de MovimientosPage', () => {
  let fixture: ComponentFixture<MovimientosPage>;

  afterEach(() => {
    fixture?.destroy();
    TestBed.resetTestingModule();
  });

  it('no presenta violaciones WCAG 2.1/2.2 A-AA en el estado exitoso con lista parcial', async () => {
    TestBed.configureTestingModule({
      imports: [MovimientosPage],
      providers: [{ provide: MovimientosGateway, useClass: FakeMovimientosGateway }],
    });
    const gateway = TestBed.inject(MovimientosGateway) as FakeMovimientosGateway;
    fixture = TestBed.createComponent(MovimientosPage);
    fixture.detectChanges();
    gateway.responder(crearPagina({ siguienteCursor: 'cursor-2' }));
    fixture.detectChanges();

    const resultado = await axe.run(fixture.nativeElement, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      },
      rules: {
        'color-contrast': { enabled: false },
      },
    });

    expect(
      resultado.violations.map(({ id, impact, description }) => ({ id, impact, description })),
    ).toEqual([]);
  }, 15_000);
});
