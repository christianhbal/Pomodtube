import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { glass, radius } from '../theme';

type Props = {
  visible: boolean;
  onClose: () => void;
};

/** Explicación de cómo se activa y mantiene la racha diaria. */
export function StreakInfoModal({ visible, onClose }: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar información de la racha diaria"
        />

        <View style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Text style={styles.iconText}>i</Text>
            </View>
            <Text style={styles.title}>Racha diaria</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              hitSlop={10}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>

          <Text style={styles.body}>
            Para activar la racha diaria tenés que estudiar{' '}
            <Text style={styles.strong}>25 minutos</Text> en el día.
          </Text>

          <Text style={styles.note}>
            Solo cuenta el tiempo de foco completado; las pausas no suman. Si un
            día no llegás a los 25 minutos, la racha se corta.
          </Text>

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.primary,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.primaryText}>Entendido</Text>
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
    padding: 20,
    backgroundColor: 'rgba(3, 8, 14, 0.68)',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    padding: 22,
    gap: 14,
    borderRadius: 24,
    backgroundColor: 'rgba(7, 16, 28, 0.95)',
    borderWidth: 1,
    borderColor: glass.borderStrong,
    shadowColor: glass.shadow,
    shadowOpacity: 0.5,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(156, 203, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(156, 203, 255, 0.36)',
  },
  iconText: {
    color: glass.accent,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 17,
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
  body: {
    color: glass.textSoft,
    fontSize: 14,
    lineHeight: 21,
  },
  strong: {
    color: glass.text,
    fontWeight: '700',
  },
  note: {
    color: glass.muted,
    fontSize: 12.5,
    lineHeight: 19,
  },
  primary: {
    height: 44,
    marginTop: 4,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.accentStrong,
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.78,
  },
});
