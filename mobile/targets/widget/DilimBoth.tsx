// Board 66 "Kilit ekranı" (D128): the wide lock-screen widget, the calories eaten and left with the
// bar of the day's share. iOS only (WidgetKit's accessoryRectangular); the phone draws it in its own
// single colour, so no colour is set here. Every text and the share come in the props
// (src/lib/widget.ts); the function runs in the widget's own runtime: no hooks, no imports, no
// top-level names. Android: DilimBoth.android.tsx.
import { ProgressView, Text, VStack } from '@expo/ui/swift-ui';
import { font, frame, lineLimit, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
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
  return (
    <VStack alignment="leading" spacing={4} modifiers={[fill, widgetURL(p.todayUrl)]}>
      <Text modifiers={[font({ size: 13, weight: 'semibold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{p.eatenLine}</Text>
      <ProgressView value={p.share} />
      <Text modifiers={[font({ size: 12, weight: 'medium' }), lineLimit(1), minimumScaleFactor(0.7)]}>{p.leftLine}</Text>
    </VStack>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimBoth', DilimBoth, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
