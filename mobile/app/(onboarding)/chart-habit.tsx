import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ChartCard, ChartDot, DrawIn, Rise } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { useQuestion } from '@/lib/onboardingStore';
import { colors, fontFamily, space, typography } from '@/theme/tokens';

/** Board 148's drawing, 348 by 170: a habit over the first month, no data. */
const W = 348;
const H = 170;
const LINE = 'M22 126C60 124 90 122 112 118S160 96 196 82S290 34 322 28';
/** The day markers and when they pop in (ms); the trophy last. */
const DAYS = [
  { x: 22, y: 126, at: 500, label: 'chartHabit.d3' },
  { x: 112, y: 118, at: 900, label: 'chartHabit.d7' },
  { x: 196, y: 82, at: 1400, label: 'chartHabit.d30' },
] as const;
const TROPHY = { x: 322, y: 28, r: 15, at: 1600 };

/** Board 148 AraPotansiyel: the first thirty days; the line draws itself, the markers pop in. */
export default function ChartHabitScreen() {
  const { t } = useTranslation('onboarding');
  const { back, progress, advance } = useQuestion('chart-habit');
  const drawing = (children: ReactNode) => (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      {children}
    </Svg>
  );
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={() => advance({})} />}>
      <ScreenTitle title={t('chartHabit.title')} />
      <Rise>
        <ChartCard>
          <Text style={styles.cardTitle}>{t('chartHabit.card')}</Text>
          <DrawIn
            height={H}
            area={drawing(
              <>
                <Defs>
                  <LinearGradient id="habitArea" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.accent} stopOpacity={0.22} />
                    <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                <Path d={`M0 50H${W}M0 100H${W}`} stroke={colors.line} strokeDasharray="3 5" />
                <Path d={`M0 148H${W}`} stroke={colors.lineStrong} />
                <Path d={`${LINE}V148H22Z`} fill="url(#habitArea)" />
              </>,
            )}
            line={drawing(<Path d={LINE} stroke={colors.accent} strokeWidth={3} fill="none" strokeLinecap="round" />)}
            marks={
              <>
                {DAYS.map((d) => (
                  <ChartDot key={d.label} cx={d.x} cy={d.y} viewWidth={W} stroke={colors.text} delay={d.at} />
                ))}
                <ChartDot cx={TROPHY.x} cy={TROPHY.y} viewWidth={W} r={TROPHY.r} fill={colors.accent} delay={TROPHY.at}>
                  <View style={styles.trophy}>
                    <Icon name="trophy" color={colors.onAccent} size={20} strokeWidth={2.2} />
                  </View>
                </ChartDot>
              </>
            }
          />
          <View style={styles.days}>
            {DAYS.map((d) => (
              <Text key={d.label} style={[styles.day, { left: `${(d.x / W) * 100}%` }]}>
                {t(d.label)}
              </Text>
            ))}
          </View>
          <Text style={styles.text}>{t('chartHabit.text')}</Text>
        </ChartCard>
      </Rise>
    </Screen>
  );
}

/** Day labels are centred under their markers: a fixed width, pulled back by half. */
const DAY_WIDTH = 60;

const styles = StyleSheet.create({
  cardTitle: { fontFamily: fontFamily[600], fontSize: 17, lineHeight: 22.1, paddingHorizontal: space.x3, color: colors.text },
  trophy: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  days: { height: 18 },
  day: { ...typography.caption, fontSize: 13, position: 'absolute', width: DAY_WIDTH, marginLeft: -DAY_WIDTH / 2, textAlign: 'center', color: colors.textMuted },
  text: { ...typography.bodySmall, lineHeight: 21, paddingHorizontal: space.x3, color: colors.textSoft },
});
