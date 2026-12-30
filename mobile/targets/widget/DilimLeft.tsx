// Board 185 (D162; first board 66, D128): the round lock-screen widget, the calories left today inside the ring of the day. iOS only (WidgetKit's
// accessoryCircular); the phone draws it in its own single colour, so no colour is set here.
// Every text comes in the props (src/lib/widget.ts); the function runs in the widget's own
// runtime: no hooks, no imports, no top-level names. Android: DilimLeft.android.tsx.
import { Gauge, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { font, frame, gaugeStyle, lineLimit, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimLeft = (p: WidgetProps) => {
  'widget';
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity });
  // Signed out or without a plan: the name, and a tap opens the app.
  if (p.left === '') {
    return (
      <VStack modifiers={[fill, widgetURL(p.todayUrl)]}>
        <Text modifiers={[font({ size: 12, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.5)]}>{p.name}</Text>
      </VStack>
    );
  }
  return (
    // Board 185: the calories left inside the ring of the day's share.
    <ZStack modifiers={[fill, widgetURL(p.todayUrl)]}>
      <Gauge value={p.share} modifiers={[gaugeStyle('circularCapacity')]} />
      <VStack spacing={0} modifiers={[frame({ width: 46 })]}>
        <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.5)]}>{p.left}</Text>
        <Text modifiers={[font({ size: 9, weight: 'semibold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{p.leftShort}</Text>
      </VStack>
    </ZStack>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimLeft', DilimLeft, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
