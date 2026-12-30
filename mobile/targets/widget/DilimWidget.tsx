// Board 66 (story 13, FR-140): the home-screen widget on iOS (WidgetKit through expo-widgets).
// The small widget is board 66's left tile (the calories left), the medium one its whole row (the
// left tile and the next meal with "Tabağı çek"). Every text and number comes in the props, written
// by src/lib/widget.ts from Today (widgetData.ts); nothing is computed or translated here.
// The function below runs in the widget's own runtime: no hooks, no imports, no top-level names
// (expo-widgets' rules), so board 66's colours are repeated inside it. Android: DilimWidget.android.tsx.
// In the pink look (D158, board 181) the tiles are pink-tinted, the calories left sit in a ring of
// the day's share, a sparkle marks the tile and the meal, and the day's line sits under the budget.
import { Gauge, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  lineLimit,
  minimumScaleFactor,
  padding,
  scaleEffect,
  shapes,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimWidget = (p: WidgetProps, env: WidgetEnvironment) => {
  'widget';
  // tokens.ts: canvas, card, line, accent, accentInk, onAccent, textMuted, text; board 181's pink set.
  const pink = p.accent === 'pink';
  const canvas = pink ? '#FCE7F3' : '#F6F7F5';
  const card = pink ? '#FDF2F8' : '#FFFFFF';
  const line = pink ? '#FBCFE8' : '#E6E8E4';
  const accent = pink ? '#F472B6' : '#A3E635';
  const accentInk = pink ? '#BE185D' : '#4D7C0F';
  const onAccent = '#111412';
  const muted = '#6B716D';
  const ink = '#111412';
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity });
  // Board 66's card: radius 28 with a 1-point line, drawn as the line's shape behind the card's.
  const tile = (content: React.JSX.Element, inner: ReturnType<typeof frame>[]) => (
    <VStack modifiers={[padding({ all: 1 }), background(line, shapes.roundedRectangle({ cornerRadius: 28 }))]}>
      <VStack modifiers={[...inner, background(card, shapes.roundedRectangle({ cornerRadius: 27 }))]}>{content}</VStack>
    </VStack>
  );
  const sparkle = (size: number) => <Image systemName="sparkle" size={size} color={accentInk} />;
  const number = (
    <VStack spacing={4}>
      <Text modifiers={[font({ size: pink ? 32 : 40, weight: 'bold' }), foregroundStyle(accentInk), lineLimit(1), minimumScaleFactor(0.6)]}>{p.left}</Text>
      <Text modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle(muted)]}>{p.leftLabel}</Text>
    </VStack>
  );
  // The lock-screen gauge (about 58 points) scaled near board 181's 112-point ring.
  const left = pink ? (
    <ZStack modifiers={[fill]}>
      <Gauge value={p.share} modifiers={[gaugeStyle('circularCapacity'), tint(accent), scaleEffect(1.8)]} />
      <VStack modifiers={[frame({ width: 92 })]}>{number}</VStack>
      <VStack modifiers={[padding({ top: 6, trailing: 6 }), frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topTrailing' })]}>{sparkle(14)}</VStack>
    </ZStack>
  ) : (
    number
  );

  // Signed out or without a plan: the name, and a tap opens the app.
  if (p.left === '') {
    return (
      <VStack modifiers={[fill, containerBackground(card, 'widget'), widgetURL(p.todayUrl)]}>
        <Text modifiers={[font({ size: 17, weight: 'bold' }), foregroundStyle(accentInk)]}>{p.name}</Text>
      </VStack>
    );
  }
  // The small widget is the left tile itself; the system gives it its shape.
  if (env.widgetFamily !== 'systemMedium') {
    return <VStack modifiers={[fill, containerBackground(card, 'widget'), widgetURL(p.todayUrl)]}>{left}</VStack>;
  }
  const next = (
    <VStack alignment="leading">
      {p.meal !== '' ? (
        <HStack spacing={6}>
          <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.7)]}>{p.meal}</Text>
          {/* No `false` among a widget's children: an empty list instead. */}
          {pink ? [sparkle(12)] : []}
        </HStack>
      ) : (
        <Spacer />
      )}
      <Spacer />
      {p.budget !== '' ? <Text modifiers={[font({ size: 12 }), foregroundStyle(muted)]}>{p.budget}</Text> : <Spacer />}
      {p.line !== ''
        ? [
            <Spacer key="gap" />,
            <Text key="line" modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle(accentInk), lineLimit(1), minimumScaleFactor(0.7)]}>
              {p.line}
            </Text>,
          ]
        : []}
      <Spacer />
      <Link destination={p.cameraUrl}>
        <Text
          modifiers={[
            font({ size: 13, weight: 'semibold' }),
            foregroundStyle(onAccent),
            frame({ maxWidth: Infinity }),
            frame({ height: 40 }),
            background(accent, shapes.roundedRectangle({ cornerRadius: 12 })),
          ]}
        >
          {p.snap}
        </Text>
      </Link>
    </VStack>
  );
  return (
    <HStack spacing={12} modifiers={[fill, containerBackground(canvas, 'widget'), widgetURL(p.todayUrl)]}>
      {/* The pink tile keeps its ring and gives the next meal's tile room for its sparkle. */}
      {tile(left, [frame({ width: pink ? 128 : 148 }), frame({ maxHeight: Infinity })])}
      {tile(next, [padding({ all: 16 }), fill])}
    </HStack>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimWidget', DilimWidget, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
