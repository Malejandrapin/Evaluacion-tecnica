import type { Movimiento } from '@app/features/movimientos/domain/movimiento';
import { ANCLAS } from '@app/mock-api/generador/anclas';
import { textoACentavos } from '@app/mock-api/generador/centavos';
import { generarMovimientos } from '@app/mock-api/generador/generar-movimientos';
import { SEMILLA_MOVIMIENTOS } from '@app/mock-api/generador/prng';

const TIMEOUT_MS = 60000;

describe('generarMovimientos', () => {
  let movimientos: readonly Movimiento[];

  beforeAll(() => {
    movimientos = generarMovimientos();
  }, TIMEOUT_MS);

  it('genera 50.000 movimientos', () => {
    expect(movimientos.length).toBe(50000);
  });

  it('genera 4.000 movimientos el día 15', () => {
    expect(movimientos.filter((m) => m.fecha.startsWith('2026-11-15')).length).toBe(4000);
  });

  it('reparte 42.500 créditos aplicados, 7.000 débitos aplicados y 500 reversados', () => {
    const creditos = movimientos.filter((m) => m.estado === 'APLICADO' && m.naturaleza === 'CREDITO');
    const debitos = movimientos.filter((m) => m.estado === 'APLICADO' && m.naturaleza === 'DEBITO');
    const reversados = movimientos.filter((m) => m.estado === 'REVERSADO');
    expect(creditos.length).toBe(42500);
    expect(debitos.length).toBe(7000);
    expect(reversados.length).toBe(500);
  });

  it('los créditos cumplen descripción, referencia y rango de valor', () => {
    const min = 2000000n;
    const max = 350000000n;
    const invalidos = movimientos.filter((m) => {
      if (m.naturaleza !== 'CREDITO') return false;
      const v = textoACentavos(m.valor);
      return !(
        (m.descripcion.startsWith('RECAUDO PSE') || m.descripcion.startsWith('RECAUDO OFICINA')) &&
        /^RC-\d{6}$/.test(m.referencia) &&
        v >= min &&
        v <= max
      );
    });
    expect(invalidos.length).toBe(0);
  });

  it('los débitos cumplen descripción, referencia y rango de valor', () => {
    const permitidas = ['PAGO PROVEEDOR', 'PAGO NOMINA', 'COMISION RECAUDO PSE'];
    const invalidos = movimientos.filter((m) => {
      // Los ejemplos del enunciado conservan sus valores originales (R2.12), fuera del rango generado.
      if (m.naturaleza !== 'DEBITO' || ANCLAS.some((a) => a.id === m.id)) return false;
      const v = textoACentavos(m.valor);
      return !(
        permitidas.includes(m.descripcion) &&
        /^(PG|CM)-\d{6}$/.test(m.referencia) &&
        v >= 100000n &&
        v <= 500000000n
      );
    });
    expect(invalidos.length).toBe(0);
  });

  it('los IDs son únicos y tienen el formato esperado', () => {
    const ids = new Set(movimientos.map((m) => m.id));
    expect(ids.size).toBe(movimientos.length);
    expect(movimientos.every((m) => /^MV-\d{8}-\d{6}$/.test(m.id))).toBe(true);
  });

  it('las fechas llevan -05:00 y están entre el 1 y el 20 de noviembre de 2026', () => {
    const invalidas = movimientos.filter((m) => {
      const dia = m.fecha.slice(0, 10);
      return !(/^2026-11-\d{2}T\d{2}:\d{2}:\d{2}-05:00$/.test(m.fecha) && dia >= '2026-11-01' && dia <= '2026-11-20');
    });
    expect(invalidas.length).toBe(0);
  });

  it('valor tiene exactamente 2 decimales', () => {
    expect(movimientos.every((m) => /^\d+\.\d{2}$/.test(m.valor))).toBe(true);
  });
  it('dos ejecuciones con la misma semilla son idénticas campo por campo', () => {
    const otra = generarMovimientos();
    expect(JSON.stringify(otra) === JSON.stringify(movimientos)).toBe(true);
  }, TIMEOUT_MS);

  it('una semilla distinta produce un resultado distinto', () => {
    const otra = generarMovimientos(SEMILLA_MOVIMIENTOS + 1);
    expect(JSON.stringify(otra) === JSON.stringify(movimientos)).toBe(false);
  }, TIMEOUT_MS);

  it('saldoPosterior es coherente: crédito suma, débito resta, reversado conserva', () => {
    let saldo = textoACentavos(movimientos[0].saldoPosterior);
    // Reconstruye el saldo previo al primer movimiento.
    if (movimientos[0].estado === 'APLICADO') {
      const v0 = textoACentavos(movimientos[0].valor);
      saldo += movimientos[0].naturaleza === 'CREDITO' ? -v0 : v0;
    }
    let incoherentes = 0;
    for (const m of movimientos) {
      if (m.estado === 'APLICADO') {
        const v = textoACentavos(m.valor);
        saldo += m.naturaleza === 'CREDITO' ? v : -v;
      }
      if (textoACentavos(m.saldoPosterior) !== saldo) incoherentes++;
    }
    expect(incoherentes).toBe(0);
  }, TIMEOUT_MS);

  it('un REVERSADO tiene el mismo saldoPosterior que el movimiento anterior', () => {
    let distintos = 0;
    for (let i = 1; i < movimientos.length; i++) {
      if (
        movimientos[i].estado === 'REVERSADO' &&
        movimientos[i].saldoPosterior !== movimientos[i - 1].saldoPosterior
      ) {
        distintos++;
      }
    }
    expect(distintos).toBe(0);
  }, TIMEOUT_MS);

  it('incluye los 5 ejemplos con sus campos y saldos originales', () => {
    const porId = new Map(movimientos.map((m) => [m.id, m]));
    const faltantes = ANCLAS.filter((a) => {
      const m = porId.get(a.id);
      return !(
        m &&
        m.fecha === a.fecha &&
        m.descripcion === a.descripcion &&
        m.referencia === a.referencia &&
        m.naturaleza === a.naturaleza &&
        m.valor === a.valor &&
        m.moneda === a.moneda &&
        m.estado === a.estado &&
        m.saldoPosterior === a.saldoPosterior
      );
    });
    expect(ANCLAS.length).toBe(5);
    expect(faltantes.length).toBe(0);
  });

  it('conserva literal la descripción con caracteres especiales', () => {
    const m = movimientos.find((x) => x.id === 'MV-20261102-000186');
    expect(m?.descripcion).toBe('RECAUDO OFICINA FACT 8812 <ORION & CIA>');
  });
});

