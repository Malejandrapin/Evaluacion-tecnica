import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type TonoEtiqueta = 'positiva' | 'negativa' | 'neutra';

@Component({
  selector: 'app-etiqueta',
  templateUrl: './etiqueta.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Etiqueta {
  readonly texto = input.required<string>();
  readonly simbolo = input<string>('');
  readonly tono = input<TonoEtiqueta>('neutra');

  protected readonly clase = computed(() => `etiqueta etiqueta--${this.tono()}`);
}
