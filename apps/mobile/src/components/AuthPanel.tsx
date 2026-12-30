import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { authErrorMessage } from '../lib/auth';
import { glass, radius } from '../theme';
import { useAuth } from './AuthProvider';

type Mode = 'login' | 'register';

export function AuthPanel() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRegister = mode === 'register';

  const submit = async () => {
    if (loading) return;

    const cleanName = displayName.trim();
    const cleanEmail = email.trim();

    if (!cleanEmail || !password || (isRegister && !cleanName)) {
      setError('Completá todos los campos.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (isRegister) {
        await register(cleanEmail, password, cleanName);
      } else {
        await login(cleanEmail, password);
      }
    } catch (cause) {
      setError(authErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.card}>
        <Text style={styles.eyebrow}>Acceso completo</Text>
        <Text style={styles.title}>
          {isRegister ? 'Creá tu cuenta' : 'Iniciá sesión'}
        </Text>
        <Text style={styles.hint}>
          El timer funciona sin cuenta. Entrá para desbloquear YouTube,
          objetivos y estadísticas.
        </Text>

        <View style={styles.tabs}>
          <Pressable
            onPress={() => {
              setMode('login');
              setError(null);
            }}
            accessibilityRole="button"
            style={[styles.tab, !isRegister && styles.tabActive]}
          >
            <Text style={[styles.tabText, !isRegister && styles.tabTextActive]}>
              Entrar
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setMode('register');
              setError(null);
            }}
            accessibilityRole="button"
            style={[styles.tab, isRegister && styles.tabActive]}
          >
            <Text style={[styles.tabText, isRegister && styles.tabTextActive]}>
              Crear cuenta
            </Text>
          </Pressable>
        </View>

        {isRegister ? (
          <TextInput
            value={displayName}
            onChangeText={(value) => {
              setDisplayName(value);
              if (error) setError(null);
            }}
            placeholder="Tu nombre"
            placeholderTextColor={glass.faint}
            selectionColor={glass.accent}
            style={styles.input}
            maxLength={60}
            autoCapitalize="words"
            autoCorrect={false}
            textContentType="name"
            autoComplete="name"
            returnKeyType="next"
            editable={!loading}
          />
        ) : null}

        <TextInput
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (error) setError(null);
          }}
          placeholder="Email"
          placeholderTextColor={glass.faint}
          selectionColor={glass.accent}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          editable={!loading}
        />

        <TextInput
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            if (error) setError(null);
          }}
          placeholder="Contraseña (8+ caracteres)"
          placeholderTextColor={glass.faint}
          selectionColor={glass.accent}
          style={styles.input}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType={isRegister ? 'newPassword' : 'password'}
          autoComplete={isRegister ? 'new-password' : 'password'}
          editable={!loading}
          onSubmitEditing={submit}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          onPress={submit}
          accessibilityRole="button"
          disabled={loading}
          style={({ pressed }) => [
            styles.submit,
            (pressed || loading) && styles.submitPressed,
          ]}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.submitText}>
              {isRegister ? 'Crear cuenta' : 'Entrar'}
            </Text>
          )}
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: glass.panel,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 22,
    padding: 22,
    gap: 11,
    shadowColor: glass.shadow,
    shadowOpacity: 0.28,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  eyebrow: {
    color: glass.accent,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  title: {
    color: glass.text,
    fontSize: 22,
    fontWeight: '600',
  },
  hint: {
    color: glass.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: glass.field,
    borderWidth: 1,
    borderColor: glass.borderSoft,
    borderRadius: radius.pill,
    padding: 3,
    marginTop: 2,
  },
  tab: {
    flex: 1,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  tabActive: {
    backgroundColor: glass.accentStrong,
  },
  tabText: {
    color: glass.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: glass.field,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: glass.text,
    fontSize: 14,
  },
  error: {
    color: glass.danger,
    fontSize: 12,
    lineHeight: 17,
  },
  submit: {
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.accentStrong,
    marginTop: 4,
  },
  submitPressed: {
    opacity: 0.85,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
