// Development gallery of the shared components, laid out like their boards so they can be
// compared side by side: dilimai://dev/components?show=<name>. The sample texts are copied from
// the boards (Turkish); this route renders nothing outside development builds.
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CalorieSummary } from '@/components/CalorieSummary';
import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Icon, type IconName } from '@/components/Icon';
import { MacroBars } from '@/components/MacroBars';
import { MealRow } from '@/components/MealRow';
import { OptionCard, OptionGrid, OptionRow, OptionTile } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { TabBar } from '@/components/TabBar';
import { CodeField, NumberStepper, SelectField, TextField } from '@/components/TextField';
import { TimePickerSheet } from '@/components/TimePickerSheet';
import { Toast } from '@/components/Toast';
import { Toggle } from '@/components/Toggle';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

const noop = () => {};
const back = { label: 'Geri', onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) };
/** Card border of the winter theme (board 21); the season themes come with a later task. */
const WINTER_BORDER = 'rgba(186, 230, 253, 0.35)';

export default function ComponentsGallery() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Gallery />;
}

function Gallery() {
  const { show } = useLocalSearchParams<{ show?: string }>();
  switch (show) {
    case 'plan':
      return <PlanBoard />;
    case 'account':
      return <AccountBoard />;
    case 'states':
      return <StatesBoard />;
    case 'inputs':
      return <InputsBoard />;
    case 'data':
      return <DataBoard />;
    case 'sheet':
      return <SheetBoard />;
    case 'menu':
      return <MenuSheetBoard />;
    case 'dialog':
      return <DialogBoard />;
    case 'dialog2':
      return <DialogRowBoard />;
    case 'toast':
      return <ToastBoard />;
    case 'time':
      return <TimeBoard />;
    default:
      return <SexBoard />;
  }
}

/** show=base: board 02 Cinsiyet. "Devam et" goes on to board 10. */
function SexBoard() {
  const [sex, setSex] = useState('Erkek');
  return (
    <Screen back={back} progress={0.11} footer={<Button label="Devam et" onPress={() => router.setParams({ show: 'plan' })} />}>
      <ScreenTitle title="Cinsiyetin nedir?" subtitle="Günlük kalori ihtiyacını hesaplamak için kullanırız." />
      <View style={styles.options}>
        {['Erkek', 'Kadın', 'Belirtmek istemiyorum'].map((label) => (
          <OptionRow key={label} label={label} selected={sex === label} onPress={() => setSex(label)} />
        ))}
      </View>
    </Screen>
  );
}

const plans = [
  {
    title: 'Hızlı',
    badge: { label: 'En zor', tone: 'leave' },
    figure: '93 gün',
    detail: 'Hedef tarih: 20 Mart 2027',
    note: 'Günde 1.600 kcal · haftada yaklaşık 0,9 kg',
  },
  {
    title: 'Dengeli',
    badge: { label: 'Önerilen', tone: 'solid' },
    figure: '168 gün',
    detail: 'Hedef tarih: 3 Haziran 2027',
    note: 'Günde 2.050 kcal · haftada yaklaşık 0,5 kg',
  },
  {
    title: 'Yavaş',
    badge: { label: 'En kolay', tone: 'info' },
    figure: '336 gün',
    detail: 'Hedef tarih: 18 Kasım 2027',
    note: 'Günde 2.325 kcal · haftada yaklaşık 0,25 kg',
  },
] as const;

/** show=plan: board 10 Plan. */
function PlanBoard() {
  const [pace, setPace] = useState('Dengeli');
  return (
    <Screen
      back={{ ...back, onPress: () => router.setParams({ show: 'base' }) }}
      progress={1}
      headerGap={space.x3}
      footer={<Button label="Dengeli planla devam et" onPress={noop} />}
    >
      <View style={styles.planBlock}>
        <ScreenTitle title="Hedefine ne kadar hızlı ulaşmak istersin?" subtitle="92 kg'dan 80 kg'a inmek için üç yol var." />
        <View style={styles.options}>
          {plans.map((plan) => (
            <OptionCard key={plan.title} {...plan} selected={pace === plan.title} onPress={() => setPace(plan.title)} />
          ))}
        </View>
        <Text style={styles.fine}>
          En kısa süre güvenli sınıra göre hesaplanır: günlük açık en fazla 1.000 kcal, günlük alım en az 1.500 kcal.
        </Text>
      </View>
    </Screen>
  );
}

/** show=account: board 19 Hesap (sign-in buttons and consent checkboxes). */
function AccountBoard() {
  const [terms, setTerms] = useState(true);
  const [health, setHealth] = useState(true);
  const [news, setNews] = useState(false);
  return (
    <Screen back={back} progress={0.94} footer={<Text style={[styles.fine, styles.centred]}>Dilim AI tıbbi tavsiye yerine geçmez.</Text>}>
      <ScreenTitle title="İlerlemeni kaydet" subtitle="Planın ve kayıtların hesabında saklanır." />
      <View style={styles.options}>
        <Button variant="light" label="Apple ile devam et" onPress={noop} />
        <Button variant="provider" label="Google ile devam et" onPress={noop} />
        <Button variant="provider" label="E-posta ile devam et" onPress={noop} />
        <View style={styles.consents}>
          <Toggle variant="consent" checked={terms} onChange={setTerms} label="Kullanım Koşulları'nı ve Gizlilik Politikası'nı kabul ediyorum." />
          <Toggle variant="consent" checked={health} onChange={setHealth} label="Sağlık verilerimin KVKK kapsamında işlenmesine açık rıza veriyorum." />
          <Toggle variant="consent" checked={news} onChange={setNews} label="Yenilik ve kampanyalardan haberdar olmak istiyorum." />
        </View>
      </View>
    </Screen>
  );
}

/** show=states: the states no single board shows together. */
function StatesBoard() {
  const [ramadan, setRamadan] = useState(false);
  const [preMeal, setPreMeal] = useState(true);
  const [water, setWater] = useState(false);
  const [exclusions, setExclusions] = useState(['Deniz ürünü']);
  const [workouts, setWorkouts] = useState(true);
  const [portion, setPortion] = useState(true);
  const toggleExclusion = (item: string) =>
    setExclusions((list) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]));
  return (
    <Screen back={back}>
      <View style={styles.stack}>
        <Button variant="secondary" label="Şimdi değil" onPress={noop} />
        <Button variant="text" label="Şimdi değil" onPress={noop} />
        <Button variant="link" label="Kodu tekrar gönder (0:42)" onPress={noop} />
        <Button label="İade iste · 18 gün sonra açılır" onPress={noop} disabled />
        <Button label="Devam et" onPress={noop} loading />
        <OptionRow label="0-2 gün" description="Ara sıra hareket ediyorum" selected={workouts} onPress={() => setWorkouts(!workouts)} />
        <OptionRow label="Porsiyonu ayarlayamıyorum" selected={portion} onPress={() => setPortion(!portion)} multiple compact />
        <OptionGrid>
          {['Et ve tavuk', 'Deniz ürünü', 'Glüten', 'Laktoz'].map((item) => (
            <OptionTile key={item} label={item} height={72} selected={exclusions.includes(item)} onPress={() => toggleExclusion(item)} />
          ))}
        </OptionGrid>
        <Toggle checked={ramadan} onChange={setRamadan} label="Ramazan modu (iftar ve sahur saatleri)" />
        <Card style={styles.settings}>
          <Toggle variant="setting" checked={preMeal} onChange={setPreMeal} label="Öğün öncesi" description="Her öğünden 15 dakika önce" />
          <Toggle variant="setting" checked={water} onChange={setWater} label="Su içmeyi hatırlat" description="Gün içinde 2 saatte bir" />
        </Card>
        <Card style={styles.info}>
          <Text style={styles.infoTitle}>
            <Text style={styles.accent}>12 kg</Text> vermek bir planla başlar
          </Text>
          <Text style={styles.infoText}>Vücut kitle indeksin 29,0&apos;dan 25,2&apos;ye inecek. Sağlıklı aralık 18,5 ile 24,9 arasıdır.</Text>
        </Card>
      </View>
    </Screen>
  );
}

/** show=inputs: the fields of boards 05, 06, 71, 72 and 04, one under the other. */
function InputsBoard() {
  const [height, setHeight] = useState(178);
  const [weight, setWeight] = useState(92);
  const [email, setEmail] = useState('deniz@ornek.com');
  const [code, setCode] = useState('482');
  return (
    <Screen back={back}>
      <View style={styles.sections}>
        <ScreenTitle title="Boyun kaç?" />
        <NumberStepper
          value={height}
          onChange={setHeight}
          step={1}
          min={100}
          max={250}
          decimals={0}
          unit="cm"
          lang="tr"
          label="Boy"
          decreaseLabel="1 cm azalt"
          increaseLabel="1 cm artır"
        />
        <ScreenTitle title="Şu an kaç kilosun?" />
        <NumberStepper
          value={weight}
          onChange={setWeight}
          step={0.1}
          min={30}
          max={300}
          decimals={1}
          unit="kg"
          lang="tr"
          label="Kilo"
          decreaseLabel="0,1 kg azalt"
          increaseLabel="0,1 kg artır"
        />
        <ScreenTitle title="E-posta adresin" />
        <TextField
          label="E-posta"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
        />
        <ScreenTitle title="Kodu gir" subtitle="deniz@ornek.com adresine gönderdiğimiz 6 haneli kodu yaz." />
        <CodeField value={code} onChangeText={setCode} accessibilityLabel="6 haneli doğrulama kodu" />
        <Button variant="link" label="Kodu tekrar gönder (0:42)" onPress={noop} />
        <ScreenTitle title="Doğum tarihin nedir?" />
        <View style={styles.dateRow}>
          {[
            ['Gün', '14'],
            ['Ay', 'Mart'],
            ['Yıl', '1996'],
          ].map(([label = '', value = '']) => (
            <View key={label} style={styles.dateCell}>
              <SelectField label={label} value={value} onPress={noop} />
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}

const meals = [
  { title: 'Menemen, peynir, ekmek', subtitle: 'Kahvaltı · 08:20', trailing: '480 kcal' },
  { title: 'Mercimek çorbası, ızgara tavuk', subtitle: 'Öğle · 13:20', trailing: '620 kcal' },
  { title: 'Yoğurt, ceviz', subtitle: 'Ara öğün · 16:40', trailing: '180 kcal' },
];

/** show=data: board 21 Bugun2 with its numbers (the streak pill, avatar and snow are left out). */
function DataBoard() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.today}>
      <ScrollView contentContainerStyle={[styles.todayContent, { paddingTop: insets.top + space.xxl }]}>
        <View style={styles.greeting}>
          <View style={styles.dateLine}>
            <Icon name="snowflake" color={colors.season.winter} size={14} />
            <Text style={styles.dateText}>Pazartesi, 28 Aralık · 2° karlı</Text>
          </View>
          <Text style={styles.hello}>Merhaba Deniz</Text>
        </View>
        <Card onPress={noop} accessibilityLabel="Günün detayını aç" style={styles.dayCard}>
          <CalorieSummary
            eaten={1280}
            left={770}
            target={2050}
            lang="tr"
            labels={{ eaten: 'kcal alındı', left: 'kcal kaldı', target: 'hedef' }}
            accessibilityLabel="Günlük kalorinin yüzde 62'si alındı"
          />
          <MacroBars
            eaten={{ protein: 78, carbs: 150, fat: 41 }}
            target={{ protein: 140, carbs: 220, fat: 68 }}
            labels={{ protein: 'Protein', carbs: 'Karbonhidrat', fat: 'Yağ' }}
            unit="g"
            lang="tr"
          />
        </Card>
        <View style={styles.mealCard}>
          <View style={styles.mealCardText}>
            <View style={styles.mealCardTop}>
              <Text style={styles.mealCardTitle}>Akşam yemeği zamanı</Text>
              <View style={styles.timePill}>
                <Text style={styles.timePillText}>19:30</Text>
              </View>
            </View>
            <Text style={styles.mealCardBody}>Yemeden önce tabağını çek. Bu öğün için bütçen 650 kcal.</Text>
          </View>
          <Pressable onPress={noop} accessibilityRole="button" style={styles.snapButton}>
            <Icon name="camera" color={colors.accent} size={size.icon} />
            <Text style={styles.snapButtonText}>Tabağı çek</Text>
          </Pressable>
        </View>
        <View style={styles.meals}>
          <Text style={styles.mealsTitle} accessibilityRole="header">
            Bugünkü öğünler
          </Text>
          {meals.map((meal) => (
            <MealRow key={meal.title} {...meal} onPress={noop} />
          ))}
        </View>
      </ScrollView>
      <TabBar
        active="today"
        labels={{ today: 'Bugün', menu: 'Menü', progress: 'İlerleme', dietitian: 'Diyetisyen' }}
        addLabel="Ekle"
        accessibilityLabel="Ana menü"
        onTabPress={noop}
        onAddPress={noop}
      />
    </View>
  );
}

/** The plain screen under an overlay, with a way to open it again after closing it. */
function Plain({ onOpen }: { onOpen: () => void }) {
  return (
    <Screen back={back}>
      <Button variant="secondary" label="Tekrar göster" onPress={onOpen} />
    </Screen>
  );
}

const addTiles: readonly { icon: IconName; color: string; label: string }[] = [
  { icon: 'barcode', color: colors.accent, label: 'Barkod oku' },
  { icon: 'search', color: colors.accent, label: 'Yemek ara' },
  { icon: 'dumbbell', color: colors.accent, label: 'Egzersiz ekle' },
  { icon: 'drop', color: colors.protein, label: 'Su ekle' },
];

const frequent = [
  { title: 'Izgara köfte, taze fasulye, cacık', subtitle: '650 kcal · tek dokunuşla ekle' },
  { title: 'Mercimek çorbası, ızgara tavuk', subtitle: '620 kcal · tek dokunuşla ekle' },
];

/** show=sheet: board 39 Ekle. */
function SheetBoard() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Plain onOpen={() => setOpen(true)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="Ne eklemek istersin?" closeLabel="Kapat" gap={space.xl}>
        <Pressable onPress={noop} accessibilityRole="button" style={styles.snap}>
          <Icon name="camera" color={colors.onAccent} size={26} />
          <View style={styles.snapText}>
            <Text style={styles.snapTitle}>Tabağı çek</Text>
            <Text style={styles.snapSubtitle}>Ne kadarını yiyeceğini söyleyelim</Text>
          </View>
        </Pressable>
        <View style={styles.tiles}>
          {addTiles.map((tile) => (
            <Pressable key={tile.label} onPress={noop} accessibilityRole="button" style={styles.tile}>
              <Icon name={tile.icon} color={tile.color} size={22} />
              <Text style={styles.tileText}>{tile.label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.frequent}>
          <Text style={styles.frequentTitle} accessibilityRole="header">
            Bu saatte sık yediklerin
          </Text>
          {frequent.map((item) => (
            <Pressable key={item.title} onPress={noop} accessibilityRole="button" style={styles.quick}>
              <View style={styles.quickText}>
                <Text style={styles.quickTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.quickSubtitle}>{item.subtitle}</Text>
              </View>
              <View style={styles.quickAdd}>
                <Icon name="plus" color={colors.accent} size={size.iconSmall} />
              </View>
            </Pressable>
          ))}
        </View>
      </Sheet>
    </>
  );
}

/** show=menu: board 78 MenuDegistir, drawn as a sheet with a title and a message. */
function MenuSheetBoard() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Plain onOpen={() => setOpen(true)} />
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Bu haftanın menüsü değişsin mi?"
        message="Kalan günler için aynı kaloride yeni bir menü hazırlarız. Bugün yediklerin değişmez."
        gap={18}
      >
        <Card style={styles.changes}>
          <Text style={styles.changesText}>Bu hafta 2 hakkın var. Değiştirirsen 1 kalır.</Text>
          <View style={styles.dots} accessible accessibilityRole="image" accessibilityLabel="3 haktan 1'i kullanıldı">
            <View style={[styles.dot, styles.dotUsed]} />
            <View style={[styles.dot, styles.dotLeft]} />
            <View style={[styles.dot, styles.dotLeft]} />
          </View>
        </Card>
        <View style={styles.actions}>
          <Button label="Menüyü değiştir" onPress={() => setOpen(false)} />
          <Button variant="text" label="Vazgeç" onPress={() => setOpen(false)} />
        </View>
      </Sheet>
    </>
  );
}

/** show=dialog: board 79 HesapSil (three stacked actions and a warning). */
function DialogBoard() {
  const [open, setOpen] = useState(true);
  const close = () => setOpen(false);
  return (
    <>
      <Plain onOpen={() => setOpen(true)} />
      <ConfirmDialog
        visible={open}
        title="Hesabın silinsin mi?"
        message="Planın, öğün kayıtların ve tabak fotoğrafların kalıcı olarak silinir. Bu işlem geri alınamaz."
        warning="Hesabı silmek aboneliği durdurmaz. Aboneliğin varsa önce onu iptal et."
        actions={[
          { label: 'Önce aboneliği iptal et', tone: 'accent', onPress: close },
          { label: 'Hesabı sil', tone: 'destructive', onPress: close },
          { label: 'Vazgeç', preferred: true, onPress: close },
        ]}
        onDismiss={close}
      />
    </>
  );
}

/** show=dialog2: board 94 TartiOnay (two actions side by side). */
function DialogRowBoard() {
  const [open, setOpen] = useState(true);
  const close = () => setOpen(false);
  return (
    <>
      <Plain onOpen={() => setOpen(true)} />
      <ConfirmDialog
        visible={open}
        title="85,9 kg doğru mu?"
        message="Geçen haftaki tartından 5,6 kg az. Yanlış yazdıysan düzelt."
        actions={[
          { label: 'Düzelt', preferred: true, onPress: close },
          { label: 'Doğru, kaydet', tone: 'accent', onPress: close },
        ]}
        onDismiss={close}
      />
    </>
  );
}

/** show=toast: the toast of board 49, shown again a second after it fades. */
function ToastBoard() {
  const sample = 'Menemenli kahvaltı kaydedildi';
  const [message, setMessage] = useState<string | null>(sample);
  return (
    <View style={styles.fill}>
      <Plain onOpen={() => setMessage(sample)} />
      <Toast
        message={message}
        onHide={() => {
          setMessage(null);
          setTimeout(() => setMessage(sample), 1000);
        }}
      />
    </View>
  );
}

/** show=time: board 77 SaatSec. */
function TimeBoard() {
  const [open, setOpen] = useState(true);
  const [time, setTime] = useState('19:30');
  return (
    <>
      <Plain onOpen={() => setOpen(true)} />
      <TimePickerSheet
        visible={open}
        title="Akşam yemeği saati"
        value={time}
        onSave={(value) => {
          setTime(value);
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
        saveLabel="Kaydet"
        cancelLabel="Vazgeç"
        labels={{ hourUp: 'Saati artır', hourDown: 'Saati azalt', minuteUp: 'Dakikayı artır', minuteDown: 'Dakikayı azalt' }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  options: { gap: space.ml },
  planBlock: { gap: space.x3 },
  fine: { ...typography.fine, color: colors.textMuted },
  centred: { textAlign: 'center' },
  consents: { marginTop: space.ml },
  stack: { gap: space.lg },
  sections: { gap: space.x4 },
  settings: { paddingVertical: 0, borderRadius: radius.panel },
  info: { gap: space.sm, borderRadius: radius.panel },
  infoTitle: { ...typography.heading, color: colors.text },
  infoText: { ...typography.bodySmall, color: colors.textMuted },
  accent: { color: colors.accent },
  dateRow: { flexDirection: 'row', gap: space.ml },
  dateCell: { flex: 1 },
  today: { flex: 1, backgroundColor: colors.canvas },
  todayContent: { gap: space.lg, paddingHorizontal: size.screenSide, paddingBottom: space.lg },
  greeting: { gap: space.xs, minHeight: 48, justifyContent: 'center' },
  dateLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dateText: { ...typography.caption, color: colors.season.winter },
  hello: { ...typography.greeting, color: colors.text },
  dayCard: { gap: space.xl, borderColor: WINTER_BORDER },
  mealCard: { gap: space.lg, padding: space.xxl, borderRadius: radius.card, backgroundColor: colors.accent },
  mealCardText: { gap: space.xs },
  mealCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  mealCardTitle: { ...typography.heading, letterSpacing: -0.18, flexShrink: 1, color: colors.onAccent },
  timePill: { paddingVertical: 3, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.canvas },
  timePillText: { ...typography.label, color: colors.accent },
  mealCardBody: { ...typography.bodySmallStrong, color: colors.onAccent },
  snapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    minHeight: size.touch,
    borderRadius: radius.controlSmall,
    backgroundColor: colors.canvas,
  },
  snapButtonText: { ...typography.buttonSecondary, color: colors.text },
  meals: { gap: space.xs },
  mealsTitle: { ...typography.itemTitle, marginBottom: space.xxs, color: colors.text },
  snap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xl,
    minHeight: 72,
    paddingHorizontal: 18,
    borderRadius: radius.panel,
    backgroundColor: colors.accent,
  },
  snapText: { flexShrink: 1, gap: space.xxs },
  snapTitle: { fontFamily: fontFamily[700], fontSize: 17, lineHeight: 20.4, color: colors.onAccent },
  snapSubtitle: { ...typography.caption, fontSize: 13, lineHeight: 16.9, color: colors.onAccent },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.ml },
  tile: {
    flexBasis: '40%',
    flexGrow: 1,
    justifyContent: 'center',
    gap: space.md,
    minHeight: 84,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.canvas,
  },
  tileText: { ...typography.buttonSecondary, color: colors.text },
  frequent: { gap: space.md },
  frequentTitle: { ...typography.noteStrong, color: colors.textMuted },
  quick: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    minHeight: size.button,
    paddingLeft: space.xxl,
    paddingRight: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.canvas,
  },
  quickText: { flexShrink: 1, gap: space.hair },
  quickTitle: { ...typography.itemTitle, color: colors.text },
  quickSubtitle: { ...typography.fine, color: colors.textMuted },
  quickAdd: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.line },
  changes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    paddingVertical: space.xl,
    borderRadius: radius.panel,
    backgroundColor: colors.canvas,
  },
  changesText: { ...typography.bodySmallStrong, lineHeight: 19.6, flexShrink: 1, color: colors.text },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 12, height: 12, borderRadius: radius.pill },
  dotUsed: { borderWidth: 2, borderColor: colors.lineStrong },
  dotLeft: { backgroundColor: colors.accent },
  actions: { gap: space.md },
});
