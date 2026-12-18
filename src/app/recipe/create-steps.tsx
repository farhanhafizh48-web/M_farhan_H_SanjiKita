import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { uploadRecipeImage } from '../../lib/storage';
import { Colors, Radius, Spacing } from '../../constants/theme';
import { CustomButton } from '../../components/CustomButton';

interface DraftIngredient {
  id: string;
  name: string;
  amount: string;
  unit: string;
}

interface DraftStep {
  id: string;
  instruction: string;
}

export default function CreateRecipeStep2() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    imageUri?: string;
    title: string;
    description?: string;
    category: string;
    prepTime: string;
    cookTime: string;
    servings: string;
    difficulty: string;
  }>();

  const [ingName, setIngName] = useState('');
  const [ingAmount, setIngAmount] = useState('');
  const [ingUnit, setIngUnit] = useState('siung');
  const [ingredients, setIngredients] = useState<DraftIngredient[]>([]);

  const [stepText, setStepText] = useState('');
  const [steps, setSteps] = useState<DraftStep[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const addIngredient = () => {
    if (!ingName.trim()) return;
    setIngredients((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        name: ingName.trim(),
        amount: ingAmount.trim() || '1',
        unit: ingUnit.trim() || 'buah',
      },
    ]);
    setIngName('');
    setIngAmount('');
  };

  const removeIngredient = (id: string) => {
    setIngredients((prev) => prev.filter((item) => item.id !== id));
  };

  const addStep = () => {
    if (!stepText.trim()) return;
    setSteps((prev) => [
      ...prev,
      { id: String(Date.now()), instruction: stepText.trim() },
    ]);
    setStepText('');
  };

  const moveStep = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= steps.length) return;
    const copy = [...steps];
    const temp = copy[index];
    copy[index] = copy[target];
    copy[target] = temp;
    setSteps(copy);
  };

  const removeStep = (id: string) => {
    setSteps((prev) => prev.filter((item) => item.id !== id));
  };

  const handlePublish = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (ingredients.length === 0 || steps.length === 0) {
      const msg = 'Tambahkan minimal 1 bahan dan 1 langkah memasak.';
      setErrorMsg(msg);
      if (Platform.OS !== 'web') {
        Alert.alert('Perhatian', msg);
      }
      return;
    }

    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        const msg = 'Silakan masuk ke akun Anda terlebih dahulu sebelum mempublikasikan resep.';
        setErrorMsg(msg);
        if (Platform.OS !== 'web') {
          Alert.alert('Perlu Masuk', msg, [
            { text: 'Masuk', onPress: () => router.push('/auth') },
          ]);
        }
        return;
      }

      // Pastikan baris profil pengguna ada agar foreign key recipes.user_id tidak gagal
      const fallbackName =
        (user.user_metadata?.full_name as string | undefined) ||
        user.email?.split('@')[0] ||
        'Koki SajianKita';
      await supabase
        .from('profiles')
        .upsert({ id: user.id, full_name: fallbackName }, { onConflict: 'id' });

      let uploadedUrl = params.imageUri || '';
      if (
        params.imageUri &&
        (params.imageUri.startsWith('file') ||
          params.imageUri.startsWith('blob:') ||
          params.imageUri.startsWith('data:'))
      ) {
        try {
          uploadedUrl = await uploadRecipeImage(params.imageUri, 'recipes');
        } catch (uploadErr) {
          console.warn('[CreateRecipe] Gagal upload gambar:', uploadErr);
          uploadedUrl = '';
        }
      }

      const { data: recipe, error: recipeError } = await supabase
        .from('recipes')
        .insert({
          user_id: user.id,
          title: params.title,
          description: params.description || '',
          category: params.category,
          image_url: uploadedUrl,
          prep_time: Number(params.prepTime) || 0,
          cook_time: Number(params.cookTime) || 0,
          servings: Number(params.servings) || 1,
          difficulty: params.difficulty,
        })
        .select()
        .single();

      if (recipeError || !recipe) {
        throw recipeError || new Error('Gagal menyimpan data resep.');
      }

      const { error: ingError } = await supabase.from('recipe_ingredients').insert(
        ingredients.map((item, idx) => ({
          recipe_id: recipe.id,
          name: item.name,
          amount: item.amount,
          unit: item.unit,
          order_index: idx,
        }))
      );
      if (ingError) throw ingError;

      const { error: stepError } = await supabase.from('recipe_steps').insert(
        steps.map((item, idx) => ({
          recipe_id: recipe.id,
          step_number: idx + 1,
          instruction: item.instruction,
        }))
      );
      if (stepError) throw stepError;

      setSuccessMsg('Resep berhasil dipublikasikan!');
      if (Platform.OS !== 'web') {
        Alert.alert('Berhasil', 'Resep berhasil dipublikasikan!', [
          { text: 'Lihat Resep', onPress: () => router.replace(`/recipe/${recipe.id}`) },
        ]);
      } else {
        router.replace(`/recipe/${recipe.id}`);
      }
    } catch (err: any) {
      const msg = err?.message || 'Tidak dapat mempublikasikan resep.';
      setErrorMsg(msg);
      if (Platform.OS !== 'web') {
        Alert.alert('Gagal', msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Bahan & Langkah</Text>
        <Text style={styles.stepIndicator}>
          <Text style={styles.stepActive}>2</Text> / 2
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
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
        {/* Daftar Bahan */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Daftar Bahan</Text>
          <Text style={styles.countText}>{ingredients.length} Bahan</Text>
        </View>

        <View style={styles.formBox}>
          <TextInput
            style={styles.input}
            placeholder="Nama bahan, misal: Bawang merah"
            placeholderTextColor={Colors.textMuted}
            value={ingName}
            onChangeText={setIngName}
          />
          <View style={styles.ingRow}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Jumlah (5)"
              placeholderTextColor={Colors.textMuted}
              keyboardType="numeric"
              value={ingAmount}
              onChangeText={setIngAmount}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Satuan"
              placeholderTextColor={Colors.textMuted}
              value={ingUnit}
              onChangeText={setIngUnit}
            />
            <TouchableOpacity style={styles.addBtn} onPress={addIngredient}>
              <Ionicons name="add" size={18} color={Colors.white} />
              <Text style={styles.addBtnText}>Tambah</Text>
            </TouchableOpacity>
          </View>
        </View>

        {ingredients.map((item) => (
          <View key={item.id} style={styles.itemCard}>
            <View>
              <Text style={styles.itemTitle}>{item.name}</Text>
              <Text style={styles.itemSub}>
                {item.amount} {item.unit}
              </Text>
            </View>
            <TouchableOpacity onPress={() => removeIngredient(item.id)}>
              <Ionicons name="trash-outline" size={20} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>
        ))}

        {/* Langkah Memasak */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Langkah Memasak</Text>
          <Text style={styles.countText}>{steps.length} Langkah</Text>
        </View>

        {steps.map((st, index) => (
          <View key={st.id} style={styles.stepCard}>
            <View style={styles.stepCardHeader}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepBadgeText}>Langkah {index + 1}</Text>
              </View>
              <View style={styles.stepActions}>
                <TouchableOpacity onPress={() => moveStep(index, -1)}>
                  <Ionicons name="arrow-up" size={18} color={Colors.textMuted} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => moveStep(index, 1)}>
                  <Ionicons name="arrow-down" size={18} color={Colors.textMuted} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => removeStep(st.id)}>
                  <Ionicons name="trash-outline" size={18} color={Colors.textMuted} />
                </TouchableOpacity>
              </View>
            </View>
            <Text style={styles.stepInstruction}>{st.instruction}</Text>
          </View>
        ))}

        <View style={styles.addStepRow}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Tulis instruksi langkah berikutnya..."
            placeholderTextColor={Colors.textMuted}
            value={stepText}
            onChangeText={setStepText}
          />
          <TouchableOpacity style={styles.outlineAddBtn} onPress={addStep}>
            <Text style={styles.outlineAddText}>Tambah</Text>
          </TouchableOpacity>
        </View>

        <CustomButton
          title="✓ Publikasikan Resep"
          onPress={handlePublish}
          loading={submitting}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  stepIndicator: { fontSize: 14, color: Colors.textMuted, fontWeight: '600' },
  stepActive: { color: Colors.primary, fontWeight: '700' },
  scroll: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.text },
  countText: { fontSize: 13, color: Colors.textMuted },
  formBox: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
    backgroundColor: Colors.white,
  },
  ingRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: Colors.white,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    borderRadius: Radius.md,
  },
  addBtnText: { color: Colors.white, fontWeight: '700', fontSize: 13 },
  itemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  itemTitle: { fontSize: 14, fontWeight: '600', color: Colors.text },
  itemSub: { fontSize: 12, color: Colors.textMuted },
  stepCard: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  stepCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  stepBadgeText: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  stepActions: { flexDirection: 'row', gap: Spacing.md },
  stepInstruction: { fontSize: 14, color: Colors.text, lineHeight: 20 },
  addStepRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  outlineAddBtn: {
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 11,
  },
  outlineAddText: { color: Colors.primary, fontWeight: '700', fontSize: 14 },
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
});