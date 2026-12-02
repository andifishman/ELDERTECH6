//pantalla de Horarios con las actividades del Hogar (vienen del sistema del hogar, vía nuestro backend).
//un día a la vez; el residente ve las de su piso y el empleado puede elegir cualquier piso o todo el hogar.
//la lectura en voz alta: el parlante del header lee todo el día; cada tarjeta tiene su propio parlante en la franja de la hora
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppHeader } from '@/components/common/AppHeader';
import { ErrorState, LoadingState } from '@/components/common/LoadingState';
import { useHorariosHogar } from '@/hooks/useHorariosHogar';
import { useAuth } from '@/context/AuthContext';
import { perteneceAlSector, sectorDeMiPiso } from '@/utils/pisoHogar';
import { Colors } from '@/constants/Colors';
import { hablar } from '@/utils/tts';
import type { ActividadHogar } from '@/services/horariosHogarService';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

//sección con la que se cargan los empleados del hogar en el backoffice
const SECCION_EMPLEADO = 'EMPLEADO LEDOR VADOR';

const COLOR_MANANA = '#1E9A9A';
const COLOR_TARDE = '#F08030';
const COLOR_TITULO = '#1F3A6E';
const COLOR_TEXTO = '#2D1B4E';
//el tallerista va en otro color para que se distinga del nombre de la actividad
const COLOR_TALLERISTA = '#0B6E99';
const FONDO_EN_CURSO = '#FFEB6B';
//actividad suspendida: toda la tarjeta en gris (franja, cuerpo y lugar), para que se note de lejos que NO se hace
const GRIS_SUSPENDIDA = '#8A8A8A';
const FONDO_SUSPENDIDA = '#E3E3E3';
//desde esta hora la actividad cuenta como "tarde" (color de la tarjeta)
const HORA_CORTE_TARDE = 13;
//no sabemos cuánto dura cada actividad: se considera "en curso" durante una hora desde su inicio
const DURACION_MIN = 60;
//en tablets y iPad la lista se abre en más columnas en vez de estirar las tarjetas
const ANCHO_MAXIMO = 1100;
const ancho_columnas = (ancho: number) => (ancho >= 900 ? 4 : ancho >= 600 ? 3 : 2);
const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
//lo que ocupan los márgenes de la celda y de la tarjeta en cada columna
const MARGENES_POR_COLUMNA = 26;
//cuántas filas de tarjetas entran enteras en pantalla, más un pedazo de la siguiente para que se note que se puede bajar
const FILAS_VISIBLES = 2.35;
//alto mínimo de una fila de tarjetas, a escala 1
const ALTO_MINIMO_FILA = 150;

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function minutosActuales(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function horaEnMinutos(hora: string | null): number | null {
  if (!hora) return null;
  const [h, m] = hora.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
}

function esTarde(a: ActividadHogar): boolean {
  const min = horaEnMinutos(a.hora);
  return min !== null && min >= HORA_CORTE_TARDE * 60;
}

//texto que lee el parlante: "A las 10, reflexión, con vicky, en Templo."
function frase(a: ActividadHogar): string {
  const min = horaEnMinutos(a.hora);
  const cuando = min === null ? 'Horario a coordinar' : `A las ${Math.floor(min / 60)}${min % 60 ? ` y ${min % 60}` : ''}`;
  return [
    `${cuando}, ${a.nombre.toLowerCase()}`,
    a.tallerista ? `con ${a.tallerista.toLowerCase()}` : null,
    a.lugar ? `en ${a.lugar}` : null,
    a.suspendido ? 'esta actividad está suspendida' : null,
  ].filter(Boolean).join(', ') + '.';
}

//achica la letra solo si la palabra más larga no entra en la tarjeta (ej. RECREATIVAMENTE), para que no se corte
function tamanioNombre(nombre: string, anchoDisponible: number, maximo: number): number {
  const masLarga = Math.max(...nombre.split(/\s+/).map((p) => p.length), 1);
  const queEntra = Math.floor(anchoDisponible / (masLarga * 0.74));
  return Math.max(13, Math.min(maximo, queEntra));
}

interface TarjetaProps {
  actividad: ActividadHogar;
  enCurso: boolean;
  anchoNombre: number;
  //1 = celular normal; crece en tablets y baja un poco en celulares chicos
  escala: number;
}

function Tarjeta({ actividad, enCurso, anchoNombre, escala }: TarjetaProps) {
  const color = esTarde(actividad) ? COLOR_TARDE : COLOR_MANANA;
  const size = tamanioNombre(actividad.nombre, anchoNombre, 24 * escala);
  const colorFranja = actividad.suspendido ? GRIS_SUSPENDIDA : color;
  //círculo blanco de al menos 44 px (zona de toque), crece con la tarjeta
  const tamParlante = Math.max(44, 44 * escala);
  return (
    <View style={styles.tarjeta}>
      {/* franja de arriba: la hora y, al lado, el parlante de ESTA actividad (hermanos, no anidados: el botón sigue siendo accesible) */}
      <View style={[styles.tarjetaHora, { backgroundColor: colorFranja }]}>
        <Text style={[styles.tarjetaHoraTexto, { fontSize: 26 * escala }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {actividad.horario}
        </Text>
        <TouchableOpacity
          style={[styles.parlante, { width: tamParlante, height: tamParlante, borderRadius: tamParlante / 2 }]}
          onPress={() => void hablar(frase(actividad))}
          activeOpacity={0.7}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          accessibilityRole="button"
          accessibilityLabel={`Escuchar ${actividad.nombre}`}
        >
          <Ionicons name="volume-high" size={tamParlante * 0.55} color={colorFranja} />
        </TouchableOpacity>
      </View>
      <View style={[styles.tarjetaCuerpo, enCurso && !actividad.suspendido && { backgroundColor: FONDO_EN_CURSO }, actividad.suspendido && { backgroundColor: FONDO_SUSPENDIDA }]} accessible accessibilityLabel={frase(actividad)}>
        <Text style={[styles.tarjetaNombre, { fontSize: size }, actividad.suspendido && styles.tachado, actividad.suspendido && { color: '#5F5F5F' }]}>{actividad.nombre}</Text>
        {actividad.tallerista ? <Text style={[styles.tarjetaTallerista, { fontSize: 20 * escala }, actividad.suspendido && { color: '#5F5F5F' }]}>{actividad.tallerista}</Text> : null}
        {actividad.suspendido ? <Text style={styles.suspendida}>SUSPENDIDA</Text> : null}
      </View>
      <View style={[styles.tarjetaLugar, actividad.suspendido && { backgroundColor: GRIS_SUSPENDIDA }]}>
        <Ionicons name="location-outline" size={18 * escala} color="#FFFFFF" />
        <Text style={[styles.tarjetaLugarTexto, { fontSize: 19 * escala }]} numberOfLines={2}>{actividad.lugar ?? 'A coordinar'}</Text>
      </View>
    </View>
  );
}

export default function HorariosHogarScreen() {
  const { data, isLoading, error, refetch } = useHorariosHogar();
  const { width } = useWindowDimensions();
  const { profile } = useAuth();
  const [offset, setOffset] = useState(0);
  const [altoLista, setAltoLista] = useState(0);
  const [pisoElegido, setPisoElegido] = useState<string | null>(null);
  //minutos desde las 00:00, se actualiza cada minuto para que "en curso" y la actividad siguiente avancen solos
  const [ahoraMin, setAhoraMin] = useState(minutosActuales);

  useEffect(() => {
    const t = setInterval(() => setAhoraMin(minutosActuales()), 60_000);
    return () => clearInterval(t);
  }, []);

  const miSeccion = profile?.residente?.seccion ?? null;
  const esEmpleado = miSeccion === SECCION_EMPLEADO;
  const miSector = esEmpleado ? null : sectorDeMiPiso(miSeccion);
  //el residente solo ve su piso si ese piso existe en la grilla del hogar; si no, ve todo
  const filtrarPorMiPiso = !!miSector && (data?.actividades ?? []).some((a) => perteneceAlSector(a.sectores, miSector));
  const sectorElegido = esEmpleado && pisoElegido ? sectorDeMiPiso(pisoElegido) : null;
  const sectorFiltro = filtrarPorMiPiso ? miSector : sectorElegido;

  const pisos = useMemo(() => {
    const todos = new Set<string>();
    (data?.actividades ?? []).forEach((a) => a.sectores.forEach((s) => todos.add(s)));
    return [...todos].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  }, [data]);

  const fecha = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return d;
  }, [offset]);
  const nombreDia = DIAS[fecha.getDay()];

  const actividades = useMemo(() => {
    const delDia = (data?.actividades ?? []).filter(
      (a) =>
        sinTildes(a.dia) === sinTildes(nombreDia) &&
        //una actividad sin sectores es para todo el hogar
        (!sectorFiltro || a.sectores.length === 0 || perteneceAlSector(a.sectores, sectorFiltro)),
    );
    return delDia.sort((a, b) => (horaEnMinutos(a.hora) ?? 9999) - (horaEnMinutos(b.hora) ?? 9999));
  }, [data, nombreDia, sectorFiltro]);

  const esHoy = offset === 0;
  //en curso: ya empezó y no pasó la hora de duración. Solo esas van en amarillo.
  const enCurso = (a: ActividadHogar) => {
    const inicio = horaEnMinutos(a.hora);
    return esHoy && !a.suspendido && inicio !== null && inicio <= ahoraMin && ahoraMin < inicio + DURACION_MIN;
  };
  //la que está pasando o, si no hay ninguna, la próxima: hacia ahí baja la lista al abrir
  const idSiguiente = useMemo(() => {
    if (!esHoy) return null;
    const sig = actividades.find((a) => {
      const inicio = horaEnMinutos(a.hora);
      return !a.suspendido && inicio !== null && inicio + DURACION_MIN > ahoraMin;
    });
    return sig?.id ?? null;
  }, [actividades, esHoy, ahoraMin]);

  //scroll automático hasta la actividad siguiente (o arriba si se mira otro día)
  const scrollRef = useRef<ScrollView>(null);
  const yGrilla = useRef(0);
  const yCeldas = useRef<Record<number, number>>({});
  useEffect(() => {
    const t = setTimeout(() => {
      const y = idSiguiente !== null ? (yCeldas.current[idSiguiente] ?? null) : null;
      scrollRef.current?.scrollTo({ y: y !== null ? Math.max(0, yGrilla.current + y - 8) : 0, animated: true });
    }, 250);
    return () => clearTimeout(t);
  }, [idSiguiente, offset, sectorFiltro, isLoading]);

  const fechaTexto = `${fecha.getDate()} de ${MESES[fecha.getMonth()]}`;
  const textoHablar = actividades.length
    ? `Actividades del ${nombreDia}. ${actividades.map(frase).join(' ')}`
    : `No hay actividades el ${nombreDia}.`;
  const anchoUtil = Math.min(width, ANCHO_MAXIMO);
  const columnas = ancho_columnas(anchoUtil);
  const anchoColumna = (anchoUtil - 12) / columnas;
  const anchoNombre = anchoColumna - MARGENES_POR_COLUMNA;
  //las tarjetas crecen con la columna (tablets) y se achican un poco en celulares angostos
  const escala = limitar(anchoColumna / 175, 0.85, 1.35);
  //el título del día y la fecha escalan con el ancho de la pantalla
  const escalaCabecera = limitar(anchoUtil / 400, 0.88, 1.35);
  const altoFila = Math.max(ALTO_MINIMO_FILA * escala, altoLista / FILAS_VISIBLES);

  return (
    <View style={styles.root}>
      <AppHeader titulo="Actividades" mostrarVolver textoHablar={textoHablar} backgroundColor={Colors.brand.red} />

      {isLoading ? (
        <LoadingState mensaje="Cargando actividades..." />
      ) : error || !data ? (
        <ErrorState
          mensaje={error instanceof Error ? error.message : 'No se pudieron cargar las actividades.'}
          onReintentar={refetch}
        />
      ) : (
        <>
          <View style={styles.cabecera}>
            <View style={styles.diaFila}>
              <TouchableOpacity style={styles.flecha} onPress={() => setOffset((o) => o - 1)} accessibilityRole="button" accessibilityLabel="Día anterior">
                <Ionicons name="chevron-back" size={34 * escalaCabecera} color={COLOR_TITULO} />
              </TouchableOpacity>
              <Text style={[styles.diaTexto, { fontSize: 38 * escalaCabecera }]} adjustsFontSizeToFit numberOfLines={1}>{nombreDia.toUpperCase()}</Text>
              <TouchableOpacity style={styles.flecha} onPress={() => setOffset((o) => o + 1)} accessibilityRole="button" accessibilityLabel="Día siguiente">
                <Ionicons name="chevron-forward" size={34 * escalaCabecera} color={COLOR_TITULO} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.fechaTexto, { fontSize: 23 * escalaCabecera }]}>{fechaTexto}</Text>
            {/* siempre ocupa su lugar, así nada se mueve al cambiar de día */}
            <TouchableOpacity
              onPress={() => setOffset(0)}
              style={[styles.volverHoy, esHoy && styles.oculto]}
              disabled={esHoy}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              importantForAccessibility={esHoy ? 'no-hide-descendants' : 'auto'}
            >
              <Text style={[styles.volverHoyTexto, { fontSize: 19 * escalaCabecera }]}>Volver a hoy</Text>
            </TouchableOpacity>
          </View>

          {esEmpleado ? (
            <View style={styles.chipsPisoContenido}>
              {[null, ...pisos].map((p) => (
                <TouchableOpacity
                  key={p ?? 'todo'}
                  style={[styles.chipPiso, pisoElegido === p && styles.chipPisoActivo]}
                  onPress={() => setPisoElegido(p)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: pisoElegido === p }}
                >
                  <Text style={[styles.chipPisoTexto, { fontSize: 17 * escalaCabecera }, pisoElegido === p && styles.chipPisoTextoActivo]}>{p ?? 'Todo el hogar'}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          <ScrollView
            ref={scrollRef}
            style={styles.lista}
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            onLayout={(e) => setAltoLista(e.nativeEvent.layout.height)}
          >
            <View style={styles.contenido}>
              {actividades.length === 0 ? (
                <View style={styles.vacio}>
                  <Text style={styles.vacioEmoji}>📭</Text>
                  <Text style={styles.vacioTexto}>No hay actividades para este día.</Text>
                </View>
              ) : (
                <View style={styles.grilla} onLayout={(e) => { yGrilla.current = e.nativeEvent.layout.y; }}>
                  {actividades.map((a) => (
                    <View key={a.id} style={[styles.celda, { minHeight: altoFila, width: `${100 / columnas}%` }]} onLayout={(e) => { yCeldas.current[a.id] = e.nativeEvent.layout.y; }}>
                      <Tarjeta actividad={a} enCurso={enCurso(a)} anchoNombre={anchoNombre} escala={escala} />
                    </View>
                  ))}
                </View>
              )}
            </View>
          </ScrollView>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ui.background },
  lista: { flex: 1 },
  scroll: { alignItems: 'center', paddingBottom: 24 },
  contenido: { width: '100%', maxWidth: ANCHO_MAXIMO },

  cabecera: { backgroundColor: '#FFFFFF', alignItems: 'center', paddingTop: 4, paddingBottom: 8, paddingHorizontal: 8 },
  diaFila: { flexDirection: 'row', alignItems: 'center', width: '100%', justifyContent: 'center' },
  flecha: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  diaTexto: { flex: 1, fontSize: 38, fontWeight: '900', fontStyle: 'italic', color: COLOR_TITULO, textAlign: 'center' },
  fechaTexto: { fontSize: 23, color: Colors.text.primary },
  oculto: { opacity: 0 },
  volverHoy: { marginTop: 4, paddingVertical: 6, paddingHorizontal: 18, borderRadius: 16, borderWidth: 1.5, borderColor: Colors.brand.primary },
  volverHoyTexto: { fontSize: 19, fontWeight: '700', color: Colors.brand.primary },

  chipsPisoContenido: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingTop: 10, gap: 8 },
  chipPiso: { minHeight: 44, minWidth: 64, paddingHorizontal: 12, borderRadius: 12, borderWidth: 2, borderColor: Colors.brand.primary, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  chipPisoActivo: { backgroundColor: Colors.brand.primary },
  chipPisoTexto: { fontSize: 17, fontWeight: '700', color: Colors.brand.primary },
  chipPisoTextoActivo: { color: '#FFFFFF' },

  grilla: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 6, paddingTop: 6 },
  celda: { width: '50%', padding: 5 },

  tarjeta: { flex: 1, borderRadius: 14, overflow: 'hidden', backgroundColor: '#FFFFFF', elevation: 2, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  tarjetaHora: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingLeft: 10, paddingRight: 6 },
  tarjetaHoraTexto: { flex: 1, fontSize: 26, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  parlante: { backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center' },
  tarjetaCuerpo: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 10, gap: 4 },
  tarjetaNombre: { fontWeight: '800', color: COLOR_TEXTO, textAlign: 'center' },
  tachado: { textDecorationLine: 'line-through' },
  tarjetaTallerista: { fontSize: 20, fontWeight: '700', color: COLOR_TALLERISTA, textAlign: 'center' },
  suspendida: { fontSize: 17, fontWeight: '800', color: '#4A4A4A' },
  tarjetaLugar: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.brand.primary, paddingHorizontal: 8, paddingVertical: 10, minHeight: 48 },
  tarjetaLugarTexto: { flex: 1, fontSize: 19, fontWeight: '600', color: '#FFFFFF' },

  vacio: { alignItems: 'center', gap: 10, padding: 32 },
  vacioEmoji: { fontSize: 44 },
  vacioTexto: { fontSize: 19, textAlign: 'center', color: Colors.text.primary },
});
