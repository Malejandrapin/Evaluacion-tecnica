import type { Movimiento } from '../../features/movimientos/domain/movimiento';
import type { MontoDecimal } from '../../features/movimientos/domain/monto-decimal';
import { ANCLAS, anclasDelDia, secuenciasReservadas, type TipoMovimiento } from './anclas';
import { centavosATexto } from './centavos';
import {
  CREDITOS_APLICADOS,
  DEBITOS_APLICADOS,
  DIAS,
  movimientosPorDia,
  REVERSADOS,
} from './composicion';
import { enteroEntre, mulberry32, SEMILLA_MOVIMIENTOS } from './prng';

const SALDO_INICIAL_CENTAVOS = 10000000000n;

const DESCRIPCIONES_CREDITO = ['RECAUDO PSE', 'RECAUDO OFICINA'] as const;
const DESCRIPCIONES_DEBITO = ['PAGO PROVEEDOR', 'PAGO NOMINA', 'COMISION RECAUDO PSE'] as const;

const CREDITO_MIN = 2000000; // 20.000,00 en centavos
const CREDITO_MAX = 350000000; // 3.500.000,00
const DEBITO_MIN = 100000; // 1.000,00
const DEBITO_MAX = 500000000; // 5.000.000,00

type Rand = () => number;

interface Parcial {
  readonly id: string;
  readonly fecha: string;
  readonly descripcion: string;
  readonly referencia: string;
  readonly naturaleza: 'CREDITO' | 'DEBITO';
  readonly valorCentavos: bigint;
  readonly estado: 'APLICADO' | 'REVERSADO';
}

function dos(n: number): string {
  return n.toString().padStart(2, '0');
}

function seis(n: number): string {
  return n.toString().padStart(6, '0');
}

function barajar<T>(items: T[], rand: Rand): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = enteroEntre(rand, 0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
}

function construirTipos(rand: Rand): TipoMovimiento[] {
  const restar = (tipo: TipoMovimiento) => ANCLAS.filter((a) => a.tipo === tipo).length;
  const tipos: TipoMovimiento[] = [];
  const agregar = (tipo: TipoMovimiento, total: number) => {
    for (let i = 0; i < total - restar(tipo); i++) tipos.push(tipo);
  };
  agregar('CREDITO_APLICADO', CREDITOS_APLICADOS);
  agregar('DEBITO_APLICADO', DEBITOS_APLICADOS);
  agregar('REVERSADO', REVERSADOS);
  barajar(tipos, rand);
  return tipos;
}

function contenido(
  tipo: TipoMovimiento,
  indiceReversado: number,
  rand: Rand,
): Pick<Parcial, 'descripcion' | 'referencia' | 'naturaleza' | 'valorCentavos' | 'estado'> {
  // Reversados: 2 de cada 3 crédito, 1 de cada 3 débito.
  const esCredito =
    tipo === 'CREDITO_APLICADO' || (tipo === 'REVERSADO' && indiceReversado % 3 !== 0);
  const estado = tipo === 'REVERSADO' ? 'REVERSADO' : 'APLICADO';
  const digitos = seis(enteroEntre(rand, 0, 999999));
  if (esCredito) {
    return {
      descripcion: DESCRIPCIONES_CREDITO[enteroEntre(rand, 0, DESCRIPCIONES_CREDITO.length - 1)],
      referencia: `RC-${digitos}`,
      naturaleza: 'CREDITO',
      valorCentavos: BigInt(enteroEntre(rand, CREDITO_MIN, CREDITO_MAX)),
      estado,
    };
  }
  const descripcion = DESCRIPCIONES_DEBITO[enteroEntre(rand, 0, DESCRIPCIONES_DEBITO.length - 1)];
  return {
    descripcion,
    referencia: `${descripcion === 'COMISION RECAUDO PSE' ? 'CM' : 'PG'}-${digitos}`,
    naturaleza: 'DEBITO',
    valorCentavos: BigInt(enteroEntre(rand, DEBITO_MIN, DEBITO_MAX)),
    estado,
  };
}

function segundosOrdenados(rand: Rand, cantidad: number): number[] {
  const segundos: number[] = [];
  for (let i = 0; i < cantidad; i++) segundos.push(enteroEntre(rand, 0, 86399));
  return segundos.sort((a, b) => a - b);
}

function horaTexto(segundos: number): string {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  return `${dos(h)}:${dos(m)}:${dos(segundos % 60)}`;
}

/** Genera de forma determinista los 50.000 movimientos, ordenados cronológicamente (design.md §9). */
export function generarMovimientos(semilla: number = SEMILLA_MOVIMIENTOS): readonly Movimiento[] {
  const rand = mulberry32(semilla);
  const tipos = construirTipos(rand);
  const porDia = movimientosPorDia();
  const parciales: Parcial[] = [];
  let cursorTipos = 0;
  let indiceReversado = 0;

  for (let dia = 1; dia <= DIAS; dia++) {
    const anclas = anclasDelDia(dia);
    const reservadas = secuenciasReservadas(dia);
    const cantidad = porDia[dia - 1] - anclas.length;
    const segundos = segundosOrdenados(rand, cantidad);
    const fechaDia = `2026-11-${dos(dia)}`;
    const idDia = `202611${dos(dia)}`;
    let secuencia = 0;

    for (const segundo of segundos) {
      do {
        secuencia++;
      } while (reservadas.has(secuencia));
      const tipo = tipos[cursorTipos++];
      const datos = contenido(tipo, indiceReversado, rand);
      if (tipo === 'REVERSADO') indiceReversado++;
      parciales.push({
        id: `MV-${idDia}-${seis(secuencia)}`,
        fecha: `${fechaDia}T${horaTexto(segundo)}-05:00`,
        ...datos,
      });
    }

    for (const ancla of anclas) {
      const [entero, decimales] = ancla.valor.split('.');
      parciales.push({
        id: ancla.id,
        fecha: ancla.fecha,
        descripcion: ancla.descripcion,
        referencia: ancla.referencia,
        naturaleza: ancla.naturaleza,
        valorCentavos: BigInt(entero) * 100n + BigInt(decimales),
        estado: ancla.estado,
      });
    }
  }

  parciales.sort((a, b) =>
    a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );

  let saldo = SALDO_INICIAL_CENTAVOS;
  return parciales.map((p) => {
    if (p.estado === 'APLICADO') {
      saldo += p.naturaleza === 'CREDITO' ? p.valorCentavos : -p.valorCentavos;
    }
    return {
      id: p.id,
      fecha: p.fecha,
      descripcion: p.descripcion,
      referencia: p.referencia,
      naturaleza: p.naturaleza,
      valor: centavosATexto(p.valorCentavos) as MontoDecimal,
      moneda: 'COP',
      estado: p.estado,
      saldoPosterior: centavosATexto(saldo) as MontoDecimal,
    };
  });
}
