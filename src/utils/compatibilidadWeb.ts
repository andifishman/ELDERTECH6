// Compatibilidad con navegadores de celulares viejos (solo web; en Android/iOS nativo no hace nada).
//
// El bundle web (librerías incluidas: expo-router, gesture-handler, reanimated) usa funciones que no
// existen en Safari de iOS anterior a 15.4 ni en Chrome de Android anterior a 97 — y `requestIdleCallback`
// no existe en ningún Safari estable de iPhone. Si falta una, la acción que la usa lanza un error y para el
// residente "la app no responde". Acá se agregan SOLO si faltan. Este módulo se importa desde index.js
// antes que cualquier otro.
import { Platform } from 'react-native';

type Predicado = (valor: unknown, indice: number, lista: unknown[]) => unknown;

function definir(objeto: object, nombre: string, valor: unknown): void {
  if (nombre in objeto) return;
  Object.defineProperty(objeto, nombre, { configurable: true, writable: true, enumerable: false, value: valor });
}

function posicionRelativa(largo: number, indice: number): number {
  const entero = Math.trunc(indice) || 0;
  return entero < 0 ? largo + entero : entero;
}

function ultimoIndice(lista: unknown[], predicado: Predicado, contexto?: unknown): number {
  for (let i = lista.length - 1; i >= 0; i -= 1) {
    if (predicado.call(contexto, lista[i], i, lista)) return i;
  }
  return -1;
}

/** Copia profunda para los casos que usa la app y sus librerías: valores simples, listas, objetos, fechas, Map y Set. */
function copiar<T>(valor: T, hechas: Map<object, unknown> = new Map()): T {
  if (typeof valor !== 'object' || valor === null) return valor;
  const previa = hechas.get(valor);
  if (previa !== undefined) return previa as T;
  if (valor instanceof Date) return new Date(valor.getTime()) as T;
  if (valor instanceof Map) {
    const mapa = new Map<unknown, unknown>();
    hechas.set(valor, mapa);
    valor.forEach((v, k) => mapa.set(copiar(k, hechas), copiar(v, hechas)));
    return mapa as T;
  }
  if (valor instanceof Set) {
    const conjunto = new Set<unknown>();
    hechas.set(valor, conjunto);
    valor.forEach((v) => conjunto.add(copiar(v, hechas)));
    return conjunto as T;
  }
  const destino = (Array.isArray(valor) ? new Array(valor.length) : {}) as Record<string, unknown>;
  hechas.set(valor, destino);
  Object.keys(valor).forEach((k) => {
    destino[k] = copiar((valor as Record<string, unknown>)[k], hechas);
  });
  return destino as T;
}

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  function at(this: ArrayLike<unknown>, indice: number): unknown {
    return this[posicionRelativa(this.length, indice)];
  }
  definir(Array.prototype, 'at', at);
  definir(String.prototype, 'at', function atTexto(this: string, indice: number): string | undefined {
    const i = posicionRelativa(this.length, indice);
    return i >= 0 && i < this.length ? this.charAt(i) : undefined;
  });
  definir(Array.prototype, 'findLastIndex', function findLastIndex(this: unknown[], p: Predicado, ctx?: unknown) {
    return ultimoIndice(this, p, ctx);
  });
  definir(Array.prototype, 'findLast', function findLast(this: unknown[], p: Predicado, ctx?: unknown) {
    const i = ultimoIndice(this, p, ctx);
    return i === -1 ? undefined : this[i];
  });
  definir(Object, 'hasOwn', (objeto: object, clave: PropertyKey) => Object.prototype.hasOwnProperty.call(objeto, clave));
  definir(window, 'structuredClone', (valor: unknown) => copiar(valor));
  definir(window, 'requestIdleCallback', (tarea: (plazo: { didTimeout: boolean; timeRemaining: () => number }) => void) =>
    window.setTimeout(() => tarea({ didTimeout: false, timeRemaining: () => 0 }), 1));
  definir(window, 'cancelIdleCallback', (id: number) => window.clearTimeout(id));
}
