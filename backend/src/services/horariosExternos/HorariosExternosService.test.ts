import { describe, expect, it } from 'vitest';
import { estaSuspendida } from './HorariosExternosService';

describe('estaSuspendida', () => {
  it('reconoce el booleano del feed en cualquier forma', () => {
    expect(estaSuspendida({ suspendido: true })).toBe(true);
    expect(estaSuspendida({ suspendida: true })).toBe(true);
    expect(estaSuspendida({ suspendido: 1 })).toBe(true);
    expect(estaSuspendida({ suspendido: 'true' })).toBe(true);
  });

  it('reconoce el estado en texto, masculino o femenino, con o sin tildes y mayúsculas', () => {
    for (const estado of ['Suspendido', 'Suspendida', ' SUSPENDIDA ', 'suspendida por lluvia', 'Cancelada', 'Cancelado']) {
      expect(estaSuspendida({ estado })).toBe(true);
    }
  });

  it('una actividad normal no queda suspendida', () => {
    expect(estaSuspendida({ estado: 'Activo' })).toBe(false);
    expect(estaSuspendida({ estado: 'Activa', suspendido: false })).toBe(false);
    expect(estaSuspendida({})).toBe(false);
    expect(estaSuspendida({ suspendido: 0, suspendida: 'no' })).toBe(false);
  });
});
