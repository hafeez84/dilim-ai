// Board 185 (D162, story 13, FR-140): the home-screen widget on Android (an app widget drawn with
// Glance through expo-widgets), 4×2: the calories left inside a ring of the day's share, the three
// macros as thin bars and the next meal with a round camera button. Android tells the widget nothing
// of its size, so the smaller ones are their own widgets (DilimBoth, DilimLeft, DilimEaten).
// Glance draws its circular indicator at a fixed small size (f109), so the ring is an image: the
// vector drawable `widget_ring_<accent>_<step>` (targets/widget/rings/, copied by withRings.ts),
// with `p.ring` the step. Every text and number comes in the props (src/lib/widget.ts); the function
// runs in the widget's own runtime: no hooks, no imports, no top-level names. iOS: DilimWidget.tsx.
import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxHeight, fillMaxSize, fillMaxWidth, height, openURL, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimWidget = (p: WidgetProps) => {
  'widget';
  // tokens.ts: accent, accentInk, text, textMuted; board 185's pink set (D148).
  const pink = p.accent === 'pink';
  const accent = pink ? '#F472B6' : '#A3E635';
  const accentInk = pink ? '#BE185D' : '#4D7C0F';
  const macroColours = ['#3B82F6', '#F59E0B', pink ? '#8B5CF6' : '#EC4899'];
  const surface = '#FFFFFF';
  const barTrack = '#EEF0EC';
  const ink = '#111412';
  const muted = '#6B716D';

  // Signed out or without a plan: the mark, the name, a line and "Giriş yap"; a tap opens the app.
  if (p.left === '') {
    return (
      <Row verticalAlignment="center" modifiers={[fillMaxSize(), background(surface), cornerRadius(24), paddingAll(16), openURL(p.todayUrl)]}>
        <Image source={{ uri: 'widget_mark' }} contentScale="fit" modifiers={[size(64, 64)]} />
        <Spacer modifiers={[width(16)]} />
        <Column>
          <Text color={ink} style={{ fontSize: 17, fontWeight: '700' }}>
            {p.name}
          </Text>
          <Spacer modifiers={[height(4)]} />
          <Text color={muted} style={{ fontSize: 13 }}>
            {p.emptyLine}
          </Text>
          <Spacer modifiers={[height(10)]} />
          {p.signIn !== ''
            ? [
                <Box key="in" contentAlignment="center" modifiers={[height(32), background(accent), cornerRadius(16), paddingAll(0)]}>
                  <Text color={ink} style={{ fontSize: 12, fontWeight: '600' }}>
                    {`   ${p.signIn}   `}
                  </Text>
                </Box>,
              ]
            : []}
        </Column>
      </Row>
    );
  }

  // Glance ignores fractional widths, so a bar's filled part is a whole number of dp of its 160.
  const BAR = 160;
  return (
    <Row verticalAlignment="center" modifiers={[fillMaxSize(), background(surface), cornerRadius(24), paddingAll(16), openURL(p.todayUrl)]}>
      {/* A Box draws its children one over the other: the ring, then the number in its middle. */}
      <Box contentAlignment="center" modifiers={[size(128, 128)]}>
        <Image source={{ uri: `widget_ring_${p.accent}_${p.ring}` }} contentScale="fit" modifiers={[size(128, 128)]} />
        <Column horizontalAlignment="center">
          <Text color={accentInk} style={{ fontSize: 28, fontWeight: '700' }} maxLines={1}>
            {p.left}
          </Text>
          <Text color={muted} style={{ fontSize: 11, fontWeight: '600' }} maxLines={1}>
            {p.leftLabel}
          </Text>
        </Column>
      </Box>
      <Spacer modifiers={[width(16)]} />
      <Column modifiers={[fillMaxWidth(), fillMaxHeight()]}>
        {p.macros.map((m, i) => (
          <Column key={m.name}>
            {/* Glance has no space-between: the amount in a full-width box aligned to the end. */}
            <Box modifiers={[width(BAR)]}>
              <Text color={muted} style={{ fontSize: 11, fontWeight: '600' }}>
                {m.name}
              </Text>
              <Box contentAlignment="topEnd" modifiers={[width(BAR)]}>
                <Text color={ink} style={{ fontSize: 11, fontWeight: '600' }}>
                  {m.amount}
                </Text>
              </Box>
            </Box>
            <Spacer modifiers={[height(3)]} />
            <Box modifiers={[width(BAR), height(5), background(barTrack), cornerRadius(3)]}>
              {m.share > 0
                ? [<Box key="fill" modifiers={[width(Math.max(5, Math.round(BAR * m.share))), height(5), background(macroColours[i] ?? accent), cornerRadius(3)]} />]
                : []}
            </Box>
            <Spacer modifiers={[height(7)]} />
          </Column>
        ))}
        <Box contentAlignment="bottomStart" modifiers={[width(BAR), fillMaxHeight()]}>
          <Column>
            <Row verticalAlignment="center">
              {/* The next meal; after the last planned meal, what was eaten today. */}
              <Text color={ink} style={{ fontSize: 13, fontWeight: '700' }} maxLines={1}>
                {p.meal !== '' ? p.meal : p.eatenLine}
              </Text>
              {/* No `false` among a widget's children: an empty list instead. */}
              {pink
                ? [
                    <Spacer key="gap" modifiers={[width(4)]} />,
                    <Text key="mark" color={accentInk} style={{ fontSize: 11, fontWeight: '700' }}>
                      ✦
                    </Text>,
                  ]
                : []}
            </Row>
            <Text color={muted} style={{ fontSize: 11 }} maxLines={1}>
              {p.budget}
            </Text>
          </Column>
          <Box contentAlignment="bottomEnd" modifiers={[width(BAR), fillMaxHeight()]}>
            <Box contentAlignment="center" modifiers={[size(34, 34), background(accent), cornerRadius(17), openURL(p.cameraUrl)]}>
              <Image source={{ uri: 'widget_camera' }} contentScale="fit" modifiers={[size(16, 16)]} />
            </Box>
          </Box>
        </Box>
      </Column>
    </Row>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimWidget', DilimWidget, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
