// Board 66 "Kilit ekranı" (D128): the round lock-screen widget, the calories eaten today. iOS only (WidgetKit's
// accessoryCircular); the phone draws it in its own single colour, so no colour is set here.
// Every text comes in the props (src/lib/widget.ts); the function runs in the widget's own
// runtime: no hooks, no imports, no top-level names. Android: DilimEaten.android.tsx.
import { Text, VStack } from '@expo/ui/swift-ui';
import { font, frame, lineLimit, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

import { config } from '../../src/lib/config';
import { widgetProps, type WidgetProps } from '../../src/lib/widgetData';

const DilimEaten = (p: WidgetProps) => {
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
    <VStack spacing={1} modifiers={[fill, widgetURL(p.todayUrl)]}>
      <Text modifiers={[font({ size: 18, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.5)]}>{p.eaten}</Text>
      <Text modifiers={[font({ size: 10, weight: 'medium' }), lineLimit(1)]}>{p.eatenShort}</Text>
    </VStack>
  );
};

/** Before the app has written anything (a fresh install): the empty widget. */
export default createWidget('DilimEaten', DilimEaten, widgetProps(null, () => '', String, { name: config.productName, scheme: config.scheme }));
