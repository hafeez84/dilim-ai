// Board 185 (D162; first board 66 "Kilit ekranı", D128): Android has no lock-screen widgets, so
// this is a small home-screen widget (about 3×1 cells): the ring of the day's share with the slice
// in it, the calories left and the next meal. The ring is the vector drawable
// `widget_ring_<accent>_<step>` (targets/widget/rings/, see DilimWidget.android.tsx). Every text
// and the step come in the props (src/lib/widget.ts); the function runs in the widget's own
// runtime: no hooks, no imports, no top-level names. iOS: DilimBoth.tsx.
import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, openURL, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimBoth = (p: WidgetProps) => {
  'widget';
  const pink = p.accent === 'pink';
  const accentInk = pink ? '#BE185D' : '#4D7C0F';
  const ink = '#111412';
  const muted = '#6B716D';
  const ring = (
    <Box contentAlignment="center" modifiers={[size(52, 52)]}>
      <Image source={{ uri: p.left === '' ? 'widget_mark' : `widget_ring_${p.accent}_${p.ring}` }} contentScale="fit" modifiers={[size(p.left === '' ? 40 : 52, p.left === '' ? 40 : 52)]} />
      {p.left === '' ? [] : [<Image key="mark" source={{ uri: 'widget_mark' }} contentScale="fit" modifiers={[size(22, 22)]} />]}
    </Box>
  );
  return (
    <Row verticalAlignment="center" modifiers={[fillMaxSize(), background('#FFFFFF'), cornerRadius(24), paddingAll(14), openURL(p.todayUrl)]}>
      {ring}
      <Spacer modifiers={[width(12)]} />
      {/* Signed out or without a plan: the name and the line; a tap opens the app. */}
      <Column>
        <Row verticalAlignment="center">
          <Text color={ink} style={{ fontSize: 14, fontWeight: '700' }} maxLines={1}>
            {p.left === '' ? p.name : p.leftLine}
          </Text>
          {/* No `false` among a widget's children: an empty list instead. */}
          {pink && p.left !== ''
            ? [
                <Spacer key="gap" modifiers={[width(4)]} />,
                <Text key="mark" color={accentInk} style={{ fontSize: 11, fontWeight: '700' }}>
                  ✦
                </Text>,
              ]
            : []}
        </Row>
        <Text color={muted} style={{ fontSize: 12 }} maxLines={1}>
          {p.left === '' ? p.emptyLine : p.meal !== '' ? `${p.meal} · ${p.budget}` : p.eatenLine}
        </Text>
      </Column>
    </Row>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimBoth', DilimBoth, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
