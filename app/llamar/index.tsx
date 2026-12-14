// Pantalla principal del módulo Contactos — lista de contactos del residente
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppHeader } from '@/components/common/AppHeader';
import { ContactoCard } from '@/components/llamar/ContactoCard';
import { SeleccionarContactoModal } from '@/components/llamar/SeleccionarContactoModal';
import { useAuth } from '@/context/AuthContext';
import {
  useContactos,
  useAgregarContacto,
  useActualizarContacto,
  useEliminarContacto,
  useToggleFavorito,
} from '@/hooks/useContactos';
import { uploadFotoContacto } from '@/services/contactosService';
import { Colors } from '@/constants/Colors';
import { Typography } from '@/constants/Typography';
import { Spacing } from '@/constants/Spacing';
import type { ContactoResumen } from '@/types/database.types';

export default function LlamarScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const residenteId = profile?.residente?.id ?? null;

  const [modalVisible, setModalVisible] = useState(false);

  // Queries y mutaciones
  const { data: contactos = [], isLoading, isError, error, refetch } = useContactos(residenteId);
  const agregarMutation = useAgregarContacto(residenteId ?? '');
  const actualizarMutation = useActualizarContacto(residenteId ?? '');
  const eliminarMutation = useEliminarContacto(residenteId ?? '');
  const favoritoMutation = useToggleFavorito(residenteId ?? '');

  // Navegar al detalle del contacto
  const handleContactoPress = useCallback((contacto: ContactoResumen) => {
    router.push({
      pathname: '/llamar/[id]',
      params: {
        id: contacto.id,
        nombre: contacto.nombre,
        apellido: contacto.apellido ?? '',
        telefono: contacto.telefono,
        whatsapp: contacto.whatsapp_disponible ? '1' : '0',
        foto_url: contacto.foto_url ?? '',
      },
    });
  }, [router]);

  // Agregar contacto importado del dispositivo
  const handleSeleccionarContacto = useCallback(async (datos: {
    nombre: string;
    apellido?: string;
    telefono: string;
    foto_url?: string;
    contacto_device_id?: string;
  }) => {
    if (!residenteId) return;

    try {
      // La foto que devuelve el selector es una URI local del dispositivo
      // (content:// en Android, file:// en iOS) — no sirve guardarla tal
      // cual: no es una URL accesible fuera de esa sesión del celular (se
      // rompe en el backoffice, y a veces hasta en la propia app tras
      // reiniciarla). Se crea el contacto primero sin foto, y si el
      // contacto del teléfono tenía una, se sube como archivo real después
      // — mismo endpoint que usa "agregar foto" a mano.
      const nuevoContacto = await agregarMutation.mutateAsync({
        residente_id: residenteId,
        nombre: datos.nombre,
        apellido: datos.apellido ?? null,
        telefono: datos.telefono,
        foto_url: null,
        whatsapp_disponible: true,
        origen_contacto: datos.contacto_device_id ? 'dispositivo' : 'manual',
        contacto_device_id: datos.contacto_device_id ?? null,
        favorito: false,
        orden: contactos.length,
      });

      if (datos.foto_url) {
        try {
          const urlSubida = await uploadFotoContacto(nuevoContacto.id, datos.foto_url);
          await actualizarMutation.mutateAsync({ id: nuevoContacto.id, updates: { foto_url: urlSubida } });
        } catch {
          // La foto es un extra — si falla la subida, el contacto ya quedó
          // creado igual, solo se ve con las iniciales en vez de la foto.
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('ya está en tu lista')) {
        Alert.alert('Contacto duplicado', 'Este contacto ya está en tu lista.');
      } else {
        Alert.alert('Error', 'No se pudo agregar el contacto. Intentá de nuevo.');
      }
    }
  }, [residenteId, contactos.length, agregarMutation, actualizarMutation]);

  // Confirmar y eliminar contacto
  const handleEliminar = useCallback((contacto: ContactoResumen) => {
    const nombre = contacto.apellido
      ? `${contacto.nombre} ${contacto.apellido}`
      : contacto.nombre;

    Alert.alert(
      'Eliminar contacto',
      `¿Querés eliminar a ${nombre} de tu lista?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => eliminarMutation.mutate(contacto.id),
        },
      ],
    );
  }, [eliminarMutation]);

  // Toggle favorito
  const handleToggleFavorito = useCallback((id: string, nuevoValor: boolean) => {
    favoritoMutation.mutate({ id, favorito: nuevoValor });
  }, [favoritoMutation]);

  // Render de cada tile
  const renderContacto = useCallback(({ item }: { item: ContactoResumen }) => (
    <ContactoCard
      contacto={item}
      onPress={handleContactoPress}
      onToggleFavorito={handleToggleFavorito}
    />
  ), [handleContactoPress, handleToggleFavorito]);

  // ─── Estados de UI ────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <View style={styles.flex}>
        <AppHeader
          titulo="Contactos"
          mostrarVolver
          backgroundColor="#1E88E5"
          textoHablar="Contactos. Acá podés ver tus contactos y escribirles por WhatsApp."
        />
        <View style={styles.centrado}>
          <ActivityIndicator size="large" color="#1E88E5" />
          <Text style={styles.cargandoTexto}>Cargando contactos...</Text>
        </View>
      </View>
    );
  }

  if (isError) {
    // El detalle técnico va al log; al usuario, un mensaje simple
    console.warn('[Contactos] Error cargando contactos:', (error as Error)?.message);
    const esSinResidente = !residenteId;

    return (
      <View style={styles.flex}>
        <AppHeader
          titulo="Contactos"
          mostrarVolver
          backgroundColor="#1E88E5"
        />
        <View style={styles.centrado}>
          <Text style={styles.estadoEmoji}>⚠️</Text>
          <Text style={styles.estadoTitulo}>
            {esSinResidente
              ? 'No se encontró tu perfil'
              : 'No pudimos cargar tus contactos'}
          </Text>
          <Text style={styles.estadoDetalle}>
            {esSinResidente
              ? 'Tu usuario no tiene un residente asociado. Pedile ayuda a un asistente de la residencia.'
              : 'Verificá tu conexión a internet y tocá Reintentar.'}
          </Text>
          {!esSinResidente && (
            <TouchableOpacity style={styles.btnReintentar} onPress={() => refetch()}>
              <Text style={styles.btnReintentarTexto}>Reintentar</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <AppHeader
        titulo="Contactos"
        mostrarVolver
        backgroundColor="#1E88E5"
        textoHablar={
          contactos.length === 0
            ? 'Contactos. Todavía no tenés contactos guardados. Tocá el botón azul para agregar uno.'
            : `Contactos. Tenés ${contactos.length} contacto${contactos.length !== 1 ? 's' : ''} guardado${contactos.length !== 1 ? 's' : ''}. Tocá cualquiera para escribirle por WhatsApp.`
        }
      />

      {/* Botón Agregar contacto — fijo debajo del header, siempre visible */}
      <View style={styles.barraAgregar}>
        <TouchableOpacity
          style={styles.btnAgregar}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.85}
          accessibilityLabel="Agregar contacto"
          accessibilityRole="button"
        >
          <Ionicons name="person-add" size={24} color={Colors.text.onDark} />
          <Text style={styles.btnAgregarTexto}>Agregar contacto</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={contactos}
        keyExtractor={(item) => item.id}
        renderItem={renderContacto}
        numColumns={2}
        columnWrapperStyle={styles.columnas}
        contentContainerStyle={[
          styles.lista,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.vacio}>
            <Text style={styles.vacioEmoji}>📞</Text>
            <Text style={styles.vacioTitulo}>No tenés contactos aún</Text>
            <Text style={styles.vacioSubtitulo}>
              Tocá el botón de arriba para agregar a tu familia o amigos.
            </Text>
          </View>
        }
        ListHeaderComponent={
          contactos.length > 0 ? (
            <Text style={styles.encabezadoLista}>
              {contactos.filter((c) => c.favorito).length > 0
                ? '⭐ Favoritos primero'
                : `${contactos.length} contacto${contactos.length !== 1 ? 's' : ''}`}
            </Text>
          ) : null
        }
      />

      {/* Modal de selección de contactos del dispositivo */}
      <SeleccionarContactoModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSeleccionar={handleSeleccionarContacto}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.ui.background,
  },
  centrado: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.xxxl,
  },
  lista: {
    paddingHorizontal: Spacing.screen.horizontal,
    paddingTop: Spacing.lg,
  },
  columnas: {
    gap: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  encabezadoLista: {
    fontSize: Typography.size.sm,
    fontWeight: Typography.weight.semibold,
    color: Colors.text.secondary,
    marginBottom: Spacing.md,
    paddingLeft: Spacing.xs,
  },
  // Estado vacío
  vacio: {
    alignItems: 'center',
    paddingTop: 80,
    paddingHorizontal: Spacing.xxxl,
    gap: Spacing.lg,
  },
  vacioEmoji: {
    fontSize: 80,
  },
  vacioTitulo: {
    fontSize: Typography.size.xl,
    fontWeight: Typography.weight.bold,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  vacioSubtitulo: {
    fontSize: Typography.size.md,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 26,
  },
  // Estado error
  estadoEmoji: {
    fontSize: 64,
  },
  estadoDetalle: {
    fontSize: Typography.size.sm,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: Spacing.xl,
  },
  estadoTitulo: {
    fontSize: Typography.size.lg,
    fontWeight: Typography.weight.semibold,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  btnReintentar: {
    backgroundColor: '#1E88E5',
    borderRadius: Spacing.radius.lg,
    paddingHorizontal: Spacing.xxxl,
    paddingVertical: Spacing.lg,
    minHeight: Spacing.touch.comfortable,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnReintentarTexto: {
    fontSize: Typography.size.md,
    fontWeight: Typography.weight.bold,
    color: Colors.text.onDark,
  },
  cargandoTexto: {
    fontSize: Typography.size.md,
    color: Colors.text.secondary,
  },
  // Barra y botón de agregar — fijo debajo del header
  barraAgregar: {
    backgroundColor: Colors.ui.surface,
    paddingHorizontal: Spacing.screen.horizontal,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  btnAgregar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E88E5',
    borderRadius: Spacing.radius.xl,
    paddingVertical: Spacing.lg,
    gap: Spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
    minHeight: Spacing.touch.comfortable,
  },
  btnAgregarTexto: {
    fontSize: Typography.size.lg,
    fontWeight: Typography.weight.bold,
    color: Colors.text.onDark,
  },
});
