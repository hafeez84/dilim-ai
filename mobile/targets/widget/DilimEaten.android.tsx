// Board 66 "Kilit ekranı" (D128): Android has no lock-screen widgets, so the calories eaten are a
// small home-screen widget (about 2×1 cells) in the home-screen widget's colours (DilimWidget.android.tsx).
// Every text comes in the props (src/lib/widget.ts); the function runs in the widget's own runtime:
// no hooks, no imports, no top-level names. iOS: DilimEaten.tsx.
import { Box, Column, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, height, openURL } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimEaten = (p: WidgetProps) => {
  'widget';
  // Board 181's pink set in the pink look (D158), as the home-screen widget's.
  const pink = p.accent === 'pink';
  const card = pink ? '#FDF2F8' : '#FFFFFF';
  const accentInk = pink ? '#BE185D' : '#4D7C0F';
  const muted = '#6B716D';
  if (p.left === '') {
    return (
      <Box contentAlignment="center" modifiers={[fillMaxSize(), background(card), cornerRadius(28), openURL(p.todayUrl)]}>
        <Text color={accentInk} style={{ fontSize: 15, fontWeight: '700' }}>
          {p.name}
        </Text>
      </Box>
    );
  }
  return (
    <Box contentAlignment="center" modifiers={[fillMaxSize(), background(card), cornerRadius(28), openURL(p.todayUrl)]}>
      <Column horizontalAlignment="center">
        <Text color={accentInk} style={{ fontSize: 28, fontWeight: '700' }}>
          {p.eaten}
        </Text>
        <Spacer modifiers={[height(2)]} />
        <Text color={muted} style={{ fontSize: 12, fontWeight: '500' }}>
          {p.eatenShort}
        </Text>
      </Column>
    </Box>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimEaten', DilimEaten, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
