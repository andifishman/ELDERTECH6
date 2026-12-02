import { afterEach, describe, expect, it } from 'vitest';
import { familiasAplicaA, MODULOS_DE_FAMILIAS } from './familias';

const LEDOR = 'c0ddba5b-9d1e-4210-ad46-bfc37aba03bf';
const original = process.env.ORGS_SIN_FAMILIAS;

afterEach(() => {
  if (original === undefined) delete process.env.ORGS_SIN_FAMILIAS;
  else process.env.ORGS_SIN_FAMILIAS = original;
});

describe('familiasAplicaA', () => {
  it('Ledor Vador no tiene familias por defecto', () => {
    delete process.env.ORGS_SIN_FAMILIAS;
    expect(familiasAplicaA(LEDOR)).toBe(false);
    expect(familiasAplicaA(LEDOR.toUpperCase())).toBe(false);
  });

  it('otra institución sí las tiene, y sin institución se permite', () => {
    delete process.env.ORGS_SIN_FAMILIAS;
    expect(familiasAplicaA('11111111-1111-1111-1111-111111111111')).toBe(true);
    expect(familiasAplicaA(null)).toBe(true);
  });

  it('ORGS_SIN_FAMILIAS reemplaza la lista', () => {
    process.env.ORGS_SIN_FAMILIAS = ' aaa , bbb ';
    expect(familiasAplicaA('AAA')).toBe(false);
    expect(familiasAplicaA(LEDOR)).toBe(true);
  });

  it('lista los tres módulos de familias', () => {
    expect([...MODULOS_DE_FAMILIAS].sort()).toEqual(['familia_comunicacion', 'familia_contenido', 'familiares']);
  });
});
