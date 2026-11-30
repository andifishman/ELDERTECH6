// Soporte WEB para `adjustsFontSizeToFit` / `minimumFontScale` de <Text>.
//
// react-native-web ignora esas props, así que un texto que en el celular se achica para entrar
// en una línea (el nombre "ElderTech" y la fecha del Home, títulos de cabecera, nombres de
// contactos…) en web se cortaba con "…" — para una persona mayor es perder información.
//
// Cómo funciona: el wrapper de Text (utils/escalaTexto.ts) marca esos textos con
// `data-fit="<escala mínima>"`. Acá un observador mide cada uno y, si no entra (su contenido es
// más ancho/alto que su caja), le baja el font-size en pasos de 5 % hasta que entre o llegue al mínimo.
// Se re-evalúa cuando cambia el contenido, el espacio disponible o el ancho de la ventana.
//
// ANTI-TEMBLOR: ajustar el texto cambia el tamaño de su propia caja, que es lo que dispara un nuevo ajuste.
// Si el navegador mide distinto entre una pasada y otra (redondeos, tipografías: pasa en Safari de iPhone y
// en ventanas angostas), el tamaño alterna en cada cuadro y la pantalla "tiembla" sin parar. Por eso hay dos
// frenos: (1) si no cambió nada de lo que determina el resultado (texto, estilo, ancho de la ventana y del
// contenedor) no se toca el DOM — un cambio de alto causado por el propio ajuste no cuenta; (2) si aun así el
// mismo texto se recalcula demasiadas veces seguidas, se queda fijo en el tamaño más chico que haya usado.
import { Platform } from 'react-native';

const PASO = 0.05;
/** Recálculos permitidos para el mismo texto y ancho de ventana dentro de VENTANA_MS antes de congelarlo. */
const MAX_RECALCULOS = 4;
const VENTANA_MS = 2000;

function desborda(el: HTMLElement): boolean {
  if (el.scrollWidth > el.clientWidth + 1) return true;
  // En una sola línea solo importa el ancho: en Safari los emojis y las letras grandes pueden "sobrar" de alto
  // un par de píxeles aunque el texto entre entero, y se achicaban sin necesidad.
  if (getComputedStyle(el).whiteSpace === 'nowrap') return false;
  return el.scrollHeight > el.clientHeight + 1;
}

interface Ajuste {
  /** font-size inline que puso React (react-native-web escribe inline los estilos dinámicos, ej. el título de AppHeader). */
  original: string;
  /** font-size que dejó este ajuste la última vez. */
  aplicado: string;
  /** Lo que determinaba el resultado la última vez: si no cambió, no hay nada que recalcular. */
  firma: string;
  /** Texto + estilo original + ancho de ventana: base para contar recálculos repetidos. */
  base: string;
  /** Momentos (ms) de los recálculos recientes con esa misma base. */
  recientes: number[];
  /** El tamaño más chico usado con esa base (en px) y su valor de estilo: es el que seguro entra. */
  menor: { px: number; valor: string };
  congelado: boolean;
}

const ajustes = new WeakMap<HTMLElement, Ajuste>();

function ponerTamano(el: HTMLElement, valor: string): void {
  if (el.style.fontSize === valor) return;
  if (valor) el.style.fontSize = valor;
  else el.style.removeProperty('font-size');
}

/** Achica desde `original` hasta que el texto entre o llegue al mínimo. */
function achicarHastaEntrar(el: HTMLElement, original: string, minimo: number): void {
  // NO borrar el font-size inline para medir si React lo puso ahí: borrarlo hace caer el texto al
  // tamaño por defecto (~14px), que siempre entra, y el título queda chiquito para siempre.
  ponerTamano(el, original);
  if (!desborda(el)) return;

  const base = parseFloat(original || getComputedStyle(el).fontSize);
  if (!Number.isFinite(base)) return;
  for (let escala = 1 - PASO; escala >= minimo - 1e-6; escala -= PASO) {
    el.style.fontSize = `${(base * escala).toFixed(2)}px`;
    if (!desborda(el)) return;
  }
}

function ajustar(el: HTMLElement): void {
  const previo = ajustes.get(el);
  const actual = el.style.fontSize;
  // Si el valor actual no es el que dejamos nosotros, React lo cambió: ese es el nuevo original.
  const original = previo && actual === previo.aplicado ? previo.original : actual;
  const base = [el.textContent, original, window.innerWidth].join('|');
  const firma = `${base}|${el.parentElement?.clientWidth ?? 0}`;
  const mismaBase = previo?.base === base;

  if (previo && actual === previo.aplicado) {
    if (previo.firma === firma) return;
    if (mismaBase && previo.congelado) return;
  }

  const ahora = Date.now();
  const recientes = previo && mismaBase ? previo.recientes.filter((t) => ahora - t < VENTANA_MS) : [];
  const congelado = recientes.length >= MAX_RECALCULOS;

  if (previo && mismaBase && congelado) ponerTamano(el, previo.menor.valor);
  else achicarHastaEntrar(el, original, Number(el.dataset.fit) || 0.5);

  const usado = { px: parseFloat(getComputedStyle(el).fontSize), valor: el.style.fontSize };
  ajustes.set(el, {
    original,
    aplicado: el.style.fontSize,
    firma,
    base,
    recientes: [...recientes, ahora],
    menor: previo && mismaBase && previo.menor.px < usado.px ? previo.menor : usado,
    congelado,
  });
}

let instalado = false;

export function instalarAjusteTextoWeb(): void {
  if (Platform.OS !== 'web' || instalado || typeof document === 'undefined') return;
  instalado = true;

  const pendientes = new Set<HTMLElement>();
  let programado = false;
  const procesar = () => {
    programado = false;
    pendientes.forEach((el) => {
      if (el.isConnected) ajustar(el);
    });
    pendientes.clear();
  };
  const encolar = (el: HTMLElement) => {
    pendientes.add(el);
    if (!programado) {
      programado = true;
      requestAnimationFrame(procesar);
    }
  };

  const observadorTamano = new ResizeObserver((entradas) => entradas.forEach((e) => encolar(e.target as HTMLElement)));
  const vigilar = (el: HTMLElement) => {
    if (el.dataset.fitVigilado) return;
    el.dataset.fitVigilado = '1';
    observadorTamano.observe(el);
    encolar(el);
  };
  const buscar = (raiz: ParentNode) => raiz.querySelectorAll<HTMLElement>('[data-fit]').forEach(vigilar);

  new MutationObserver((cambios) => {
    for (const cambio of cambios) {
      cambio.addedNodes.forEach((nodo) => {
        if (nodo instanceof HTMLElement) {
          if (nodo.dataset.fit) vigilar(nodo);
          buscar(nodo);
        }
      });
      // Cambió el texto de un elemento ya vigilado (React puede editar el nodo de texto o reemplazarlo)
      const objetivo = cambio.target instanceof HTMLElement ? cambio.target : cambio.target.parentElement;
      const afectado = objetivo?.closest<HTMLElement>('[data-fit]');
      if (afectado) encolar(afectado);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });

  const revisarTodos = () => document.querySelectorAll<HTMLElement>('[data-fit]').forEach(encolar);
  // Al cambiar el ancho de la ventana hay que revisar también los textos cuya caja no cambió de tamaño: uno que
  // quedó achicado se ajusta a su contenido y, si no, no volvería a agrandarse al haber lugar.
  window.addEventListener('resize', revisarTodos);
  // La tipografía puede terminar de cargar después del primer ajuste y cambiar las medidas: se rehace una vez.
  void document.fonts?.ready.then(() => {
    document.querySelectorAll<HTMLElement>('[data-fit]').forEach((el) => {
      const ajuste = ajustes.get(el);
      if (ajuste) ajuste.firma = '';
      encolar(el);
    });
  });
  buscar(document);
}
