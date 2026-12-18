import { useEffect } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  AMBIENT_SOUNDS,
  type AmbientSoundDef,
  type AmbientSoundId,
} from '../lib/ambientSounds';
import { glass } from '../theme';
import { useAmbientMixer } from './AmbientMixerProvider';
import { VolumeSlider } from './VolumeSlider';

type SoundCardProps = {
  sound: AmbientSoundDef;
  playing: boolean;
  volume: number;
  ready: boolean;
  onToggle: (id: AmbientSoundId) => void;
  onVolume: (id: AmbientSoundId, volume: number) => void;
};

function SoundCard({
  sound,
  playing,
  volume,
  ready,
  onToggle,
  onVolume,
}: SoundCardProps) {
  return (
    <View
      style={[
        styles.card,
        playing && { borderColor: sound.accent },
      ]}
    >
      <View
        pointerEvents="none"
        style={[styles.cardTint, { backgroundColor: sound.tint }]}
      />

      <View style={styles.cardTop}>
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: sound.tint,
              borderColor: playing ? sound.accent : glass.borderSoft,
            },
          ]}
        >
          <Text style={styles.icon}>{sound.emoji}</Text>
        </View>

        <Pressable
          onPress={() => onToggle(sound.id)}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityLabel={
            playing ? `Pausar ${sound.name}` : `Reproducir ${sound.name}`
          }
          accessibilityState={{ disabled: !ready, selected: playing }}
          style={({ pressed }) => [
            styles.playButton,
            playing && {
              backgroundColor: sound.accent,
              borderColor: sound.accent,
              shadowColor: sound.accent,
              shadowOpacity: 0.35,
            },
            !ready && styles.playButtonDisabled,
            pressed && styles.pressed,
          ]}
        >
          {playing ? (
            <View style={styles.pauseGlyph}>
              <View style={[styles.pauseBar, styles.pauseBarDark]} />
              <View style={[styles.pauseBar, styles.pauseBarDark]} />
            </View>
          ) : (
            <View style={styles.playTriangle} />
          )}
        </Pressable>
      </View>

      <View style={styles.cardBody}>
        <View style={styles.metaRow}>
          <View style={[styles.categoryDot, { backgroundColor: sound.accent }]} />
          <Text style={[styles.category, { color: sound.accent }]}>
            {sound.category}
          </Text>
          {playing ? <Text style={styles.liveTag}>Sonando</Text> : null}
        </View>

        <Text style={styles.cardTitle}>{sound.name}</Text>
        <Text style={styles.cardDescription}>{sound.description}</Text>
      </View>

      <View style={styles.volumeBlock}>
        <View style={styles.volumeHeader}>
          <Text style={styles.volumeLabel}>Volumen</Text>
          <Text
            style={[
              styles.volumeValue,
              playing && { color: sound.accent },
            ]}
          >
            {Math.round(volume * 100)}%
          </Text>
        </View>

        <VolumeSlider
          value={volume}
          onChange={(next) => onVolume(sound.id, next)}
          accent={sound.accent}
          label={`Volumen de ${sound.name}`}
          disabled={!ready}
        />
      </View>
    </View>
  );
}

export function SoundsScreen() {
  const { width } = useWindowDimensions();
  const narrow = width < 760;
  const columns = width >= 1040 ? 3 : width >= 820 ? 2 : 1;
  const {
    ready,
    volumes,
    playing,
    activeCount,
    canResume,
    ensureLoaded,
    toggle,
    setVolume,
    stopAll,
    resumeSaved,
  } = useAmbientMixer();

  useEffect(() => {
    ensureLoaded();
  }, [ensureLoaded]);

  const statusLabel =
    activeCount === 0
      ? 'Sin sonidos activos'
      : activeCount === 1
        ? '1 sonido activo'
        : `${activeCount} sonidos activos`;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        narrow && styles.contentNarrow,
        {
          paddingLeft: narrow ? 70 : 24,
          paddingRight: narrow ? 14 : 24,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Sonidos</Text>
        <Text style={[styles.title, narrow && styles.titleNarrow]}>
          Armá tu ambiente.
        </Text>
        <Text style={styles.subtitle}>
          Mezclá lluvia, viento u olas mientras estudiás. Los sonidos se repiten
          en loop y tu mezcla queda guardada en este dispositivo.
        </Text>
      </View>

      <View style={styles.toolbar}>
        <View style={styles.statusPill}>
          <View
            style={[
              styles.statusDot,
              activeCount > 0 && styles.statusDotActive,
            ]}
          />
          <Text style={styles.statusText}>{statusLabel}</Text>
        </View>

        <View style={styles.toolbarActions}>
          {canResume ? (
            <Pressable
              onPress={resumeSaved}
              accessibilityRole="button"
              accessibilityLabel="Reanudar mezcla guardada"
              style={({ pressed }) => [
                styles.resumeButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.resumeButtonText}>Reanudar mezcla</Text>
            </Pressable>
          ) : null}

          {activeCount > 0 || canResume ? (
            <Pressable
              onPress={stopAll}
              accessibilityRole="button"
              accessibilityLabel="Silenciar todos los sonidos"
              style={({ pressed }) => [
                styles.stopButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.stopButtonText}>Silenciar todo</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.grid}>
        {AMBIENT_SOUNDS.map((sound) => {
          const slotStyle =
            columns === 3
              ? styles.slotThird
              : columns === 2
                ? styles.slotHalf
                : styles.slotFull;

          return (
            <View key={sound.id} style={[styles.slot, slotStyle]}>
              <SoundCard
                sound={sound}
                playing={Boolean(playing[sound.id])}
                volume={volumes[sound.id]}
                ready={ready}
                onToggle={toggle}
                onVolume={setVolume}
              />
            </View>
          );
        })}
      </View>

      <View style={styles.note}>
        <View style={styles.noteDot} />
        <Text style={styles.noteText}>
          Podés combinar varios a la vez y ajustar cada volumen. Se guardan
          localmente; no hace falta conexión para reproducirlos.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    flexGrow: 1,
    paddingTop: 34,
    paddingBottom: 40,
    gap: 16,
    width: '100%',
    maxWidth: 1068,
    alignSelf: 'center',
  },
  contentNarrow: {
    paddingTop: 16,
    paddingBottom: 28,
    gap: 12,
  },
  header: {
    gap: 4,
    maxWidth: 650,
  },
  eyebrow: {
    color: glass.accent,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  title: {
    color: glass.text,
    fontSize: 28,
    fontWeight: '500',
    letterSpacing: -0.7,
  },
  titleNarrow: {
    fontSize: 24,
  },
  subtitle: {
    color: glass.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: glass.panelSoft,
    borderWidth: 1,
    borderColor: glass.borderSoft,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(227, 238, 249, 0.38)',
  },
  statusDotActive: {
    backgroundColor: glass.mint,
    shadowColor: glass.mint,
    shadowOpacity: 0.8,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 0 },
  },
  statusText: {
    color: glass.textSoft,
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  toolbarActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  resumeButton: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: glass.accentStrong,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  resumeButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  stopButton: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: glass.field,
    borderWidth: 1,
    borderColor: glass.border,
  },
  stopButtonText: {
    color: glass.textSoft,
    fontSize: 11,
    fontWeight: '500',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  slot: {
    flexGrow: 0,
  },
  slotThird: {
    width: '31.9%',
  },
  slotHalf: {
    width: '48.6%',
  },
  slotFull: {
    width: '100%',
  },
  card: {
    position: 'relative',
    overflow: 'hidden',
    minHeight: 238,
    padding: 16,
    borderRadius: 22,
    backgroundColor: glass.panel,
    borderWidth: 1,
    borderColor: glass.border,
    justifyContent: 'space-between',
    gap: 12,
    shadowColor: glass.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  cardTint: {
    ...StyleSheet.absoluteFill,
    opacity: 0.42,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  icon: {
    fontSize: 22,
    lineHeight: 26,
  },
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: glass.borderStrong,
    shadowColor: '#000000',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 3,
  },
  playButtonDisabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.72,
  },
  playTriangle: {
    width: 0,
    height: 0,
    marginLeft: 3,
    borderTopWidth: 6,
    borderBottomWidth: 6,
    borderLeftWidth: 9,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: '#F4F9FF',
  },
  pauseGlyph: {
    flexDirection: 'row',
    gap: 4,
  },
  pauseBar: {
    width: 3.5,
    height: 12,
    borderRadius: 1.5,
  },
  pauseBarDark: {
    backgroundColor: '#08131F',
  },
  cardBody: {
    gap: 3,
    zIndex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 14,
  },
  categoryDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  category: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.25,
    textTransform: 'uppercase',
  },
  liveTag: {
    marginLeft: 'auto',
    color: glass.mint,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  cardTitle: {
    color: glass.text,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  cardDescription: {
    color: glass.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  volumeBlock: {
    gap: 2,
    zIndex: 1,
  },
  volumeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  volumeLabel: {
    color: glass.faint,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  volumeValue: {
    color: glass.muted,
    fontSize: 10,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    paddingHorizontal: 4,
    paddingTop: 2,
    maxWidth: 680,
  },
  noteDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 6,
    backgroundColor: glass.accent,
    opacity: 0.8,
  },
  noteText: {
    flex: 1,
    color: glass.faint,
    fontSize: 11,
    lineHeight: 17,
  },
});
