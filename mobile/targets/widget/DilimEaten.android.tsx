// Board 185 (D162; first board 66, D128): a small home-screen widget (about 2×1 cells), the ring of
// the day's share with the slice in it and the calories eaten. The ring is the vector drawable
// `widget_ring_<accent>_<step>` (targets/widget/rings/, see DilimWidget.android.tsx). Every text and
// the step come in the props (src/lib/widget.ts); the function runs in the widget's own runtime:
// no hooks, no imports, no top-level names. iOS: DilimEaten.tsx (the lock screen).
import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, openURL, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimEaten = (p: WidgetProps) => {
  'widget';
  const ink = '#111412';
  const muted = '#6B716D';
  // Signed out or without a plan: the slice and the name; a tap opens the app.
  const empty = p.left === '';
  return (
    <Row verticalAlignment="center" modifiers={[fillMaxSize(), background('#FFFFFF'), cornerRadius(24), paddingAll(14), openURL(p.todayUrl)]}>
      <Box contentAlignment="center" modifiers={[size(52, 52)]}>
        {empty
          ? [<Image key="mark" source={{ uri: 'widget_mark' }} contentScale="fit" modifiers={[size(40, 40)]} />]
          : [
              <Image key="ring" source={{ uri: `widget_ring_${p.accent}_${p.ring}` }} contentScale="fit" modifiers={[size(52, 52)]} />,
              <Image key="mark" source={{ uri: 'widget_mark' }} contentScale="fit" modifiers={[size(22, 22)]} />,
            ]}
      </Box>
      <Spacer modifiers={[width(10)]} />
      <Column>
        <Text color={ink} style={{ fontSize: empty ? 14 : 20, fontWeight: '700' }} maxLines={1}>
          {empty ? p.name : p.eaten}
        </Text>
        <Text color={muted} style={{ fontSize: 11, fontWeight: '600' }} maxLines={1}>
          {empty ? p.signIn : p.eatenShort}
        </Text>
      </Column>
    </Row>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimEaten', DilimEaten, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
