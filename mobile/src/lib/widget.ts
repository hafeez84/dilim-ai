// Story 13 (FR-140, board 66): writes Today's numbers to the native home-screen widget
// (targets/widget/, an App Group on iOS and the app's storage on Android, both kept by expo-widgets)
// and has it redraw. Called where Today's data changes (day.ts) and on sign-out (session.tsx).
import { getI18n } from 'react-i18next';

import DilimBoth from '../../targets/widget/DilimBoth';
import DilimEaten from '../../targets/widget/DilimEaten';
import DilimLeft from '../../targets/widget/DilimLeft';
import DilimWidget from '../../targets/widget/DilimWidget';
import { config } from './config';
import { formatNumber, languages } from './format';
import { widgetData, widgetProps, type DaySummary, type WidgetData } from './widgetData';

/** Shows `today` at `clock` on the widget, in the app's language. */
export function pushWidget(today: DaySummary, clock: { date: string; time: string }) {
  write(widgetData(today, clock));
}

/** Signed out: the empty widget, which opens the app. */
export function clearWidget() {
  write(null);
}

/** A widget that cannot be written to must never break the screen that calls this. */
function write(data: WidgetData | null) {
  const i18n = getI18n();
  const lang = languages.find((l) => l === i18n.language) ?? 'tr';
  const t = i18n.getFixedT(lang, 'profile');
  const props = widgetProps(
    data,
    (key, vars) => t(key, vars ?? {}),
    (n) => formatNumber(n, lang),
    { name: config.productName, scheme: config.scheme },
  );
  try {
    for (const widget of [DilimWidget, DilimEaten, DilimLeft, DilimBoth]) widget.updateSnapshot(props);
  } catch (error) {
    console.warn('widget not updated', error);
  }
}
