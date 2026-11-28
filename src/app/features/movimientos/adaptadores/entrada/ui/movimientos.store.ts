import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EMPTY,
  Subject,
  catchError,
  exhaustMap,
  finalize,
  map,
  of,
  switchMap,
  takeUntil,
  tap,
  timer,
} from 'rxjs';
import { CUENTA_ACTIVA_ID } from '../../../../../core/config/cuenta-activa';
import { ConsultaMovimientos, ResultadoConsulta } from '../../../application/consulta';
import { ConsultarMovimientos } from '../../../application/consultar-movimientos';
import { DetalleError, ErrorConsultaMovimientos } from '../../../domain/errores-consulta';
import { EstadoConsulta } from './estado-consulta';

const SEGUNDOS_ESPERA_POR_DEFECTO = 5;
const LIMITE_POR_PAGINA = 500;
const DEMORA_BUSQUEDA_MS = 350;
const ESPERA_ENTRE_LOTES_MS = 125;

type ParcialConsulta = Partial<ConsultaMovimientos> & { cuentaId: string };
interface IntencionConsulta {
  readonly texto: string | null;
  readonly demoraMs: number;
}

/** Provisto a nivel de componente: `providers: [MovimientosStore]`. */
@Injectable()
export class MovimientosStore {
  private readonly consultar = inject(ConsultarMovimientos);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _estado = signal<EstadoConsulta>({ tipo: 'inactivo' });
  private readonly _segundosRestantes = signal(0);
  private readonly _textoBusqueda = signal('');
  private readonly _cargandoMas = signal(false);
  private readonly _errorCargaMas = signal<DetalleError | null>(null);
  private readonly _segundosRestantesMas = signal(0);
  private readonly consultas$ = new Subject<IntencionConsulta>();
  private readonly paginas$ = new Subject<string>();
  private ultimaConsulta: ParcialConsulta | null = null;
  private temporizador: ReturnType<typeof setInterval> | null = null;
  private temporizadorMas: ReturnType<typeof setInterval> | null = null;

  readonly estado: Signal<EstadoConsulta> = this._estado.asReadonly();
  readonly segundosRestantes: Signal<number> = this._segundosRestantes.asReadonly();
  readonly textoBusqueda: Signal<string> = this._textoBusqueda.asReadonly();
  readonly cargandoMas: Signal<boolean> = this._cargandoMas.asReadonly();
  readonly errorCargaMas: Signal<DetalleError | null> = this._errorCargaMas.asReadonly();
  readonly segundosRestantesMas: Signal<number> = this._segundosRestantesMas.asReadonly();

  constructor() {
    this.consultas$
      .pipe(
        tap(() => {
          this.limpiarTemporizador();
          this.limpiarTemporizadorMas();
          this._errorCargaMas.set(null);
          this._cargandoMas.set(false);
          this._estado.set({ tipo: 'cargando' });
        }),
        switchMap(({ texto, demoraMs }) => {
          const consulta = this.ultimaConsulta;
          if (consulta === null) return EMPTY;
          const espera = demoraMs === 0 ? of(0) : timer(demoraMs);
          return espera.pipe(
            switchMap(() =>
              this.consultar.ejecutar({
                ...consulta,
                texto,
                cursor: null,
                limite: LIMITE_POR_PAGINA,
              }),
            ),
            map((resultado): EstadoConsulta => resultado),
            catchError((e: unknown) =>
              of<EstadoConsulta>({ tipo: 'error', detalle: detalleDe(e) }),
            ),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((estado) => {
        this._estado.set(estado);
        if (estado.tipo === 'error' && estado.detalle.tipo === 'LIMITE_EXCEDIDO') {
          this.iniciarTemporizador(
            estado.detalle.retryAfterSegundos ?? SEGUNDOS_ESPERA_POR_DEFECTO,
          );
        }
      });

    this.paginas$
      .pipe(
        exhaustMap((cursor) => {
          const consulta = this.ultimaConsulta;
          if (consulta === null) return EMPTY;
          this._cargandoMas.set(true);
          this._errorCargaMas.set(null);
          return timer(ESPERA_ENTRE_LOTES_MS).pipe(
            switchMap(() =>
              this.consultar.ejecutar({ ...consulta, cursor, limite: LIMITE_POR_PAGINA }),
            ),
            takeUntil(this.consultas$),
            tap((resultado) => this.agregarPagina(resultado)),
            catchError((e: unknown) => {
              const detalle = detalleDe(e);
              this._errorCargaMas.set(detalle);
              if (detalle.tipo === 'LIMITE_EXCEDIDO') {
                this.iniciarTemporizadorMas(
                  detalle.retryAfterSegundos ?? SEGUNDOS_ESPERA_POR_DEFECTO,
                );
              }
              return EMPTY;
            }),
            finalize(() => this._cargandoMas.set(false)),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe();

    this.destroyRef.onDestroy(() => {
      this.limpiarTemporizador();
      this.limpiarTemporizadorMas();
    });
  }

  iniciar(cuentaId: string = CUENTA_ACTIVA_ID): void {
    this._textoBusqueda.set('');
    this.ultimaConsulta = { cuentaId, texto: null };
    this.consultas$.next({ texto: null, demoraMs: 0 });
  }

  buscar(texto: string): void {
    this._textoBusqueda.set(texto);
    const textoNormalizado = texto.trim();
    const consultaTexto = textoNormalizado.length >= 3 ? textoNormalizado : null;
    if (consultaTexto === this.ultimaConsulta?.texto) return;
    this.lanzar(
      { ...(this.ultimaConsulta ?? { cuentaId: CUENTA_ACTIVA_ID }), texto: consultaTexto },
      consultaTexto === null ? 0 : DEMORA_BUSQUEDA_MS,
    );
  }

  cargarMas(): void {
    const estado = this._estado();
    if (
      this._cargandoMas() ||
      this._errorCargaMas() !== null ||
      estado.tipo !== 'exitoso' ||
      estado.pagina.siguienteCursor === null
    ) {
      return;
    }
    this.paginas$.next(estado.pagina.siguienteCursor);
  }

  reintentarCargaMas(): void {
    if (this._segundosRestantesMas() > 0) return;
    this._errorCargaMas.set(null);
    this.cargarMas();
  }

  reintentar(): void {
    const consulta = this.ultimaConsulta ?? { cuentaId: CUENTA_ACTIVA_ID, texto: null };
    this.lanzar(consulta, 0);
  }

  private lanzar(consulta: ParcialConsulta, demoraMs: number): void {
    this.ultimaConsulta = consulta;
    this.consultas$.next({ texto: consulta.texto ?? null, demoraMs });
  }

  private agregarPagina(pagina: ResultadoConsulta): void {
    const actual = this._estado();
    if (actual.tipo !== 'exitoso') return;
    this._estado.set({
      tipo: 'exitoso',
      pagina: {
        ...pagina.pagina,
        movimientos: [...actual.pagina.movimientos, ...pagina.pagina.movimientos],
      },
    });
  }

  private iniciarTemporizador(segundos: number): void {
    this.limpiarTemporizador();
    const inicial = Math.max(0, Math.ceil(segundos));
    this._segundosRestantes.set(inicial);
    if (inicial === 0) return;
    this.temporizador = setInterval(() => {
      const restante = this._segundosRestantes() - 1;
      this._segundosRestantes.set(Math.max(0, restante));
      if (restante <= 0) this.limpiarTemporizador();
    }, 1000);
  }

  private limpiarTemporizador(): void {
    if (this.temporizador !== null) {
      clearInterval(this.temporizador);
      this.temporizador = null;
    }
    this._segundosRestantes.set(0);
  }

  private iniciarTemporizadorMas(segundos: number): void {
    this.limpiarTemporizadorMas();
    const inicial = Math.max(0, Math.ceil(segundos));
    this._segundosRestantesMas.set(inicial);
    if (inicial === 0) return;
    this.temporizadorMas = setInterval(() => {
      const restante = this._segundosRestantesMas() - 1;
      this._segundosRestantesMas.set(Math.max(0, restante));
      if (restante <= 0) this.limpiarTemporizadorMas();
    }, 1000);
  }

  private limpiarTemporizadorMas(): void {
    if (this.temporizadorMas !== null) {
      clearInterval(this.temporizadorMas);
      this.temporizadorMas = null;
    }
    this._segundosRestantesMas.set(0);
  }
}

function detalleDe(e: unknown): DetalleError {
  return e instanceof ErrorConsultaMovimientos ? e.detalle : { tipo: 'DESCONOCIDO' };
}
