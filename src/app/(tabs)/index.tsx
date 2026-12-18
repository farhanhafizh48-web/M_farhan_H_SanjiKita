import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { Colors, Radius, Spacing } from '../../constants/theme';
import { Recipe } from '../../types/database';

type CategoryItem = {
  label: string;
  dbValue: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const CATEGORY_ITEMS: CategoryItem[] = [
  { label: 'Semua', dbValue: 'Semua', icon: 'restaurant-outline' },
  { label: 'Harian', dbValue: 'Masakan Harian', icon: 'flame-outline' },
  { label: 'Sarapan', dbValue: 'Sarapan', icon: 'cafe-outline' },
  { label: 'Berkuah', dbValue: 'Kuah & Soto', icon: 'bowl-outline' },
  { label: 'Camilan', dbValue: 'Camilan', icon: 'nutrition-outline' },
];

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800';

function getInitials(name?: string | null) {
  if (!name) return 'SK';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || 'SK';
}

function formatRating(recipe: Recipe) {
  const rawAvg = (recipe as Recipe & { rating_avg?: number | null }).rating_avg;
  if (typeof rawAvg === 'number' && !Number.isNaN(rawAvg) && rawAvg > 0) {
    return rawAvg.toFixed(1);
  }
  const raw = (recipe as Recipe & { rating?: number | null }).rating;
  if (typeof raw === 'number' && !Number.isNaN(raw)) return raw.toFixed(1);
  return '4.8';
}

export default function HomeScreen() {
  const router = useRouter();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [userId, setUserId] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [pendingBookmarkIds, setPendingBookmarkIds] = useState<string[]>([]);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');
  const [showAllSection, setShowAllSection] = useState<
    'popular' | 'latest' | 'recommended' | null
  >(null);

  const didMountRef = useRef(false);

  const loadBookmarks = useCallback(async (uid: string | null) => {
    if (!uid) {
      setBookmarks([]);
      return;
    }

    const { data, error } = await supabase
      .from('favorites')
      .select('recipe_id')
      .eq('user_id', uid);

    if (error) {
      console.warn('[Home] Gagal memuat favorit:', error.message);
      return;
    }

    const ids = Array.from(
      new Set(
        (data ?? [])
          .map((row: { recipe_id?: string | null }) => row.recipe_id)
          .filter((id): id is string => Boolean(id))
      )
    );
    setBookmarks(ids);
  }, []);

  const fetchRecipes = useCallback(
    async (opts?: { silent?: boolean; pullToRefresh?: boolean }) => {
      const silent = opts?.silent ?? false;
      const pullToRefresh = opts?.pullToRefresh ?? false;

      if (pullToRefresh) {
        setRefreshing(true);
      } else if (!silent) {
        setLoading(true);
      }
      setErrorMsg(null);

      try {
        const { data, error } = await supabase
          .from('recipes')
          .select('*, author:profiles(full_name)')
          .order('created_at', { ascending: false });

        if (error) {
          console.warn('[Home] Gagal memuat resep:', error.message);
          setErrorMsg(error.message);
        } else if (data) {
          setRecipes(data as Recipe[]);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;

    const init = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;

      const uid = session?.user?.id ?? null;
      setUserId(uid);

      await Promise.all([
        fetchRecipes({ silent: false }),
        loadBookmarks(uid),
      ]);
      didMountRef.current = true;
    };

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      loadBookmarks(uid);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [fetchRecipes, loadBookmarks]);

  useFocusEffect(
    useCallback(() => {
      if (!didMountRef.current) return;
      fetchRecipes({ silent: true });
      loadBookmarks(userId);
    }, [fetchRecipes, loadBookmarks, userId])
  );

  const toggleBookmark = useCallback(
    async (recipeId: string) => {
      if (pendingBookmarkIds.includes(recipeId)) return;

      let activeUserId = userId;
      if (!activeUserId) {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        activeUserId = session?.user?.id ?? null;
        setUserId(activeUserId);
      }

      if (!activeUserId) {
        router.push('/auth');
        return;
      }

      const exists = bookmarks.includes(recipeId);
      setPendingBookmarkIds((prev) => [...prev, recipeId]);
      setBookmarks((prev) =>
        exists ? prev.filter((id) => id !== recipeId) : [...prev, recipeId]
      );

      try {
        if (exists) {
          const { error } = await supabase
            .from('favorites')
            .delete()
            .eq('user_id', activeUserId)
            .eq('recipe_id', recipeId);

          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('favorites')
            .upsert(
              { user_id: activeUserId, recipe_id: recipeId },
              { onConflict: 'user_id,recipe_id' }
            );

          if (error) throw error;
        }
      } catch (err: unknown) {
        setBookmarks((prev) =>
          exists
            ? prev.includes(recipeId)
              ? prev
              : [...prev, recipeId]
            : prev.filter((id) => id !== recipeId)
        );
        const msg =
          err instanceof Error ? err.message : 'Gagal memperbarui favorit.';
        Alert.alert('Favorit', msg);
      } finally {
        setPendingBookmarkIds((prev) => prev.filter((id) => id !== recipeId));
      }
    },
    [bookmarks, pendingBookmarkIds, router, userId]
  );

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      const matchCat = category === 'Semua' || r.category === category;
      const matchSearch =
        !q ||
        r.title.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q) ||
        (r.category ?? '').toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [recipes, search, category]);

  const popularRecipes = useMemo(() => {
    const sorted = [...filteredRecipes].sort(
      (a, b) => (b.likes_count ?? 0) - (a.likes_count ?? 0)
    );
    return showAllSection === 'popular' ? sorted : sorted.slice(0, 2);
  }, [filteredRecipes, showAllSection]);

  const latestRecipes = useMemo(() => {
    return showAllSection === 'latest'
      ? filteredRecipes
      : filteredRecipes.slice(0, 2);
  }, [filteredRecipes, showAllSection]);

  const recommendedRecipes = useMemo(() => {
    const base =
      filteredRecipes.length > 2 ? filteredRecipes.slice(2) : filteredRecipes;
    return showAllSection === 'recommended' ? base : base.slice(0, 2);
  }, [filteredRecipes, showAllSection]);

  const renderBookmarkButton = (id: string) => {
    const saved = bookmarks.includes(id);
    const busy = pendingBookmarkIds.includes(id);
    return (
      <TouchableOpacity
        style={[styles.bookmarkBtn, saved && styles.bookmarkBtnActive]}
        onPress={() => toggleBookmark(id)}
        disabled={busy}
        activeOpacity={0.8}
        accessibilityLabel={saved ? 'Hapus dari favorit' : 'Simpan ke favorit'}
      >
        <Ionicons
          name={saved ? 'bookmark' : 'bookmark-outline'}
          size={16}
          color={saved ? (Colors.white ?? '#FFFFFF') : '#14532D'}
        />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoBox}>
            <Ionicons name="restaurant" size={18} color={Colors.white ?? '#FFFFFF'} />
          </View>
          <View>
            <Text style={styles.brandLabel}>SajianKita</Text>
            <Text style={styles.headerTitle}>Mau Masak Apa Hari Ini?</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.notifBtn}
          onPress={() => router.push('/notifications')}
          activeOpacity={0.75}
        >
          <Ionicons name="notifications-outline" size={20} color={Colors.text} />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Cari nasi goreng, soto, atau bahan..."
            placeholderTextColor={Colors.textMuted}
            style={styles.searchInput}
          />
          {search.length > 0 ? (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/search')}
              hitSlop={8}
            >
              <Ionicons name="options-outline" size={18} color={Colors.text} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Category Chips */}
      <View style={styles.chipsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {CATEGORY_ITEMS.map((item) => {
            const active = category === item.dbValue;
            return (
              <TouchableOpacity
                key={item.label}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => {
                  setCategory(item.dbValue);
                  setShowAllSection(null);
                }}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={item.icon}
                  size={14}
                  color={active ? (Colors.white ?? '#FFFFFF') : '#14532D'}
                />
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading && recipes.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary ?? '#14532D'} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                fetchRecipes({ pullToRefresh: true });
                loadBookmarks(userId);
              }}
              tintColor="#14532D"
            />
          }
        >
          {errorMsg ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>Gagal memuat resep: {errorMsg}</Text>
            </View>
          ) : filteredRecipes.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                Belum ada resep yang dipublikasikan.
              </Text>
            </View>
          ) : (
            <>
              {/* Populer Minggu Ini (2-Column Grid) */}
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Populer Minggu Ini</Text>
                  <TouchableOpacity
                    onPress={() =>
                      setShowAllSection((s) =>
                        s === 'popular' ? null : 'popular'
                      )
                    }
                  >
                    <Text style={styles.seeAllText}>
                      {showAllSection === 'popular' ? 'Ringkas' : 'Lihat Semua'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.gridTwoCol}>
                  {popularRecipes.map((recipe) => {
                    const totalTime =
                      (recipe.prep_time ?? 0) + (recipe.cook_time ?? 0);
                    return (
                      <TouchableOpacity
                        key={recipe.id}
                        style={styles.gridCard}
                        onPress={() => router.push(`/recipe/${recipe.id}`)}
                        activeOpacity={0.85}
                      >
                        <View style={styles.gridImageWrap}>
                          <Image
                            source={{ uri: recipe.image_url || FALLBACK_IMAGE }}
                            style={styles.gridImage}
                          />
                          <View style={styles.ratingBadge}>
                            <Ionicons name="star" size={12} color="#D97706" />
                            <Text style={styles.ratingText}>
                              {formatRating(recipe)}
                            </Text>
                          </View>
                          {renderBookmarkButton(recipe.id)}
                        </View>

                        <View style={styles.gridBody}>
                          <Text style={styles.gridTitle} numberOfLines={2}>
                            {recipe.title}
                          </Text>
                          <Text style={styles.authorText} numberOfLines={1}>
                            {recipe.author?.full_name || 'Chef SajianKita'}
                          </Text>
                          <View style={styles.metaFooter}>
                            <View style={styles.metaItem}>
                              <Ionicons
                                name="time-outline"
                                size={13}
                                color={Colors.textMuted}
                              />
                              <Text style={styles.metaText}>{totalTime} mnt</Text>
                            </View>
                            <View style={styles.metaItem}>
                              <Ionicons name="heart" size={13} color="#B91C1C" />
                              <Text style={styles.metaText}>
                                {recipe.likes_count ?? 0}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Resep Terbaru (Large Feature Cards) */}
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Resep Terbaru</Text>
                  <TouchableOpacity
                    onPress={() =>
                      setShowAllSection((s) =>
                        s === 'latest' ? null : 'latest'
                      )
                    }
                  >
                    <Text style={styles.seeAllText}>
                      {showAllSection === 'latest' ? 'Ringkas' : 'Lihat Semua'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.stackGap}>
                  {latestRecipes.map((recipe) => {
                    const totalTime =
                      (recipe.prep_time ?? 0) + (recipe.cook_time ?? 0);
                    const authorName =
                      recipe.author?.full_name || 'Chef SajianKita';
                    return (
                      <TouchableOpacity
                        key={recipe.id}
                        style={styles.largeCard}
                        onPress={() => router.push(`/recipe/${recipe.id}`)}
                        activeOpacity={0.85}
                      >
                        <View style={styles.largeImageWrap}>
                          <Image
                            source={{ uri: recipe.image_url || FALLBACK_IMAGE }}
                            style={styles.largeImage}
                          />
                          <View style={styles.categoryBadge}>
                            <Text style={styles.categoryBadgeText}>
                              {recipe.category}
                            </Text>
                          </View>
                          {renderBookmarkButton(recipe.id)}
                        </View>

                        <View style={styles.largeBody}>
                          <Text style={styles.largeTitle} numberOfLines={1}>
                            {recipe.title}
                          </Text>
                          {!!recipe.description && (
                            <Text style={styles.largeDesc} numberOfLines={2}>
                              {recipe.description}
                            </Text>
                          )}

                          <View style={styles.largeFooter}>
                            <View style={styles.authorRow}>
                              <View style={styles.avatarCircle}>
                                <Text style={styles.avatarText}>
                                  {getInitials(authorName)}
                                </Text>
                              </View>
                              <Text style={styles.authorName} numberOfLines={1}>
                                {authorName}
                              </Text>
                            </View>

                            <View style={styles.statsRow}>
                              <View style={styles.metaItem}>
                                <Ionicons name="star" size={13} color="#D97706" />
                                <Text style={styles.statsBold}>
                                  {formatRating(recipe)}
                                </Text>
                              </View>
                              <View style={styles.metaItem}>
                                <Ionicons
                                  name="time-outline"
                                  size={13}
                                  color={Colors.textMuted}
                                />
                                <Text style={styles.metaText}>{totalTime} mnt</Text>
                              </View>
                              <View style={styles.metaItem}>
                                <Ionicons
                                  name="heart-outline"
                                  size={13}
                                  color="#B91C1C"
                                />
                                <Text style={styles.metaText}>
                                  {recipe.likes_count ?? 0}
                                </Text>
                              </View>
                            </View>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Rekomendasi Untukmu (Compact Horizontal Rows) */}
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Rekomendasi Untukmu</Text>
                  <TouchableOpacity
                    onPress={() =>
                      setShowAllSection((s) =>
                        s === 'recommended' ? null : 'recommended'
                      )
                    }
                  >
                    <Text style={styles.seeAllText}>
                      {showAllSection === 'recommended'
                        ? 'Ringkas'
                        : 'Lihat Semua'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.stackGap}>
                  {recommendedRecipes.map((recipe) => {
                    const totalTime =
                      (recipe.prep_time ?? 0) + (recipe.cook_time ?? 0);
                    return (
                      <TouchableOpacity
                        key={recipe.id}
                        style={styles.compactCard}
                        onPress={() => router.push(`/recipe/${recipe.id}`)}
                        activeOpacity={0.85}
                      >
                        <Image
                          source={{ uri: recipe.image_url || FALLBACK_IMAGE }}
                          style={styles.compactThumb}
                        />
                        <View style={styles.compactInfo}>
                          <Text style={styles.compactMeta}>
                            <Text style={styles.difficultyText}>
                              {recipe.difficulty}
                            </Text>{' '}
                            - {totalTime} mnt • ★ {formatRating(recipe)}
                          </Text>
                          <Text style={styles.compactTitle} numberOfLines={1}>
                            {recipe.title}
                          </Text>
                          <Text style={styles.authorText} numberOfLines={1}>
                            Oleh {recipe.author?.full_name || 'Chef SajianKita'}
                          </Text>
                        </View>
                        <View style={styles.compactRight}>
                          {renderBookmarkButton(recipe.id)}
                          <View style={styles.metaItem}>
                            <Ionicons
                              name="heart-outline"
                              size={13}
                              color={Colors.textMuted}
                            />
                            <Text style={styles.metaText}>
                              {recipe.likes_count ?? 0}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F8F7' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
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
  headerTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  notifBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white ?? '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECEFEA',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: '#F8FAF8',
  },
  searchInput: { flex: 1, fontSize: 14, color: Colors.text },
  chipsWrap: {
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECEFEA',
  },
  chipsRow: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#D6DDD8',
    backgroundColor: Colors.white ?? '#FFFFFF',
  },
  chipActive: { backgroundColor: '#14532D', borderColor: '#14532D' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#14532D' },
  chipTextActive: { color: Colors.white ?? '#FFFFFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: {
    padding: Spacing.lg,
    gap: Spacing.xl,
    paddingBottom: Spacing.xxl,
  },
  section: { gap: Spacing.md },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  seeAllText: { fontSize: 12, fontWeight: '700', color: '#14532D' },
  gridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  gridCard: {
    width: '48.2%',
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5EAE6',
    overflow: 'hidden',
  },
  gridImageWrap: {
    position: 'relative',
    height: 118,
    backgroundColor: '#ECEFEA',
  },
  gridImage: { width: '100%', height: '100%' },
  ratingBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  ratingText: { fontSize: 11, fontWeight: '700', color: Colors.text },
  bookmarkBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookmarkBtnActive: { backgroundColor: '#14532D' },
  gridBody: { padding: 10, gap: 4 },
  gridTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    lineHeight: 18,
  },
  authorText: { fontSize: 11, color: Colors.textMuted },
  metaFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  metaText: { fontSize: 11, color: Colors.textMuted },
  stackGap: { gap: 12 },
  largeCard: {
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5EAE6',
    overflow: 'hidden',
  },
  largeImageWrap: {
    position: 'relative',
    height: 196,
    backgroundColor: '#ECEFEA',
  },
  largeImage: { width: '100%', height: '100%' },
  categoryBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  categoryBadgeText: { fontSize: 11, fontWeight: '700', color: '#14532D' },
  largeBody: { padding: 14, gap: 6 },
  largeTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  largeDesc: { fontSize: 12, color: Colors.textMuted, lineHeight: 17 },
  largeFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0F3F1',
  },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  avatarCircle: {
    width: 26,
    height: 26,
    borderRadius: Radius.full,
    backgroundColor: '#E6EFE9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 10, fontWeight: '800', color: '#14532D' },
  authorName: { fontSize: 12, fontWeight: '600', color: Colors.text },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statsBold: { fontSize: 12, fontWeight: '700', color: Colors.text },
  compactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EAE6',
  },
  compactThumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: '#ECEFEA',
  },
  compactInfo: { flex: 1, gap: 2 },
  compactMeta: { fontSize: 11, color: Colors.textMuted },
  difficultyText: { fontWeight: '700', color: '#14532D' },
  compactTitle: { fontSize: 14, fontWeight: '700', color: Colors.text },
  compactRight: { alignItems: 'center', gap: 6 },
  emptyCard: {
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5EAE6',
    padding: Spacing.xl,
  },
  emptyText: { textAlign: 'center', color: Colors.textMuted },
});