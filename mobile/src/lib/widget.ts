// Story 13 (FR-140, board 66): writes Today's numbers to the native home-screen widget
// (targets/widget/, an App Group on iOS and the app's storage on Android, both kept by expo-widgets)
// and has it redraw. Called where Today's data changes (day.ts) and on sign-out (session.tsx).
// The widgets draw the app's accent (D158, board 181). A change of accent reloads the app
// (theme/accent.ts); the last content written is kept on the phone and drawn again in the new
// accent when this module loads after it, whichever screen the reload reopens.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getI18n } from 'react-i18next';

import DilimBoth from '../../targets/widget/DilimBoth';
import DilimEaten from '../../targets/widget/DilimEaten';
import DilimLeft from '../../targets/widget/DilimLeft';
import DilimWidget from '../../targets/widget/DilimWidget';
import { currentAccent } from '@/theme/accent';

import { config } from './config';
import { formatNumber, languages } from './format';
import { widgetData, widgetProps, type DaySummary, type WidgetData } from './widgetData';

/** Shows `today` at `clock` on the widget, in the app's language. */
export function pushWidget(today: DaySummary, clock: { date: string; time: string }) {
  write(widgetData(today, clock), clock.date);
}

/** Signed out: the empty widget, which opens the app. */
export function clearWidget() {
  write(null, '');
}

const LAST = 'dilim.widget.last';
type Last = { data: WidgetData | null; date: string; accent: string; lang: string };

// After a change of accent: the widgets still show the other one, so the same content is redrawn,
// in the language it was written in (the app's own may not be loaded yet).
void AsyncStorage.getItem(LAST)
  .then((stored) => {
    const last = stored ? (JSON.parse(stored) as Last) : null;
    if (last && last.accent !== currentAccent()) write(last.data, last.date, last.lang);
  })
  .catch(() => undefined); // nothing kept: Today's next load writes the widgets

/** A widget that cannot be written to must never break the screen that calls this. */
function write(data: WidgetData | null, date: string, language?: string) {
  const i18n = getI18n();
  const lang = languages.find((l) => l === (language ?? i18n.language)) ?? 'tr';
  const accent = currentAccent();
  const last: Last = { data, date, accent, lang };
  void AsyncStorage.setItem(LAST, JSON.stringify(last)).catch(() => undefined);
  const t = i18n.getFixedT(lang, 'profile');
  const props = widgetProps(
    data,
    (key, vars) => t(key, vars ?? {}),
    (n) => formatNumber(n, lang),
    { name: config.productName, scheme: config.scheme },
    { accent, date },
  );
  try {
    for (const widget of [DilimWidget, DilimEaten, DilimLeft, DilimBoth]) widget.updateSnapshot(props);
  } catch (error) {
    console.warn('widget not updated', error);
  }
}
