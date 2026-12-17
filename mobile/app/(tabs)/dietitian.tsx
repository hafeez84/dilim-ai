import { View } from 'react-native';

import { colors } from '@/theme/tokens';

// Board 25 (the dietitian chat) comes with story 3 (T074); until then the tab is the empty canvas.
export default function DietitianTab() {
  return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
}
