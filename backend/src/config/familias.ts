/**
 * Las funcionalidades de familias (app de familiares, mensajes con la familia en Hablemos, módulos del backoffice
 * "Familiares", "Contenido para familias" y "Comunicación con familias", noticias "para las familias") son opcionales por
 * institución. Ledor Vador NO las usa: para esa institución quedan apagadas en TODO (backoffice, app y backend).
 *
 * `ORGS_SIN_FAMILIAS` (ids separados por coma) permite cambiar la lista sin tocar código. Si no está definida, se apagan
 * solo para Ledor Vador (mismo id que la grilla de horarios, ver `feedHorarios.ts`).
 */
const ORG_LEDOR = process.env.LEDOR_FEED_ORG_ID ?? 'c0ddba5b-9d1e-4210-ad46-bfc37aba03bf';

function orgsSinFamilias(): Set<string> {
  const definida = process.env.ORGS_SIN_FAMILIAS;
  const ids = definida === undefined ? [ORG_LEDOR] : definida.split(',');
  return new Set(ids.map((s) => s.trim().toLowerCase()).filter(Boolean));
}

/** ¿Esta institución tiene las funcionalidades de familias? Sin institución conocida se permite (comportamiento previo). */
export function familiasAplicaA(organizacionId: string | null | undefined): boolean {
  if (!organizacionId) return true;
  return !orgsSinFamilias().has(organizacionId.toLowerCase());
}

/** Módulos del backoffice que solo existen si la institución tiene familias. */
export const MODULOS_DE_FAMILIAS: ReadonlySet<string> = new Set(['familiares', 'familia_contenido', 'familia_comunicacion']);
