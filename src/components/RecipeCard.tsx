import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing } from '../constants/theme';
import { Recipe } from '../types/database';

interface Props {
  recipe: Recipe;
  onPress: () => void;
}

export function RecipeCard({ recipe, onPress }: Props) {
  const totalTime = recipe.prep_time + recipe.cook_time;
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <Image
        source={{ uri: recipe.image_url || 'https://placehold.co/200x200/e8f3ec/0a4a22?text=Resep' }}
        style={styles.image}
      />
      <View style={styles.info}>
        <View style={styles.metaRow}>
          <Text style={styles.difficulty}>{recipe.difficulty}</Text>
          <Text style={styles.dot}>•</Text>
          <Text style={styles.meta}>{totalTime} mnt</Text>
          <Text style={styles.dot}>•</Text>
          <Ionicons name="star" size={13} color={Colors.star} />
          <Text style={styles.rating}>{recipe.rating_avg.toFixed(1)}</Text>
        </View>
        <Text style={styles.title} numberOfLines={1}>{recipe.title}</Text>
        <Text style={styles.author} numberOfLines={1}>
          Oleh {recipe.author?.full_name || 'Koki SajianKita'} • {recipe.likes_count} suka
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.sm,
    gap: Spacing.md,
    alignItems: 'center',
  },
  image: { width: 78, height: 78, borderRadius: Radius.sm, backgroundColor: Colors.surface },
  info: { flex: 1, gap: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  difficulty: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  dot: { fontSize: 12, color: Colors.textMuted },
  meta: { fontSize: 12, color: Colors.textMuted },
  rating: { fontSize: 12, fontWeight: '700', color: Colors.text },
  title: { fontSize: 16, fontWeight: '700', color: Colors.text },
  author: { fontSize: 12, color: Colors.textMuted },
});