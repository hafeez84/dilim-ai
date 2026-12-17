import { View } from 'react-native';

import { colors } from '@/theme/tokens';

// Board 34 (progress) comes with story 5 (T098); until then the tab is the empty canvas.
export default function ProgressTab() {
  return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
}
