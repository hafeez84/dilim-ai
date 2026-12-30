// Board 185 (D162, story 13, FR-140): the home-screen widget on iOS (WidgetKit through
// expo-widgets). Small: the calories left inside a ring of the day's share. Medium: the ring, the
// three macros as thin bars and the next meal with a round camera button. Every text and number
// comes in the props, written by src/lib/widget.ts from Today (widgetData.ts); nothing is computed
// or translated here (a bar's width is the share given times its length).
// The function below runs in the widget's own runtime: no hooks, no imports, no top-level names
// (expo-widgets' rules), so board 185's colours are repeated inside it. Android: DilimWidget.android.tsx.
// The pink look (D158): pink ring and number, violet fat, a sparkle in the corner and by the meal.
// In the tinted and clear home screens the system draws everything white; the ring's track and the
// bars' tracks are see-through, so they stay lighter than what is filled.
import { Capsule, Chart, Circle, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  offset,
  padding,
  shapes,
  widgetAccentedRenderingMode,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimWidget = (p: WidgetProps, env: WidgetEnvironment) => {
  'widget';
  // tokens.ts: accent, accentInk, onAccent, textMuted, text, line; board 185's pink set (D148).
  const pink = p.accent === 'pink';
  const accent = pink ? '#F472B6' : '#A3E635';
  const accentInk = pink ? '#BE185D' : '#4D7C0F';
  const track = pink ? '#F472B640' : '#A3E63540'; // the accent at 25 %
  const macroColours = ['#3B82F6', '#F59E0B', pink ? '#8B5CF6' : '#EC4899'];
  const ink = '#111412';
  const muted = '#6B716D';
  const surface = { type: 'linearGradient' as const, colors: ['#FFFFFF', '#F6F7F5'], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } };
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity });
  const sparkle = (size: number) => <Image systemName="sparkle" size={size} color={accentInk} />;

  // Signed out or without a plan: the name, a line and "Giriş yap"; a tap opens the app.
  if (p.left === '') {
    const signIn =
      p.signIn !== ''
        ? [
            <Text key="in" modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(ink), padding({ horizontal: 14, vertical: 8 }), background(accent, shapes.capsule())]}>
              {p.signIn}
            </Text>,
          ]
        : [];
    return (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), padding({ all: 4 }), containerBackground(surface, 'widget'), widgetURL(p.todayUrl)]}
      >
        <Text modifiers={[font({ size: 17, weight: 'bold' }), foregroundStyle(ink)]}>{p.name}</Text>
        {p.emptyLine !== '' ? [<Text key="line" modifiers={[font({ size: 13 }), foregroundStyle(muted)]}>{p.emptyLine}</Text>] : []}
        <Spacer />
        {signIn}
      </VStack>
    );
  }

  // The ring: a donut of two sectors from 12 o'clock (Swift Charts), with the calories left inside.
  // Nothing eaten: the track and a dot where the day starts (board 185's morning).
  const ring = (size: number, number: number) => (
    <ZStack modifiers={[frame({ width: size, height: size })]}>
      <Chart
        type="pie"
        showGrid={false}
        animate={false}
        data={[
          ...(p.share > 0 ? [{ x: 'eaten', y: p.share, color: accent }] : []),
          ...(p.share < 1 ? [{ x: 'left', y: 1 - p.share, color: track }] : []),
        ]}
        pieStyle={{ innerRadius: 1 - 24 / size, angularInset: 0, cornerRadius: 6, opacity: 1 }}
        modifiers={[frame({ width: size, height: size })]}
      />
      {p.share === 0 ? [<Circle key="dot" modifiers={[foregroundStyle(accent), frame({ width: 12, height: 12 }), offset({ y: 6 - size / 2 })]} />] : []}
      <VStack spacing={1} modifiers={[frame({ width: size - 34 })]}>
        <Text modifiers={[font({ size: number, weight: 'bold' }), foregroundStyle(accentInk), monospacedDigit(), lineLimit(1), minimumScaleFactor(0.6)]}>{p.left}</Text>
        <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(muted), lineLimit(1), minimumScaleFactor(0.8)]}>{p.leftLabel}</Text>
      </VStack>
    </ZStack>
  );

  if (env.widgetFamily !== 'systemMedium') {
    return (
      // The pink look's sparkle in the top corner, over the full-size layer that centres the ring.
      <ZStack alignment="topTrailing" modifiers={[fill, containerBackground(surface, 'widget'), widgetURL(p.todayUrl)]}>
        <VStack modifiers={[fill]}>{ring(126, 32)}</VStack>
        {pink ? [sparkle(12)] : []}
      </ZStack>
    );
  }

  // A thin bar of a macro's share: its track and, over it, the filled part.
  const BAR = 160;
  const macros = p.macros.map((m, i) => (
    <VStack key={m.name} alignment="leading" spacing={4}>
      <HStack>
        <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(muted)]}>{m.name}</Text>
        <Spacer />
        <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(ink), monospacedDigit()]}>{m.amount}</Text>
      </HStack>
      <ZStack alignment="leading" modifiers={[frame({ width: BAR, height: 5 })]}>
        <Capsule modifiers={[foregroundStyle('#11141214'), frame({ width: BAR, height: 5 })]} />
        {m.share > 0 ? [<Capsule key="fill" modifiers={[foregroundStyle(macroColours[i] ?? accent), frame({ width: Math.max(5, BAR * m.share), height: 5 })]} />] : []}
      </ZStack>
    </VStack>
  ));
  // The next meal and its budget; after the last planned meal, what was eaten today.
  const next = (
    <HStack spacing={4}>
      <VStack alignment="leading" spacing={1}>
        <HStack spacing={4}>
          <Text modifiers={[font({ size: 13, weight: 'bold' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.7)]}>{p.meal !== '' ? p.meal : p.eatenLine}</Text>
          {pink ? [sparkle(10)] : []}
        </HStack>
        {p.budget !== '' ? [<Text key="budget" modifiers={[font({ size: 11 }), foregroundStyle(muted), lineLimit(1)]}>{p.budget}</Text>] : []}
      </VStack>
      <Spacer />
    </HStack>
  );
  return (
    <HStack spacing={18} modifiers={[fill, containerBackground(surface, 'widget'), widgetURL(p.todayUrl)]}>
      {ring(128, 30)}
      <VStack alignment="leading" spacing={7} modifiers={[frame({ width: BAR })]}>
        {macros}
        <ZStack alignment="bottomTrailing">
          {next}
          <Link destination={p.cameraUrl}>
            {/* Tinted and clear home screens draw the circle white: the camera keeps its ink so it shows. */}
            <Image
              systemName="camera"
              size={15}
              color={ink}
              modifiers={[widgetAccentedRenderingMode('fullColor'), frame({ width: 34, height: 34 }), background(accent, shapes.circle())]}
            />
          </Link>
        </ZStack>
      </VStack>
    </HStack>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimWidget', DilimWidget, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
