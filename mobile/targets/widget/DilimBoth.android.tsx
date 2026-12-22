// Board 66 "Kilit ekranı" (D128): Android has no lock-screen widgets, so the calories eaten and left
// with the day's bar are a small home-screen widget (about 3×1 cells) in the home-screen widget's
// colours (DilimWidget.android.tsx). Every text and the share come in the props (src/lib/widget.ts);
// the function runs in the widget's own runtime: no hooks, no imports, no top-level names.
// iOS: DilimBoth.tsx.
import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, paddingAll, weight } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimBoth = (p: WidgetProps) => {
  'widget';
  const card = '#181D1B';
  const line = '#2A302D';
  const accent = '#A3E635';
  const muted = '#9CA3A0';
  const ink = '#F4F5F4';
  if (p.left === '') {
    return (
      <Box contentAlignment="center" modifiers={[fillMaxSize(), background(card), cornerRadius(28), openURL(p.todayUrl)]}>
        <Text color={accent} style={{ fontSize: 15, fontWeight: '700' }}>
          {p.name}
        </Text>
      </Box>
    );
  }
  // Glance has no fractional width: the bar is two boxes weighted by the share (never 0).
  const done = Math.max(0.01, p.share);
  const rest = Math.max(0.01, 1 - p.share);
  return (
    <Box contentAlignment="center" modifiers={[fillMaxSize(), background(card), cornerRadius(28), paddingAll(14), openURL(p.todayUrl)]}>
      <Column>
        <Text color={ink} style={{ fontSize: 13, fontWeight: '600' }} maxLines={1}>
          {p.eatenLine}
        </Text>
        <Spacer modifiers={[height(6)]} />
        <Row modifiers={[fillMaxWidth(), height(4), background(line), cornerRadius(2)]}>
          <Box modifiers={[weight(done), height(4), background(accent), cornerRadius(2)]} />
          <Box modifiers={[weight(rest), height(4)]} />
        </Row>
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
