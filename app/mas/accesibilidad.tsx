// Pantalla "Agrandar letra" — tamaño de texto de toda la app (las actualizaciones son automáticas)
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import { useAccesibilidad, getEscala, type TamanoTexto } from '@/context/AccesibilidadContext';
import { Colors } from '@/constants/Colors';
import { Typography } from '@/constants/Typography';
import { Spacing } from '@/constants/Spacing';
import { versionDelBuildWeb } from '@/pwa/serviceWorker';

// Muestra qué versión del código está corriendo (solo informativo: las actualizaciones se
// buscan y se aplican solas — ver hooks/useActualizacionAutomatica.ts y pwa/serviceWorker.ts).
function infoActualizacion(): { canal: string; id: string; fecha: string } {
  const canal = Updates.channel || '—';
  if (!Updates.isEmbeddedLaunch && Updates.updateId) {
    const fecha = Updates.createdAt
      ? new Date(Updates.createdAt).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })
      : '—';
    return { canal, id: Updates.updateId.slice(0, 8), fecha };
  }
  return { canal, id: 'integrada en la app (sin update)', fecha: '—' };
}

const OPCIONES_TAMANO: { valor: TamanoTexto; etiqueta: string; descripcion: string }[] = [
  { valor: 'normal', etiqueta: 'Normal', descripcion: 'Texto estándar' },
  { valor: 'grande', etiqueta: 'Grande', descripcion: 'Un poco más grande' },
];

export default function AccesibilidadScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { config, setTamanoTexto } = useAccesibilidad();
  const [versionWeb, setVersionWeb] = useState<string | null>(null);
  const info = Platform.OS === 'web'
    ? { canal: 'web', id: versionWeb ?? '—', fecha: '—' }
    : infoActualizacion();

  useEffect(() => {
    if (Platform.OS === 'web') void versionDelBuildWeb().then(setVersionWeb);
  }, []);

  return (
    <View style={styles.root}>

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + Spacing.md }]}>
        <TouchableOpacity
          style={styles.headerBtn}
          onPress={() => router.back()}
          accessibilityLabel="Volver"
          accessibilityRole="button"
        >
          <Ionicons name="arrow-back" size={26} color={Colors.text.onDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitulo}>Agrandar letra</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Tamaño de texto ── */}
        <Text style={styles.seccionTitulo}>Tamaño de texto</Text>

        <View style={styles.card}>
          {OPCIONES_TAMANO.map((op, i) => {
            const activo = config.tamanoTexto === op.valor;
            return (
              <React.Fragment key={op.valor}>
                {i > 0 && <View style={styles.divisor} />}
                <TouchableOpacity
                  style={[styles.opcionFila, activo && styles.opcionFilaActiva]}
                  onPress={() => setTamanoTexto(op.valor)}
                  activeOpacity={0.7}
                  accessibilityLabel={`Tamaño ${op.etiqueta}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: activo }}
                >
                  <View style={styles.opcionTextos}>
                    {/* allowFontScaling={false}: cada opción se muestra a SU tamaño, sin sumarle el de la opción activa */}
                    <Text allowFontScaling={false} style={[
                      styles.opcionEtiqueta,
                      { fontSize: 18 * getEscala(op.valor) },
                      activo && styles.opcionEtiquetaActiva,
                    ]}>
                      {op.etiqueta}
                    </Text>
                    <Text style={styles.opcionDesc}>{op.descripcion}</Text>
                  </View>
                  <View style={[styles.radio, activo && styles.radioActivo]}>
                    {activo && <View style={styles.radioPunto} />}
                  </View>
                </TouchableOpacity>
              </React.Fragment>
            );
          })}
        </View>

        {/* ── Actualizaciones ── */}
        <Text style={styles.seccionTitulo}>Versión de la aplicación</Text>
        <View style={styles.card}>
          <View style={styles.updateInfoBox}>
            <Text style={styles.updateInfoLinea}>Canal: <Text style={styles.updateInfoValor}>{info.canal}</Text></Text>
            <Text style={styles.updateInfoLinea}>Versión: <Text style={styles.updateInfoValor}>{info.id}</Text></Text>
            {info.fecha !== '—' && (
              <Text style={styles.updateInfoLinea}>Publicada: <Text style={styles.updateInfoValor}>{info.fecha}</Text></Text>
            )}
          </View>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ui.background },

  header: {
    backgroundColor: Colors.brand.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.screen.horizontal,
    paddingBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  headerBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitulo: {
    flex: 1,
    fontSize: Typography.size.xxl,
    fontWeight: Typography.weight.bold,
    color: Colors.text.onDark,
    textAlign: 'center',
  },

  scroll: { flex: 1 },
  content: {
    padding: Spacing.screen.horizontal,
    gap: Spacing.md,
  },

  seccionTitulo: {
    fontSize: Typography.size.md,
    fontWeight: Typography.weight.semibold,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
    marginBottom: 2,
  },

  card: {
    backgroundColor: Colors.ui.surface,
    borderRadius: Spacing.radius.lg,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    overflow: 'hidden',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 2,
  },

  divisor: { height: 1, backgroundColor: Colors.ui.border },

  opcionFila: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
    minHeight: 72,
  },
  opcionFilaActiva: {
    backgroundColor: 'rgba(27,94,59,0.07)',
  },
  opcionTextos: { flex: 1, gap: 2 },
  opcionEtiqueta: {
    fontWeight: Typography.weight.bold,
    color: Colors.text.primary,
  },
  opcionEtiquetaActiva: {
    color: Colors.brand.primary,
  },
  opcionDesc: {
    fontSize: Typography.size.sm,
    color: Colors.text.secondary,
  },

  radio: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: Colors.ui.disabled,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  radioActivo: { borderColor: Colors.brand.primary },
  radioPunto: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.brand.primary,
  },

  preview: {
    backgroundColor: Colors.ui.surface,
    borderRadius: Spacing.radius.lg,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  previewLabel: {
    fontSize: Typography.size.xs,
    fontWeight: Typography.weight.medium,
    color: Colors.text.hint,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  previewTexto: {
    fontWeight: Typography.weight.bold,
    color: Colors.text.primary,
    lineHeight: 28,
  },
  previewSub: {
    color: Colors.text.secondary,
    lineHeight: 20,
  },

  updateInfoBox: { padding: Spacing.lg, gap: 4 },
  updateInfoLinea: { fontSize: Typography.size.sm, color: Colors.text.secondary },
  updateInfoValor: { fontWeight: Typography.weight.semibold, color: Colors.text.primary },
});
