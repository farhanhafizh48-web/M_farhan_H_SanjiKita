import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Pressable,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { Colors, Radius, Spacing } from '../../constants/theme';
import { Recipe } from '../../types/database';
import { CustomButton } from '../../components/CustomButton';

const CATEGORIES = [
  'Masakan Harian',
  'Sarapan',
  'Kuah & Soto',
  'Camilan',
] as const;

const DIFFICULTIES = ['Mudah', 'Sedang', 'Sulit'] as const;

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800';

type RecipeFormState = {
  title: string;
  description: string;
  category: (typeof CATEGORIES)[number];
  difficulty: (typeof DIFFICULTIES)[number];
  prep_time: string;
  cook_time: string;
  servings: string;
  image_url: string;
};

const EMPTY_FORM: RecipeFormState = {
  title: '',
  description: '',
  category: 'Masakan Harian',
  difficulty: 'Mudah',
  prep_time: '15',
  cook_time: '20',
  servings: '2',
  image_url: '',
};

function getInitials(name: string, email: string) {
  const source = name.trim() || email.trim() || 'SK';
  const parts = source.split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || 'SK';
}

export default function ProfileScreen() {
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [name, setName] = useState('Pengguna Tamu');
  const [email, setEmail] = useState('Belum masuk akun');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const [myRecipes, setMyRecipes] = useState<Recipe[]>([]);
  const [favoritesCount, setFavoritesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [form, setForm] = useState<RecipeFormState>(EMPTY_FORM);

  const loadProfileAndRecipes = useCallback(async (isPullToRefresh = false) => {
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
        setUserId(null);
        setIsLoggedIn(false);
        setName('Pengguna Tamu');
        setEmail('Belum masuk akun');
        setMyRecipes([]);
        setFavoritesCount(0);
        return;
      }

      setUserId(user.id);
      setIsLoggedIn(true);
      setEmail(user.email || '');

      const [profileRes, recipesRes, favRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('full_name')
          .eq('id', user.id)
          .maybeSingle(),
        supabase
          .from('recipes')
          .select('*, author:profiles(full_name)')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('favorites')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id),
      ]);

      if (profileRes.data?.full_name) {
        setName(profileRes.data.full_name);
      } else {
        setName(user.email?.split('@')[0] || 'Pengguna SajianKita');
      }

      if (recipesRes.error) throw recipesRes.error;
      setMyRecipes((recipesRes.data ?? []) as Recipe[]);
      setFavoritesCount(favRes.count ?? 0);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat profil.';
      console.warn('[Profile] Gagal memuat:', msg);
      setErrorMsg(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadProfileAndRecipes();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setUserId(null);
        setIsLoggedIn(false);
        setName('Pengguna Tamu');
        setEmail('Belum masuk akun');
        setMyRecipes([]);
        setFavoritesCount(0);
        setLoading(false);
      } else {
        loadProfileAndRecipes();
      }
    });

    return () => subscription.unsubscribe();
  }, [loadProfileAndRecipes]);

  useFocusEffect(
    useCallback(() => {
      loadProfileAndRecipes();
    }, [loadProfileAndRecipes])
  );

  const openCreateModal = () => {
    if (!userId) {
      Alert.alert('Perlu Masuk', 'Silakan masuk akun untuk membuat resep.');
      return;
    }
    setEditingRecipe(null);
    setForm(EMPTY_FORM);
    setModalVisible(true);
  };

  const openEditModal = (recipe: Recipe) => {
    setEditingRecipe(recipe);
    setForm({
      title: recipe.title ?? '',
      description: recipe.description ?? '',
      category: (CATEGORIES.includes(recipe.category as (typeof CATEGORIES)[number])
        ? recipe.category
        : 'Masakan Harian') as (typeof CATEGORIES)[number],
      difficulty: (DIFFICULTIES.includes(recipe.difficulty as (typeof DIFFICULTIES)[number])
        ? recipe.difficulty
        : 'Mudah') as (typeof DIFFICULTIES)[number],
      prep_time: String(recipe.prep_time ?? 15),
      cook_time: String(recipe.cook_time ?? 20),
      servings: String(recipe.servings ?? 2),
      image_url: recipe.image_url ?? '',
    });
    setModalVisible(true);
  };

  const handleSaveRecipe = async () => {
    if (!userId) {
      Alert.alert('Perlu Masuk', 'Sesi tidak ditemukan.');
      return;
    }

    const title = form.title.trim();
    if (!title) {
      Alert.alert('Validasi', 'Nama resep wajib diisi.');
      return;
    }

    const prepTime = Math.max(0, Number.parseInt(form.prep_time, 10) || 0);
    const cookTime = Math.max(0, Number.parseInt(form.cook_time, 10) || 0);
    const servings = Math.max(1, Number.parseInt(form.servings, 10) || 1);
    const imageUrl = form.image_url.trim() || null;
    const description = form.description.trim() || null;

    setSaving(true);
    try {
      if (editingRecipe) {
        const { data, error } = await supabase
          .from('recipes')
          .update({
            title,
            description,
            category: form.category,
            difficulty: form.difficulty,
            prep_time: prepTime,
            cook_time: cookTime,
            servings,
            image_url: imageUrl,
          })
          .eq('id', editingRecipe.id)
          .eq('user_id', userId)
          .select('*, author:profiles(full_name)')
          .single();

        if (error) throw error;

        setMyRecipes((prev) =>
          prev.map((item) =>
            item.id === editingRecipe.id ? ((data as Recipe) ?? item) : item
          )
        );
        setModalVisible(false);
        Alert.alert('Berhasil', 'Resep kamu berhasil diperbarui.');
      } else {
        const { data, error } = await supabase
          .from('recipes')
          .insert({
            user_id: userId,
            title,
            description,
            category: form.category,
            difficulty: form.difficulty,
            prep_time: prepTime,
            cook_time: cookTime,
            servings,
            image_url: imageUrl,
            likes_count: 0,
            rating_avg: 0,
            rating_count: 0,
          })
          .select('*, author:profiles(full_name)')
          .single();

        if (error) throw error;

        if (data) {
          setMyRecipes((prev) => [data as Recipe, ...prev]);
        }
        setModalVisible(false);
        Alert.alert('Berhasil', 'Resep baru berhasil ditambahkan.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan resep.';
      Alert.alert('Gagal', msg);
    } finally {
      setSaving(false);
    }
  };

  const executeDeleteRecipe = async (recipeId: string) => {
    if (!userId) return;
    const previous = myRecipes;
    setDeletingId(recipeId);
    setMyRecipes((prev) => prev.filter((item) => item.id !== recipeId));

    try {
      const { error } = await supabase
        .from('recipes')
        .delete()
        .eq('id', recipeId)
        .eq('user_id', userId);

      if (error) throw error;
    } catch (err: unknown) {
      setMyRecipes(previous);
      const msg = err instanceof Error ? err.message : 'Gagal menghapus resep.';
      Alert.alert('Gagal', msg);
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmDelete = (recipe: Recipe) => {
    if (Platform.OS === 'web') {
      const ok = window.confirm(`Hapus resep "${recipe.title}"?`);
      if (ok) executeDeleteRecipe(recipe.id);
      return;
    }

    Alert.alert(
      'Hapus Resep',
      `Yakin ingin menghapus "${recipe.title}"?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => executeDeleteRecipe(recipe.id),
        },
      ]
    );
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    Alert.alert('Berhasil', 'Anda telah keluar dari akun.');
    router.replace('/auth');
  };

  const totalLikes = myRecipes.reduce(
    (acc, item) => acc + (item.likes_count ?? 0),
    0
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoBox}>
            <Ionicons name="person" size={18} color={Colors.white ?? '#FFFFFF'} />
          </View>
          <View>
            <Text style={styles.brandLabel}>SajianKita</Text>
            <Text style={styles.headerTitle}>Profil Saya</Text>
          </View>
        </View>

        {isLoggedIn && (
          <TouchableOpacity
            style={styles.addHeaderBtn}
            onPress={openCreateModal}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={styles.addHeaderBtnText}>Tambah</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading && !isLoggedIn ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#14532D" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadProfileAndRecipes(true)}
              tintColor="#14532D"
            />
          }
        >
          {/* Profile Card */}
          <View style={styles.profileCard}>
            <View style={styles.profileTop}>
              <View style={styles.avatar}>
                {isLoggedIn ? (
                  <Text style={styles.avatarText}>{getInitials(name, email)}</Text>
                ) : (
                  <Ionicons name="person" size={30} color="#FFFFFF" />
                )}
              </View>
              <View style={styles.profileMeta}>
                <View style={styles.rolePill}>
                  <Text style={styles.rolePillText}>
                    {isLoggedIn ? 'Anggota Komunitas' : 'Mode Tamu'}
                  </Text>
                </View>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.email}>{email}</Text>
              </View>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{myRecipes.length}</Text>
                <Text style={styles.statLabel}>Resep Saya</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{favoritesCount}</Text>
                <Text style={styles.statLabel}>Favorit</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{totalLikes}</Text>
                <Text style={styles.statLabel}>Total Suka</Text>
              </View>
            </View>

            <View style={styles.authActions}>
              {isLoggedIn ? (
                <CustomButton
                  title="Keluar dari Akun"
                  onPress={handleLogout}
                  variant="outline"
                />
              ) : (
                <CustomButton
                  title="Masuk atau Daftar"
                  onPress={() => router.push('/auth')}
                />
              )}
            </View>
          </View>

          {/* CRUD Resep Milik User */}
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Kelola Resep Saya</Text>
              <Text style={styles.sectionSub}>
                Hanya resep milik akun kamu yang bisa diubah atau dihapus.
              </Text>
            </View>
            {isLoggedIn && (
              <TouchableOpacity
                style={styles.outlineSmallBtn}
                onPress={openCreateModal}
                activeOpacity={0.8}
              >
                <Ionicons name="add-circle-outline" size={16} color="#14532D" />
                <Text style={styles.outlineSmallBtnText}>Resep Baru</Text>
              </TouchableOpacity>
            )}
          </View>

          {errorMsg && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          {!isLoggedIn ? (
            <View style={styles.emptyCard}>
              <Ionicons name="lock-closed-outline" size={26} color="#14532D" />
              <Text style={styles.emptyTitle}>Masuk untuk Kelola Resep</Text>
              <Text style={styles.emptyText}>
                Sebagai pengguna terdaftar, kamu dapat membuat, mengedit, dan menghapus resep milikmu sendiri.
              </Text>
            </View>
          ) : myRecipes.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="restaurant-outline" size={26} color="#14532D" />
              <Text style={styles.emptyTitle}>Belum Ada Resep Buatanmu</Text>
              <Text style={styles.emptyText}>
                Mulai bagikan menu rumahan pertama kamu ke komunitas SajianKita.
              </Text>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={openCreateModal}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryBtnText}>Buat Resep Pertama</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.recipeList}>
              {myRecipes.map((recipe) => {
                const totalTime =
                  (recipe.prep_time ?? 0) + (recipe.cook_time ?? 0);
                return (
                  <View key={recipe.id} style={styles.recipeCard}>
                    <TouchableOpacity
                      style={styles.recipeMain}
                      onPress={() => router.push(`/recipe/${recipe.id}`)}
                      activeOpacity={0.85}
                    >
                      <Image
                        source={{ uri: recipe.image_url || FALLBACK_IMAGE }}
                        style={styles.thumb}
                      />
                      <View style={styles.recipeInfo}>
                        <Text style={styles.recipeCategory}>{recipe.category}</Text>
                        <Text style={styles.recipeTitle} numberOfLines={1}>
                          {recipe.title}
                        </Text>
                        <Text style={styles.recipeMeta}>
                          {recipe.difficulty} • {totalTime} mnt • {recipe.servings} porsi
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        style={styles.editBtn}
                        onPress={() => openEditModal(recipe)}
                        activeOpacity={0.75}
                      >
                        <Ionicons name="create-outline" size={16} color="#14532D" />
                        <Text style={styles.editBtnText}>Edit</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => handleConfirmDelete(recipe)}
                        disabled={deletingId === recipe.id}
                        activeOpacity={0.75}
                      >
                        {deletingId === recipe.id ? (
                          <ActivityIndicator size="small" color="#B91C1C" />
                        ) : (
                          <>
                            <Ionicons name="trash-outline" size={16} color="#B91C1C" />
                            <Text style={styles.deleteBtnText}>Hapus</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* Modal Create / Edit Resep */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => !saving && setModalVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingRecipe ? 'Edit Resep Saya' : 'Tambah Resep Baru'}
              </Text>
              <TouchableOpacity
                onPress={() => !saving && setModalVisible(false)}
                hitSlop={8}
              >
                <Ionicons name="close" size={22} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.formGap}>
              <Text style={styles.fieldLabel}>Nama Resep</Text>
              <TextInput
                style={styles.input}
                placeholder="Contoh: Ayam Geprek Sambal Bawang"
                placeholderTextColor={Colors.textMuted}
                value={form.title}
                onChangeText={(v) => setForm((f) => ({ ...f, title: v }))}
              />

              <Text style={styles.fieldLabel}>Deskripsi Singkat</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Ceritakan keunggulan rasa atau tips memasak..."
                placeholderTextColor={Colors.textMuted}
                multiline
                value={form.description}
                onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
              />

              <Text style={styles.fieldLabel}>Kategori</Text>
              <View style={styles.optionRow}>
                {CATEGORIES.map((cat) => {
                  const active = form.category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.optionChip, active && styles.optionChipActive]}
                      onPress={() => setForm((f) => ({ ...f, category: cat }))}
                    >
                      <Text
                        style={[
                          styles.optionChipText,
                          active && styles.optionChipTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Tingkat Kesulitan</Text>
              <View style={styles.optionRow}>
                {DIFFICULTIES.map((diff) => {
                  const active = form.difficulty === diff;
                  return (
                    <TouchableOpacity
                      key={diff}
                      style={[styles.optionChip, active && styles.optionChipActive]}
                      onPress={() => setForm((f) => ({ ...f, difficulty: diff }))}
                    >
                      <Text
                        style={[
                          styles.optionChipText,
                          active && styles.optionChipTextActive,
                        ]}
                      >
                        {diff}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.tripleInputRow}>
                <View style={styles.tripleCol}>
                  <Text style={styles.fieldLabel}>Prep (mnt)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={form.prep_time}
                    onChangeText={(v) => setForm((f) => ({ ...f, prep_time: v }))}
                  />
                </View>
                <View style={styles.tripleCol}>
                  <Text style={styles.fieldLabel}>Masak (mnt)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={form.cook_time}
                    onChangeText={(v) => setForm((f) => ({ ...f, cook_time: v }))}
                  />
                </View>
                <View style={styles.tripleCol}>
                  <Text style={styles.fieldLabel}>Porsi</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={form.servings}
                    onChangeText={(v) => setForm((f) => ({ ...f, servings: v }))}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>URL Foto (Opsional)</Text>
              <TextInput
                style={styles.input}
                placeholder="https://..."
                placeholderTextColor={Colors.textMuted}
                value={form.image_url}
                onChangeText={(v) => setForm((f) => ({ ...f, image_url: v }))}
              />

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => !saving && setModalVisible(false)}
                  disabled={saving}
                >
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveRecipe}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveBtnText}>
                      {editingRecipe ? 'Simpan Perubahan' : 'Publikasikan'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </Pressable>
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
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#14532D',
    paddingHorizontal: 12,
    height: 36,
    borderRadius: Radius.full,
  },
  addHeaderBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 1.5 },
  profileCard: {
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: Radius.full,
    backgroundColor: '#14532D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  profileMeta: { flex: 1, gap: 3 },
  rolePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#EAF3EC',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  rolePillText: { fontSize: 11, fontWeight: '700', color: '#14532D' },
  name: { fontSize: 19, fontWeight: '800', color: Colors.text },
  email: { fontSize: 13, color: Colors.textMuted },
  statsRow: { flexDirection: 'row', gap: 10 },
  statBox: {
    flex: 1,
    backgroundColor: '#FAFBF9',
    borderWidth: 1,
    borderColor: '#E5EAE6',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  statNum: { fontSize: 17, fontWeight: '800', color: '#14532D' },
  statLabel: { fontSize: 11, color: Colors.textMuted },
  authActions: { width: '100%', marginTop: 2 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  sectionSub: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  outlineSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: '#14532D',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  outlineSmallBtnText: { fontSize: 12, fontWeight: '700', color: '#14532D' },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
  },
  errorText: { color: '#B91C1C', fontSize: 13 },
  emptyCard: {
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  emptyText: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    marginTop: 6,
    backgroundColor: '#14532D',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  recipeList: { gap: 12 },
  recipeCard: {
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    overflow: 'hidden',
  },
  recipeMain: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: '#ECEFEA',
  },
  recipeInfo: { flex: 1, gap: 3 },
  recipeCategory: { fontSize: 11, fontWeight: '700', color: '#14532D' },
  recipeTitle: { fontSize: 15, fontWeight: '800', color: Colors.text },
  recipeMeta: { fontSize: 12, color: Colors.textMuted },
  cardActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#EEF2EF',
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRightWidth: 1,
    borderRightColor: '#EEF2EF',
  },
  editBtnText: { fontSize: 13, fontWeight: '700', color: '#14532D' },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  deleteBtnText: { fontSize: 13, fontWeight: '700', color: '#B91C1C' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    maxHeight: '88%',
    backgroundColor: Colors.white ?? '#FFFFFF',
    borderRadius: 20,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  formGap: { gap: 10, paddingBottom: 8 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#374151' },
  input: {
    borderWidth: 1,
    borderColor: '#DCE3DE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: '#FAFBF9',
  },
  textArea: { minHeight: 74, textAlignVertical: 'top' },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    backgroundColor: '#FFFFFF',
  },
  optionChipActive: { backgroundColor: '#14532D', borderColor: '#14532D' },
  optionChipText: { fontSize: 12, fontWeight: '600', color: '#14532D' },
  optionChipTextActive: { color: '#FFFFFF' },
  tripleInputRow: { flexDirection: 'row', gap: 8 },
  tripleCol: { flex: 1, gap: 4 },
  modalFooter: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE3DE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontWeight: '700', color: Colors.text },
  saveBtn: {
    flex: 1.4,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#14532D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontWeight: '700', color: '#FFFFFF' },
});