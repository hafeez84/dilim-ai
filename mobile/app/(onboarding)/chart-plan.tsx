import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { Button } from '@/components/Button';
import { ChartCard, ChartDot, DrawIn, Rise } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { useQuestion } from '@/lib/onboardingStore';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

/** Board 143's drawing, 348 by 170, stretched over the card's width: the shape of a plan, no data. */
const W = 348;
const H = 170;
const OURS = 'M22 34C90 36 120 120 200 132S290 144 326 144';
const DIET = 'M22 34C70 34 90 100 130 104S190 40 250 30S310 24 326 22';

/** Board 143 AraTakip: a plan that lasts against a short diet; both lines draw themselves. */
export default function ChartPlanScreen() {
  const { t } = useTranslation('onboarding');
  const { back, progress, advance } = useQuestion('chart-plan');
  const drawing = (children: ReactNode) => (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      {children}
    </Svg>
  );
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={() => advance({})} />}>
      <ScreenTitle title={t('chartPlan.title')} />
      <Rise>
        <ChartCard>
          <Text style={styles.cardTitle}>{t('chartPlan.card')}</Text>
          <DrawIn
            height={H}
            area={drawing(
              <>
                <Defs>
                  <LinearGradient id="planArea" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.accent} stopOpacity={0.22} />
                    <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                <Path d={`M0 44H${W}M0 94H${W}M0 144H${W}`} stroke={colors.line} strokeDasharray="3 5" />
                <Path d={`${OURS}V170H22Z`} fill="url(#planArea)" />
              </>,
            )}
            line={drawing(
              <>
                <Path d={DIET} stroke={colors.fat} strokeWidth={2.5} fill="none" strokeLinecap="round" />
                <Path d={OURS} stroke={colors.accent} strokeWidth={3} fill="none" strokeLinecap="round" />
              </>,
            )}
            marks={
              <>
                <ChartDot cx={22} cy={34} viewWidth={W} stroke={colors.text} />
                <ChartDot cx={326} cy={144} viewWidth={W} stroke={colors.accentInk} />
                <ChartDot cx={326} cy={22} viewWidth={W} r={5} fill={colors.fat} />
              </>
            }
          />
          <View style={styles.axis}>
            <Text style={styles.axisText}>{t('chartPlan.start')}</Text>
            <Text style={styles.axisText}>{t('chartPlan.end')}</Text>
          </View>
          <View style={styles.legend}>
            <Legend color={colors.accent} label={t('chartPlan.ours')} />
            <Legend color={colors.fat} label={t('chartPlan.diet')} soft />
          </View>
          <Text style={styles.text}>{t('chartPlan.text')}</Text>
        </ChartCard>
      </Rise>
    </Screen>
  );
}

function Legend({ color, label, soft = false }: { color: string; label: string; soft?: boolean }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={[styles.legendText, soft && styles.legendSoft]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Board 143: 17/1.3/600 titles, 13/500 axis, 13/600 legend, 14/1.5 text, all 20 from the edges.
  cardTitle: { fontFamily: fontFamily[600], fontSize: 17, lineHeight: 22.1, paddingHorizontal: space.x3, color: colors.text },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.x3 },
  axisText: { ...typography.caption, fontSize: 13, color: colors.textMuted },
  legend: { flexDirection: 'row', gap: space.xxl, paddingHorizontal: space.x3 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  legendDot: { width: 10, height: 10, borderRadius: radius.pill },
  legendText: { ...typography.noteStrong, color: colors.text },
  legendSoft: { color: colors.textSoft },
  text: { ...typography.bodySmall, lineHeight: 21, paddingHorizontal: space.x3, color: colors.textSoft },
});
