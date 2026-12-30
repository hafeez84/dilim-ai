// Board 66 "Kilit ekranı" (D128): Android has no lock-screen widgets, so the calories eaten and left
// with the day's bar are a small home-screen widget (about 3×1 cells) in the home-screen widget's
// colours (DilimWidget.android.tsx). Every text and the share come in the props (src/lib/widget.ts);
// the function runs in the widget's own runtime: no hooks, no imports, no top-level names.
// iOS: DilimBoth.tsx.
import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, height, width, openURL, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimBoth = (p: WidgetProps) => {
  'widget';
  // Board 181's pink set in the pink look (D158), as the home-screen widget's.
  const pink = p.accent === 'pink';
  const card = pink ? '#FDF2F8' : '#FFFFFF';
  const line = pink ? '#FBCFE8' : '#E6E8E4';
  const accent = pink ? '#F472B6' : '#A3E635';
  const accentInk = pink ? '#BE185D' : '#4D7C0F';
  const muted = '#6B716D';
  const ink = '#111412';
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
    <Box contentAlignment="center" modifiers={[fillMaxSize(), background(card), cornerRadius(28), paddingAll(14), openURL(p.todayUrl)]}>
      <Column>
        <Row>
          <Text color={ink} style={{ fontSize: 13, fontWeight: '600' }} maxLines={1}>
            {p.eatenLine}
          </Text>
          {/* The pink look's sparkle (board 181). No `false` among a widget's children: an empty list instead. */}
          {pink
            ? [
                <Spacer key="gap" modifiers={[width(5)]} />,
                <Text key="mark" color={accentInk} style={{ fontSize: 11, fontWeight: '700' }}>
                  ✦
                </Text>,
              ]
            : []}
        </Row>
        <Spacer modifiers={[height(6)]} />
        {/* Glance here ignores fillMaxWidth(fraction) and weight (the fill never showed), so the bar is a fixed 150 wide:
            the widget is at least 180 wide, 14 padding each side. */}
        <Box modifiers={[width(150), height(4), background(line), cornerRadius(2)]}>
          <Box modifiers={[width(Math.max(6, Math.round(150 * p.share))), height(4), background(accent), cornerRadius(2)]} />
        </Box>
        <Spacer modifiers={[height(6)]} />
        <Text color={muted} style={{ fontSize: 12, fontWeight: '500' }} maxLines={1}>
          {p.leftLine}
        </Text>
      </Column>
    </Box>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimBoth', DilimBoth, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
