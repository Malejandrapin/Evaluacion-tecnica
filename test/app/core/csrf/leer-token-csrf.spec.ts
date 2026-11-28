import { describe, expect, it } from 'vitest';
import { leerTokenCsrf } from '@app/core/csrf/leer-token-csrf';

function documentoCon(headHtml: string): Document {
  return new DOMParser().parseFromString(
    `<!doctype html><html><head>${headHtml}</head><body></body></html>`,
    'text/html',
  );
}

describe('leerTokenCsrf', () => {
  it('devuelve el contenido cuando la meta existe', () => {
    const doc = documentoCon('<meta name="csrf-token" content="token-de-prueba">');
    expect(leerTokenCsrf(doc)).toBe('token-de-prueba');
  });

  it('devuelve null cuando la meta no existe', () => {
    expect(leerTokenCsrf(documentoCon(''))).toBeNull();
  });

  it('devuelve null cuando content está vacío', () => {
    expect(leerTokenCsrf(documentoCon('<meta name="csrf-token" content="">'))).toBeNull();
  });

  it('devuelve null cuando content solo tiene espacios', () => {
    expect(leerTokenCsrf(documentoCon('<meta name="csrf-token" content="   ">'))).toBeNull();
  });

  it('devuelve null cuando la meta no tiene atributo content (nunca undefined)', () => {
    const resultado = leerTokenCsrf(documentoCon('<meta name="csrf-token">'));
    expect(resultado).toBeNull();
    expect(resultado).not.toBeUndefined();
  });
});
