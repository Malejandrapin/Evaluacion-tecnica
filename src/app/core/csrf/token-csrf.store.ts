import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { leerTokenCsrf } from './leer-token-csrf';

@Injectable({ providedIn: 'root' })
export class TokenCsrfStore {
  private readonly documento = inject(DOCUMENT);
  private token: string | null = leerTokenCsrf(this.documento);

  obtener(): string | null {
    return this.token;
  }

  actualizar(token: string): void {
    if (token.trim() === '') {
      throw new Error('No se puede guardar un token CSRF vacío.');
    }
    this.token = token;
  }
}
