import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { MAX_APP_BACKGROUND_IMAGES } from '../lib/appBackground';
import { pickBackgroundImage } from '../lib/pickBackgroundImage';
import { glass, radius } from '../theme';
import { RAIN_IMAGES } from './appBackdropShared';
import { useAppBackground } from './AppBackgroundProvider';
import { useAuth } from './AuthProvider';

type Props = {
  visible: boolean;
  onClose: () => void;
};

const PICK_ERROR = 'No pude procesar esa imagen. Probá con otra.';
const SAVE_ERROR = 'No se pudo guardar el cambio. Probá de nuevo.';

function PhotoGlyph() {
  return (
    <View style={styles.photoGlyph}>
      <View style={styles.photoSun} />
      <View style={styles.photoHillBack} />
      <View style={styles.photoHill} />
    </View>
  );
}

/**
 * Panel para elegir el fondo de toda la app: las fotos de lluvia por defecto o
 * hasta 3 fotos propias que rotan cada minuto. Se abre desde Home.
 */
export function AppBackgroundModal({ visible, onClose }: Props) {
  const auth = useAuth();
  const {
    config,
    error,
    addImage,
    replaceImage,
    removeImage,
    setMode,
    clearError,
  } = useAppBackground();
  const { height } = useWindowDimensions();
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const isDefault = config.mode === 'default';
  const hasCustomImages = config.images.length > 0;

  const run = async (
    action: () => Promise<void>,
    fallbackError: string = SAVE_ERROR,
  ) => {
    if (busy) return;
    setLocalError(null);
    setBusy(true);
    try {
      await action();
    } catch {
      setLocalError(fallbackError);
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = () =>
    run(async () => {
      const dataUrl = await pickBackgroundImage();
      if (dataUrl) await addImage(dataUrl);
    }, PICK_ERROR);

  const handleReplace = (index: number) =>
    run(async () => {
      const dataUrl = await pickBackgroundImage();
      if (dataUrl) await replaceImage(index, dataUrl);
    }, PICK_ERROR);

  const handleDefault = () => {
    if (isDefault) return;
    void run(() => setMode('default'));
  };

  const handleCustom = () => {
    if (busy) return;
    if (!hasCustomImages) {
      void handleAdd();
      return;
    }
    if (config.mode === 'custom') return;
    void run(() => setMode('custom'));
  };

  const requestClose = () => {
    if (busy) return;
    setLocalError(null);
    clearError();
    onClose();
  };

  const slots = Array.from(
    { length: MAX_APP_BACKGROUND_IMAGES },
    (_, index) => config.images[index] ?? null,
  );
  const message = localError ?? error;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={requestClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={requestClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar personalización del fondo"
        />

        <View
          style={[styles.dialog, { maxHeight: height * 0.9 }]}
          accessibilityViewIsModal
        >
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <PhotoGlyph />
            </View>
            <Text style={styles.title}>Fondo de la app</Text>
            <Pressable
              onPress={requestClose}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              accessibilityState={{ disabled: busy }}
              hitSlop={10}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
                busy && styles.disabled,
              ]}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            <Text style={styles.subtitle}>
              Elegí las fotos de lluvia por defecto o subí hasta{' '}
              {MAX_APP_BACKGROUND_IMAGES} fotos propias. El fondo cambia cada 1
              minuto.
            </Text>

            <Text style={styles.sectionLabel}>Estilo de fondo</Text>

            <View style={styles.modeRow}>
              <Pressable
                onPress={handleDefault}
                disabled={busy}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: isDefault,
                  disabled: busy,
                }}
                accessibilityLabel="Fondo por defecto con fotos de lluvia"
                style={({ pressed }) => [
                  styles.modeTile,
                  isDefault && styles.modeTileActive,
                  pressed && styles.pressed,
                  busy && styles.disabled,
                ]}
              >
                <View style={styles.radioRow}>
                  <View
                    style={[styles.radio, isDefault && styles.radioActive]}
                  >
                    {isDefault ? <View style={styles.radioDot} /> : null}
                  </View>
                  <Text style={styles.modeTitle}>Por defecto</Text>
                </View>
                <Text style={styles.modeHint}>Lluvia incluida</Text>
                <View style={styles.previewStrip}>
                  {RAIN_IMAGES.map((source, index) => (
                    <Image
                      key={index}
                      source={source}
                      style={styles.previewImage}
                      resizeMode="cover"
                    />
                  ))}
                </View>
              </Pressable>

              <Pressable
                onPress={handleCustom}
                disabled={busy}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: !isDefault,
                  disabled: busy,
                }}
                accessibilityLabel="Fondo personalizado con fotos propias"
                style={({ pressed }) => [
                  styles.modeTile,
                  !isDefault && styles.modeTileActive,
                  pressed && styles.pressed,
                  busy && styles.disabled,
                ]}
              >
                <View style={styles.radioRow}>
                  <View
                    style={[styles.radio, !isDefault && styles.radioActive]}
                  >
                    {!isDefault ? <View style={styles.radioDot} /> : null}
                  </View>
                  <Text style={styles.modeTitle}>Personalizado</Text>
                </View>
                <Text style={styles.modeHint}>
                  {hasCustomImages
                    ? `${config.images.length} de ${MAX_APP_BACKGROUND_IMAGES} fotos propias`
                    : 'Agregá al menos una foto'}
                </Text>
                <View style={styles.previewStrip}>
                  {slots.map((image, index) =>
                    image ? (
                      <Image
                        key={index}
                        source={{ uri: image }}
                        style={styles.previewImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        key={index}
                        style={[styles.previewImage, styles.previewEmpty]}
                      />
                    ),
                  )}
                </View>
              </Pressable>
            </View>

            <View style={styles.customHeader}>
              <Text style={styles.sectionLabel}>Tus fotos</Text>
              <Text style={styles.countLabel}>
                {config.images.length}/{MAX_APP_BACKGROUND_IMAGES}
              </Text>
            </View>
            <Text style={styles.helper}>
              Hasta {MAX_APP_BACKGROUND_IMAGES} fotos. Tocá una para cambiarla o
              la × para quitarla.
            </Text>

            <View style={styles.slotRow}>
              {slots.map((image, index) =>
                image ? (
                  <View key={index} style={styles.slot}>
                    <Image
                      source={{ uri: image }}
                      style={styles.slotImage}
                      resizeMode="cover"
                    />
                    <Pressable
                      onPress={() => void handleReplace(index)}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel={`Cambiar foto ${index + 1}`}
                      accessibilityState={{ disabled: busy }}
                      style={({ pressed }) => [
                        styles.slotChange,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.slotChangeText}>Cambiar</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void run(() => removeImage(index))}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel={`Quitar foto ${index + 1}`}
                      accessibilityState={{ disabled: busy }}
                      hitSlop={6}
                      style={({ pressed }) => [
                        styles.slotRemove,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.slotRemoveText}>×</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    key={index}
                    onPress={() => void handleAdd()}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={`Agregar foto ${index + 1}`}
                    accessibilityState={{ disabled: busy }}
                    style={({ pressed }) => [
                      styles.slot,
                      styles.slotEmpty,
                      pressed && styles.pressed,
                      busy && styles.disabled,
                    ]}
                  >
                    <Text style={styles.slotPlus}>+</Text>
                    <Text style={styles.slotEmptyText}>Agregar</Text>
                  </Pressable>
                ),
              )}
            </View>

            {busy ? (
              <View style={styles.busyRow}>
                <ActivityIndicator size="small" color={glass.accent} />
                <Text style={styles.busyText}>Procesando foto…</Text>
              </View>
            ) : null}

            {message ? <Text style={styles.error}>{message}</Text> : null}

            <Text style={styles.note}>
              {auth.status === 'authenticated'
                ? 'Tu fondo se guarda en tu cuenta y se sincroniza en tus dispositivos.'
                : 'Sin sesión, el fondo queda guardado solo en este dispositivo.'}
            </Text>
          </ScrollView>

          <Pressable
            onPress={requestClose}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Listo"
            accessibilityState={{ disabled: busy }}
            style={({ pressed }) => [
              styles.doneButton,
              pressed && styles.pressed,
              busy && styles.disabled,
            ]}
          >
            <Text style={styles.doneText}>Listo</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    backgroundColor: 'rgba(3, 8, 14, 0.7)',
  },
  dialog: {
    width: '100%',
    maxWidth: 520,
    borderRadius: 24,
    backgroundColor: 'rgba(7, 16, 28, 0.96)',
    borderWidth: 1,
    borderColor: glass.borderStrong,
    shadowColor: glass.shadow,
    shadowOpacity: 0.5,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 18,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: glass.borderSoft,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(156, 203, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(156, 203, 255, 0.36)',
  },
  photoGlyph: {
    width: 17,
    height: 14,
    borderRadius: 3.2,
    borderWidth: 1.4,
    borderColor: 'rgba(213, 234, 255, 0.88)',
    backgroundColor: 'rgba(156, 203, 255, 0.12)',
    overflow: 'hidden',
  },
  photoSun: {
    position: 'absolute',
    top: 2.2,
    right: 2.4,
    width: 2.8,
    height: 2.8,
    borderRadius: 1.4,
    backgroundColor: '#CBE4FF',
  },
  photoHillBack: {
    position: 'absolute',
    left: 1,
    bottom: -0.5,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 6.4,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: 'rgba(156, 203, 255, 0.48)',
  },
  photoHill: {
    position: 'absolute',
    left: 5,
    bottom: -0.5,
    width: 0,
    height: 0,
    borderLeftWidth: 4.5,
    borderRightWidth: 4.5,
    borderBottomWidth: 5.4,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#A9D5FF',
  },
  title: {
    flex: 1,
    color: glass.text,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.field,
    borderWidth: 1,
    borderColor: glass.border,
  },
  closeText: {
    color: glass.textSoft,
    fontSize: 19,
    lineHeight: 21,
  },
  scroll: {
    flexShrink: 1,
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 12,
  },
  subtitle: {
    color: glass.textSoft,
    fontSize: 13.5,
    lineHeight: 20,
  },
  sectionLabel: {
    color: glass.faint,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modeTile: {
    flex: 1,
    minWidth: 0,
    padding: 12,
    gap: 7,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: glass.border,
    backgroundColor: glass.field,
  },
  modeTileActive: {
    borderColor: 'rgba(156, 203, 255, 0.7)',
    backgroundColor: 'rgba(156, 203, 255, 0.12)',
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  radio: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(244, 249, 255, 0.45)',
  },
  radioActive: {
    borderColor: glass.accent,
  },
  radioDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: glass.accent,
  },
  modeTitle: {
    flexShrink: 1,
    color: glass.text,
    fontSize: 13,
    fontWeight: '600',
  },
  modeHint: {
    color: glass.muted,
    fontSize: 11,
    lineHeight: 15,
    minHeight: 15,
  },
  previewStrip: {
    flexDirection: 'row',
    gap: 4,
  },
  previewImage: {
    flex: 1,
    height: 34,
    borderRadius: 6,
    backgroundColor: glass.fieldStrong,
  },
  previewEmpty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: glass.border,
    backgroundColor: 'transparent',
  },
  customHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  countLabel: {
    color: glass.accent,
    fontSize: 11,
    fontWeight: '600',
  },
  helper: {
    marginTop: -6,
    color: glass.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  slotRow: {
    flexDirection: 'row',
    gap: 10,
  },
  slot: {
    flex: 1,
    minWidth: 0,
    aspectRatio: 1,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: glass.field,
    borderWidth: 1,
    borderColor: glass.border,
  },
  slotImage: {
    width: '100%',
    height: '100%',
  },
  slotEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderStyle: 'dashed',
    borderColor: glass.borderStrong,
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
  },
  slotPlus: {
    color: glass.accent,
    fontSize: 26,
    lineHeight: 28,
    fontWeight: '300',
  },
  slotEmptyText: {
    color: glass.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  slotChange: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 4,
    alignItems: 'center',
    backgroundColor: 'rgba(4, 10, 18, 0.72)',
  },
  slotChangeText: {
    color: glass.text,
    fontSize: 10.5,
    fontWeight: '600',
  },
  slotRemove: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(4, 10, 18, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  slotRemoveText: {
    color: glass.danger,
    fontSize: 15,
    lineHeight: 16,
    fontWeight: '500',
    marginTop: -1,
  },
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  busyText: {
    color: glass.muted,
    fontSize: 12,
  },
  error: {
    color: glass.danger,
    fontSize: 12.5,
    lineHeight: 18,
  },
  note: {
    color: glass.faint,
    fontSize: 11,
    lineHeight: 16,
  },
  doneButton: {
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 18,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.accentStrong,
  },
  doneText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.78,
  },
  disabled: {
    opacity: 0.55,
  },
});
