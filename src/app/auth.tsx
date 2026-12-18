import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { mapAuthError } from '../lib/authErrors';
import { Colors, Radius, Spacing } from '../constants/theme';
import { CustomButton } from '../components/CustomButton';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const showAlert = (title: string, message: string) => {
    if (Platform.OS !== 'web') {
      Alert.alert(title, message);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmedEmail = email.trim().toLowerCase();

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      const msg = 'Masukkan alamat email yang valid terlebih dahulu.';
      setErrorMsg(msg);
      showAlert('Perhatian', msg);
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: Platform.OS === 'web' ? `${window.location.origin}/auth` : undefined,
      });
      if (error) throw error;
      const msg = 'Tautan reset kata sandi telah dikirim ke email Anda.';
      setSuccessMsg(msg);
      showAlert('Info', msg);
    } catch (err: unknown) {
      const message = mapAuthError(err, 'Gagal mengirim tautan reset kata sandi.');
      setErrorMsg(message);
      showAlert('Gagal', message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = fullName.trim();

    if (!EMAIL_REGEX.test(trimmedEmail) || password.length < 6) {
      const msg = 'Isi email yang valid dan kata sandi minimal 6 karakter.';
      setErrorMsg(msg);
      showAlert('Perhatian', msg);
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;

        if (!rememberMe && Platform.OS === 'web' && typeof window !== 'undefined') {
          Object.keys(window.localStorage)
            .filter((k) => k.startsWith('sb-'))
            .forEach((k) => window.localStorage.removeItem(k));
        }

        if (data.session) {
          router.replace('/(tabs)');
        } else {
          const msg = 'Akun belum terverifikasi. Cek email Anda lalu coba masuk lagi.';
          setErrorMsg(msg);
          showAlert('Perhatian', msg);
        }
      } else {
        if (!trimmedName) {
          const msg = 'Masukkan nama lengkap Anda.';
          setErrorMsg(msg);
          showAlert('Perhatian', msg);
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { data: { full_name: trimmedName } },
        });
        if (error) throw error;

        if (data.user && data.session) {
          const { error: profileError } = await supabase.from('profiles').upsert(
            {
              id: data.user.id,
              full_name: trimmedName,
            },
            { onConflict: 'id' }
          );
          if (profileError) {
            console.warn('[Auth] Gagal menyimpan profil:', profileError.message);
          }
          router.replace('/(tabs)');
          return;
        }

        const msg =
          'Akun berhasil dibuat! Silakan cek email untuk verifikasi lalu masuk.';
        setSuccessMsg(msg);
        showAlert('Berhasil', msg);
        setMode('login');
      }
    } catch (err: unknown) {
      const message = mapAuthError(err, 'Terjadi kesalahan. Coba lagi.');
      setErrorMsg(message);
      showAlert('Gagal', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Header Logo */}
          <View style={styles.header}>
            <View style={styles.logoBox}>
              <Ionicons name="restaurant" size={28} color={Colors.white} />
            </View>
            <Text style={styles.brand}>SajianKita</Text>
            <Text style={styles.title}>
              {mode === 'login' ? 'Selamat Datang Kembali' : 'Buat Akun Baru'}
            </Text>
            <Text style={styles.subtitle}>
              {mode === 'login'
                ? 'Masuk untuk menyimpan resep favorit dan berbagi masakan harianmu.'
                : 'Daftar gratis untuk mulai berbagi dan menyimpan resep favorit.'}
            </Text>
          </View>

          {/* Card Form */}
          <View style={styles.card}>
            {/* Tab Masuk / Daftar */}
            <View style={styles.tabRow}>
              <TouchableOpacity
                style={[styles.tab, mode === 'login' && styles.activeTab]}
                onPress={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setMode('login');
                }}
              >
                <Text style={[styles.tabText, mode === 'login' && styles.activeTabText]}>
                  Masuk
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tab, mode === 'register' && styles.activeTab]}
                onPress={() => router.replace('/register')}
              >
                <Text style={[styles.tabText, mode === 'register' && styles.activeTabText]}>
                  Daftar
                </Text>
              </TouchableOpacity>
            </View>

            {errorMsg && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={18} color={Colors.danger} />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            {successMsg && (
              <View style={styles.successBanner}>
                <Ionicons name="checkmark-circle-outline" size={18} color={Colors.primary} />
                <Text style={styles.successText}>{successMsg}</Text>
              </View>
            )}

            {mode === 'register' && (
              <View style={styles.field}>
                <Text style={styles.label}>Nama Lengkap</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Misal: Siti Rahma"
                  placeholderTextColor={Colors.textMuted}
                  value={fullName}
                  onChangeText={setFullName}
                />
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>Alamat Email</Text>
              <TextInput
                style={styles.input}
                placeholder="nama@email.com"
                placeholderTextColor={Colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Kata Sandi</Text>
                {mode === 'login' && (
                  <TouchableOpacity onPress={handleForgotPassword} disabled={loading}>
                    <Text style={styles.forgotText}>Lupa kata sandi?</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.passwordWrapper}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Minimal 6 karakter"
                  placeholderTextColor={Colors.textMuted}
                  secureTextEntry={!showPass}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity onPress={() => setShowPass(!showPass)}>
                  <Ionicons
                    name={showPass ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={Colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {mode === 'login' && (
              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setRememberMe(!rememberMe)}
              >
                <View style={[styles.checkbox, rememberMe && styles.checkboxActive]}>
                  {rememberMe && <Ionicons name="checkmark" size={14} color={Colors.white} />}
                </View>
                <Text style={styles.checkboxLabel}>Simpan sesi login di perangkat ini</Text>
              </TouchableOpacity>
            )}

            <CustomButton
              title={mode === 'login' ? 'Masuk ke SajianKita' : 'Daftar Sekarang'}
              onPress={handleSubmit}
              loading={loading}
            />
          </View>

          <TouchableOpacity
            style={styles.guestButton}
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={styles.guestText}>Jelajahi resep tanpa masuk</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: Spacing.xl },
  header: { alignItems: 'center', marginBottom: Spacing.xxl },
  logoBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  brand: { fontSize: 15, fontWeight: '700', color: Colors.primary, marginBottom: Spacing.xs },
  title: { fontSize: 24, fontWeight: '700', color: Colors.text, marginBottom: Spacing.xs },
  subtitle: { fontSize: 14, color: Colors.textMuted, textAlign: 'center', lineHeight: 20 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: 4,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: Radius.sm, alignItems: 'center' },
  activeTab: { backgroundColor: Colors.primary },
  tabText: { fontSize: 14, fontWeight: '600', color: Colors.textMuted },
  activeTabText: { color: Colors.white },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: Radius.sm,
    padding: Spacing.sm,
  },
  errorText: { flex: 1, fontSize: 13, color: Colors.danger },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
  },
  successText: { flex: 1, fontSize: 13, color: Colors.primary, fontWeight: '500' },
  field: { gap: 6 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 13, fontWeight: '600', color: Colors.text },
  forgotText: { fontSize: 12, fontWeight: '600', color: Colors.primary },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.text,
  },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
  },
  passwordInput: { flex: 1, paddingVertical: 12, fontSize: 14, color: Colors.text },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  checkboxLabel: { fontSize: 13, color: Colors.textMuted },
  guestButton: { marginTop: Spacing.xl, alignItems: 'center' },
  guestText: { fontSize: 14, fontWeight: '600', color: Colors.textMuted },
});