import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Movimiento } from '../../../../../domain/movimiento';
import { formatearFecha } from '../../../../../../../shared/format/formatear-fecha';
import { formatearMonto } from '../../../../../../../shared/format/formatear-monto';
import { Alerta } from '../../../../../../../shared/ui/alerta/alerta';
import { Etiqueta } from '../../../../../../../shared/ui/etiqueta/etiqueta';

@Component({
  selector: 'app-tabla-movimientos',
  imports: [Alerta, Etiqueta],
  templateUrl: './tabla-movimientos.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablaMovimientos {
  private static readonly ALTURA_FILA_PX = 64;
  private static readonly SOBRECARGA_FILAS = 10;

  readonly movimientos = input.required<readonly Movimiento[]>();
  readonly totalAproximado = input.required<number>();
  readonly siguienteCursor = input<string | null>(null);
  readonly rango = input<string>('');
  readonly consulta = input<string | null>(null);
  readonly cargandoMas = input(false);
  readonly cargarMas = output<void>();

  protected readonly fecha = formatearFecha;
  protected readonly monto = formatearMonto;
  protected readonly inicio = signal(0);
  protected readonly fin = signal(24);
  protected readonly movimientosVisibles = computed(() =>
    this.movimientos().slice(this.inicio(), this.fin()),
  );
  protected readonly alturaSuperior = computed(
    () => this.inicio() * TablaMovimientos.ALTURA_FILA_PX,
  );
  protected readonly alturaInferior = computed(
    () => Math.max(0, this.movimientos().length - this.fin()) * TablaMovimientos.ALTURA_FILA_PX,
  );

  private readonly viewport = viewChild<ElementRef<HTMLDivElement>>('viewport');

  constructor() {
    effect(() => {
      this.consulta();
      this.inicio.set(0);
      this.fin.set(24);
      const elemento = this.viewport()?.nativeElement;
      if (elemento !== undefined) elemento.scrollTop = 0;
    });
  }

  protected alDesplazar(evento: Event): void {
    const elemento = evento.currentTarget;
    if (!(elemento instanceof HTMLElement)) return;

    const primero = Math.max(
      0,
      Math.floor(elemento.scrollTop / TablaMovimientos.ALTURA_FILA_PX) -
        TablaMovimientos.SOBRECARGA_FILAS,
    );
    const visibles =
      Math.ceil(elemento.clientHeight / TablaMovimientos.ALTURA_FILA_PX) +
      TablaMovimientos.SOBRECARGA_FILAS * 2;
    const ultimo = Math.min(this.movimientos().length, primero + visibles);
    this.inicio.set(primero);
    this.fin.set(ultimo);

    if (this.siguienteCursor() !== null && ultimo >= this.movimientos().length - 100) {
      this.cargarMas.emit();
    }
  }
}
