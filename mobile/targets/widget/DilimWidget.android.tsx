// Board 66 (story 13, FR-140): the home-screen widget on Android (an app widget drawn with Glance
// through expo-widgets). One 4×2 widget: board 66's row, the calories left and the next meal with
// "Tabağı çek". Android tells the widget nothing of its size, so there is no small variant as on
// iOS (DilimWidget.tsx). Every text and number comes in the props (src/lib/widget.ts); the function
// runs in the widget's own runtime: no hooks, no imports, no top-level names.
// In the pink look (D158, board 181) the tiles are pink-tinted, the day's share is a pink bar under
// the calories left (no ring: see below), a sparkle marks the tile and the meal, and the day's line
// sits under the budget.
import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxHeight, fillMaxSize, fillMaxWidth, height, openURL, paddingAll, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimWidget = (p: WidgetProps) => {
  'widget';
  // tokens.ts: canvas/onAccent, card, line, accent, accentInk, textMuted, text; board 181's pink set.
  const pink = p.accent === 'pink';
  const card = pink ? '#FDF2F8' : '#FFFFFF';
  const line = pink ? '#FBCFE8' : '#E6E8E4';
  const accent = pink ? '#F472B6' : '#A3E635';
  const accentInk = pink ? '#BE185D' : '#4D7C0F';
  const onAccent = '#111412';
  const muted = '#6B716D';
  const ink = '#111412';

  // Signed out or without a plan: the name, and a tap opens the app.
  if (p.left === '') {
    return (
      <Box contentAlignment="center" modifiers={[fillMaxSize(), background(card), cornerRadius(28), openURL(p.todayUrl)]}>
        <Text color={accentInk} style={{ fontSize: 17, fontWeight: '700' }}>
          {p.name}
        </Text>
      </Box>
    );
  }
  // Board 66's cards: radius 28 and a 1 dp line, drawn as the line's box around the card's.
  return (
    <Row modifiers={[fillMaxSize()]}>
      <Box modifiers={[width(150), fillMaxHeight(), background(line), cornerRadius(28), paddingAll(1), openURL(p.todayUrl)]}>
        {pink ? (
          // Glance draws a determinate circular indicator at a small fixed size whatever its size
          // modifier says (seen on the emulator), so the pink tile shows the day's share as a bar
          // under the number instead of board 181's ring; the sparkle sits in the corner. A Box
          // draws its children one over the other.
          <Box contentAlignment="center" modifiers={[fillMaxSize(), background(card), cornerRadius(27)]}>
            <Column horizontalAlignment="center">
              <Text color={accentInk} style={{ fontSize: 36, fontWeight: '700' }} maxLines={1}>
                {p.left}
              </Text>
              <Spacer modifiers={[height(4)]} />
              <Text color={muted} style={{ fontSize: 12, fontWeight: '500' }}>
                {p.leftLabel}
              </Text>
              <Spacer modifiers={[height(10)]} />
              {/* As DilimBoth.android.tsx: Glance ignores fractional widths, so the bar is a fixed 96 wide. */}
              <Box modifiers={[width(96), height(6), background(line), cornerRadius(3)]}>
                <Box modifiers={[width(Math.max(6, Math.round(96 * p.share))), height(6), background(accent), cornerRadius(3)]} />
              </Box>
            </Column>
            <Box contentAlignment="topEnd" modifiers={[fillMaxSize(), paddingAll(14)]}>
              <Text color={accentInk} style={{ fontSize: 14, fontWeight: '700' }}>
                ✦
              </Text>
            </Box>
          </Box>
        ) : (
          <Column horizontalAlignment="center" verticalArrangement="center" modifiers={[fillMaxSize(), background(card), cornerRadius(27)]}>
            <Text color={accentInk} style={{ fontSize: 40, fontWeight: '700' }}>
              {p.left}
            </Text>
            <Spacer modifiers={[height(4)]} />
            <Text color={muted} style={{ fontSize: 12, fontWeight: '500' }}>
              {p.leftLabel}
            </Text>
          </Column>
        )}
      </Box>
      <Spacer modifiers={[width(12)]} />
      <Box modifiers={[fillMaxWidth(), fillMaxHeight(), background(line), cornerRadius(28), paddingAll(1), openURL(p.todayUrl)]}>
        {/* Glance has no space-between: the texts at the top, the shortcut in a full-size box
            aligned to the bottom over them. */}
        <Box modifiers={[fillMaxSize(), background(card), cornerRadius(27), paddingAll(15)]}>
          <Column>
            <Row>
              <Text color={ink} style={{ fontSize: 13, fontWeight: '600' }} maxLines={1}>
                {p.meal}
              </Text>
              {/* No `false` among a widget's children: an empty list instead. */}
              {pink && p.meal !== ''
                ? [
                    <Spacer key="gap" modifiers={[width(6)]} />,
                    <Text key="mark" color={accentInk} style={{ fontSize: 12, fontWeight: '700' }}>
                      ✦
                    </Text>,
                  ]
                : []}
            </Row>
            <Spacer modifiers={[height(8)]} />
            <Text color={muted} style={{ fontSize: 12 }} maxLines={1}>
              {p.budget}
            </Text>
            {p.line !== ''
              ? [
                  <Spacer key="gap" modifiers={[height(6)]} />,
                  <Text key="line" color={accentInk} style={{ fontSize: 12, fontWeight: '500' }} maxLines={1}>
                    {p.line}
                  </Text>,
                ]
              : []}
          </Column>
          <Box contentAlignment="bottomCenter" modifiers={[fillMaxSize()]}>
            <Box contentAlignment="center" modifiers={[fillMaxWidth(), height(40), background(accent), cornerRadius(12), openURL(p.cameraUrl)]}>
              <Text color={onAccent} style={{ fontSize: 13, fontWeight: '600' }}>
                {p.snap}
              </Text>
            </Box>
          </Box>
        </Box>
      </Box>
    </Row>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimWidget', DilimWidget, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
