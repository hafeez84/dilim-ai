// Board 185 (D162; first board 66 "Kilit ekranı", D128): the wide lock-screen widget, the ring of
// the day's share with the calories left and eaten. iOS only (WidgetKit's accessoryRectangular); the phone draws it in its own
// single colour, so no colour is set here. Every text and the share come in the props
// (src/lib/widget.ts); the function runs in the widget's own runtime: no hooks, no imports, no
// top-level names. In the pink look (D158, board 181) only the sparkle beside the first line
// changes: the lock screen keeps the phone's colour. Android: DilimBoth.android.tsx.
import { Gauge, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { font, frame, gaugeStyle, lineLimit, minimumScaleFactor, scaleEffect, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimBoth = (p: WidgetProps) => {
  'widget';
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity });
  // Signed out or without a plan: the name, and a tap opens the app.
  if (p.left === '') {
    return (
      <VStack modifiers={[fill, widgetURL(p.todayUrl)]}>
        <Text modifiers={[font({ size: 14, weight: 'bold' }), lineLimit(1)]}>{p.name}</Text>
      </VStack>
    );
  }
  // Board 185: the ring of the day's share beside the calories left and eaten.
  return (
    <HStack spacing={8} modifiers={[fill, widgetURL(p.todayUrl)]}>
      <Gauge value={p.share} modifiers={[gaugeStyle('circularCapacity'), scaleEffect(0.85)]} />
      <VStack alignment="leading" spacing={2}>
        <HStack spacing={4}>
          <Text modifiers={[font({ size: 13, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{p.leftLine}</Text>
          {/* No `false` among a widget's children: an empty list instead. */}
          {p.accent === 'pink' ? [<Image key="mark" systemName="sparkle" size={10} />] : []}
        </HStack>
        <Text modifiers={[font({ size: 11, weight: 'medium' }), lineLimit(1), minimumScaleFactor(0.7)]}>{p.eatenLine}</Text>
      </VStack>
      <Spacer />
    </HStack>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimBoth', DilimBoth, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
