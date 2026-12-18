import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing } from '../../constants/theme';
import { DifficultyLevel, RecipeCategory } from '../../types/database';
import { CategoryChip } from '../../components/CategoryChip';
import { CustomButton } from '../../components/CustomButton';

const CATEGORIES: RecipeCategory[] = ['Masakan Harian', 'Sarapan', 'Kuah & Soto', 'Camilan'];
const LEVELS: DifficultyLevel[] = ['Mudah', 'Sedang', 'Sulit'];

export default function CreateRecipeStep1() {
  const router = useRouter();
  const [imageUri, setImageUri] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<RecipeCategory>('Masakan Harian');
  const [prepTime, setPrepTime] = useState('10');
  const [cookTime, setCookTime] = useState('15');
  const [servings, setServings] = useState('2');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Mudah');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]) {
      setImageUri(res.assets[0].uri);
    }
  };

  const handleNext = () => {
    setErrorMsg(null);
    if (!title.trim()) {
      const msg = 'Masukkan nama resep terlebih dahulu.';
      setErrorMsg(msg);
      if (Platform.OS !== 'web') {
        Alert.alert('Perhatian', msg);
      }
      return;
    }

    router.push({
      pathname: '/recipe/create-steps',
      params: {
        imageUri,
        title: title.trim(),
        description: description.trim(),
        category,
        prepTime: prepTime || '0',
        cookTime: cookTime || '0',
        servings: servings || '1',
        difficulty,
      },
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Buat Resep Baru</Text>
        <Text style={styles.stepIndicator}>
          <Text style={styles.stepActive}>1</Text> / 2
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {errorMsg && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={18} color={Colors.danger} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        )}
        <Text style={styles.label}>Foto Hasil Masakan</Text>
        <TouchableOpacity style={styles.uploadBox} onPress={pickImage} activeOpacity={0.8}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.previewImage} />
          ) : (
            <View style={styles.uploadPlaceholder}>
              <View style={styles.cameraCircle}>
                <Ionicons name="camera-outline" size={24} color={Colors.primary} />
              </View>
              <Text style={styles.uploadTitle}>Unggah Foto Masakan</Text>
              <Text style={styles.uploadSub}>Format JPG atau PNG, rasio 4:3 disarankan</Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={styles.field}>
          <Text style={styles.label}>Nama Resep</Text>
          <TextInput
            style={styles.input}
            placeholder="Misal: Nasi Goreng Kampung Spesial"
            placeholderTextColor={Colors.textMuted}
            value={title}
            onChangeText={setTitle}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Deskripsi Singkat</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Ceritakan cita rasa atau tips rahasia dari resep ini..."
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={3}
            value={description}
            onChangeText={setDescription}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Kategori Makanan</Text>
          <View style={styles.wrapRow}>
            {CATEGORIES.map((cat) => (
              <CategoryChip
                key={cat}
                label={cat}
                active={category === cat}
                onPress={() => setCategory(cat)}
              />
            ))}
          </View>
        </View>

        <View style={styles.metricsRow}>
          <View style={styles.metricField}>
            <Text style={styles.label}>Persiapan (mnt)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={prepTime}
              onChangeText={setPrepTime}
            />
          </View>
          <View style={styles.metricField}>
            <Text style={styles.label}>Memasak (mnt)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={cookTime}
              onChangeText={setCookTime}
            />
          </View>
          <View style={styles.metricField}>
            <Text style={styles.label}>Jumlah Porsi</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={servings}
              onChangeText={setServings}
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Tingkat Kesulitan</Text>
          <View style={styles.levelRow}>
            {LEVELS.map((lvl) => {
              const active = difficulty === lvl;
              return (
                <TouchableOpacity
                  key={lvl}
                  style={[styles.levelBtn, active && styles.levelBtnActive]}
                  onPress={() => setDifficulty(lvl)}
                >
                  <Text style={[styles.levelText, active && styles.levelTextActive]}>
                    {lvl}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <CustomButton title="Lanjut: Atur Bahan & Langkah →" onPress={handleNext} />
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
  scroll: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl },
  uploadBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primaryLight,
    overflow: 'hidden',
    minHeight: 165,
    justifyContent: 'center',
  },
  uploadPlaceholder: { alignItems: 'center', padding: Spacing.xl, gap: 6 },
  cameraCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  uploadTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  uploadSub: { fontSize: 12, color: Colors.textMuted },
  previewImage: { width: '100%', height: 200 },
  field: { gap: 8 },
  label: { fontSize: 13, fontWeight: '700', color: Colors.text },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: Colors.white,
  },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  metricsRow: { flexDirection: 'row', gap: Spacing.sm },
  metricField: { flex: 1, gap: 6 },
  levelRow: { flexDirection: 'row', gap: Spacing.sm },
  levelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    backgroundColor: Colors.white,
  },
  levelBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  levelText: { fontSize: 14, fontWeight: '600', color: Colors.text },
  levelTextActive: { color: Colors.white },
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
});