import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { Colors, Radius, Spacing } from '../../../constants/theme';
import { Recipe, RecipeReview } from '../../../types/database';
import { RatingStars } from '../../../components/RatingStars';
import { RatingBar } from '../../../components/RatingBar';
import { CustomButton } from '../../../components/CustomButton';

export default function RecipeReviewsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [reviews, setReviews] = useState<RecipeReview[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    if (!id) return;
    const { data: { user } } = await supabase.auth.getUser();
    setCurrentUserId(user?.id || null);

    const { data: rec } = await supabase
      .from('recipes')
      .select('*, author:profiles(full_name)')
      .eq('id', id)
      .single();
    if (rec) setRecipe(rec as Recipe);

    const { data: rev } = await supabase
      .from('recipe_reviews')
      .select('*, author:profiles(full_name)')
      .eq('recipe_id', id)
      .order('created_at', { ascending: false });
    if (rev) setReviews(rev as RecipeReview[]);
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleSubmit = async () => {
    if (!comment.trim()) {
      Alert.alert('Perhatian', 'Tulis ulasan terlebih dahulu.');
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      Alert.alert('Perlu Masuk', 'Masuk dulu untuk mengirim ulasan.');
      return;
    }

    setLoading(true);
    try {
      if (editingId) {
        const { error } = await supabase
          .from('recipe_reviews')
          .update({ rating, comment: comment.trim() })
          .eq('id', editingId);
        if (error) throw error;
        setEditingId(null);
      } else {
        const { error } = await supabase.from('recipe_reviews').insert({
          recipe_id: id,
          user_id: user.id,
          rating,
          comment: comment.trim(),
        });
        if (error) throw error;
      }
      setComment('');
      setRating(5);
      await loadData();
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Tidak dapat menyimpan ulasan.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (reviewId: string) => {
    const { error } = await supabase.from('recipe_reviews').delete().eq('id', reviewId);
    if (!error) loadData();
  };

  const getStarPercent = (starNum: number) => {
    if (!reviews.length) return 0;
    const count = reviews.filter((r) => r.rating === starNum).length;
    return (count / reviews.length) * 100;
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Ulasan & Komentar</Text>
          <Text style={styles.subtitle}>
            {recipe?.title || 'Resep'} • {recipe?.author?.full_name || 'Koki'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Ringkasan Rating */}
        <View style={styles.summaryCard}>
          <View style={styles.scoreCol}>
            <Text style={styles.bigScore}>{(recipe?.rating_avg || 0).toFixed(1)}</Text>
            <RatingStars rating={recipe?.rating_avg || 0} size={16} />
            <Text style={styles.totalAssess}>{recipe?.rating_count || 0} Penilaian</Text>
          </View>
          <View style={styles.barsCol}>
            {[5, 4, 3, 2, 1].map((s) => (
              <RatingBar key={s} star={s} percent={getStarPercent(s)} />
            ))}
          </View>
        </View>

        {/* Form Tulis Ulasan Publik */}
        <View style={styles.formCard}>
          <View style={styles.formHeader}>
            <Text style={styles.formTitle}>
              {editingId ? 'Ubah Ulasan Publik' : 'Tulis Ulasan Publik'}
            </Text>
            <Text style={styles.ratingRatio}>{rating} / 5</Text>
          </View>

          <RatingStars rating={rating} size={28} onChange={setRating} />

          <TextInput
            style={styles.textarea}
            placeholder="Bagikan pengalamanmu mencoba resep ini..."
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={3}
            value={comment}
            onChangeText={setComment}
          />

          <CustomButton
            title={editingId ? 'Simpan Perubahan' : 'Kirim Ulasan Publik'}
            onPress={handleSubmit}
            loading={loading}
          />
        </View>

        {/* Daftar Semua Ulasan */}
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>Semua Ulasan ({reviews.length})</Text>
          <Text style={styles.sortLabel}>Terbaru</Text>
        </View>

        {reviews.map((rev) => {
          const isOwner = currentUserId && rev.user_id === currentUserId;
          const initials = (rev.author?.full_name || 'SK').slice(0, 2).toUpperCase();

          return (
            <View
              key={rev.id}
              style={[styles.reviewCard, isOwner && styles.ownerReviewCard]}
            >
              <View style={styles.reviewTop}>
                <View style={[styles.avatar, isOwner && styles.ownerAvatar]}>
                  <Text style={[styles.avatarText, isOwner && styles.ownerAvatarText]}>
                    {initials}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.reviewerName}>
                    {isOwner ? 'Anda' : rev.author?.full_name || 'Pengguna'}
                  </Text>
                  <Text style={styles.reviewTime}>Baru saja</Text>
                </View>
                <View style={styles.starBadge}>
                  <Ionicons name="star" size={13} color={Colors.star} />
                  <Text style={styles.starBadgeText}>{rev.rating.toFixed(1)}</Text>
                </View>
              </View>

              <Text style={styles.reviewBody}>{rev.comment}</Text>

              {isOwner && (
                <View style={styles.ownerActions}>
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => {
                      setEditingId(rev.id);
                      setRating(rev.rating);
                      setComment(rev.comment);
                    }}
                  >
                    <Ionicons name="pencil-outline" size={15} color={Colors.primary} />
                    <Text style={styles.editText}>Ubah</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => handleDelete(rev.id)}
                  >
                    <Ionicons name="trash-outline" size={15} color={Colors.danger} />
                    <Text style={styles.deleteText}>Hapus</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.text },
  subtitle: { fontSize: 12, color: Colors.textMuted },
  scroll: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl },
  summaryCard: {
    flexDirection: 'row',
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  scoreCol: { alignItems: 'center', gap: 4, width: 100 },
  bigScore: { fontSize: 34, fontWeight: '800', color: Colors.text },
  totalAssess: { fontSize: 12, color: Colors.textMuted },
  barsCol: { flex: 1 },
  formCard: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  formHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  formTitle: { fontSize: 16, fontWeight: '700', color: Colors.text },
  ratingRatio: { fontSize: 14, fontWeight: '700', color: Colors.star },
  textarea: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    fontSize: 14,
    color: Colors.text,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listTitle: { fontSize: 17, fontWeight: '700', color: Colors.text },
  sortLabel: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  reviewCard: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  ownerReviewCard: { borderColor: Colors.primary, borderWidth: 1.5 },
  reviewTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerAvatar: { backgroundColor: Colors.primary },
  avatarText: { fontSize: 12, fontWeight: '700', color: Colors.textMuted },
  ownerAvatarText: { color: Colors.white },
  reviewerName: { fontSize: 14, fontWeight: '700', color: Colors.text },
  reviewTime: { fontSize: 11, color: Colors.textMuted },
  starBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  starBadgeText: { fontSize: 12, fontWeight: '700', color: Colors.text },
  reviewBody: { fontSize: 14, color: Colors.text, lineHeight: 20 },
  ownerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  editText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  deleteText: { fontSize: 13, fontWeight: '700', color: Colors.danger },
});