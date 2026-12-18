import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { Colors, Radius, Spacing } from '../../constants/theme';
import { Recipe } from '../../types/database';
import { RecipeCard } from '../../components/RecipeCard';

export default function FavoritesScreen() {
  const router = useRouter();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const loadFavorites = useCallback(async (isPullToRefresh = false) => {
    if (isPullToRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg(null);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      const user = session?.user;
      if (!user) {
        setIsAuthenticated(false);
        setRecipes([]);
        return;
      }

      setIsAuthenticated(true);

      // Langkah 1: ambil daftar recipe_id milik user (tanpa bergantung pada created_at)
      const { data: favRows, error: favError } = await supabase
        .from('favorites')
        .select('recipe_id')
        .eq('user_id', user.id);

      if (favError) throw favError;

      const recipeIds = Array.from(
        new Set(
          (favRows ?? [])
            .map((row: { recipe_id?: string | null }) => row.recipe_id)
            .filter((id): id is string => Boolean(id))
        )
      );

      if (recipeIds.length === 0) {
        setRecipes([]);
        return;
      }

      // Langkah 2: ambil detail resep + author
      const { data: recipeRows, error: recError } = await supabase
        .from('recipes')
        .select('*, author:profiles(full_name)')
        .in('id', recipeIds);

      if (recError) throw recError;

      // Pertahankan urutan sesuai favorit terbaru yang masuk
      const recipeMap = new Map(
        ((recipeRows ?? []) as Recipe[]).map((item) => [item.id, item])
      );
      const ordered = recipeIds
        .reverse()
        .map((id) => recipeMap.get(id))
        .filter((item): item is Recipe => Boolean(item));

      setRecipes(ordered);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Gagal memuat daftar favorit.';
      console.warn('[Favorites] Gagal memuat:', message);
      setErrorMsg(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFavorites();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setIsAuthenticated(false);
        setRecipes([]);
        setLoading(false);
      } else {
        setIsAuthenticated(true);
        loadFavorites();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadFavorites]);

  useFocusEffect(
    useCallback(() => {
      loadFavorites();
    }, [loadFavorites])
  );

  const handleRemoveFavorite = async (recipeId: string) => {
    const previous = recipes;
    setRemovingId(recipeId);
    setRecipes((prev) => prev.filter((item) => item.id !== recipeId));

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setRecipes(previous);
        Alert.alert('Perlu Masuk', 'Silakan masuk kembali untuk mengubah favorit.');
        return;
      }

      const { error } = await supabase
        .from('favorites')
        .delete()
        .eq('recipe_id', recipeId)
        .eq('user_id', user.id);

      if (error) throw error;
    } catch (err: unknown) {
      setRecipes(previous);
      const message =
        err instanceof Error ? err.message : 'Tidak dapat menghapus favorit.';
      Alert.alert('Gagal', message);
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Editorial Header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoBox}>
            <Ionicons name="bookmark" size={18} color={Colors.white ?? '#FFFFFF'} />
          </View>
          <View>
            <Text style={styles.brandLabel}>SajianKita</Text>
            <Text style={styles.headerTitle}>Resep Favorit</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{recipes.length} Tersimpan</Text>
          </View>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => loadFavorites(true)}
            activeOpacity={0.75}
            accessibilityLabel="Muat ulang favorit"
          >
            <Ionicons name="refresh-outline" size={19} color={Colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {loading && recipes.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#14532D" />
          <Text style={styles.helperText}>Memuat resep favorit...</Text>
        </View>
      ) : (
        <FlatList
          data={recipes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadFavorites(true)}
              tintColor="#14532D"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Ionicons
                  name={
                    isAuthenticated === false
                      ? 'lock-closed-outline'
                      : 'bookmark-outline'
                  }
                  size={26}
                  color="#14532D"
                />
              </View>
              <Text style={styles.emptyTitle}>
                {errorMsg
                  ? 'Gagal Memuat Favorit'
                  : isAuthenticated === false
                  ? 'Masuk untuk Melihat Favorit'
                  : 'Belum Ada Resep Favorit'}
              </Text>
              <Text style={styles.emptyText}>
                {errorMsg
                  ? errorMsg
                  : isAuthenticated === false
                  ? 'Simpanan favorit tersinkronisasi dengan akun SajianKita kamu.'
                  : 'Tekan ikon bookmark di halaman detail resep untuk menyimpannya di sini.'}
              </Text>

              {isAuthenticated === false ? (
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => router.push('/auth')}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryBtnText}>Masuk Akun</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => router.push('/(tabs)')}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryBtnText}>Jelajahi Resep</Text>
                </TouchableOpacity>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.cardWrap}>
              <RecipeCard
                recipe={item}
                onPress={() => router.push(`/recipe/${item.id}`)}
              />
              <TouchableOpacity
                style={styles.removeBtn}
                onPress={() => handleRemoveFavorite(item.id)}
                disabled={removingId === item.id}
                activeOpacity={0.8}
                accessibilityLabel="Hapus dari favorit"
              >
                {removingId === item.id ? (
                  <ActivityIndicator size="small" color="#14532D" />
                ) : (
                  <Ionicons name="bookmark" size={16} color="#14532D" />
                )}
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFBF9' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#E5EAE6',
    backgroundColor: Colors.white ?? '#FFFFFF',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  logoBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#14532D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLabel: { fontSize: 12, fontWeight: '700', color: '#14532D' },
  headerTitle: { fontSize: 19, fontWeight: '800', color: Colors.text },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: '#EAF3EC',
    borderWidth: 1,
    borderColor: '#CFE0D5',
  },
  countPillText: { fontSize: 12, fontWeight: '700', color: '#14532D' },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    backgroundColor: Colors.white ?? '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    padding: Spacing.lg,
  },
  helperText: { fontSize: 13, color: Colors.textMuted },
  list: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  cardWrap: { position: 'relative' },
  removeBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderWidth: 1,
    borderColor: '#CFE0D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 10,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: Radius.full,
    backgroundColor: '#EAF3EC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: Colors.text },
  emptyText: {
    textAlign: 'center',
    fontSize: 13,
    color: Colors.textMuted,
    lineHeight: 19,
  },
  primaryBtn: {
    marginTop: 6,
    backgroundColor: '#14532D',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});