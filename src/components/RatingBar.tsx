import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing } from '../constants/theme';

interface RatingBarProps {
  star: number;
  percent: number;
}

export function RatingBar({ star, percent }: RatingBarProps) {
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <View style={styles.row}>
      <Text style={styles.starLabel}>{star}</Text>
      <Ionicons name="star" size={12} color={Colors.star} />
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${clamped}%` }]} />
      </View>
      <Text style={styles.percentText}>{Math.round(clamped)}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  starLabel: {
    width: 12,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
    textAlign: 'right',
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.full,
    backgroundColor: Colors.star,
  },
  percentText: {
    width: 34,
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'right',
  },
});
