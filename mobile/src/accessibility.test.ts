/**
 * Accessibility basics across every screen and component (task T159, first step).
 *
 * Reads the source of every .tsx file under mobile/app/ and mobile/src/components/
 * (not test files) and checks a few rules a screen reader needs. This is a static,
 * heuristic scan: it looks at JSX text, not at rendered output.
 *
 * What it CANNOT see (heuristic limits):
 * - Props passed through a spread ({...props}, {...input}) that set an accessibility
 *   attribute in a caller or in a shared component. A TextInput inside TextField.tsx
 *   is checked where it is defined (rule 3); a <TextField /> use is not re-checked.
 * - Whether an Image is "described" by a non-immediate ancestor's accessibility label.
 *   Rule 4 only recognises hiding on the Image itself or on an element that directly
 *   wraps it in the same tag block (and the explicit cases listed).
 * - Dynamic values: accessibilityLabel={someVar} counts as present; we cannot tell if
 *   the value is meaningful.
 * - Elements rendered by native/platform components outside these .tsx files.
 * - Conditional rendering / platform branches: every JSX element found is checked.
 *
 * Run from the project root: deno test -A mobile/src/accessibility.test.ts
 */
import { equal, ok } from "node:assert/strict";

// ---------------------------------------------------------------------------
// File collection (same shape as i18n/keys.test.ts)
// ---------------------------------------------------------------------------

const mobileDir = new URL("../", import.meta.url);

function isTestFileName(name: string): boolean {
  return /\.test\.|\.spec\./.test(name);
}

/** Every .tsx file under mobile/app/ and mobile/src/components/ except test files. */
function collectSourceFiles(): { path: string; text: string }[] {
  const out: { path: string; text: string }[] = [];
  const walk = (dir: URL, rel: string) => {
    for (const entry of Deno.readDirSync(dir)) {
      if (entry.isFile) {
        if (!entry.name.endsWith(".tsx") || isTestFileName(entry.name)) continue;
        out.push({ path: rel + entry.name, text: Deno.readTextFileSync(new URL(entry.name, dir)) });
      } else if (entry.isDirectory) {
        walk(new URL(`${entry.name}/`, dir), `${rel}${entry.name}/`);
      }
    }
  };
  walk(new URL("app/", mobileDir), "app/");
  walk(new URL("src/components/", mobileDir), "src/components/");
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

// ---------------------------------------------------------------------------
// Tiny JSX scanner (heuristic). It finds element opening tags, their props,
// and (for non-self-closing tags) the raw inner content up to the matching
// close tag for the same tag name.
// ---------------------------------------------------------------------------

export interface JsxProp {
  name: string;
  /** Raw value text (inside quotes or braces), or true for a boolean prop. */
  value: string | true;
}

export interface JsxElement {
  tag: string;
  /** 1-based line of the '<'. */
  line: number;
  props: JsxProp[];
  /** The raw prop/attribute text between tag name and closing '>' or '/>'. */
  propText: string;
  selfClosing: boolean;
  /** Inner content for non-self-closing elements (best-effort). */
  children: string;
  /** A short, stable signature of the opening tag used to match known findings. */
  signature: string;
}

function isNameChar(ch: string): boolean {
  return /[A-Za-z0-9_.:-]/.test(ch);
}

function skipWs(source: string, i: number): number {
  while (i < source.length && /\s/.test(source[i] ?? "")) i++;
  return i;
}

/** Read a quoted string starting at i; returns index just after the closing quote. */
function readQuoted(source: string, i: number): number {
  const quote = source[i] ?? '"';
  let j = i + 1;
  while (j < source.length) {
    const c = source[j] ?? "";
    if (c === "\\") {
      j += 2;
      continue;
    }
    if (c === quote) return j + 1;
    j++;
  }
  return j;
}

/** Read a brace-delimited expression starting at i ('{'); returns index just after '}'. */
function readBraced(source: string, i: number): number {
  let depth = 0;
  let j = i;
  while (j < source.length) {
    const c = source[j] ?? "";
    if (c === "'" || c === '"' || c === "`") {
      if (c === "`") {
        j = readTemplate(source, j);
      } else {
        j = readQuoted(source, j);
      }
      continue;
    }
    if (c === "{") {
      depth++;
      j++;
      continue;
    }
    if (c === "}") {
      depth--;
      j++;
      if (depth === 0) return j;
      continue;
    }
    // skip line comment
    if (c === "/" && source[j + 1] === "/") {
      while (j < source.length && source[j] !== "\n") j++;
      continue;
    }
    // skip block comment
    if (c === "/" && source[j + 1] === "*") {
      j += 2;
      while (j < source.length && !(source[j] === "*" && source[j + 1] === "/")) j++;
      j += 2;
      continue;
    }
    j++;
  }
  return j;
}

function readTemplate(source: string, i: number): number {
  // i points at opening backtick
  let j = i + 1;
  while (j < source.length) {
    const c = source[j] ?? "";
    if (c === "\\") {
      j += 2;
      continue;
    }
    if (c === "`") return j + 1;
    if (c === "$" && source[j + 1] === "{") {
      j = readBraced(source, j + 1);
      continue;
    }
    j++;
  }
  return j;
}

/**
 * Parse props from a tag starting after the tag name. Returns the prop list,
 * the raw prop text, the index of the closing '>' or '/>' and whether it is
 * self-closing.
 */
export function parseProps(
  source: string,
  start: number,
): { props: JsxProp[]; propText: string; end: number; selfClosing: boolean } {
  const props: JsxProp[] = [];
  let i = start;
  while (i < source.length) {
    i = skipWs(source, i);
    if (i >= source.length) break;
    // end of tag
    if (source[i] === "/" && source[i + 1] === ">") {
      return { props, propText: source.slice(start, i), end: i + 2, selfClosing: true };
    }
    if (source[i] === ">") {
      return { props, propText: source.slice(start, i), end: i + 1, selfClosing: false };
    }
    // JSX comment inside tag is rare but skip just in case
    if (source[i] === "{" && source[i + 1] === "/" && source[i + 2] === "*") {
      i = readBraced(source, i);
      continue;
    }
    // spread {...x}
    if (source[i] === "{") {
      i = readBraced(source, i);
      continue;
    }
    // prop name
    let j = i;
    while (j < source.length && isNameChar(source[j] ?? "")) j++;
    if (j === i) {
      // unknown char, skip to avoid infinite loop
      i++;
      continue;
    }
    const name = source.slice(i, j);
    i = skipWs(source, j);
    if (source[i] !== "=") {
      // boolean prop
      props.push({ name, value: true });
      continue;
    }
    i = skipWs(source, i + 1); // skip '='
    if (source[i] === "'" || source[i] === '"') {
      const end = readQuoted(source, i);
      props.push({ name, value: source.slice(i + 1, end - 1) });
      i = end;
      continue;
    }
    if (source[i] === "{") {
      const end = readBraced(source, i);
      props.push({ name, value: source.slice(i + 1, end - 1).trim() });
      i = end;
      continue;
    }
    // bare value (rare) - read until whitespace or >
    let k = i;
    while (k < source.length && !/\s/.test(source[k] ?? "") && source[k] !== ">" && source[k] !== "/") k++;
    props.push({ name, value: source.slice(i, k) });
    i = k;
  }
  return { props, propText: source.slice(start, i), end: i, selfClosing: false };
}

function lineOf(source: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i++) {
    if (source[i] === "\n") line++;
  }
  return line;
}

function normalizeSig(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 200);
}

function propValue(props: JsxProp[], name: string): string | true | undefined {
  return props.find((p) => p.name === name)?.value;
}

function isFalse(value: string | true | undefined): boolean {
  return value === "false";
}

function isNoHide(value: string | true | undefined): boolean {
  return value === "no" || value === "no-hide-descendants";
}

function isPressableTag(tag: string): boolean {
  return tag === "Pressable" || tag === "TouchableOpacity" || tag === "TouchableWithoutFeedback";
}

function isImageTag(tag: string): boolean {
  // expo-image is also imported/named Image in this codebase.
  return tag === "Image";
}

const CHECKED_TAGS = new Set([
  "Pressable",
  "TouchableOpacity",
  "TouchableWithoutFeedback",
  "TextInput",
  "Image",
]);

/**
 * Find the matching closing tag index for `tag` starting at `pos` (just after
 * the opening tag's '>'). Returns the index of '<' in the closing tag, or -1.
 */
function findClosingTag(source: string, tag: string, pos: number): number {
  let depth = 1;
  let i = pos;
  while (i < source.length) {
    const lt = source.indexOf("<", i);
    if (lt < 0) return -1;
    // comment {/**/} not a tag; skip
    // closing tag?
    if (source.startsWith(`</${tag}`, lt)) {
      // ensure full name match
      const after = lt + 2 + tag.length;
      const ch = source[after] ?? "";
      if (!isNameChar(ch)) {
        depth--;
        if (depth === 0) return lt;
        // skip past this closing tag
        const gt = source.indexOf(">", after);
        i = gt < 0 ? after : gt + 1;
        continue;
      }
    }
    // opening tag?
    if (source.startsWith(`<${tag}`, lt)) {
      const after = lt + 1 + tag.length;
      const ch = source[after] ?? "";
      if (!isNameChar(ch)) {
        // parse to see if self-closing
        const parsed = parseProps(source, after);
        if (!parsed.selfClosing) depth++;
        i = parsed.end;
        continue;
      }
    }
    i = lt + 1;
  }
  return -1;
}

/** Does inner JSX contain a <Text ...> or <Text> element? */
export function containsTextElement(children: string): boolean {
  // <Text> or <Text ...> but not <TextField or <TextInput
  return /<Text\b(?![A-Za-z0-9_])/.test(children);
}

/** Does inner JSX contain a component with a label prop that has a value? */
export function containsLabelProp(children: string): boolean {
  // matches label="..." or label={...} or label={'...'}
  return /\blabel\s*=\s*(?:"[^"]+"|'[^']+'|\{[^}]+\})/.test(children);
}

/**
 * Children we can't see through: a bare expression reference like `{content}`
 * or `{children}` with no JSX tags. We can't claim it has no words.
 */
export function containsOpaqueExpression(children: string): boolean {
  const trimmed = children.trim();
  if (!trimmed) return false;
  // no JSX element tags at all, but has an expression -> opaque
  const hasTag = /<[A-Za-z]/.test(trimmed);
  if (hasTag) return false;
  return /\{[^}]+\}/.test(trimmed);
}

/**
 * Extract elements of interest from a TSX source. Also returns ALL opening tags
 * for rule 5 scanning.
 */
export function extractElements(
  _path: string,
  source: string,
): { elements: JsxElement[]; allTags: JsxElement[]; imageHiddenByAncestor: Set<number> } {
  const elements: JsxElement[] = [];
  const allTags: JsxElement[] = [];
  // stack of ancestors for "sits inside element with..." (rule 4)
  const ancestors: { tag: string; props: JsxProp[]; end: number }[] = [];
  // indices in `elements` of Image tags that sit inside a hiding ancestor
  const imageHiddenByAncestor = new Set<number>();

  const isTruthyBoolProp = (props: JsxProp[], name: string): boolean => {
    const v = propValue(props, name);
    if (v === undefined) return false;
    if (v === true) return true; // bare prop
    const s = String(v).trim();
    return s === "true" || s === "{true}";
  };
  const ancestorHides = () =>
    ancestors.some((a) =>
      isTruthyBoolProp(a.props, "accessibilityElementsHidden") ||
      isNoHide(propValue(a.props, "importantForAccessibility"))
    );

  let i = 0;
  while (i < source.length) {
    // pop ancestors whose range ended
    while (ancestors.length > 0 && (ancestors[ancestors.length - 1]?.end ?? -1) <= i) {
      ancestors.pop();
    }

    const lt = source.indexOf("<", i);
    if (lt < 0) break;

    // skip closing tags
    if (source[lt + 1] === "/") {
      i = lt + 2;
      continue;
    }
    // skip comments / doctype-ish
    if (source[lt + 1] === "!" || source[lt + 1] === "?") {
      i = lt + 2;
      continue;
    }

    // read tag name
    let j = lt + 1;
    while (j < source.length && isNameChar(source[j] ?? "")) j++;
    const tag = source.slice(lt + 1, j);
    if (tag === "" || !/[A-Za-z]/.test(tag[0] ?? "")) {
      i = lt + 1;
      continue;
    }

    const parsed = parseProps(source, j);
    const line = lineOf(source, lt);
    const openText = source.slice(lt, parsed.end);
    const signature = normalizeSig(openText);

    let children = "";
    if (!parsed.selfClosing) {
      const closeIdx = findClosingTag(source, tag, parsed.end);
      if (closeIdx >= 0) {
        children = source.slice(parsed.end, closeIdx);
        // push as ancestor so nested elements can see it
        ancestors.push({ tag, props: parsed.props, end: closeIdx });
      }
    }

    const el: JsxElement = {
      tag,
      line,
      props: parsed.props,
      propText: parsed.propText,
      selfClosing: parsed.selfClosing,
      children,
      signature,
    };

    allTags.push(el);
    if (CHECKED_TAGS.has(tag)) {
      const idx = elements.length;
      elements.push(el);
      if (isImageTag(tag) && ancestorHides()) imageHiddenByAncestor.add(idx);
    }

    i = parsed.end;
  }

  return { elements, allTags, imageHiddenByAncestor };
}

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

export type RuleId =
  | "pressable-needs-role"
  | "pressable-needs-name"
  | "textinput-needs-name"
  | "image-needs-alt-or-hidden"
  | "text-must-scale"
  | "animation-respects-reduce-motion";

export interface Finding {
  rule: RuleId;
  file: string;
  line: number;
  tag: string;
  /** Stable identifier: normalized opening-tag text. Used to match known findings. */
  signature: string;
  message: string;
}

function propTextHas(props: JsxProp[], name: string): boolean {
  return props.some((p) => p.name === name);
}

function hasAccessibilityName(props: JsxProp[]): boolean {
  // accessibilityLabel or aria-label present (any value, including dynamic expression)
  if (propTextHas(props, "accessibilityLabel")) return true;
  if (propTextHas(props, "aria-label")) return true;
  return false;
}

function isHiddenFromTree(props: JsxProp[]): boolean {
  // accessible={false}
  if (isFalse(propValue(props, "accessible"))) return true;
  // importantForAccessibility="no" / "no-hide-descendants"
  if (isNoHide(propValue(props, "importantForAccessibility"))) return true;
  return false;
}

function hasRole(props: JsxProp[]): boolean {
  return propTextHas(props, "accessibilityRole") || propTextHas(props, "role");
}

function parseNumberLiteral(raw: string | true | undefined): number | undefined {
  if (raw === undefined || raw === true) return undefined;
  const s = String(raw).trim();
  // handle {1.2} or 1.2 or {1}
  const m = s.match(/^-?\d+(?:\.\d+)?$/);
  if (!m) return undefined;
  return Number(s);
}

export function checkElements(
  file: string,
  elements: JsxElement[],
  allTags: JsxElement[],
  imageHiddenByAncestor: Set<number>,
): Finding[] {
  const findings: Finding[] = [];
  const push = (rule: RuleId, el: JsxElement, message: string) => {
    findings.push({ rule, file, line: el.line, tag: el.tag, signature: el.signature, message });
  };

  // index of elements for image ancestor lookup
  const elementIndex = new Map<JsxElement, number>();
  elements.forEach((el, idx) => elementIndex.set(el, idx));

  for (const el of elements) {
    if (isPressableTag(el.tag)) {
      // Rule 1: pressable says what it is
      if (!hasRole(el.props) && !isHiddenFromTree(el.props)) {
        push("pressable-needs-role", el, `<${el.tag}> has no accessibilityRole/role and is not hidden from accessibility`);
      }

      // Rule 2: pressable with no words in it has a name
      const hasWords = !el.selfClosing && (
        containsTextElement(el.children) ||
        containsLabelProp(el.children) ||
        containsOpaqueExpression(el.children)
      );
      if (!hasWords && !hasAccessibilityName(el.props) && !isHiddenFromTree(el.props)) {
        push("pressable-needs-name", el, `<${el.tag}> has no visible text/label child and no accessibilityLabel`);
      }
    }

    if (el.tag === "TextInput") {
      // Rule 3: text field has a name
      if (!hasAccessibilityName(el.props)) {
        push("textinput-needs-name", el, `<TextInput> has no accessibilityLabel/aria-label (placeholder does not count)`);
      }
    }

    if (isImageTag(el.tag)) {
      // Rule 4: picture is described or hidden
      const hasLabel = hasAccessibilityName(el.props);
      const hiddenSelf = isFalse(propValue(el.props, "accessible"));
      const hiddenByAncestor = imageHiddenByAncestor.has(elementIndex.get(el) ?? -1);
      if (!hasLabel && !hiddenSelf && !hiddenByAncestor) {
        push("image-needs-alt-or-hidden", el, `<Image> has no accessibilityLabel and is not hidden`);
      }
    }
  }

  // Rule 5: text may grow - scan ALL tags (not just the checked set)
  for (const el of allTags) {
    const afs = propValue(el.props, "allowFontScaling");
    if (afs !== undefined && isFalse(afs)) {
      push("text-must-scale", el, `<${el.tag}> sets allowFontScaling={false}`);
    }
    const mfs = propValue(el.props, "maxFontSizeMultiplier");
    if (mfs !== undefined) {
      const n = parseNumberLiteral(mfs);
      if (n !== undefined && n < 1.3) {
        push("text-must-scale", el, `<${el.tag}> sets maxFontSizeMultiplier={${n}} (below 1.3)`);
      }
    }
  }

  return findings;
}

// ---------------------------------------------------------------------------
// Rule 6: motion respects the phone's "Reduce Motion" setting (FR-152).
// This rule reads the file's text, not its JSX: a file that starts an
// animation must read the shared hook, or be a listed exception.
// ---------------------------------------------------------------------------

/** Calls that start an animation. */
export const ANIMATION_START =
  /\b(?:Animated\.(?:timing|spring|loop)|withTiming|withSpring|withRepeat|LayoutAnimation)\b/;

/** The shared hook of mobile/src/lib/motion.ts. */
export const REDUCE_MOTION_HOOK = /\buseReduceMotion\b/;

/**
 * Files allowed to animate without the hook, each for a stated reason. Keep it short.
 */
export const MOTION_EXCEPTIONS: { file: string; why: string }[] = [
  {
    file: "app/(tabs)/menu.tsx",
    why:
      "the ring while a menu is prepared is a progress indicator (information, not decoration), so it keeps turning at the same speed",
  },
];

/**
 * Rule 6: a file that starts an animation also reads useReduceMotion, unless it is an
 * exception. Heuristic, like the JSX rules: it cannot tell a call from a mention in a comment.
 */
export function checkMotion(file: string, source: string): Finding[] {
  const animation = ANIMATION_START.exec(source);
  if (animation === null) return [];
  if (REDUCE_MOTION_HOOK.test(source)) return [];
  if (MOTION_EXCEPTIONS.some((exception) => exception.file === file)) return [];
  return [
    {
      rule: "animation-respects-reduce-motion",
      file,
      line: lineOf(source, animation.index),
      tag: animation[0],
      signature: normalizeSig(animation[0]),
      message: `${animation[0]} starts an animation but the file does not use useReduceMotion (and is not a listed exception)`,
    },
  ];
}

// ---------------------------------------------------------------------------
// Known findings (the suite stays green while the list is visible).
// Each entry is matched by rule + file + signature (NOT line number, which moves).
// To refresh: run the test, read the "unexpected finding" lines, and add them here
// with the signature printed by the test.
// ---------------------------------------------------------------------------

export interface KnownFinding {
  rule: RuleId;
  file: string;
  /** Normalized opening-tag text (see normalizeSig / element.signature). */
  signature: string;
  /** The line when this was recorded (informational only; not used for matching). */
  line: number;
  note?: string;
}

// Empty: every finding recorded here has been fixed. Add an entry only for a finding
// deliberately left open, matched by rule + file + signature.
const KNOWN_FINDINGS: KnownFinding[] = [];

function isKnown(known: KnownFinding[], f: Finding): boolean {
  return known.some((k) => k.rule === f.rule && k.file === f.file && k.signature === f.signature);
}

// ---------------------------------------------------------------------------
// Main scan
// ---------------------------------------------------------------------------

Deno.test("accessibility basics: scan screens and components", () => {
  const files = collectSourceFiles();
  const allFindings: Finding[] = [];
  let pressableCount = 0;
  let textInputCount = 0;
  let imageCount = 0;
  let allTagCount = 0;

  for (const file of files) {
    const { elements, allTags, imageHiddenByAncestor } = extractElements(file.path, file.text);
    allTagCount += allTags.length;
    for (const el of elements) {
      if (isPressableTag(el.tag)) pressableCount++;
      if (el.tag === "TextInput") textInputCount++;
      if (isImageTag(el.tag)) imageCount++;
    }
    allFindings.push(...checkElements(file.path, elements, allTags, imageHiddenByAncestor));
    allFindings.push(...checkMotion(file.path, file.text));
  }

  // Summary line (always printed).
  const byRule: Record<RuleId, number> = {
    "pressable-needs-role": 0,
    "pressable-needs-name": 0,
    "textinput-needs-name": 0,
    "image-needs-alt-or-hidden": 0,
    "text-must-scale": 0,
    "animation-respects-reduce-motion": 0,
  };
  for (const f of allFindings) byRule[f.rule]++;

  console.log(
    `a11y scan: ${files.length} files, ${allTagCount} jsx tags checked; elements: pressables=${pressableCount}, textInputs=${textInputCount}, images=${imageCount} | known findings by rule: pressable-needs-role=${byRule["pressable-needs-role"]}, pressable-needs-name=${byRule["pressable-needs-name"]}, textinput-needs-name=${byRule["textinput-needs-name"]}, image-needs-alt-or-hidden=${byRule["image-needs-alt-or-hidden"]}, text-must-scale=${byRule["text-must-scale"]}, animation-respects-reduce-motion=${byRule["animation-respects-reduce-motion"]} (total ${allFindings.length})`,
  );

  // Report every finding (so the list is visible in output).
  for (const f of allFindings) {
    const known = isKnown(KNOWN_FINDINGS, f);
    console.log(`${known ? "known" : "NEW"}  ${f.rule}  ${f.file}:${f.line}  ${f.signature}`);
  }

  // Fail on any finding not in the known list.
  const unexpected = allFindings.filter((f) => !isKnown(KNOWN_FINDINGS, f));
  for (const f of unexpected) {
    console.log(
      `unexpected finding: ${f.rule}  ${f.file}:${f.line}  ${f.message}\n  signature: ${f.signature}`,
    );
  }
  equal(
    unexpected.length,
    0,
    `Found ${unexpected.length} new accessibility finding(s) not in KNOWN_FINDINGS (see lines above). Add them to KNOWN_FINDINGS with their signature, or fix them.`,
  );

  // Also fail if a known finding no longer exists (keeps the list honest).
  // Match by rule+file+signature.
  const stale = KNOWN_FINDINGS.filter(
    (k) => !allFindings.some((f) => f.rule === k.rule && f.file === k.file && f.signature === k.signature),
  );
  for (const k of stale) {
    console.log(`stale known finding (no longer found): ${k.rule}  ${k.file}:${k.line}  ${k.signature}`);
  }
  equal(stale.length, 0, `${stale.length} known finding(s) are stale; remove them from KNOWN_FINDINGS.`);
});

// ---------------------------------------------------------------------------
// Unit tests: extraction can fail (one pass + one fail per rule)
// ---------------------------------------------------------------------------

function findingsFor(snippet: string, file = "test.tsx"): Finding[] {
  const { elements, allTags, imageHiddenByAncestor } = extractElements(file, snippet);
  return checkElements(file, elements, allTags, imageHiddenByAncestor);
}

function hasRule(findings: Finding[], rule: RuleId): boolean {
  return findings.some((f) => f.rule === rule);
}

Deno.test("rule 1 pressable-needs-role: fails when Pressable has no role and not hidden", () => {
  const bad = `<Pressable onPress={fn}><Text>Hi</Text></Pressable>`;
  const good = `<Pressable onPress={fn} accessibilityRole="button"><Text>Hi</Text></Pressable>`;
  ok(hasRule(findingsFor(bad), "pressable-needs-role"));
  ok(!hasRule(findingsFor(good), "pressable-needs-role"));
});

Deno.test("rule 1 pressable-needs-role: hidden pressable passes", () => {
  const hidden = `<Pressable onPress={fn} accessible={false}><Text>Hi</Text></Pressable>`;
  ok(!hasRule(findingsFor(hidden), "pressable-needs-role"));
});

Deno.test("rule 2 pressable-needs-name: fails when icon-only pressable has no label", () => {
  const bad = `<Pressable accessibilityRole="button" onPress={fn}><Icon name="close" /></Pressable>`;
  const good = `<Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={fn}><Icon name="close" /></Pressable>`;
  ok(hasRule(findingsFor(bad), "pressable-needs-name"));
  ok(!hasRule(findingsFor(good), "pressable-needs-name"));
});

Deno.test("rule 2 pressable-needs-name: pressable with Text child passes", () => {
  const good = `<Pressable accessibilityRole="button" onPress={fn}><Text>Save</Text></Pressable>`;
  ok(!hasRule(findingsFor(good), "pressable-needs-name"));
});

Deno.test("rule 3 textinput-needs-name: fails when TextInput has no accessibilityLabel", () => {
  const bad = `<TextInput placeholder="Email" value={v} />`;
  const good = `<TextInput accessibilityLabel="Email" placeholder="Email" value={v} />`;
  ok(hasRule(findingsFor(bad), "textinput-needs-name"));
  ok(!hasRule(findingsFor(good), "textinput-needs-name"));
});

Deno.test("rule 3 textinput-needs-name: aria-label also counts", () => {
  const good = `<TextInput aria-label="Email" value={v} />`;
  ok(!hasRule(findingsFor(good), "textinput-needs-name"));
});

Deno.test("rule 4 image-needs-alt-or-hidden: fails when Image has no label and not hidden", () => {
  const bad = `<Image source={src} style={s} />`;
  const goodLabel = `<Image source={src} accessibilityLabel="Meal photo" />`;
  const goodHidden = `<Image source={src} accessible={false} />`;
  ok(hasRule(findingsFor(bad), "image-needs-alt-or-hidden"));
  ok(!hasRule(findingsFor(goodLabel), "image-needs-alt-or-hidden"));
  ok(!hasRule(findingsFor(goodHidden), "image-needs-alt-or-hidden"));
});

Deno.test("rule 4 image-needs-alt-or-hidden: Image inside accessibilityElementsHidden ancestor passes", () => {
  const good = `<View accessibilityElementsHidden><Image source={src} /></View>`;
  ok(!hasRule(findingsFor(good), "image-needs-alt-or-hidden"));
});

Deno.test("rule 5 text-must-scale: fails on allowFontScaling={false}", () => {
  const bad = `<Text allowFontScaling={false}>Hi</Text>`;
  const good = `<Text>Hi</Text>`;
  ok(hasRule(findingsFor(bad), "text-must-scale"));
  ok(!hasRule(findingsFor(good), "text-must-scale"));
});

Deno.test("rule 5 text-must-scale: fails on maxFontSizeMultiplier below 1.3", () => {
  const bad = `<Text maxFontSizeMultiplier={1}>Big</Text>`;
  const borderline = `<Text maxFontSizeMultiplier={1.2}>Big</Text>`;
  const good = `<Text maxFontSizeMultiplier={1.5}>Big</Text>`;
  ok(hasRule(findingsFor(bad), "text-must-scale"));
  ok(hasRule(findingsFor(borderline), "text-must-scale"));
  ok(!hasRule(findingsFor(good), "text-must-scale"));
});

Deno.test("extraction: finds nested pressable children text", () => {
  const src = `<Pressable accessibilityRole="button" onPress={fn}><View><Text>OK</Text></View></Pressable>`;
  const findings = findingsFor(src);
  ok(!hasRule(findings, "pressable-needs-name"));
});

function motionFindingsFor(source: string, file = "test.tsx"): Finding[] {
  return checkMotion(file, source);
}

Deno.test("rule 6 animation-respects-reduce-motion: fails when a file animates without the hook", () => {
  const bad = `Animated.timing(shown, { toValue: 1, duration: 200 }).start();`;
  const good = `const reduced = useReduceMotion();\nAnimated.timing(shown, { toValue: 1, duration: reduced ? 0 : 200 }).start();`;
  ok(hasRule(motionFindingsFor(bad), "animation-respects-reduce-motion"));
  ok(!hasRule(motionFindingsFor(good), "animation-respects-reduce-motion"));
});

Deno.test("rule 6 animation-respects-reduce-motion: the spinner exception and every animation form", () => {
  const spinner = `Animated.loop(Animated.timing(turn, { toValue: 1, duration: 1000 })).start();`;
  ok(!hasRule(motionFindingsFor(spinner, "app/(tabs)/menu.tsx"), "animation-respects-reduce-motion"));
  ok(hasRule(motionFindingsFor(spinner, "app/(tabs)/other.tsx"), "animation-respects-reduce-motion"));
  for (const call of ["withTiming(v)", "withSpring(v)", "withRepeat(v)", "LayoutAnimation.configureNext(c)"]) {
    ok(hasRule(motionFindingsFor(call), "animation-respects-reduce-motion"), call);
  }
});
