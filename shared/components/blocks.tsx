import React from 'react';
import { Pressable, ScrollView, TextInput, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { Check, ChevronRight, Minus, Plus, Search, type LucideIcon } from '../icons';
import { colors, font, radius, space, themed } from '../theme';
import type { PhotoName, ServiceImageName } from '../images';
import { tx } from '../i18n/tx';
import { BottomBar, Button, Chip, Photo, Row, ServiceImage, T, toneOf, type Tone } from './ui';

/** Larger pieces made from ui.tsx, shared by many screens. */

export function IconBox({ icon: Icon, tone = 'info', box = 38 }: { icon: LucideIcon; tone?: Tone; box?: number }) {
  const { fg, bg } = toneOf(tone);
  return (
    <View style={[styles.iconBox, { width: box, height: box, backgroundColor: bg }]}>
      <Icon size={Math.round(box * 0.5)} color={fg} strokeWidth={2} />
    </View>
  );
}

/** Photo, or the first letters of the name when there is none. */
export function Face({ photo, name, box = 46, round }: { photo?: PhotoName; name: string; box?: number; round?: boolean }) {
  if (photo) {
    return <Photo name={photo} width={box} height={box} round={round} label={name} />;
  }
  const letters = name
    .replace(/^DR\. /, '')
    .split(' ')
    .map(w => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <View
      accessible
      accessibilityLabel={name}
      style={[styles.iconBox, { width: box, height: box, backgroundColor: colors.tint, borderRadius: round ? box / 2 : radius.md }]}>
      <T size={box * 0.34} weight={700} color={colors.link}>
        {letters}
      </T>
    </View>
  );
}

/** List row: something on the left, two lines, something on the right. */
export function Item({
  left,
  title,
  text,
  right,
  onPress,
  first,
  color,
}: {
  left?: React.ReactNode;
  title: string;
  text?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  first?: boolean;
  color?: string;
}) {
  const body = (
    <>
      {left}
      <View style={styles.itemText}>
        <T size={13.5} weight={600} color={color}>
          {title}
        </T>
        {text ? (
          <T size={12} color={colors.sub}>
            {text}
          </T>
        ) : null}
      </View>
      {right === undefined && onPress ? <ChevronRight size={17} color={colors.sub} /> : right}
    </>
  );
  const style = [styles.item, !first && styles.itemLine];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [style, pressed && styles.pressed]}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

export function LinkText({ title, onPress, color = colors.link }: { title: string; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button">
      <T size={12.5} weight={600} color={color}>
        {title}
      </T>
    </Pressable>
  );
}

export function KV({ k, v, strong, color }: { k: string; v: string; strong?: boolean; color?: string }) {
  return (
    <Row style={styles.top}>
      <T color={colors.sub} style={styles.kvKey}>
        {k}
      </T>
      <T weight={strong ? 700 : 500} color={color} style={styles.kvValue}>
        {v}
      </T>
    </Row>
  );
}

export function Total({ k, v }: { k: string; v: string }) {
  return (
    <Row>
      <T size={14} weight={700} style={styles.fill}>
        {k}
      </T>
      <T size={15.5} weight={800}>
        {v}
      </T>
    </Row>
  );
}

/** Tabs with a line under the open one. */
export function Segments({ items, value, onChange }: { items: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <View style={styles.segments} accessibilityRole="tablist">
      {items.map((item, i) => (
        <Pressable
          key={item}
          onPress={() => onChange(i)}
          accessibilityRole="tab"
          accessibilityState={{ selected: i === value }}
          style={[styles.segment, i === value && styles.segmentOn]}>
          <T weight={i === value ? 700 : 500} color={i === value ? colors.link : colors.sub} numberOfLines={1}>
            {item}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

export function Radio({
  title,
  text,
  on,
  onPress,
  left,
  right,
}: {
  title: string;
  text?: string;
  on: boolean;
  onPress: () => void;
  left?: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={text ? `${title}. ${text}` : title}
      style={[styles.radio, on && styles.radioOn]}>
      {left}
      <View style={styles.itemText}>
        <T size={13.5} weight={600}>
          {title}
        </T>
        {text ? (
          <T size={12} color={colors.sub}>
            {text}
          </T>
        ) : null}
      </View>
      {right}
      <View style={[styles.dot, on && styles.dotOn]}>{on ? <View style={styles.dotIn} /> : null}</View>
    </Pressable>
  );
}

export type Option<K extends string = string> = { id: K; title: string };

export function Choices<K extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly Option<K>[];
  value: readonly K[];
  onChange: (id: K) => void;
}) {
  return (
    <View style={styles.wrap}>
      {items.map(i => (
        <Chip key={i.id} title={i.title} selected={value.includes(i.id)} onPress={() => onChange(i.id)} />
      ))}
    </View>
  );
}

/** Same chips on one line that scrolls sideways, under a header. */
export function FilterBar<K extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly Option<K>[];
  value: readonly K[];
  onChange: (id: K) => void;
}) {
  return (
    <View style={styles.filterBar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {items.map(i => (
          <Chip key={i.id} title={i.title} selected={value.includes(i.id)} onPress={() => onChange(i.id)} />
        ))}
      </ScrollView>
    </View>
  );
}

/** Button for a day, a time or a visit type. */
export function Slot({
  title,
  text,
  on,
  onPress,
  style,
}: {
  title: string;
  text?: string;
  on: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const color = on ? colors.white : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.slot, on && styles.slotOn, style]}>
      <T size={12.5} weight={600} color={color} numberOfLines={1}>
        {title}
      </T>
      {text ? (
        <T size={11} color={color} numberOfLines={1}>
          {text}
        </T>
      ) : null}
    </Pressable>
  );
}

/** Progress list. `done` is how many steps have happened. */
export function Steps({ items, done }: { items: readonly (readonly [title: string, time: string])[]; done: number }) {
  return (
    <View>
      {items.map(([title, time], i) => {
        const past = i < done;
        const last = i === items.length - 1;
        return (
          <View key={title} style={styles.step} accessible accessibilityLabel={`${title}. ${time}. ${past ? tx('Done') : tx('Not yet')}`}>
            <View style={styles.stepRail}>
              <View style={[styles.stepDot, past && styles.stepDotOn]}>
                {past ? <Check size={10} color={colors.white} strokeWidth={4} /> : null}
              </View>
              {last ? null : <View style={[styles.stepLine, i < done - 1 && styles.stepLineOn]} />}
            </View>
            <T weight={i === done - 1 ? 600 : 500} color={past ? colors.ink : colors.sub} style={[styles.fill, styles.stepText]}>
              {title}
            </T>
            <T size={11.5} color={colors.sub}>
              {time}
            </T>
          </View>
        );
      })}
    </View>
  );
}

/** The 4-digit code a person shows or reads out. */
export function Code({ value, box = 32 }: { value: string; box?: number }) {
  return (
    <View style={styles.code} accessible accessibilityLabel={[...value].join(' ')}>
      {[...value].map((d, i) => (
        <View key={i} style={[styles.codeDigit, { width: box, height: Math.round(box * 1.2) }]}>
          <T size={Math.round(box * 0.56)} weight={700} color={colors.deep} maxFontSizeMultiplier={1}>
            {d}
          </T>
        </View>
      ))}
    </View>
  );
}

export function Bar({ percent, color = colors.primary }: { percent: number; color?: string }) {
  return (
    <View style={styles.bar}>
      <View style={[styles.barIn, { width: `${Math.max(0, Math.min(100, percent))}%`, backgroundColor: color }]} />
    </View>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  right,
  autoFocus,
}: {
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  right?: React.ReactNode;
  autoFocus?: boolean;
}) {
  return (
    <View style={styles.search}>
      <Search size={17} color={colors.sub} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={colors.sub}
        autoFocus={autoFocus}
        returnKeyType="search"
        maxFontSizeMultiplier={1.4}
        style={styles.searchInput}
      />
      {right}
    </View>
  );
}

/** White strip under a header that holds a search box. */
export function SearchStrip({ children }: { children: React.ReactNode }) {
  return <View style={styles.searchStrip}>{children}</View>;
}

/** Equal columns. `inset` is everything outside the grid: page gutters, card padding. */
export function Grid({
  n,
  gap = 8,
  rowGap = gap,
  inset = space.gutter * 2,
  children,
}: {
  n: number;
  gap?: number;
  rowGap?: number;
  inset?: number;
  children: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - inset - gap * (n - 1)) / n);
  return (
    <View style={[styles.grid, { columnGap: gap, rowGap }]}>
      {React.Children.toArray(children).map((child, i) => (
        <View key={i} style={{ width: cell }}>
          {child}
        </View>
      ))}
    </View>
  );
}

export function Tile({
  image,
  title,
  onPress,
  height = 70,
}: {
  image: ServiceImageName;
  title: string;
  onPress?: () => void;
  height?: number;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => pressed && styles.pressed}>
      <ServiceImage name={image} box={height} wide />
      <T tight size={12} weight={600} style={styles.tileText} numberOfLines={2}>
        {title}
      </T>
    </Pressable>
  );
}

export function Card({
  children,
  on,
  style,
  onPress,
}: {
  children: React.ReactNode;
  on?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const all = [styles.card, on && styles.cardOn, style];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [all, pressed && styles.pressed]}>
      {children}
    </Pressable>
  ) : (
    <View style={all}>{children}</View>
  );
}

export function Rail({ children, gap = 10 }: { children: React.ReactNode; gap?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={[styles.rail, { gap }]}>
      {children}
    </ScrollView>
  );
}

/** Old price with a line through it. */
export function Was({ text }: { text: string }) {
  return (
    <T size={11.5} color={colors.sub} style={styles.was}>
      {text}
    </T>
  );
}

export function Stepper({ value, onChange, name }: { value: number; onChange: (n: number) => void; name: string }) {
  const button = (Icon: LucideIcon, label: string, change: number) => (
    <Pressable
      onPress={() => onChange(value + change)}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={styles.stepperButton}>
      <Icon size={16} color={colors.white} strokeWidth={2.5} />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {button(Minus, tx('Remove one {{name}}', { name }), -1)}
      <T weight={700} color={colors.white}>
        {value}
      </T>
      {button(Plus, tx('Add one {{name}}', { name }), 1)}
    </View>
  );
}

/** Bottom bar with an amount on the left and the main button on the right. */
export function PayBar({
  amount,
  text,
  textColor = colors.sub,
  button,
  onPress,
  disabled,
}: {
  amount: string;
  text?: string;
  textColor?: string;
  button: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <BottomBar>
      <View style={styles.payText}>
        <T size={17} weight={800}>
          {amount}
        </T>
        {text ? (
          <T size={11.5} weight={500} color={textColor} numberOfLines={2}>
            {text}
          </T>
        ) : null}
      </View>
      <Button title={button} onPress={onPress} disabled={disabled} style={styles.payButton} />
    </BottomBar>
  );
}

export function Empty({
  image,
  title,
  text,
  action,
  onAction,
}: {
  image: ServiceImageName;
  title: string;
  text?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <ServiceImage name={image} box={92} />
      <T size={16} weight={700} style={styles.center}>
        {title}
      </T>
      {text ? (
        <T color={colors.sub} style={styles.center}>
          {text}
        </T>
      ) : null}
      {action ? <Button small kind="outline" title={action} onPress={onAction} /> : null}
    </View>
  );
}

/** White panel that overlaps the bottom of a map. */
export function Panel({ children }: { children: React.ReactNode }) {
  return <View style={styles.panel}>{children}</View>;
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  top: { alignItems: 'flex-start' },
  pressed: { opacity: 0.7 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconBox: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, minHeight: 48 },
  itemLine: { borderTopWidth: 1, borderTopColor: colors.line },
  itemText: { flex: 1, minWidth: 0, gap: 1 },
  kvKey: { flexShrink: 0, maxWidth: '55%' },
  kvValue: { flex: 1, textAlign: 'right' },
  segments: { flexDirection: 'row', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line },
  segment: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
    paddingHorizontal: 3,
  },
  segmentOn: { borderBottomColor: colors.primary },
  radio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  radioOn: { borderColor: colors.primary, backgroundColor: colors.tint },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.field,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  dotOn: { borderColor: colors.primary },
  dotIn: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  filterBar: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line },
  filterRow: { gap: 7, paddingHorizontal: space.gutter, paddingVertical: 9 },
  slot: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.control,
    backgroundColor: colors.surface,
    paddingHorizontal: 4,
    gap: 1,
  },
  slotOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  step: { flexDirection: 'row', gap: 10 },
  stepRail: { alignItems: 'center' },
  stepDot: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.field,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepLine: { width: 2, flex: 1, minHeight: 14, backgroundColor: colors.line },
  stepLineOn: { backgroundColor: colors.primary },
  stepText: { paddingBottom: 12 },
  code: { flexDirection: 'row', gap: 5 },
  codeDigit: {
    borderRadius: radius.sm,
    backgroundColor: colors.tint,
    borderWidth: 1,
    borderColor: colors.tintLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: { height: 5, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  barIn: { height: 5, borderRadius: 3 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.control,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, minHeight: 42, fontFamily: font[400], fontSize: 14, color: colors.ink, padding: 0 },
  searchStrip: {
    backgroundColor: colors.surface,
    paddingHorizontal: space.gutter,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tileText: { textAlign: 'center', marginTop: 5 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, padding: 12, gap: 9 },
  cardOn: { borderWidth: 1.5, borderColor: colors.primary },
  bleed: { marginHorizontal: -space.gutter },
  rail: { paddingHorizontal: space.gutter },
  was: { textDecorationLine: 'line-through' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 88,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  stepperButton: { width: 30, height: 36, alignItems: 'center', justifyContent: 'center' },
  payText: { flex: 1, minWidth: 0, justifyContent: 'center' },
  payButton: { minWidth: 156 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 40, paddingHorizontal: 28 },
  panel: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    marginTop: -16,
    overflow: 'hidden',
    gap: space.section,
  },
}));
