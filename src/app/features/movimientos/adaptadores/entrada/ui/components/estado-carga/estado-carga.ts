import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-estado-carga',
  templateUrl: './estado-carga.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoCarga {
  protected readonly columnas = [1, 2, 3, 4, 5, 6];
  protected readonly filas = [1, 2, 3];
}
