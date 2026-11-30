// Fondo oscuro de las ventanas emergentes de los juegos (tutorial, resultado, pista).
// La ventana queda centrada cuando entra y, cuando no entra (celulares chicos, "Texto grande"),
// se puede deslizar: antes el botón "¡Entendido, a jugar!" quedaba fuera de la pantalla, sin forma
// de llegar a él, y no se podía empezar a jugar.
import React from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MARGEN_VERTICAL = 16;

interface FondoModalProps {
  /** El estilo de fondo de cada juego: color y cómo se acomoda la caja adentro. */
  style: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export function FondoModal({ style, children }: FondoModalProps) {
  const insets = useSafeAreaInsets();
  const { flex: _flex, backgroundColor, ...acomodo } = StyleSheet.flatten(style) ?? {};

  return (
    <View style={[styles.fondo, { backgroundColor }]}>
      <ScrollView
        style={styles.lista}
        contentContainerStyle={[
          styles.contenido,
          { paddingTop: insets.top + MARGEN_VERTICAL, paddingBottom: insets.bottom + MARGEN_VERTICAL },
          acomodo,
        ]}
        bounces={false}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1 },
  lista: { flex: 1, alignSelf: 'stretch' },
  contenido: { flexGrow: 1 },
});
