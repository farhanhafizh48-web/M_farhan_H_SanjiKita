import { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { Colors, Radius, Spacing } from '../../constants/theme';
import { Recipe, RecipeIngredient, RecipeReview, RecipeStep } from '../../types/database';
import { RatingStars } from '../../components/RatingStars';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);
  const [steps, setSteps] = useState<RecipeStep[]>([]);
  const [reviews, setReviews] = useState<RecipeReview[]>([]);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [userRating, setUserRating] = useState(0);
  const [commentText, setCommentText] = useState('');

  const loadDetail = async () => {
    if (!id) return;
    const { data: rec } = await supabase
      .from('recipes')
      .select('*, author:profiles(full_name)')
      .eq('id', id)
      .single();
    if (rec) setRecipe(rec as Recipe);

    const { data: ing } = await supabase
      .from('recipe_ingredients')
      .select('*')
      .eq('recipe_id', id)
      .order('order_index', { ascending: true });
    if (ing) setIngredients(ing);

    const { data: stp } = await supabase
      .from('recipe_steps')
      .select('*')
      .eq('recipe_id', id)
      .order('step_number', { ascending: true });
    if (stp) setSteps(stp);

    const { data: rev } = await supabase
      .from('recipe_reviews')
      .select('*, author:profiles(full_name)')
      .eq('recipe_id', id)
      .order('created_at', { ascending: false });
    if (rev) setReviews(rev as RecipeReview[]);

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: fav } = await supabase
        .from('favorites')
        .select('id')
        .eq('recipe_id', id)
        .eq('user_id', user.id)
        .maybeSingle();
      setIsBookmarked(!!fav);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const toggleBookmark = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      Alert.alert('Perlu Masuk', 'Masuk dulu untuk menyimpan resep favorit.');
      return;
    }

    if (isBookmarked) {
      await supabase.from('favorites').delete().eq('recipe_id', id).eq('user_id', user.id);
      setIsBookmarked(false);
    } else {
      await supabase.from('favorites').insert({ recipe_id: id, user_id: user.id });
      setIsBookmarked(true);
    }
  };

  const handleSendComment = async () => {
    if (!commentText.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      Alert.alert('Perlu Masuk', 'Masuk dulu untuk mengirim komentar.');
      return;
    }

    const { error } = await supabase.from('recipe_reviews').insert({
      recipe_id: id,
      user_id: user.id,
      rating: userRating || 5,
      comment: commentText.trim(),
    });

    if (!error) {
      setCommentText('');
      setUserRating(0);
      loadDetail();
    }
  };

  if (!recipe) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.loadingText}>Memuat detail resep...</Text>
      </SafeAreaView>
    );
  }

  const difficultyColor =
    recipe.difficulty === 'Sedang'
      ? '#C26A1A'
      : recipe.difficulty === 'Sulit'
      ? '#B91C1C'
      : '#14532D';

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.circleBtn}
          onPress={() => router.back()}
          activeOpacity={0.75}
        >
          <Ionicons name="arrow-back" size={20} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Detail Resep</Text>
        <TouchableOpacity
          style={[styles.circleBtn, isBookmarked && styles.circleBtnActive]}
          onPress={toggleBookmark}
          activeOpacity={0.75}
        >
          <Ionicons
            name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
            size={19}
            color={isBookmarked ? '#FFFFFF' : '#14532D'}
          />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Hero Image */}
        <View style={styles.imageWrapper}>
          <Image
            source={{
              uri:
                recipe.image_url ||
                'https://placehold.co/600x400/e8f3ec/0a4a22?text=SajianKita',
            }}
            style={styles.heroImage}
          />
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryBadgeText}>{recipe.category}</Text>
          </View>
        </View>

        <View style={styles.bodyWrap}>
          <Text style={styles.title}>{recipe.title}</Text>
          {!!recipe.description && <Text style={styles.desc}>{recipe.description}</Text>}

          {/* Info Author & Rating / Likes */}
          <View style={styles.authorCard}>
            <View style={styles.authorRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(recipe.author?.full_name || 'SK').slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.authorName}>
                  {recipe.author?.full_name || 'Koki SajianKita'}
                </Text>
                <Text style={styles.authorSub}>Resep teruji komunitas</Text>
              </View>
              <TouchableOpacity
                style={styles.ratingPill}
                onPress={() => router.push(`/recipe/${id}/reviews`)}
                activeOpacity={0.75}
              >
                <Ionicons name="star" size={13} color="#D97706" />
                <Text style={styles.ratingPillText}>
                  {recipe.rating_avg.toFixed(1)} ({recipe.rating_count})
                </Text>
              </TouchableOpacity>
              <View style={styles.likesPill}>
                <Ionicons name="heart" size={13} color="#B91C1C" />
                <Text style={styles.likesPillText}>{recipe.likes_count ?? 0}</Text>
              </View>
            </View>
          </View>

          {/* 4 Kotak Metrik */}
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Ionicons name="timer-outline" size={17} color="#14532D" />
              <Text style={styles.statValue}>{recipe.prep_time} mnt</Text>
              <Text style={styles.statLabel}>Persiapan</Text>
            </View>
            <View style={styles.statBox}>
              <Ionicons name="flame-outline" size={17} color="#14532D" />
              <Text style={styles.statValue}>{recipe.cook_time} mnt</Text>
              <Text style={styles.statLabel}>Memasak</Text>
            </View>
            <View style={styles.statBox}>
              <Ionicons name="restaurant-outline" size={17} color="#14532D" />
              <Text style={styles.statValue}>{recipe.servings} Porsi</Text>
              <Text style={styles.statLabel}>Porsi</Text>
            </View>
            <View style={styles.statBox}>
              <Ionicons name="ribbon-outline" size={17} color={difficultyColor} />
              <Text style={[styles.statValue, { color: difficultyColor }]}>
                {recipe.difficulty}
              </Text>
              <Text style={styles.statLabel}>Level</Text>
            </View>
          </View>

          {/* Daftar Bahan */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Daftar Bahan</Text>
            <Text style={styles.countLabel}>{ingredients.length} Bahan</Text>
          </View>
          <View style={styles.boxList}>
            {ingredients.map((item, idx) => {
              const checked = !!checkedIds[item.id];
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.ingItem,
                    idx < ingredients.length - 1 && styles.ingBorder,
                  ]}
                  onPress={() =>
                    setCheckedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                  }
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={checked ? 'checkmark-circle' : 'ellipse-outline'}
                    size={19}
                    color={checked ? '#14532D' : '#9CA3AF'}
                  />
                  <Text style={[styles.ingName, checked && styles.checkedText]}>
                    {item.name}
                  </Text>
                  <Text style={styles.ingAmount}>
                    {item.amount} {item.unit}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Langkah Memasak */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Langkah Memasak</Text>
            <Text style={styles.countLabel}>{steps.length} Langkah</Text>
          </View>
          <View style={styles.gapMd}>
            {steps.map((st) => (
              <View key={st.id} style={styles.stepBox}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{st.step_number}</Text>
                </View>
                <Text style={styles.stepDesc}>{st.instruction}</Text>
              </View>
            ))}
          </View>

          {/* Beri Penilaian Cepat */}
          <View style={styles.rateCard}>
            <View style={styles.rateHeader}>
              <Text style={styles.cardHeading}>Beri Penilaian Resep</Text>
              <Text style={styles.countLabel}>
                {userRating ? `${userRating} / 5` : 'Belum dinilai'}
              </Text>
            </View>
            <RatingStars rating={userRating} size={28} onChange={setUserRating} />
          </View>

          {/* Komentar Publik */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Komentar Publik ({reviews.length})</Text>
            <TouchableOpacity onPress={() => router.push(`/recipe/${id}/reviews`)}>
              <Text style={styles.seeAllText}>Lihat Semua</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.commentInputRow}>
            <TextInput
              style={styles.commentInput}
              placeholder="Tulis komentar atau hasil masakanmu..."
              placeholderTextColor={Colors.textMuted}
              value={commentText}
              onChangeText={setCommentText}
            />
            <TouchableOpacity
              style={styles.sendBtn}
              onPress={handleSendComment}
              activeOpacity={0.8}
            >
              <Text style={styles.sendBtnText}>Kirim</Text>
            </TouchableOpacity>
          </View>

          {reviews.slice(0, 2).map((rev) => (
            <View key={rev.id} style={styles.reviewPreview}>
              <View style={styles.reviewTop}>
                <Text style={styles.reviewAuthor}>
                  {rev.author?.full_name || 'Pengguna'}
                </Text>
                <Text style={styles.reviewStar}>★ {rev.rating.toFixed(1)}</Text>
              </View>
              <Text style={styles.reviewComment}>{rev.comment}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFBF9' },
  loadingText: { textAlign: 'center', marginTop: Spacing.xxl, color: Colors.textMuted },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#E5EAE6',
    backgroundColor: '#FFFFFF',
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtnActive: { backgroundColor: '#14532D', borderColor: '#14532D' },
  topTitle: { fontSize: 17, fontWeight: '800', color: Colors.text },
  scroll: { paddingBottom: Spacing.xxl * 1.5 },
  imageWrapper: { position: 'relative', backgroundColor: '#ECEFEA' },
  heroImage: { width: '100%', height: 245 },
  categoryBadge: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  categoryBadgeText: { fontSize: 12, fontWeight: '700', color: '#14532D' },
  bodyWrap: { padding: Spacing.lg, gap: Spacing.md },
  title: { fontSize: 23, fontWeight: '800', color: Colors.text },
  desc: { fontSize: 14, color: Colors.textMuted, lineHeight: 20 },
  authorCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE3DE',
    borderRadius: 14,
    padding: 10,
  },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: '#14532D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  authorName: { fontSize: 14, fontWeight: '700', color: Colors.text },
  authorSub: { fontSize: 11, color: Colors.textMuted },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#F3E3B2',
    backgroundColor: '#FFFBEB',
    borderRadius: Radius.full,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  ratingPillText: { fontSize: 12, fontWeight: '700', color: '#92400E' },
  likesPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEE2E2',
    borderRadius: Radius.full,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  likesPillText: { fontSize: 12, fontWeight: '700', color: '#B91C1C' },
  statsGrid: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE3DE',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 2,
  },
  statValue: { fontSize: 12, fontWeight: '800', color: '#14532D' },
  statLabel: { fontSize: 11, color: Colors.textMuted },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: Spacing.xs,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  countLabel: { fontSize: 12, color: Colors.textMuted },
  boxList: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE3DE',
    borderRadius: 14,
    overflow: 'hidden',
  },
  ingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  ingBorder: { borderBottomWidth: 1, borderBottomColor: '#EEF2EF' },
  ingName: { flex: 1, fontSize: 14, color: Colors.text },
  checkedText: { textDecorationLine: 'line-through', color: Colors.textMuted },
  ingAmount: { fontSize: 12, fontWeight: '600', color: Colors.textMuted },
  gapMd: { gap: 10 },
  stepBox: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    backgroundColor: '#FFFFFF',
    alignItems: 'flex-start',
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: '#14532D',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  stepDesc: { flex: 1, fontSize: 14, color: Colors.text, lineHeight: 20 },
  rateCard: {
    borderWidth: 1,
    borderColor: '#DCE3DE',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    padding: 14,
    gap: 10,
  },
  rateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  cardHeading: { fontSize: 15, fontWeight: '800', color: Colors.text },
  seeAllText: { fontSize: 13, fontWeight: '700', color: '#14532D' },
  commentInputRow: { flexDirection: 'row', gap: 8 },
  commentInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: Colors.text,
  },
  sendBtn: {
    backgroundColor: '#14532D',
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  sendBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  reviewPreview: {
    borderWidth: 1,
    borderColor: '#DCE3DE',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    padding: 12,
    gap: 4,
  },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewAuthor: { fontSize: 13, fontWeight: '700', color: Colors.text },
  reviewStar: { fontSize: 12, fontWeight: '700', color: '#D97706' },
  reviewComment: { fontSize: 13, color: Colors.textMuted, lineHeight: 19 },
});