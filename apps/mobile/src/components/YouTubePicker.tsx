import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { parseVideoId } from '../lib/youtube';
import { glass, radius } from '../theme';

type Props = {
  onSelect: (videoId: string) => void;
};

export function YouTubePicker({ onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    const id = parseVideoId(query);
    if (!id) {
      setError(
        'No reconocí el link. Pegá una URL de YouTube o el ID de 11 caracteres.',
      );
      return;
    }

    setError(null);
    setQuery('');
    onSelect(id);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Pegá un video de YouTube</Text>
      <Text style={styles.hint}>
        Se reproduce arriba, en loop, mientras corre el Pomodoro. Acá al lado
        vas a ver sugerencias del mismo canal.
      </Text>

      <View style={styles.searchRow}>
        <TextInput
          value={query}
          onChangeText={(value) => {
            setQuery(value);
            if (error) setError(null);
          }}
          onSubmitEditing={load}
          placeholder="https://youtube.com/watch?v=..."
          placeholderTextColor={glass.faint}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          keyboardType="url"
        />

        <Pressable
          onPress={load}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.loadButton,
            pressed && styles.loadButtonPressed,
          ]}
        >
          <Text style={styles.loadButtonText}>Cargar</Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
    padding: 20,
    gap: 10,
  },
  title: {
    color: glass.text,
    fontSize: 18,
    fontWeight: '600',
  },
  hint: {
    color: glass.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  input: {
    flex: 1,
    minWidth: 0,
    backgroundColor: glass.field,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: glass.text,
    fontSize: 14,
  },
  loadButton: {
    height: 46,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.accentStrong,
  },
  loadButtonPressed: {
    opacity: 0.85,
  },
  loadButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  error: {
    color: glass.danger,
    fontSize: 12,
    lineHeight: 16,
  },
});
