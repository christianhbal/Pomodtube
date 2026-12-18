import { createElement, useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { getSessionItem, setSessionItem } from '../lib/sessionStorage';
import { embedUrl } from '../lib/youtube';
import { colors, glass, radius } from '../theme';
import { SuggestionsRail } from './SuggestionsRail';
import { YouTubePicker } from './YouTubePicker';

// react-native-webview no soporta web: acá usamos un <iframe> nativo del
// navegador. Metro resuelve este archivo automáticamente en la build web.

const STORAGE_KEY = 'youtube.videoId';

export function YouTubePane() {
  const [videoId, setVideoId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState(false);
  const { width } = useWindowDimensions();
  const wide = width >= 820;

  useEffect(() => {
    // La pestaña recuerda el video; una pestaña nueva arranca sin nada.
    getSessionItem(STORAGE_KEY)
      .then((saved) => setVideoId(saved || null))
      .catch(() => setVideoId(null))
      .finally(() => setHydrated(true));
  }, []);

  const apply = useCallback((id: string) => {
    setVideoId(id);
    setEditing(false);
    setSessionItem(STORAGE_KEY, id).catch(() => {});
  }, []);

  if (!hydrated) return <View style={styles.container} />;

  if (editing || !videoId) {
    return (
      <View style={styles.container}>
        <YouTubePicker onSelect={apply} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerHint} numberOfLines={1}>
          YouTube · con sonido
        </Text>
        <Pressable
          onPress={() => setEditing(true)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.headerButton,
            pressed && styles.secondaryPressed,
          ]}
        >
          <Text style={styles.headerButtonText}>Volver</Text>
        </Pressable>
      </View>

      <View style={[styles.body, wide ? styles.bodyWide : styles.bodyColumn]}>
        <View style={styles.playerArea}>
          {createElement('iframe', {
            key: videoId,
            src: embedUrl(videoId),
            title: 'YouTube',
            allow: 'autoplay; encrypted-media; picture-in-picture',
            allowFullScreen: true,
            style: {
              width: '100%',
              height: '100%',
              border: 'none',
              backgroundColor: colors.videoBg,
            },
          })}
        </View>

        <SuggestionsRail
          videoId={videoId}
          layout={wide ? 'side' : 'bottom'}
          onSelect={apply}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    margin: 8,
    backgroundColor: glass.panel,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: glass.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: 'transparent',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: glass.borderSoft,
  },
  headerHint: { flex: 1, color: glass.muted, fontSize: 11 },
  headerButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: glass.field,
    borderWidth: 1,
    borderColor: glass.border,
  },
  headerButtonText: { color: glass.text, fontSize: 12, fontWeight: '600' },
  secondaryPressed: { backgroundColor: glass.fieldStrong },
  body: {
    flex: 1,
    padding: 10,
    gap: 10,
  },
  bodyWide: {
    flexDirection: 'row',
  },
  bodyColumn: {
    flexDirection: 'column',
  },
  playerArea: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: colors.videoBg,
  },
});
