import { View } from 'react-native';

import { colors } from '@/theme/tokens';

// Board 32 (the weekly menu) comes with story 4 (T088); until then the tab is the empty canvas.
export default function MenuTab() {
  return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
}
