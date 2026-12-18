import { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  SafeAreaView,
  FlatList,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { Colors, Radius, Spacing } from '../../constants/theme';
import { Recipe } from '../../types/database';

const CATEGORIES = [
  'Semua',
  'Masakan Harian',
  'Kuah & Soto',
  'Camilan',
  'Sarapan',
] as const;

const TIME_FILTERS = [
  { label: 'Semua', value: 'all' },
  { label: '≤ 20 mnt', value: '20' },
  { label: '≤ 45 mnt', value: '45' },
  { label: '≤ 90 mnt', value: '90' },
] as const;

const DIFFICULTY_FILTERS = ['Semua', 'Mudah', 'Sedang', 'Sulit'] as const;

const SORT_OPTIONS = [
  { label: 'Populer', value: 'popular' },
  { label: 'Terbaru', value: 'newest' },
  { label: 'Tercepat', value: 'fastest' },
] as const;

type PickerType = 'time' | 'difficulty' | 'sort' | null;

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800';

function getDifficultyColor(diff?: string | null) {
  if (diff === 'Sedang') return '#C26A1A';
  if (diff === 'Sulit') return '#B91C1C';
  return '#14532D';
}

function getRatingText(recipe: Recipe) {
  const raw = (recipe as Recipe & { rating?: number | null }).rating;
  if (typeof raw === 'number' && !Number.isNaN(raw)) return raw.toFixed(1);
  return '4.8';
}

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('Semua');
  const [timeFilter, setTimeFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('Semua');
  const [sortBy, setSortBy] = useState<string>('popular');
  const [activePicker, setActivePicker] = useState<PickerType>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);

  useEffect(() => {
    const load = async () => {
      let req = supabase.from('recipes').select('*, author:profiles(full_name)');
      if (category !== 'Semua') {
        req = req.eq('category', category);
      }
      if (query.trim()) {
        req = req.ilike('title', `%${query.trim()}%`);
      }
      const { data } = await req.order('likes_count', { ascending: false });
      if (data) setRecipes(data as Recipe[]);
    };
    load();
  }, [query, category]);

  const filteredRecipes = useMemo(() => {
    const list = recipes.filter((item) => {
      const matchDiff =
        difficultyFilter === 'Semua' || item.difficulty === difficultyFilter;
      const totalTime = (item.prep_time ?? 0) + (item.cook_time ?? 0);
      const matchTime =
        timeFilter === 'all' || totalTime <= Number(timeFilter);
      return matchDiff && matchTime;
    });

    if (sortBy === 'fastest') {
      return [...list].sort(
        (a, b) =>
          (a.prep_time ?? 0) +
          (a.cook_time ?? 0) -
          ((b.prep_time ?? 0) + (b.cook_time ?? 0))
      );
    }
    if (sortBy === 'newest') {
      return [...list].sort((a, b) =>
        String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))
      );
    }
    return [...list].sort(
      (a, b) => (b.likes_count ?? 0) - (a.likes_count ?? 0)
    );
  }, [recipes, difficultyFilter, timeFilter, sortBy]);

  const selectedTimeLabel =
    TIME_FILTERS.find((t) => t.value === timeFilter)?.label ?? 'Semua';
  const selectedSortLabel =
    SORT_OPTIONS.find((s) => s.value === sortBy)?.label ?? 'Populer';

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
            <Text style={styles.headerTitle}>Cari Resep</Text>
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

      {/* Search Box */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={Colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Ketik nama resep, misal: Soto..."
          placeholderTextColor={Colors.textMuted}
          value={query}
          onChangeText={setQuery}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Category Chips */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setCategory(cat)}
                activeOpacity={0.8}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* 3 Dropdown Filter Row */}
      <View style={styles.filterRow}>
        <View style={styles.filterCol}>
          <Text style={styles.filterLabel}>Waktu</Text>
          <TouchableOpacity
            style={styles.selectBox}
            onPress={() => setActivePicker('time')}
            activeOpacity={0.75}
          >
            <Text style={styles.selectText} numberOfLines={1}>
              {selectedTimeLabel}
            </Text>
            <Ionicons name="chevron-down" size={16} color={Colors.textMuted} />
          </TouchableOpacity>
        </View>

        <View style={styles.filterCol}>
          <Text style={styles.filterLabel}>Kesulitan</Text>
          <TouchableOpacity
            style={styles.selectBox}
            onPress={() => setActivePicker('difficulty')}
            activeOpacity={0.75}
          >
            <Text style={styles.selectText} numberOfLines={1}>
              {difficultyFilter}
            </Text>
            <Ionicons name="chevron-down" size={16} color={Colors.textMuted} />
          </TouchableOpacity>
        </View>

        <View style={styles.filterCol}>
          <Text style={styles.filterLabel}>Urutkan</Text>
          <TouchableOpacity
            style={styles.selectBox}
            onPress={() => setActivePicker('sort')}
            activeOpacity={0.75}
          >
            <Text style={styles.selectText} numberOfLines={1}>
              {selectedSortLabel}
            </Text>
            <Ionicons name="chevron-down" size={16} color={Colors.textMuted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Result Header */}
      <View style={styles.resultHeader}>
        <Text style={styles.resultTitle}>Hasil Pencarian</Text>
        <Text style={styles.resultCount}>{filteredRecipes.length} Resep</Text>
      </View>

      {/* Results List */}
      <FlatList
        data={filteredRecipes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.emptyText}>Tidak ada resep yang cocok.</Text>
        }
        renderItem={({ item }) => {
          const totalTime = (item.prep_time ?? 0) + (item.cook_time ?? 0);
          const diffColor = getDifficultyColor(item.difficulty);
          const authorName = item.author?.full_name || 'Chef SajianKita';

          return (
            <TouchableOpacity
              style={styles.resultCard}
              onPress={() => router.push(`/recipe/${item.id}`)}
              activeOpacity={0.85}
            >
              <Image
                source={{ uri: item.image_url || FALLBACK_IMAGE }}
                style={styles.thumb}
              />
              <View style={styles.cardContent}>
                <View style={styles.metaLine}>
                  <Text style={[styles.diffText, { color: diffColor }]}>
                    {item.difficulty || 'Mudah'}
                  </Text>
                  <Text style={styles.dot}>•</Text>
                  <Text style={styles.metaText}>{totalTime} mnt</Text>
                  <Text style={styles.dot}>•</Text>
                  <Ionicons name="star" size={13} color="#D97706" />
                  <Text style={styles.ratingText}>{getRatingText(item)}</Text>
                </View>

                <Text style={styles.recipeTitle} numberOfLines={1}>
                  {item.title}
                </Text>

                <Text style={styles.authorLine} numberOfLines={1}>
                  Oleh {authorName} • {item.likes_count ?? 0} suka
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Simple Picker Modal */}
      <Modal
        visible={activePicker !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActivePicker(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setActivePicker(null)}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {activePicker === 'time'
                ? 'Pilih Waktu Memasak'
                : activePicker === 'difficulty'
                ? 'Pilih Tingkat Kesulitan'
                : 'Urutkan Berdasarkan'}
            </Text>

            {activePicker === 'time' &&
              TIME_FILTERS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={styles.modalOption}
                  onPress={() => {
                    setTimeFilter(opt.value);
                    setActivePicker(null);
                  }}
                >
                  <Text
                    style={[
                      styles.modalOptionText,
                      timeFilter === opt.value && styles.modalOptionActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}

            {activePicker === 'difficulty' &&
              DIFFICULTY_FILTERS.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  style={styles.modalOption}
                  onPress={() => {
                    setDifficultyFilter(opt);
                    setActivePicker(null);
                  }}
                >
                  <Text
                    style={[
                      styles.modalOptionText,
                      difficultyFilter === opt && styles.modalOptionActive,
                    ]}
                  >
                    {opt}
                  </Text>
                </TouchableOpacity>
              ))}

            {activePicker === 'sort' &&
              SORT_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={styles.modalOption}
                  onPress={() => {
                    setSortBy(opt.value);
                    setActivePicker(null);
                  }}
                >
                  <Text
                    style={[
                      styles.modalOptionText,
                      sortBy === opt.value && styles.modalOptionActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
          </View>
        </Pressable>
      </Modal>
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
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    backgroundColor: '#FAFBF9',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  logoBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#14532D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLabel: { fontSize: 12, fontWeight: '700', color: '#14532D' },
  headerTitle: { fontSize: 21, fontWeight: '800', color: Colors.text },
  notifBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    backgroundColor: Colors.white ?? '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    borderRadius: 14,
    backgroundColor: Colors.white ?? '#FFFFFF',
    gap: 10,
  },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 14, color: Colors.text },
  chips: {
    paddingHorizontal: Spacing.lg,
    gap: 8,
    paddingBottom: Spacing.sm,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CFE0D5',
    backgroundColor: Colors.white ?? '#FFFFFF',
  },
  chipActive: {
    backgroundColor: '#14532D',
    borderColor: '#14532D',
  },
  chipText: { fontSize: 13, fontWeight: '700', color: '#14532D' },
  chipTextActive: { color: Colors.white ?? '#FFFFFF' },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
  },
  filterCol: { flex: 1, gap: 5 },
  filterLabel: { fontSize: 12, fontWeight: '700', color: '#374151' },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    backgroundColor: Colors.white ?? '#FFFFFF',
  },
  selectText: { fontSize: 13, fontWeight: '500', color: Colors.text },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  resultTitle: { fontSize: 20, fontWeight: '800', color: Colors.text },
  resultCount: { fontSize: 13, fontWeight: '600', color: Colors.textMuted },
  list: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: 12,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    backgroundColor: Colors.white ?? '#FFFFFF',
  },
  thumb: {
    width: 82,
    height: 82,
    borderRadius: 12,
    backgroundColor: '#ECEFEA',
  },
  cardContent: { flex: 1, gap: 4 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  diffText: { fontSize: 12, fontWeight: '700' },
  dot: { fontSize: 12, color: '#CBD5E1' },
  metaText: { fontSize: 12, fontWeight: '600', color: '#4B5563' },
  ratingText: { fontSize: 12, fontWeight: '700', color: Colors.text },
  recipeTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  authorLine: { fontSize: 12, color: Colors.textMuted },
  emptyText: {
    textAlign: 'center',
    color: Colors.textMuted,
    marginTop: Spacing.xxl,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    gap: 6,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 6,
  },
  modalOption: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  modalOptionText: { fontSize: 14, color: Colors.text, fontWeight: '500' },
  modalOptionActive: { color: '#14532D', fontWeight: '800' },
});