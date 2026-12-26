export type SttProviderChoice =
  | 'auto_korean_best'
  | 'pc_qwen3_asr'
  | 'pc_zipformer_ko'
  | 'pc_whisper_ko'
  | 'pc_sensevoice_ko'
  | 'ondevice_sherpa_zipformer_ko'
  | 'ondevice_sherpa_streaming_ko'
  | 'ondevice_sherpa_qwen3_asr'
  | 'ondevice_sherpa_sensevoice_ko'
  | 'mlkit_system'
  | 'browser_web_speech';

export type TtsProviderChoice =
  | 'auto_korean_best'
  | 'pc_zonos3_clone'
  | 'pc_supertonic3_ko'
  | 'pc_external_clone'
  | 'ondevice_supertonic3_ko'
  | 'elevenlabs_direct'
  | 'mlkit_system'
  | 'browser_web_speech';

export type ElevenLabsModelChoice =
  | 'eleven_flash_v2_5'
  | 'eleven_turbo_v2_5'
  | 'eleven_multilingual_v2'
  | 'eleven_v3';

export type SpeechQuoteFilterChoice = 'none' | 'double' | 'single' | 'both';

export type ExternalCloneApiFormatChoice = 'openai_speech' | 'gpt_sovits_v2' | 'cosyvoice';

export const DEFAULT_KOREAN_VOICE_TEST_SAMPLE =
  '오늘은 2026년 12월 27일, 오전 2시 35분이에요. 비타민C 500mg을 하루 2번, 3.5% 할인된 1만 2천 원에 샀어요. 구독자 1.2만 명 기념 PDF 파일은 010-1234-5678로 문의 주세요.';

export const KOREAN_VOICE_TEST_PRESETS: ReadonlyArray<{ id: string; label: string; text: string }> = [
  {
    id: 'numbers_units',
    label: '숫자·단위 발음',
    text: DEFAULT_KOREAN_VOICE_TEST_SAMPLE,
  },
  {
    id: 'quotes_dialogue',
    label: '따옴표 대사 확인',
    text: '조용히 찻잔을 내려놓으며 미소 지었다. "선생님, 오늘 일정은 오후 3시 30분부터예요." \'사실 조금 더 이야기하고 싶은데.\'',
  },
  {
    id: 'natural_greeting',
    label: '일상 인사',
    text: '"안녕하세요, 선생님. 오늘 하루도 무리하지 마시고 저랑 천천히 이야기 나눠요."',
  },
];

export interface CharacterVoiceProfile {
  mode: 'inherit' | 'cloned_voice' | 'preset_voice' | 'elevenlabs_direct';
  voiceBankId?: string;
  localVoiceBlobId?: string;
  sampleLabel?: string;
  promptText?: string;
  supertonicSpeakerId?: number;
  elevenLabsVoiceId?: string;
  elevenLabsModelId?: ElevenLabsModelChoice;
  speed?: number;
  pitch?: number;
  readNarration?: boolean;
  quoteFilter?: 'inherit' | SpeechQuoteFilterChoice;
  autoPlayReplies?: boolean;
}

export interface VoiceRoutingConfig {
  enabled: boolean;
  sttProvider: SttProviderChoice;
  ttsProvider: TtsProviderChoice;
  koreanLanguageLock: boolean;
  readNarrationByDefault: boolean;
  quoteFilter: SpeechQuoteFilterChoice;
  previewSampleText: string;
  autoPlayAssistantReplies: boolean;
  supertonicSpeakerId: number;
  supertonicSteps: number;
  externalCloneApiUrl: string;
  externalCloneApiFormat: ExternalCloneApiFormatChoice;
  elevenLabsApiKey: string;
  elevenLabsVoiceId: string;
  elevenLabsVoiceName: string;
  elevenLabsModelId: ElevenLabsModelChoice;
}

export const DEFAULT_KOREAN_VOICE_ROUTING: VoiceRoutingConfig = {
  enabled: true,
  sttProvider: 'auto_korean_best',
  ttsProvider: 'auto_korean_best',
  koreanLanguageLock: true,
  readNarrationByDefault: false,
  quoteFilter: 'none',
  previewSampleText: DEFAULT_KOREAN_VOICE_TEST_SAMPLE,
  autoPlayAssistantReplies: false,
  supertonicSpeakerId: 0,
  supertonicSteps: 6,
  externalCloneApiUrl: '',
  externalCloneApiFormat: 'openai_speech',
  elevenLabsApiKey: '',
  elevenLabsVoiceId: '',
  elevenLabsVoiceName: '',
  elevenLabsModelId: 'eleven_flash_v2_5',
};

const VALID_STT_PROVIDERS = new Set<SttProviderChoice>([
  'auto_korean_best',
  'pc_qwen3_asr',
  'pc_zipformer_ko',
  'pc_whisper_ko',
  'pc_sensevoice_ko',
  'ondevice_sherpa_zipformer_ko',
  'ondevice_sherpa_streaming_ko',
  'ondevice_sherpa_qwen3_asr',
  'ondevice_sherpa_sensevoice_ko',
  'mlkit_system',
  'browser_web_speech',
]);

const VALID_TTS_PROVIDERS = new Set<TtsProviderChoice>([
  'auto_korean_best',
  'pc_zonos3_clone',
  'pc_supertonic3_ko',
  'pc_external_clone',
  'ondevice_supertonic3_ko',
  'elevenlabs_direct',
  'mlkit_system',
  'browser_web_speech',
]);

const VALID_ELEVENLABS_MODELS = new Set<ElevenLabsModelChoice>([
  'eleven_flash_v2_5',
  'eleven_turbo_v2_5',
  'eleven_multilingual_v2',
  'eleven_v3',
]);

const VALID_SPEECH_QUOTE_FILTERS = new Set<SpeechQuoteFilterChoice>([
  'none',
  'double',
  'single',
  'both',
]);

const VALID_EXTERNAL_FORMATS = new Set<ExternalCloneApiFormatChoice>([
  'openai_speech',
  'gpt_sovits_v2',
  'cosyvoice',
]);

export function normalizeElevenLabsModelId(raw?: string | null): ElevenLabsModelChoice {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  const mapped = trimmed === 'eleven_v4_turbo' ? 'eleven_turbo_v2_5' : trimmed;
  return VALID_ELEVENLABS_MODELS.has(mapped as ElevenLabsModelChoice)
    ? (mapped as ElevenLabsModelChoice)
    : DEFAULT_KOREAN_VOICE_ROUTING.elevenLabsModelId;
}

export function sanitizeVoiceRoutingConfig(
  input?: Partial<VoiceRoutingConfig> | null
): VoiceRoutingConfig {
  const src = input && typeof input === 'object' ? input : {};
  const speakerRaw =
    typeof src.supertonicSpeakerId === 'number' && Number.isFinite(src.supertonicSpeakerId)
      ? Math.round(src.supertonicSpeakerId)
      : DEFAULT_KOREAN_VOICE_ROUTING.supertonicSpeakerId;
  const stepsRaw =
    typeof src.supertonicSteps === 'number' && Number.isFinite(src.supertonicSteps)
      ? Math.round(src.supertonicSteps)
      : DEFAULT_KOREAN_VOICE_ROUTING.supertonicSteps;
  const sampleRaw = typeof src.previewSampleText === 'string' ? src.previewSampleText.trim() : '';
  const previewSampleText = sampleRaw
    ? sampleRaw.slice(0, 600).trim() || DEFAULT_KOREAN_VOICE_TEST_SAMPLE
    : DEFAULT_KOREAN_VOICE_TEST_SAMPLE;

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_KOREAN_VOICE_ROUTING.enabled,
    sttProvider:
      typeof src.sttProvider === 'string' && VALID_STT_PROVIDERS.has(src.sttProvider as SttProviderChoice)
        ? (src.sttProvider as SttProviderChoice)
        : DEFAULT_KOREAN_VOICE_ROUTING.sttProvider,
    ttsProvider:
      typeof src.ttsProvider === 'string' && VALID_TTS_PROVIDERS.has(src.ttsProvider as TtsProviderChoice)
        ? (src.ttsProvider as TtsProviderChoice)
        : DEFAULT_KOREAN_VOICE_ROUTING.ttsProvider,
    koreanLanguageLock:
      typeof src.koreanLanguageLock === 'boolean'
        ? src.koreanLanguageLock
        : DEFAULT_KOREAN_VOICE_ROUTING.koreanLanguageLock,
    readNarrationByDefault:
      typeof src.readNarrationByDefault === 'boolean'
        ? src.readNarrationByDefault
        : DEFAULT_KOREAN_VOICE_ROUTING.readNarrationByDefault,
    quoteFilter:
      typeof src.quoteFilter === 'string' &&
      VALID_SPEECH_QUOTE_FILTERS.has(src.quoteFilter as SpeechQuoteFilterChoice)
        ? (src.quoteFilter as SpeechQuoteFilterChoice)
        : DEFAULT_KOREAN_VOICE_ROUTING.quoteFilter,
    previewSampleText,
    autoPlayAssistantReplies:
      typeof src.autoPlayAssistantReplies === 'boolean'
        ? src.autoPlayAssistantReplies
        : DEFAULT_KOREAN_VOICE_ROUTING.autoPlayAssistantReplies,
    supertonicSpeakerId: Math.max(0, Math.min(9, speakerRaw)),
    supertonicSteps: Math.max(4, Math.min(12, stepsRaw)),
    externalCloneApiUrl:
      typeof src.externalCloneApiUrl === 'string' ? src.externalCloneApiUrl.trim().replace(/\/+$/, '') : '',
    externalCloneApiFormat:
      typeof src.externalCloneApiFormat === 'string' &&
      VALID_EXTERNAL_FORMATS.has(src.externalCloneApiFormat as ExternalCloneApiFormatChoice)
        ? (src.externalCloneApiFormat as ExternalCloneApiFormatChoice)
        : DEFAULT_KOREAN_VOICE_ROUTING.externalCloneApiFormat,
    elevenLabsApiKey: typeof src.elevenLabsApiKey === 'string' ? src.elevenLabsApiKey.trim() : '',
    elevenLabsVoiceId: typeof src.elevenLabsVoiceId === 'string' ? src.elevenLabsVoiceId.trim() : '',
    elevenLabsVoiceName: typeof src.elevenLabsVoiceName === 'string' ? src.elevenLabsVoiceName.trim() : '',
    elevenLabsModelId: normalizeElevenLabsModelId(src.elevenLabsModelId),
  };
}

export interface ExtractKoreanSpeakableOptions {
  readNarration?: boolean;
  preserveExpressiveTags?: boolean;
  quoteFilter?: SpeechQuoteFilterChoice;
}

const EXPR_PLACEHOLDERS: Record<string, string> = {
  laugh: '__RONA_VOICE_LAUGH__',
  sigh: '__RONA_VOICE_SIGH__',
  breath: '__RONA_VOICE_BREATH__',
};

const EXPR_RESTORE: Record<string, string> = {
  __RONA_VOICE_LAUGH__: '<laugh>',
  __RONA_VOICE_SIGH__: '<sigh>',
  __RONA_VOICE_BREATH__: '<breath>',
};

function hasSpeakableChars(text: string): boolean {
  const cleaned = text.replace(/<(?:laugh|sigh|breath)>/gi, '').replace(/__RONA_VOICE_[A-Z]+__/g, '');
  return /[가-힣a-zA-Z0-9]/.test(cleaned);
}

function stripNestedParentheses(input: string): string {
  let prev = input;
  for (let i = 0; i < 6; i++) {
    const next = prev.replace(/\([^()]*\)/g, ' ').replace(/（[^（）]*）/g, ' ');
    if (next === prev) break;
    prev = next;
  }
  return prev;
}

function stripAsteriskActionNarration(input: string): string {
  return input
    .replace(/\*\*([^*\n]+?)\*\*/g, '$1')
    .replace(/\*([^*\r\n]+?)\*/g, ' ')
    .replace(/\*([^*]+?)\*/g, ' ');
}

function normalizeSpeakableSpacing(input: string): string {
  return input
    .replace(/[…]+/g, '…')
    .replace(/\.{3,}/g, '…')
    .replace(/[~～]{2,}/g, '~')
    .replace(/([!?])\1{2,}/g, '$1$1')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/[ \t]*\r?\n[ \t]*/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function normalizeQuoteFilter(raw?: SpeechQuoteFilterChoice): SpeechQuoteFilterChoice {
  return raw && VALID_SPEECH_QUOTE_FILTERS.has(raw) ? raw : 'none';
}

function getClosingQuoteChar(ch: string, quoteFilter: SpeechQuoteFilterChoice): string | null {
  if (quoteFilter === 'double' || quoteFilter === 'both') {
    if (ch === '"') return '"';
    if (ch === '“') return '”';
    if (ch === '「') return '」';
    if (ch === '『') return '』';
  }
  if (quoteFilter === 'single' || quoteFilter === 'both') {
    if (ch === "'") return "'";
    if (ch === '‘') return '’';
  }
  return null;
}

function isWordInternalApostrophe(str: string, index: number): boolean {
  const ch = str[index];
  if (ch !== "'" && ch !== '’') return false;
  const prev = index > 0 ? str[index - 1] : '';
  const next = index + 1 < str.length ? str[index + 1] : '';
  return /[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(next);
}

function extractQuotedSegments(input: string, quoteFilter: SpeechQuoteFilterChoice): string {
  if (quoteFilter === 'none') return input;
  const segments: string[] = [];
  let activeClose: string | null = null;
  let current = '';

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if ((ch === "'" || ch === '’') && isWordInternalApostrophe(input, i)) {
      if (activeClose !== null) {
        current += ch;
      }
      continue;
    }

    if (activeClose === null) {
      const closeCh = getClosingQuoteChar(ch, quoteFilter);
      if (closeCh !== null) {
        activeClose = closeCh;
        current = '';
      }
      continue;
    }

    if (ch === activeClose) {
      const trimmed = current.trim();
      if (trimmed && hasSpeakableChars(trimmed)) {
        segments.push(trimmed);
      }
      activeClose = null;
      current = '';
      continue;
    }

    current += ch;
  }

  return segments.join(' ');
}

export function extractKoreanSpeakableText(
  rawText: string,
  opts: ExtractKoreanSpeakableOptions = {}
): string {
  if (typeof rawText !== 'string' || !rawText.trim()) return '';
  const readNarration = opts.readNarration === true;
  const preserveExpressiveTags = opts.preserveExpressiveTags === true;
  const quoteFilter = normalizeQuoteFilter(opts.quoteFilter);

  let text = rawText.normalize('NFC');
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, ' ');
  text = text.replace(/<think>[\s\S]*$/gi, ' ');
  text = text.replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, ' ');
  text = text.replace(/<tool_call>[\s\S]*$/gi, ' ');
  text = text.replace(/```[\s\S]*?```/g, ' ');
  text = text.replace(/`([^`\n]+)`/g, '$1');
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
  text = text.replace(/\[([^\]]+)\]\((?:https?:\/\/|\/|#)[^)]*\)/g, '$1');
  text = text.replace(/https?:\/\/[^\s<>()]+/gi, ' ');

  if (preserveExpressiveTags) {
    text = text.replace(/<(laugh|sigh|breath)>/gi, (_m, tag: string) => ` ${EXPR_PLACEHOLDERS[tag.toLowerCase()] || ''} `);
  } else {
    text = text.replace(/<(?:laugh|sigh|breath)>/gi, ', ');
  }

  text = text.replace(/<[^>]+>/g, ' ');
  text = text.replace(/^[ \t]*(?:#{1,6}|>|[-•])+[ \t]+/gm, '');

  const beforeNarration = text;
  if (!readNarration) {
    const stripped = stripAsteriskActionNarration(stripNestedParentheses(text));
    if (quoteFilter !== 'none') {
      text = stripped;
    } else if (hasSpeakableChars(stripped)) {
      text = stripped;
    } else {
      text = beforeNarration.replace(/[()*（）]/g, ' ');
    }
  } else {
    text = text.replace(/\*+/g, ' ');
  }

  if (quoteFilter !== 'none') {
    text = extractQuotedSegments(text, quoteFilter);
    if (!text) return '';
  }

  text = normalizeSpeakableSpacing(text);
  if (preserveExpressiveTags) {
    for (const [token, tag] of Object.entries(EXPR_RESTORE)) {
      text = text.split(token).join(tag);
    }
    text = text.replace(/[ \t]+/g, ' ').trim();
  }
  return hasSpeakableChars(text) ? text : '';
}

export function splitKoreanSpeakableChunks(text: string, maxChunkChars = 200): string[] {
  const clean = text.normalize('NFC').trim();
  if (!clean || !hasSpeakableChars(clean)) return [];
  const limit = Math.max(20, Math.min(1000, Math.trunc(maxChunkChars)));
  const paragraphs = clean
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const sentences: string[] = [];
  for (const para of paragraphs) {
    let start = 0;
    const re = /([.!?~…]+|[요다죠네까](?=[.!?"'”’\s]|$))(["'”’)\]]*)(?:\s+|$)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(para)) !== null) {
      const end = m.index + m[0].length;
      const seg = para.slice(start, end).trim();
      const isSyllable = /^[요다죠네까]$/.test(m[1]);
      if (isSyllable) {
        const nextChar = para[m.index + 1] ?? '';
        if ((nextChar !== '' && !/[\s.!?"'”’]/.test(nextChar)) || seg.length < 6) {
          continue;
        }
      }
      if (seg) {
        sentences.push(seg);
        start = end;
      }
    }
    const tail = para.slice(start).trim();
    if (tail) sentences.push(tail);
  }

  const out: string[] = [];
  let current = '';
  const pushOversized = (seg: string) => {
    let rest = seg.trim();
    while (rest.length > limit) {
      const slice = rest.slice(0, limit);
      let cut = -1;
      for (const re of [/[.!?~…]\s+/g, /,\s+/g, /[요다죠네까]\s+/g, /\s+/g]) {
        let lastEnd = -1;
        let match: RegExpExecArray | null;
        while ((match = re.exec(slice)) !== null) {
          lastEnd = match.index + match[0].length;
        }
        if (lastEnd >= Math.floor(limit * 0.45)) {
          cut = lastEnd;
          break;
        }
      }
      if (cut <= 0) cut = limit;
      const head = rest.slice(0, cut).trim();
      if (head) out.push(head);
      rest = rest.slice(cut).trim();
    }
    if (rest) current = rest;
  };

  for (const s of sentences) {
    if (!current) {
      if (s.length <= limit) current = s;
      else pushOversized(s);
    } else if (current.length + 1 + s.length <= limit) {
      current = `${current} ${s}`;
    } else {
      out.push(current);
      current = '';
      if (s.length <= limit) current = s;
      else pushOversized(s);
    }
  }
  if (current) out.push(current);
  return out.filter((c) => hasSpeakableChars(c));
}

export interface KoreanStreamingSplitterOptions {
  readNarration?: boolean;
  preserveExpressiveTags?: boolean;
  quoteFilter?: SpeechQuoteFilterChoice;
  maxChunkChars?: number;
  minSentenceChars?: number;
}

function isPotentialTagPrefix(tail: string): boolean {
  const lower = tail.toLowerCase();
  const prefixes = ['<think>', '<tool_call>', '</think>', '</tool_call>', '```', '![', 'http://', 'https://'];
  for (const p of prefixes) {
    for (let len = 1; len < p.length; len++) {
      if (lower.endsWith(p.slice(0, len))) return true;
    }
  }
  return false;
}

/**
 * LLM 스트리밍 응답 중 <think>/<tool_call>/코드/이미지 및 지문((...), *...*), 따옴표 필터를 실시간으로 처리하고
 * 완성된 첫 한국어 문장부터 즉시 TTS 큐에 넣을 수 있도록 분할합니다.
 */
export class KoreanStreamingSentenceSplitter {
  private readonly readNarration: boolean;
  private readonly preserveExpressiveTags: boolean;
  private readonly quoteFilter: SpeechQuoteFilterChoice;
  private readonly maxChunkChars: number;
  private readonly minSentenceChars: number;

  private rawTotal = '';
  private emittedCount = 0;
  private emittedCharCursor = 0;
  private lastCumulativeLen = 0;

  constructor(opts: KoreanStreamingSplitterOptions = {}) {
    this.readNarration = opts.readNarration === true;
    this.preserveExpressiveTags = opts.preserveExpressiveTags === true;
    this.quoteFilter = normalizeQuoteFilter(opts.quoteFilter);
    this.maxChunkChars = Math.max(40, Math.min(400, Math.trunc(opts.maxChunkChars ?? 200)));
    this.minSentenceChars = Math.max(4, Math.min(80, Math.trunc(opts.minSentenceChars ?? 8)));
  }

  reset(): void {
    this.rawTotal = '';
    this.emittedCount = 0;
    this.emittedCharCursor = 0;
    this.lastCumulativeLen = 0;
  }

  pushCumulative(fullText: string): string[] {
    if (typeof fullText !== 'string') return [];
    if (fullText.length < this.lastCumulativeLen) {
      // 스트림이 새로 시작되었거나 내용이 리셋된 경우
      this.reset();
    }
    const delta = fullText.slice(this.lastCumulativeLen);
    this.lastCumulativeLen = fullText.length;
    if (!delta) return [];
    return this.pushDelta(delta);
  }

  pushDelta(delta: string): string[] {
    if (typeof delta !== 'string' || !delta) return [];
    this.rawTotal += delta;
    return this.extractReadySentences(false);
  }

  private buildStableMaskedPrefix(source: string, isFinal = false): string {
    const src = source.normalize('NFC');
    let i = 0;
    let out = '';
    let parenDepth = 0;
    let inSingleStar = false;
    let activeQuoteClose: string | null = null;
    const canEmit = () =>
      parenDepth === 0 && !inSingleStar && (this.quoteFilter === 'none' || activeQuoteClose !== null);

    while (i < src.length) {
      const rest = src.slice(i);
      const lowerRest = rest.toLowerCase();

      // 1) <think>...</think> 차단
      if (lowerRest.startsWith('<think>')) {
        const closeIdx = lowerRest.indexOf('</think>', 7);
        if (closeIdx < 0) return out; // 닫힐 때까지 대기
        i += closeIdx + 8;
        if (canEmit()) out += ' ';
        continue;
      }
      // 2) <tool_call>...</tool_call> 차단
      if (lowerRest.startsWith('<tool_call>')) {
        const closeIdx = lowerRest.indexOf('</tool_call>', 11);
        if (closeIdx < 0) return out;
        i += closeIdx + 12;
        if (canEmit()) out += ' ';
        continue;
      }
      // 3) 코드 블록 ```...``` 차단
      if (rest.startsWith('```')) {
        const closeIdx = rest.indexOf('```', 3);
        if (closeIdx < 0) return out;
        i += closeIdx + 3;
        if (canEmit()) out += ' ';
        continue;
      }
      // 4) 마크다운 이미지 ![...](...) 차단
      if (rest.startsWith('![')) {
        const closeBracket = rest.indexOf('](', 2);
        if (closeBracket < 0) return out;
        const closeParen = rest.indexOf(')', closeBracket + 2);
        if (closeParen < 0) return out;
        i += closeParen + 1;
        if (canEmit()) out += ' ';
        continue;
      }
      // 5) 마크다운 링크 [label](url) -> label 유지
      if (rest.startsWith('[')) {
        const mid = rest.indexOf('](');
        if (mid > 0) {
          const end = rest.indexOf(')', mid + 2);
          if (end < 0) return out;
          const label = rest.slice(1, mid);
          if (canEmit()) out += label;
          i += end + 1;
          continue;
        }
      }
      // 6) 노출 URL 차단
      if (lowerRest.startsWith('http://') || lowerRest.startsWith('https://')) {
        const endMatch = rest.match(/^https?:\/\/[^\s<>()]+/i);
        if (endMatch) {
          const urlEnd = i + endMatch[0].length;
          // 스트림 끝에서 URL이 아직 이어지고 있을 수 있으므로 공백이 나올 때까지 보류
          if (!isFinal && urlEnd >= src.length) return out;
          i = urlEnd;
          if (canEmit()) out += ' ';
          continue;
        }
      }
      // 7) 감정 태그 또는 HTML 태그 처리
      if (src[i] === '<') {
        const closeGt = src.indexOf('>', i + 1);
        if (closeGt < 0) {
          // 아직 태그가 닫히지 않았으면 안전하게 보류
          if (!isFinal && (isPotentialTagPrefix(rest) || rest.length <= 16)) return out;
          if (canEmit()) out += src[i];
          i += 1;
          continue;
        }
        const fullTag = src.slice(i, closeGt + 1);
        if (/^<(?:laugh|sigh|breath)>$/i.test(fullTag)) {
          if (canEmit()) {
            out += this.preserveExpressiveTags ? ` ${fullTag.toLowerCase()} ` : ', ';
          }
          i = closeGt + 1;
          continue;
        }
        if (/^<\/?[a-zA-Z!/?]/.test(fullTag)) {
          i = closeGt + 1;
          if (canEmit()) out += ' ';
          continue;
        }
      }

      const ch = src[i];
      if (!this.readNarration) {
        if (ch === '(' || ch === '（') {
          parenDepth += 1;
          i += 1;
          continue;
        }
        if ((ch === ')' || ch === '）') && parenDepth > 0) {
          parenDepth -= 1;
          if (canEmit()) out += ' ';
          i += 1;
          continue;
        }
        if (parenDepth > 0) {
          i += 1;
          continue;
        }
        if (ch === '*') {
          // 스트림 맨 끝의 단일 '*'는 '**' 굵은 강조의 시작일 수 있어 다음 토큰까지 보류
          if (!isFinal && i + 1 >= src.length) return out;
          if (src[i + 1] === '*') {
            // **강조** 기호는 지문이 아닌 텍스트로 두고 기호만 건너뜀
            i += 2;
            continue;
          }
          inSingleStar = !inSingleStar;
          if (canEmit()) out += ' ';
          i += 1;
          continue;
        }
        if (inSingleStar) {
          i += 1;
          continue;
        }
      } else if (ch === '*') {
        i += 1;
        continue;
      }

      // 8) 따옴표 대사 전용 필터 처리
      if (this.quoteFilter !== 'none') {
        if (ch === "'" || ch === '’') {
          // 영문/숫자 직후 스트림 끝에 걸린 아포스트로피는 다음 글자(don't, I'm 등) 확인 전까지 보류
          if (!isFinal && i + 1 >= src.length && i > 0 && /[A-Za-z0-9]/.test(src[i - 1])) {
            return out;
          }
          if (isWordInternalApostrophe(src, i)) {
            if (activeQuoteClose !== null) out += ch;
            i += 1;
            continue;
          }
        }

        if (activeQuoteClose === null) {
          const closeCh = getClosingQuoteChar(ch, this.quoteFilter);
          if (closeCh !== null) {
            activeQuoteClose = closeCh;
          }
          i += 1;
          continue;
        }

        if (ch === activeQuoteClose) {
          activeQuoteClose = null;
          // 닫는 따옴표 시점에 즉시 문장 분리가 확정되도록 구분 경계 추가
          out += '\n';
          i += 1;
          continue;
        }
      }

      // 스트림 끝부분에 미완성 마커 접두사가 걸려 있으면 보류
      if (!isFinal && i >= src.length - 12 && isPotentialTagPrefix(src.slice(i))) {
        return out;
      }

      out += ch;
      i += 1;
    }
    return out;
  }

  private extractReadySentences(isFinal = false): string[] {
    const stable = this.buildStableMaskedPrefix(this.rawTotal, isFinal);
    if (stable.length <= this.emittedCharCursor) return [];

    const pending = stable.slice(this.emittedCharCursor);
    const emitted: string[] = [];
    let consumed = 0;

    // 1) 문장 종결 부호(. ! ? ~ …) 또는 줄바꿈 경계 탐색
    const boundaryRe = /([.!?~…]+["'”’)\]]*(?=\s|\n|$)|\n+)/g;
    let m: RegExpExecArray | null;
    while ((m = boundaryRe.exec(pending)) !== null) {
      const endPos = m.index + m[0].length;
      // 말줄임표가 스트림 끝에서 아직 진행 중이면('.' 하나 뒤에 더 올 수 있음) 마지막 문자 경계는 줄바꿈일 때만 즉시 확정
      const atExactEnd = endPos >= pending.length;
      const isNewline = m[0].includes('\n');
      if (!isFinal && atExactEnd && !isNewline && /\.$/.test(m[0])) {
        break;
      }
      const rawCandidate = pending.slice(consumed, endPos);
      const cleaned = normalizeSpeakableSpacing(rawCandidate);
      if (cleaned.length >= this.minSentenceChars && hasSpeakableChars(cleaned)) {
        const subChunks = splitKoreanSpeakableChunks(cleaned, this.maxChunkChars);
        for (const chunk of subChunks) {
          emitted.push(chunk);
          this.emittedCount += 1;
        }
        consumed = endPos;
      }
    }

    // 2) 문장부호 없이 maxChunkChars를 넘긴 장문은 한국어 종결어미/공백에서 조기 분할
    const remaining = pending.slice(consumed);
    if (remaining.length >= this.maxChunkChars) {
      const slice = remaining.slice(0, this.maxChunkChars);
      let cut = -1;
      for (const re of [/[요다죠네까]\s+/g, /,\s+/g, /\s+/g]) {
        let lastEnd = -1;
        let match: RegExpExecArray | null;
        while ((match = re.exec(slice)) !== null) {
          lastEnd = match.index + match[0].length;
        }
        if (lastEnd >= Math.floor(this.maxChunkChars * 0.5)) {
          cut = lastEnd;
          break;
        }
      }
      if (cut > 0) {
        const cleaned = normalizeSpeakableSpacing(remaining.slice(0, cut));
        if (hasSpeakableChars(cleaned)) {
          emitted.push(cleaned);
          this.emittedCount += 1;
        }
        consumed += cut;
      }
    }

    if (consumed > 0) {
      this.emittedCharCursor += consumed;
    }
    return emitted;
  }

  flush(): string[] {
    const ready = this.extractReadySentences(true);
    const stable = this.buildStableMaskedPrefix(this.rawTotal, true);
    const tail = normalizeSpeakableSpacing(stable.slice(this.emittedCharCursor));
    if (tail && hasSpeakableChars(tail)) {
      const tailChunks = splitKoreanSpeakableChunks(tail, this.maxChunkChars);
      for (const chunk of tailChunks) {
        ready.push(chunk);
        this.emittedCount += 1;
      }
      this.emittedCharCursor = stable.length;
    }

    // quoteFilter가 'none'일 때만 전체 지문 전용 응답 원문 폴백 허용 (따옴표 필터 활성 시 서술문 절대 미낭독)
    if (this.quoteFilter === 'none' && this.emittedCount === 0 && this.rawTotal.trim()) {
      const fallback = extractKoreanSpeakableText(this.rawTotal, {
        readNarration: this.readNarration,
        preserveExpressiveTags: this.preserveExpressiveTags,
      });
      if (fallback) {
        const chunks = splitKoreanSpeakableChunks(fallback, this.maxChunkChars);
        for (const c of chunks) {
          ready.push(c);
          this.emittedCount += 1;
        }
      }
    }
    return ready;
  }
}

export interface ElevenLabsTtsPayloadInput {
  text: string;
  modelId?: ElevenLabsModelChoice | string;
  languageCode?: string;
  koreanLanguageLock?: boolean;
  applyTextNormalization?: 'auto' | 'on' | 'off';
  voiceSettings?: {
    stability?: number;
    similarity_boost?: number;
    style?: number;
    use_speaker_boost?: boolean;
    speed?: number;
  };
}

export interface ElevenLabsTtsPayload {
  text: string;
  model_id: string;
  language_code?: string;
  apply_text_normalization?: 'auto' | 'on' | 'off';
  voice_settings?: {
    stability?: number;
    similarity_boost?: number;
    style?: number;
    use_speaker_boost?: boolean;
    speed?: number;
  };
}

/**
 * ElevenLabs 직접 호출 페이로드 빌더:
 * - 기존 저장값 'eleven_v4_turbo'는 'eleven_turbo_v2_5'로 자동 교정
 * - eleven_multilingual_v2: API가 language_code를 거부하므로 자동으로 생략
 * - eleven_flash_v2_5 / eleven_turbo_v2_5: 한국어 발음 정규화를 위해 language_code: 'ko' + apply_text_normalization: 'on' 자동 주입
 * - eleven_v3: language_code: 'ko' 포함. ElevenV3VoiceSettings 규격상 speed/similarity_boost/style/use_speaker_boost를 절대 포함하지 않으며,
 *   stability가 명시된 경우에만 0.0 / 0.5 / 1.0 중 가장 가까운 이산값 하나만 전송 (미명시 시 voice_settings 자체 생략)
 * - 그 외 모델: voice_settings.speed는 0.7 ~ 1.2 범위로 안전 클램프
 */
export function buildElevenLabsTtsPayload(input: ElevenLabsTtsPayloadInput): ElevenLabsTtsPayload {
  const rawModelId = (input.modelId || 'eleven_flash_v2_5').trim();
  const modelId = rawModelId === 'eleven_v4_turbo' ? 'eleven_turbo_v2_5' : rawModelId;
  const normalizedLang = (input.languageCode || (input.koreanLanguageLock !== false ? 'ko' : ''))
    .trim()
    .toLowerCase()
    .split(/[-_]/)[0];
  const payload: ElevenLabsTtsPayload = {
    text: input.text.normalize('NFC').trim(),
    model_id: modelId,
  };

  if (modelId === 'eleven_multilingual_v2') {
    // eleven_multilingual_v2는 language_code 파라미터를 지원하지 않으므로 반드시 생략
    if (input.applyTextNormalization) {
      payload.apply_text_normalization = input.applyTextNormalization;
    }
  } else if (modelId === 'eleven_flash_v2_5' || modelId === 'eleven_turbo_v2_5') {
    payload.language_code = normalizedLang || 'ko';
    payload.apply_text_normalization = input.applyTextNormalization || 'on';
  } else if (modelId === 'eleven_v3') {
    payload.language_code = normalizedLang || 'ko';
    if (input.applyTextNormalization) {
      payload.apply_text_normalization = input.applyTextNormalization;
    }
  } else {
    if (normalizedLang || input.koreanLanguageLock !== false) {
      payload.language_code = normalizedLang || 'ko';
    }
    if (input.applyTextNormalization) {
      payload.apply_text_normalization = input.applyTextNormalization;
    }
  }

  if (modelId === 'eleven_v3') {
    const rawStability = input.voiceSettings?.stability;
    if (typeof rawStability === 'number' && Number.isFinite(rawStability)) {
      const clamped = Math.max(0, Math.min(1, rawStability));
      const discreteStability = Math.round(clamped * 2) / 2;
      payload.voice_settings = { stability: discreteStability };
    }
  } else if (input.voiceSettings && Object.keys(input.voiceSettings).length > 0) {
    const nextSettings = { ...input.voiceSettings };
    if (typeof nextSettings.speed === 'number') {
      if (Number.isFinite(nextSettings.speed)) {
        nextSettings.speed = Math.max(0.7, Math.min(1.2, nextSettings.speed));
      } else {
        delete nextSettings.speed;
      }
    }
    if (Object.keys(nextSettings).length > 0) {
      payload.voice_settings = nextSettings;
    }
  }
  return payload;
}

export interface ElevenLabsAccountVoiceItem {
  voiceId: string;
  name: string;
  category: string;
  isCustom: boolean;
  previewUrl?: string;
  description?: string;
  labels?: Record<string, string>;
  language?: string;
  sampleId?: string;
  sampleCount?: number;
}

export function normalizeElevenLabsVoiceList(rawVoices: unknown): ElevenLabsAccountVoiceItem[] {
  const list: unknown[] = Array.isArray(rawVoices)
    ? rawVoices
    : rawVoices && typeof rawVoices === 'object' && Array.isArray((rawVoices as { voices?: unknown[] }).voices)
      ? (rawVoices as { voices: unknown[] }).voices
      : [];

  const deduped = new Map<string, ElevenLabsAccountVoiceItem>();

  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const voiceId = String(row.voice_id ?? row.voiceId ?? '').trim();
    if (!voiceId || deduped.has(voiceId)) continue;

    const name = String(row.name ?? '').trim() || voiceId;
    const categoryRaw = String(row.category ?? 'premade').trim().toLowerCase() || 'premade';
    const isCustom = categoryRaw !== 'premade';

    const previewUrlRaw = String(row.preview_url ?? row.previewUrl ?? '').trim();
    const descriptionRaw = String(row.description ?? '').trim();

    let labels: Record<string, string> | undefined;
    if (row.labels && typeof row.labels === 'object' && !Array.isArray(row.labels)) {
      const cleanedLabels: Record<string, string> = {};
      for (const [k, v] of Object.entries(row.labels as Record<string, unknown>)) {
        const key = k.trim();
        const val = typeof v === 'string' ? v.trim() : v != null ? String(v).trim() : '';
        if (key && val) cleanedLabels[key] = val;
      }
      if (Object.keys(cleanedLabels).length > 0) labels = cleanedLabels;
    }

    let language: string | undefined;
    if (typeof row.language === 'string' && row.language.trim()) {
      language = row.language.trim();
    } else if (labels?.language) {
      language = labels.language;
    } else if (Array.isArray(row.verified_languages) && row.verified_languages.length > 0) {
      const firstLang = row.verified_languages[0] as Record<string, unknown> | undefined;
      if (firstLang && typeof firstLang.language === 'string' && firstLang.language.trim()) {
        language = firstLang.language.trim();
      }
    } else if (
      row.fine_tuning &&
      typeof row.fine_tuning === 'object' &&
      typeof (row.fine_tuning as Record<string, unknown>).language === 'string'
    ) {
      const ftLang = String((row.fine_tuning as Record<string, unknown>).language).trim();
      if (ftLang) language = ftLang;
    }

    let sampleId: string | undefined;
    let sampleCount: number | undefined;
    if (Array.isArray(row.samples) && row.samples.length > 0) {
      sampleCount = row.samples.length;
      for (const s of row.samples) {
        if (s && typeof s === 'object') {
          const sid = String((s as Record<string, unknown>).sample_id ?? (s as Record<string, unknown>).sampleId ?? '').trim();
          if (sid) {
            sampleId = sid;
            break;
          }
        }
      }
    } else if (typeof row.sampleId === 'string' && row.sampleId.trim()) {
      sampleId = row.sampleId.trim();
    }

    const item: ElevenLabsAccountVoiceItem = {
      voiceId,
      name,
      category: categoryRaw,
      isCustom,
    };
    if (previewUrlRaw) item.previewUrl = previewUrlRaw;
    if (descriptionRaw) item.description = descriptionRaw;
    if (labels) item.labels = labels;
    if (language) item.language = language;
    if (sampleId) item.sampleId = sampleId;
    if (typeof sampleCount === 'number') item.sampleCount = sampleCount;

    deduped.set(voiceId, item);
  }

  return Array.from(deduped.values()).sort((a, b) => {
    if (a.isCustom !== b.isCustom) return a.isCustom ? -1 : 1;
    return a.name.localeCompare(b.name, 'ko');
  });
}
