import { ChangeDetectionStrategy, Component, input } from '@angular/core';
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
  readonly movimientos = input.required<readonly Movimiento[]>();
  readonly totalAproximado = input.required<number>();
  readonly siguienteCursor = input<string | null>(null);
  readonly rango = input<string>('');

  protected readonly fecha = formatearFecha;
  protected readonly monto = formatearMonto;
}
