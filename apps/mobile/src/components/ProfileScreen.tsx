import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  authErrorMessage,
  fetchAccount,
  type Account,
} from '../lib/auth';
import { colors, radius } from '../theme';
import { AuthPanel } from './AuthPanel';
import { useAuth } from './AuthProvider';
import { NAV_GUTTER, type TabKey } from './NavRail';

type Props = {
  onNavigate: (tab: TabKey) => void;
};

function initials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'F';
  return clean
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join('');
}

export function ProfileScreen({ onNavigate }: Props) {
  const auth = useAuth();
  const { width } = useWindowDimensions();
  const narrow = width < 760;

  const [account, setAccount] = useState<Account | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (auth.status !== 'authenticated') return;

    let cancelled = false;

    fetchAccount()
      .then((next) => {
        if (cancelled) return;
        setAccount(next);
        setDisplayName(next.displayName);
        setEmail(next.email ?? '');
      })
      .catch((cause) => {
        if (cancelled) return;
        setDisplayName(auth.user?.displayName ?? '');
        setEmail(auth.user?.email ?? '');
        setError(authErrorMessage(cause));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [auth.status, auth.user?.displayName, auth.user?.email, reloadToken]);

  if (auth.status === 'anonymous') {
    return (
      <View
        style={[
          styles.authWrap,
          { paddingLeft: narrow ? NAV_GUTTER.narrow : NAV_GUTTER.wide },
        ]}
      >
        <AuthPanel />
      </View>
    );
  }

  if (auth.status === 'loading' || loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.focus} />
      </View>
    );
  }

  const cleanName = displayName.trim() || account?.displayName || '';
  const name = cleanName || 'Mi cuenta';
  const mail = account?.email ?? auth.user?.email ?? '';
  const avatarSeed = cleanName || mail || name;

  const saveProfile = async () => {
    if (savingProfile) return;

    if (!account) {
      setError(
        'No pude cargar tu perfil. Reiniciá o redeployá el backend y volvé a probar.',
      );
      setNotice(null);
      return;
    }

    const cleanName = displayName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const changes: { displayName?: string; email?: string } = {};

    if (cleanName !== account.displayName) changes.displayName = cleanName;
    if (cleanEmail !== (account.email ?? '').toLowerCase()) {
      changes.email = cleanEmail;
    }

    if (Object.keys(changes).length === 0) {
      setNotice('No hay cambios para guardar.');
      setError(null);
      return;
    }

    setSavingProfile(true);
    setError(null);
    setNotice(null);

    try {
      const updated = await auth.updateAccount(changes);
      setAccount(updated);
      setDisplayName(updated.displayName);
      setEmail(updated.email ?? '');
      setNotice('Datos guardados.');
    } catch (cause) {
      setError(authErrorMessage(cause));
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async () => {
    if (savingPassword) return;

    if (password.length < 8) {
      setError('La contraseña nueva necesita 8 caracteres o más.');
      setNotice(null);
      return;
    }

    if (password !== repeatPassword) {
      setError('Las contraseñas no coinciden.');
      setNotice(null);
      return;
    }

    setSavingPassword(true);
    setError(null);
    setNotice(null);

    try {
      await auth.updateAccount({ password });
      setPassword('');
      setRepeatPassword('');
      setNotice('Contraseña actualizada.');
    } catch (cause) {
      setError(authErrorMessage(cause));
    } finally {
      setSavingPassword(false);
    }
  };

  const removeAccount = async () => {
    if (deleting) return;

    setDeleting(true);
    setError(null);
    setNotice(null);

    try {
      await auth.deleteAccount();
      onNavigate('main');
    } catch (cause) {
      setError(authErrorMessage(cause));
      setDeleting(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        narrow && styles.contentNarrow,
        { paddingLeft: narrow ? 70 : 104 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Perfil</Text>
        <Text style={[styles.title, narrow && styles.titleNarrow]}>
          Tu cuenta, a tu manera.
        </Text>
        <Text style={styles.subtitle}>
          Cambiá tus datos, tu contraseña o eliminá la cuenta cuando quieras.
        </Text>
      </View>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(avatarSeed)}</Text>
        </View>
        <View style={styles.profileText}>
          <Text style={styles.profileName} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.profileMail} numberOfLines={1}>
            {mail}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            void auth.logout();
            onNavigate('main');
          }}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.ghostButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.ghostText}>Salir</Text>
        </Pressable>
      </View>

      {error ? (
        <View style={styles.errorRow}>
          <Text style={styles.error}>{error}</Text>
          {!account ? (
            <Pressable
              onPress={() => {
                setError(null);
                setLoading(true);
                setReloadToken((value) => value + 1);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.retryText}>Reintentar</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Datos de la cuenta</Text>
        <Text style={styles.sectionHint}>
          El nombre se muestra en la app. El email se usa para iniciar sesión.
        </Text>

        <Text style={styles.label}>Nombre para mostrar</Text>
        <TextInput
          value={displayName}
          onChangeText={(value) => {
            setDisplayName(value);
            if (error) setError(null);
          }}
          placeholder="Tu nombre"
          placeholderTextColor={colors.muted}
          style={styles.input}
          maxLength={60}
          editable={!savingProfile}
        />

        <Text style={styles.label}>Email</Text>
        <TextInput
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (error) setError(null);
          }}
          placeholder="tu@email.com"
          placeholderTextColor={colors.muted}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          editable={!savingProfile}
        />

        <Pressable
          onPress={() => void saveProfile()}
          disabled={savingProfile}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primary,
            (pressed || savingProfile) && styles.pressed,
          ]}
        >
          {savingProfile ? (
            <ActivityIndicator color={colors.onAccent} size="small" />
          ) : (
            <Text style={styles.primaryText}>Guardar datos</Text>
          )}
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contraseña</Text>
        <Text style={styles.sectionHint}>
          Usá 8 caracteres o más. La próxima vez entrás con la nueva.
        </Text>

        <Text style={styles.label}>Contraseña nueva</Text>
        <TextInput
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            if (error) setError(null);
          }}
          placeholder="Nueva contraseña"
          placeholderTextColor={colors.muted}
          style={styles.input}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          autoComplete="new-password"
          editable={!savingPassword}
        />

        <Text style={styles.label}>Repetir contraseña</Text>
        <TextInput
          value={repeatPassword}
          onChangeText={(value) => {
            setRepeatPassword(value);
            if (error) setError(null);
          }}
          placeholder="Repetir contraseña"
          placeholderTextColor={colors.muted}
          style={styles.input}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          autoComplete="new-password"
          editable={!savingPassword}
        />

        <Pressable
          onPress={() => void savePassword()}
          disabled={savingPassword}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.secondary,
            (pressed || savingPassword) && styles.pressed,
          ]}
        >
          {savingPassword ? (
            <ActivityIndicator color={colors.focus} size="small" />
          ) : (
            <Text style={styles.secondaryText}>Cambiar contraseña</Text>
          )}
        </Pressable>
      </View>

      <View style={[styles.section, styles.dangerSection]}>
        <Text style={[styles.sectionTitle, styles.dangerTitle]}>
          Eliminar mi cuenta
        </Text>
        <Text style={styles.sectionHint}>
          Se borran tu cuenta, tus objetivos, tus sesiones y tu historial de
          videos. Esta acción no se puede deshacer.
        </Text>

        {confirmDelete ? (
          <View style={styles.confirmBox}>
            <Text style={styles.confirmText}>
              ¿Seguro? La cuenta y todos tus datos se eliminan para siempre.
            </Text>
            <View style={styles.confirmActions}>
              <Pressable
                onPress={() => setConfirmDelete(false)}
                disabled={deleting}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.ghostButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.ghostText}>Cancelar</Text>
              </Pressable>

              <Pressable
                onPress={() => void removeAccount()}
                disabled={deleting}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.dangerButton,
                  (pressed || deleting) && styles.pressed,
                ]}
              >
                {deleting ? (
                  <ActivityIndicator color={colors.onAccent} size="small" />
                ) : (
                  <Text style={styles.dangerButtonText}>
                    Sí, eliminar definitivamente
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => setConfirmDelete(true)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.dangerOutline,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.dangerOutlineText}>Eliminar mi cuenta</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  authWrap: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flexGrow: 1,
    padding: 24,
    paddingLeft: 104,
    gap: 14,
    maxWidth: 900,
    width: '100%',
    alignSelf: 'flex-start',
  },
  contentNarrow: {
    padding: 14,
    gap: 12,
  },
  header: {
    gap: 4,
    marginBottom: 2,
  },
  eyebrow: {
    color: colors.focus,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '500',
    letterSpacing: -0.7,
  },
  titleNarrow: {
    fontSize: 23,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.focus,
  },
  avatarText: {
    color: colors.onAccent,
    fontSize: 16,
    fontWeight: '600',
  },
  profileText: {
    flex: 1,
    minWidth: 0,
  },
  profileName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '500',
  },
  profileMail: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 2,
  },
  section: {
    padding: 16,
    gap: 8,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  sectionHint: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 4,
  },
  label: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    marginTop: 3,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: colors.text,
    fontSize: 14,
  },
  primary: {
    height: 44,
    marginTop: 8,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.focus,
  },
  primaryText: {
    color: colors.onAccent,
    fontSize: 14,
    fontWeight: '600',
  },
  secondary: {
    height: 44,
    marginTop: 8,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryText: {
    color: colors.focus,
    fontSize: 14,
    fontWeight: '600',
  },
  ghostButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  ghostText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.78,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  error: {
    flex: 1,
    color: colors.danger,
    fontSize: 12,
    lineHeight: 17,
  },
  retryButton: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.focus,
    backgroundColor: colors.surface,
  },
  retryText: {
    color: colors.focus,
    fontSize: 11,
    fontWeight: '600',
  },
  notice: {
    color: colors.short,
    fontSize: 12,
    lineHeight: 17,
  },
  dangerSection: {
    borderColor: '#E8CECE',
    backgroundColor: '#FFF9F8',
  },
  dangerTitle: {
    color: colors.danger,
  },
  dangerOutline: {
    height: 44,
    marginTop: 6,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.danger,
  },
  dangerOutlineText: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '600',
  },
  confirmBox: {
    gap: 10,
    marginTop: 4,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#E8CECE',
    backgroundColor: colors.surface,
  },
  confirmText: {
    color: colors.text,
    fontSize: 12,
    lineHeight: 17,
  },
  confirmActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dangerButton: {
    minHeight: 40,
    flexGrow: 1,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.danger,
  },
  dangerButtonText: {
    color: colors.onAccent,
    fontSize: 12,
    fontWeight: '600',
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
});
