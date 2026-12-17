import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  fetchYouTubeSuggestions,
  type YouTubeSuggestion,
} from '../lib/youtubeSuggestions';
import { colors, radius } from '../theme';

const CACHE_LIMIT = 80;

type CachedResult = {
  items: YouTubeSuggestion[];
  channel: string | null;
  basis: 'canal' | 'historial' | 'curado';
};

const cache = new Map<string, CachedResult>();

function remember(videoId: string, result: CachedResult): void {
  cache.set(videoId, result);
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
}

type ResolvedState = {
  videoId: string;
  items: YouTubeSuggestion[];
  channel: string | null;
  basis: 'canal' | 'historial' | 'curado';
};

type Props = {
  videoId: string;
  layout: 'side' | 'bottom';
  onSelect: (videoId: string) => void;
};

export function SuggestionsRail({ videoId, layout, onSelect }: Props) {
  const [resolved, setResolved] = useState<ResolvedState | null>(() => {
    const cached = cache.get(videoId);
    return cached ? { videoId, ...cached } : null;
  });

  useEffect(() => {
    if (cache.has(videoId)) return;

    let cancelled = false;

    fetchYouTubeSuggestions(videoId)
      .then((result) => {
        const next = {
          items: result.items,
          channel: result.channel,
          basis: result.basis,
        };
        remember(videoId, next);
        if (cancelled) return;
        setResolved({ videoId, ...next });
      })
      .catch(() => {
        if (cancelled) return;
        setResolved({
          videoId,
          items: [],
          channel: null,
          basis: 'curado',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [videoId]);

  const cached = cache.get(videoId);
  const current =
    resolved?.videoId === videoId
      ? resolved
      : cached
        ? { videoId, ...cached }
        : null;
  const loading = !current;
  const items = current?.items ?? [];
  const channel = current?.channel ?? null;
  const basis = current?.basis ?? 'curado';
  const wide = layout === 'side';
  const subtitle =
    basis === 'historial'
      ? 'Según el video y tu historial'
      : basis === 'canal' && channel
        ? `Más de ${channel}`
        : 'Para acompañar el foco';

  const list =
    items.length === 0 && !loading ? (
      <Text style={styles.empty}>
        No hay sugerencias ahora. Tocá “Volver” para pegar otro link.
      </Text>
    ) : (
      items
    );

  if (!wide) {
    return (
      <View style={styles.bottomRail}>
        <Text style={styles.title}>Sugerencias</Text>
        {loading ? (
          <View style={styles.loadingCompact}>
            <ActivityIndicator color={colors.focus} size="small" />
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalContent}
          >
            {Array.isArray(list)
              ? list.map((item) => (
                  <Pressable
                    key={item.videoId}
                    onPress={() => onSelect(item.videoId)}
                    accessibilityRole="button"
                    accessibilityLabel={`Reproducir ${item.title}`}
                    style={({ pressed }) => [
                      styles.compactCard,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    <Image
                      source={{ uri: item.thumbnail }}
                      style={styles.compactThumb}
                    />
                    <Text style={styles.compactTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                  </Pressable>
                ))
              : list}
          </ScrollView>
        )}
      </View>
    );
  }

  return (
    <View style={styles.sideRail}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Sugerencias</Text>
      </View>
      <Text style={styles.subtitle} numberOfLines={1}>
        {subtitle}
      </Text>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={colors.focus} size="small" />
          <Text style={styles.loadingText}>Buscando videos…</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {Array.isArray(list) ? (
            list.map((item) => (
              <Pressable
                key={item.videoId}
                onPress={() => onSelect(item.videoId)}
                accessibilityRole="button"
                accessibilityLabel={`Reproducir ${item.title}`}
                style={({ pressed }) => [
                  styles.card,
                  pressed && styles.cardPressed,
                ]}
              >
                <Image source={{ uri: item.thumbnail }} style={styles.thumb} />
                <View style={styles.cardText}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.cardChannel} numberOfLines={1}>
                    {item.channel}
                  </Text>
                </View>
              </Pressable>
            ))
          ) : (
            list
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sideRail: {
    width: 218,
    gap: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 20,
  },
  title: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 10,
    marginTop: -4,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 7,
    paddingBottom: 4,
  },
  loadingBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 6,
    minHeight: 62,
  },
  cardPressed: {
    backgroundColor: colors.surfaceAlt,
  },
  thumb: {
    width: 82,
    height: 48,
    borderRadius: 7,
    backgroundColor: colors.surfaceAlt,
  },
  cardText: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 10.5,
    fontWeight: '700',
    lineHeight: 13,
  },
  cardChannel: {
    color: colors.muted,
    fontSize: 9.5,
    marginTop: 2,
  },
  empty: {
    color: colors.muted,
    fontSize: 10,
    lineHeight: 14,
    paddingVertical: 8,
  },
  bottomRail: {
    gap: 5,
  },
  loadingCompact: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  horizontalContent: {
    gap: 8,
    paddingRight: 8,
  },
  compactCard: {
    width: 196,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 5,
  },
  compactThumb: {
    width: 66,
    height: 40,
    borderRadius: 6,
    backgroundColor: colors.surfaceAlt,
  },
  compactTitle: {
    flex: 1,
    color: colors.text,
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 12,
  },
});
