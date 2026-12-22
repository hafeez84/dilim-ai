// Board 25 Diyetisyen: the conversation with the dietitian (FR-042), its own messages of the day
// (FR-043, written by the server's sync when the tab opens), the answer streaming in, and the
// buttons a message may carry. Board 137 (D136): the chip of water the dietitian added, and the
// card of a meal it proposed, logged only by "Kaydet"; "Düzelt" closes it. Development only: `?preset=board` shows the board's messages,
// `?stub=plain|tool|refuse` picks the canned reply of a run without a model key (D37), and `?now=`
// sends the story day's clock.
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Enter, Grow } from '@/components/Motion';
import { closeProposal, loadMessages, logProposal, sendMessage, setStubCase, syncChat, type ChatAction, type ChatMessage, type Proposal } from '@/lib/chat';
import { config } from '@/lib/config';
import { useTodayState } from '@/lib/day';
import { formatNumber } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { devNow } from '@/lib/scanFlow';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Sizes and type of board 25 that the tokens do not have.
/** The board's 280 is the text's width (CSS content box); React Native counts padding and border. */
const BUBBLE_TEXT_WIDTH = 280;
const BUBBLE_RADIUS = 18;
const BUBBLE_TAIL = 6;
const INPUT_HEIGHT = 48;
const INPUT_PADDING = 18;
const ACTION_HEIGHT = 44;
const bubbleText = { fontFamily: fontFamily[400], fontSize: 14, lineHeight: 21 };
const mineText = { ...bubbleText, fontFamily: fontFamily[500] };
const subtitle = { ...typography.note, lineHeight: 18.2 };
const pillText = { fontFamily: fontFamily[500], fontSize: 12, lineHeight: 16.8 };
const inputText = { fontFamily: fontFamily[400], fontSize: 16 };
const itemText = { ...bubbleText, fontFamily: fontFamily[600] };
const portionText = { fontFamily: fontFamily[400], fontSize: 12, lineHeight: 16.8 };
const PILL_PADDING_Y = 5;
const PILL_TINT = 'rgba(163, 230, 53, 0.12)';
/** The header's 6-point margin plus the column's 10-point gap. */
const HEADER_GAP = 16;

/** What went wrong with the last message; the text the user typed is back in the field. */
/** `limit`: today's questions are used up. The error's `limit` counts the model's calls, not
 * messages, so the chat states no number (D41). */
type Problem = { kind: 'unavailable' | 'offline' | 'limit' };
type Pill = { date: string; count: number; kcal: number };

export default function DietitianTab() {
  const { t } = useTranslation('dietitian');
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ preset?: string; stub?: string }>();
  const preset = __DEV__ && params.preset === 'board';
  setStubCase(params.stub);

  const { today, retry: reloadToday } = useTodayState(devNow());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<{ text: string; answer: string } | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [draft, setDraft] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);

  // Each time the tab opens (also from a tapped reminder) and when the day moves to another time
  // zone: the day's templated messages first, then the history. Without a connection the sync fails
  // and what is stored still shows.
  const focused = useIsFocused();
  const { timeZone } = useSession();
  useEffect(() => {
    if (!focused || preset) return;
    let current = true;
    void syncChat()
      .then(() => loadMessages())
      .then((rows) => current && setMessages(rows))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [focused, preset, timeZone]);

  const send = async () => {
    const text = draft.trim();
    if (!text || pending) return;
    setDraft('');
    setProblem(null);
    setPending({ text, answer: '' });
    const result = await sendMessage(text, (answer) => setPending({ text, answer }));
    setPending(null);
    const date = today?.date ?? '';
    if (result.ok) {
      // The card and the water chip come with the answer, so they show at once (f79).
      const { id, text: answer, action, proposal, water_glasses } = result.data;
      const sent: ChatMessage = { template: null, water_glasses: null, proposal: null, id: `sent-${Date.now()}`, role: 'user', content: text, action: null, local_date: date };
      setMessages((shown) => [...shown, sent, { template: null, water_glasses, proposal, id: id ?? `answer-${Date.now()}`, role: 'assistant', content: answer, action, local_date: date }]);
      // Both are stored now: the stored rows replace the copies (kept if they cannot be read); water
      // changes the day's numbers at once.
      loadMessages().then(setMessages, () => undefined);
      reloadToday();
      return;
    }
    setDraft((typed) => typed || text); // nothing typed is lost
    const { code } = result.error;
    if (code === 'daily_limit') setProblem({ kind: 'limit' });
    // To Today, which opens the trial screen (board 20) or the privacy screen (board 64) over itself
    // (refusal.ts); a lost session is taken to sign-in by the session guard.
    else if (code === 'subscription_required' || code === 'consent_required' || code === 'unauthorized') router.navigate('/');
    else setProblem({ kind: code === 'offline' ? 'offline' : 'unavailable' });
  };

  const pill: Pill | null = preset
    ? boardPill
    : today && today.meals.length > 0
      ? { date: today.date, count: today.meals.length, kcal: today.eaten }
      : null;
  const timeline = withPill(preset ? boardMessages : messages, pill);
  const toEnd = () => scroll.current?.scrollToEnd({ animated: true });

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.header, { paddingTop: insets.top + space.x3 }]}>
        <View style={styles.titles}>
          {/* The persona's title is a configuration value (D5). */}
          <Text style={styles.title} accessibilityRole="header">
            {config.personaTitle}
          </Text>
          <Text style={styles.subtitle}>{t('subtitle')}</Text>
        </View>
        <Pressable onPress={() => router.push('/dietitian-notes')} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <Text style={styles.linkText}>{t('notesLink')}</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={styles.messages}
        onContentSizeChange={toEnd}
        onLayout={toEnd}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
      >
        {timeline.map((item) =>
          item === 'pill' ? (
            pill && (
              <View key="pill" style={styles.pill}>
                <Icon name="check" color={colors.accent} size={14} strokeWidth={2.5} />
                <Text style={styles.pillText}>
                  {t(pill.count === 1 ? 'today.one' : 'today.other', { count: pill.count, kcal: formatNumber(pill.kcal, lang) })}
                </Text>
              </View>
            )
          ) : item.proposal ? (
            <Enter key={item.id}>
              <ProposalCard text={item.content} proposal={item.proposal} today={today?.date ?? null} onLogged={reloadToday} />
            </Enter>
          ) : (
            <View key={item.id} style={styles.turn}>
              {item.water_glasses !== null && <Chip text={t(item.water_glasses === 1 ? 'water.one' : 'water.other', { count: item.water_glasses })} />}
              <Bubble mine={item.role === 'user'} text={item.content} action={item.action && { label: t(`actions.${item.action}`), onPress: () => act(item.action) }} />
            </View>
          ),
        )}
        {!preset && pending && (
          <>
            <Bubble mine text={pending.text} />
            <Bubble text={pending.answer || '…'} accessibilityLabel={pending.answer ? undefined : t('writing')} />
          </>
        )}
        {!preset && problem && (
          <Bubble
            text={t(`errors.${problem.kind}`)}
            action={problem.kind === 'limit' ? null : { label: t('errors.retry'), onPress: () => void send() }}
          />
        )}
      </ScrollView>

      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={t('input')}
          accessibilityLabel={t('input')}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          keyboardAppearance="dark"
          maxLength={2000}
          returnKeyType="send"
          submitBehavior="submit"
          onSubmitEditing={() => void send()}
          style={styles.input}
        />
        <Pressable
          onPress={() => void send()}
          disabled={!draft.trim() || pending !== null}
          accessibilityRole="button"
          accessibilityLabel={t('send')}
          style={({ pressed }) => [styles.send, pressed && styles.pressed]}
        >
          <Icon name="send" color={colors.onAccent} size={size.icon} strokeWidth={2.5} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

/** What a message's button opens (data-model.md, chat_messages.action). */
function act(action: ChatAction | null) {
  if (action === 'open_scan') router.push('/scan');
  if (action === 'open_menu') router.navigate('/menu');
  if (action === 'open_weigh_in') router.push('/weigh-in');
  if (action === 'open_plan') router.push('/profile/personal?edit=pace');
  if (action === 'open_add') router.push('/food/search');
}

/** The lime-tinted pill with a tick (boards 25 and 137), growing in once. */
function Chip({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Grow style={[styles.pill, style]}>
      <Icon name="check" color={colors.accent} size={14} strokeWidth={2.5} />
      <Text style={styles.pillText}>{text}</Text>
    </Grow>
  );
}

/**
 * Board 137's card: the dietitian's question, the proposed items with the food list's portion and
 * calories (stored by the server), "Düzelt" to the food search and "Kaydet". After Kaydet the
 * buttons give way to the chip; a proposal that was replaced or whose day is over shows a line.
 */
function ProposalCard({ text, proposal, today, onLogged }: { text: string; proposal: Proposal; today: string | null; onLogged: () => void }) {
  const { t } = useTranslation('dietitian');
  const lang = useLang();
  const [state, setState] = useState<'open' | 'saving' | 'logged' | 'closed' | 'failed'>(
    proposal.state === 'logged' ? 'logged' : proposal.state === 'replaced' || (today !== null && proposal.local_date < today) ? 'closed' : 'open',
  );
  const save = async () => {
    setState('saving');
    try {
      const outcome = await logProposal(proposal);
      setState(outcome === 'logged' || outcome === 'used' ? 'logged' : 'closed');
      if (outcome === 'logged') onLogged();
    } catch {
      setState('failed');
    }
  };
  // "Düzelt" closes the proposal before the search opens, so the old card cannot log again what the
  // user logs by hand (f79); if it cannot be closed the buttons come back.
  const fix = () => {
    setState('closed');
    router.push({ pathname: '/food/search', params: { q: proposal.items[0]?.name ?? '' } });
    closeProposal(proposal).then(
      (outcome) => {
        if (outcome === 'used') setState('logged');
      },
      () => setState('open'),
    );
  };
  const buttons = state === 'open' || state === 'saving' || state === 'failed';
  return (
    <View style={styles.card}>
      <Text style={styles.text}>{text}</Text>
      {proposal.items.map((item, i) => (
        <View key={i} style={styles.item}>
          <View style={styles.itemNames}>
            <Text style={styles.itemName}>{item.name}</Text>
            <Text style={styles.itemPortion}>{item.portion_label}</Text>
          </View>
          <Text style={styles.itemName}>{t('proposal.kcal', { kcal: formatNumber(item.kcal, lang) })}</Text>
        </View>
      ))}
      {state === 'failed' && <Text style={styles.cardLine}>{t('proposal.failed')}</Text>}
      {state === 'closed' && <Text style={styles.cardLine}>{t('proposal.closed')}</Text>}
      {state === 'logged' && <Chip text={t(`proposal.logged.${proposal.slot}`)} style={styles.cardChip} />}
      {buttons && (
        <View style={styles.cardButtons}>
          <Pressable
            onPress={fix}
            disabled={state === 'saving'}
            accessibilityRole="button"
            style={({ pressed }) => [styles.fix, pressed && styles.pressed]}
          >
            <Text style={styles.fixText}>{t('proposal.fix')}</Text>
          </Pressable>
          <Pressable
            onPress={() => void save()}
            disabled={state === 'saving'}
            accessibilityRole="button"
            style={({ pressed }) => [styles.save, pressed && styles.pressed]}
          >
            <Text style={styles.saveText}>{t('proposal.save')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

type BubbleProps = {
  text: string;
  /** The user's own message: lime, at the right. */
  mine?: boolean;
  /** The lime button inside a dietitian message ("Tabağı çek"). */
  action?: { label: string; onPress: () => void } | null;
  accessibilityLabel?: string;
};

function Bubble({ text, mine = false, action, accessibilityLabel }: BubbleProps) {
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs, action && styles.withAction]}>
      <Text style={mine ? styles.mineText : styles.text} accessibilityLabel={accessibilityLabel}>
        {text}
      </Text>
      {action && (
        <Pressable onPress={action.onPress} accessibilityRole="button" style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <Text style={styles.actionText}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

/**
 * The messages with the day's tally ("Bugün 3 öğün kaydedildi") in today's part: under the morning
 * greeting, which opens the day, or before today's first message when there is none.
 */
function withPill(messages: ChatMessage[], pill: Pill | null): (ChatMessage | 'pill')[] {
  if (!pill) return messages;
  const morning = messages.findIndex((m) => m.local_date === pill.date && m.template === 'morning');
  const first = messages.findIndex((m) => m.local_date === pill.date);
  const at = morning >= 0 ? morning + 1 : first >= 0 ? first : messages.length;
  return [...messages.slice(0, at), 'pill', ...messages.slice(at)];
}

// Development only (`?preset=board`): the story day's conversation as board 25 draws it.
const boardDate = '2026-12-28';
const boardPill: Pill = { date: boardDate, count: 3, kcal: 1280 };
const boardMessage = (id: string, role: ChatMessage['role'], content: string, template: string | null = null, action: ChatAction | null = null): ChatMessage => ({
  water_glasses: null,
  proposal: null,
  id,
  role,
  content,
  template,
  action,
  local_date: boardDate,
});
const boardMessages: ChatMessage[] = __DEV__
  ? [
      boardMessage('b1', 'assistant', 'Günaydın Deniz. Bugünkü hedefin 2.050 kcal. Kahvaltıda menemen var.', 'morning'),
      boardMessage('b2', 'assistant', 'Akşam yemeğine 15 dakika var. Bugün 770 kcal hakkın kaldı, akşam için 650 kcal ayırdım.', 'pre_meal', 'open_scan'),
      boardMessage('b3', 'user', 'Akşam dışarıdayım, kebapçıya gidiyoruz.'),
      boardMessage('b4', 'assistant', 'Sorun değil. Pilavı yarım iste, ekmeği az tut. Tabak gelince fotoğrafını çek, porsiyonu birlikte ayarlayalım.'),
    ]
  : [];

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    paddingHorizontal: size.screenSide,
    paddingBottom: HEADER_GAP,
  },
  titles: { flexShrink: 1, gap: space.xs },
  title: { ...typography.greeting, color: colors.text },
  subtitle: { ...subtitle, color: colors.textMuted },
  link: {
    height: size.touch,
    flexShrink: 0,
    justifyContent: 'center',
    paddingHorizontal: space.xl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  linkText: { ...typography.noteStrong, color: colors.text },
  pressed: { opacity: 0.8 },
  messages: { gap: space.ml, paddingHorizontal: size.screenSide, paddingBottom: space.ml },
  bubble: { maxWidth: BUBBLE_TEXT_WIDTH + 2 * space.xl, paddingVertical: space.lg, paddingHorizontal: space.xl, borderRadius: BUBBLE_RADIUS },
  theirs: { alignSelf: 'flex-start', maxWidth: BUBBLE_TEXT_WIDTH + 2 * space.xl + 2, borderWidth: 1, borderColor: colors.line, borderBottomLeftRadius: BUBBLE_TAIL, backgroundColor: colors.card },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: BUBBLE_TAIL, backgroundColor: colors.accent },
  withAction: { gap: space.lg, paddingBottom: space.xl },
  text: { ...bubbleText, color: colors.text },
  mineText: { ...mineText, color: colors.onAccent },
  action: { height: ACTION_HEIGHT, alignItems: 'center', justifyContent: 'center', borderRadius: radius.controlSmall, backgroundColor: colors.accent },
  actionText: { ...typography.buttonSecondary, color: colors.onAccent },
  pill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: PILL_PADDING_Y,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: PILL_TINT,
  },
  pillText: { ...pillText, color: colors.accent },
  turn: { gap: space.ml },
  card: {
    alignSelf: 'flex-start',
    width: BUBBLE_TEXT_WIDTH, // the board's 280 with border-box: padding and border inside
    gap: space.lg,
    paddingTop: space.lg,
    paddingHorizontal: space.xl,
    paddingBottom: space.xl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: BUBBLE_RADIUS,
    borderBottomLeftRadius: BUBBLE_TAIL,
    backgroundColor: colors.card,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    paddingVertical: space.ml,
    paddingHorizontal: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.thumb,
    backgroundColor: colors.canvas,
  },
  itemNames: { flexShrink: 1 },
  itemName: { ...itemText, color: colors.text },
  itemPortion: { ...portionText, color: colors.textMuted },
  cardLine: { ...portionText, color: colors.textMuted },
  cardChip: { alignSelf: 'flex-start' },
  cardButtons: { flexDirection: 'row', gap: space.md },
  fix: {
    flex: 1,
    height: ACTION_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.controlSmall,
    backgroundColor: colors.card,
  },
  fixText: { ...typography.buttonSecondary, color: colors.text },
  save: { flex: 1.4, height: ACTION_HEIGHT, alignItems: 'center', justifyContent: 'center', borderRadius: radius.controlSmall, backgroundColor: colors.accent },
  saveText: { ...typography.buttonSecondary, color: colors.onAccent },
  composer: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.ml, paddingHorizontal: space.xxl, paddingBottom: space.lg },
  input: {
    ...inputText,
    flex: 1,
    minWidth: 0,
    height: INPUT_HEIGHT,
    paddingHorizontal: INPUT_PADDING,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    color: colors.text,
  },
  send: { width: INPUT_HEIGHT, height: INPUT_HEIGHT, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
});
