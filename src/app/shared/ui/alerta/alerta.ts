import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type VarianteAlerta = 'info' | 'advertencia' | 'error';

@Component({
  selector: 'app-alerta',
  templateUrl: './alerta.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Alerta {
  readonly variante = input<VarianteAlerta>('info');

  /**
   * Si es `false`, la alerta no aporta rol propio: se usa dentro de una región live
   * existente (p. ej. el `role="status"` de la página) para evitar regiones anidadas.
   * Solo aplica a variantes no error; el error siempre conserva `role="alert"`.
   */
  readonly anunciar = input<boolean>(true);
  protected readonly rol = computed(() => {
    if (this.variante() === 'error') return 'alert';
    return this.anunciar() ? 'status' : null;
  });
  protected readonly clase = computed(() => `alerta alerta--${this.variante()}`);
}
