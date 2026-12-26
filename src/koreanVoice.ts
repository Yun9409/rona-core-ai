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
  | 'eleven_v4_turbo'
  | 'eleven_flash_v2_5'
  | 'eleven_multilingual_v2';

export type ExternalCloneApiFormatChoice = 'openai_speech' | 'gpt_sovits_v2' | 'cosyvoice';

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
  autoPlayReplies?: boolean;
}

export interface VoiceRoutingConfig {
  enabled: boolean;
  sttProvider: SttProviderChoice;
  ttsProvider: TtsProviderChoice;
  koreanLanguageLock: boolean;
  readNarrationByDefault: boolean;
  autoPlayAssistantReplies: boolean;
  supertonicSpeakerId: number;
  supertonicSteps: number;
  externalCloneApiUrl: string;
  externalCloneApiFormat: ExternalCloneApiFormatChoice;
  elevenLabsApiKey: string;
  elevenLabsModelId: ElevenLabsModelChoice;
}

export const DEFAULT_KOREAN_VOICE_ROUTING: VoiceRoutingConfig = {
  enabled: true,
  sttProvider: 'auto_korean_best',
  ttsProvider: 'auto_korean_best',
  koreanLanguageLock: true,
  readNarrationByDefault: false,
  autoPlayAssistantReplies: false,
  supertonicSpeakerId: 0,
  supertonicSteps: 6,
  externalCloneApiUrl: '',
  externalCloneApiFormat: 'openai_speech',
  elevenLabsApiKey: '',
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
  'eleven_v4_turbo',
  'eleven_flash_v2_5',
  'eleven_multilingual_v2',
]);

const VALID_EXTERNAL_FORMATS = new Set<ExternalCloneApiFormatChoice>([
  'openai_speech',
  'gpt_sovits_v2',
  'cosyvoice',
]);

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
    elevenLabsModelId:
      typeof src.elevenLabsModelId === 'string' &&
      VALID_ELEVENLABS_MODELS.has(src.elevenLabsModelId as ElevenLabsModelChoice)
        ? (src.elevenLabsModelId as ElevenLabsModelChoice)
        : DEFAULT_KOREAN_VOICE_ROUTING.elevenLabsModelId,
  };
}

export interface ExtractKoreanSpeakableOptions {
  readNarration?: boolean;
  preserveExpressiveTags?: boolean;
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

export function extractKoreanSpeakableText(
  rawText: string,
  opts: ExtractKoreanSpeakableOptions = {}
): string {
  if (typeof rawText !== 'string' || !rawText.trim()) return '';
  const readNarration = opts.readNarration === true;
  const preserveExpressiveTags = opts.preserveExpressiveTags === true;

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
    if (hasSpeakableChars(stripped)) {
      text = stripped;
    } else {
      text = beforeNarration.replace(/[()*（）]/g, ' ');
    }
  } else {
    text = text.replace(/\*+/g, ' ');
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
 * LLM 스트리밍 응답 중 <think>/<tool_call>/코드/이미지 및 지문((...), *...*)을 실시간으로 마스킹하고
 * 완성된 첫 한국어 문장부터 즉시 TTS 큐에 넣을 수 있도록 분할합니다.
 */
export class KoreanStreamingSentenceSplitter {
  private readonly readNarration: boolean;
  private readonly preserveExpressiveTags: boolean;
  private readonly maxChunkChars: number;
  private readonly minSentenceChars: number;

  private rawTotal = '';
  private emittedCount = 0;
  private emittedCharCursor = 0;
  private lastCumulativeLen = 0;

  constructor(opts: KoreanStreamingSplitterOptions = {}) {
    this.readNarration = opts.readNarration === true;
    this.preserveExpressiveTags = opts.preserveExpressiveTags === true;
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
    return this.extractReadySentences();
  }

  private buildStableMaskedPrefix(source: string): string {
    const src = source.normalize('NFC');
    let i = 0;
    let out = '';
    let parenDepth = 0;
    let inSingleStar = false;

    while (i < src.length) {
      const rest = src.slice(i);
      const lowerRest = rest.toLowerCase();

      // 1) <think>...</think> 차단
      if (lowerRest.startsWith('<think>')) {
        const closeIdx = lowerRest.indexOf('</think>', 7);
        if (closeIdx < 0) return out; // 닫힐 때까지 대기
        i += closeIdx + 8;
        out += ' ';
        continue;
      }
      // 2) <tool_call>...</tool_call> 차단
      if (lowerRest.startsWith('<tool_call>')) {
        const closeIdx = lowerRest.indexOf('</tool_call>', 11);
        if (closeIdx < 0) return out;
        i += closeIdx + 12;
        out += ' ';
        continue;
      }
      // 3) 코드 블록 ```...``` 차단
      if (rest.startsWith('```')) {
        const closeIdx = rest.indexOf('```', 3);
        if (closeIdx < 0) return out;
        i += closeIdx + 3;
        out += ' ';
        continue;
      }
      // 4) 마크다운 이미지 ![...](...) 차단
      if (rest.startsWith('![')) {
        const closeBracket = rest.indexOf('](', 2);
        if (closeBracket < 0) return out;
        const closeParen = rest.indexOf(')', closeBracket + 2);
        if (closeParen < 0) return out;
        i += closeParen + 1;
        out += ' ';
        continue;
      }
      // 5) 마크다운 링크 [label](url) -> label 유지
      if (rest.startsWith('[')) {
        const mid = rest.indexOf('](');
        if (mid > 0) {
          const end = rest.indexOf(')', mid + 2);
          if (end < 0) return out;
          const label = rest.slice(1, mid);
          if (parenDepth === 0 && !inSingleStar) out += label;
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
          if (urlEnd >= src.length) return out;
          i = urlEnd;
          out += ' ';
          continue;
        }
      }
      // 7) 감정 태그 또는 HTML 태그 처리
      if (src[i] === '<') {
        const closeGt = src.indexOf('>', i + 1);
        if (closeGt < 0) {
          // 아직 태그가 닫히지 않았으면 안전하게 보류
          if (isPotentialTagPrefix(rest) || rest.length <= 16) return out;
          out += src[i];
          i += 1;
          continue;
        }
        const fullTag = src.slice(i, closeGt + 1);
        if (/^<(?:laugh|sigh|breath)>$/i.test(fullTag)) {
          if (parenDepth === 0 && !inSingleStar) {
            out += this.preserveExpressiveTags ? ` ${fullTag.toLowerCase()} ` : ', ';
          }
          i = closeGt + 1;
          continue;
        }
        if (/^<\/?[a-zA-Z!/?]/.test(fullTag)) {
          i = closeGt + 1;
          out += ' ';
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
          if (parenDepth === 0) out += ' ';
          i += 1;
          continue;
        }
        if (parenDepth > 0) {
          i += 1;
          continue;
        }
        if (ch === '*') {
          // 스트림 맨 끝의 단일 '*'는 '**' 굵은 강조의 시작일 수 있어 다음 토큰까지 보류
          if (i + 1 >= src.length) return out;
          if (src[i + 1] === '*') {
            // **강조** 기호는 지문이 아닌 텍스트로 두고 기호만 건너뜀
            i += 2;
            continue;
          }
          inSingleStar = !inSingleStar;
          if (!inSingleStar) out += ' ';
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

      // 스트림 끝부분에 미완성 마커 접두사가 걸려 있으면 보류
      if (i >= src.length - 12 && isPotentialTagPrefix(src.slice(i))) {
        return out;
      }

      out += ch;
      i += 1;
    }
    return out;
  }

  private extractReadySentences(): string[] {
    const stable = this.buildStableMaskedPrefix(this.rawTotal);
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
      if (atExactEnd && !isNewline && /\.$/.test(m[0])) {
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
    const ready = this.extractReadySentences();
    const stable = this.buildStableMaskedPrefix(this.rawTotal);
    const tail = normalizeSpeakableSpacing(stable.slice(this.emittedCharCursor));
    if (tail && hasSpeakableChars(tail)) {
      const tailChunks = splitKoreanSpeakableChunks(tail, this.maxChunkChars);
      for (const chunk of tailChunks) {
        ready.push(chunk);
        this.emittedCount += 1;
      }
      this.emittedCharCursor = stable.length;
    }

    // 전체 응답이 지문뿐이어서 아무 문장도 방출되지 않은 경우에만 원문 폴백 추출
    if (this.emittedCount === 0 && this.rawTotal.trim()) {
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
  modelId?: ElevenLabsModelChoice | 'eleven_v4' | string;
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
 * - eleven_multilingual_v2: API가 language_code를 거부하므로 자동으로 생략
 * - eleven_flash_v2_5: 한국어 숫자·날짜 발음 깨짐 방지를 위해 language_code: 'ko' + apply_text_normalization: 'on' 자동 주입
 * - eleven_v4_turbo / eleven_v4: language_code: 'ko' 포함
 */
export function buildElevenLabsTtsPayload(input: ElevenLabsTtsPayloadInput): ElevenLabsTtsPayload {
  const modelId = (input.modelId || 'eleven_flash_v2_5').trim();
  const normalizedLang = (input.languageCode || (input.koreanLanguageLock !== false ? 'ko' : '')).trim().toLowerCase().split(/[-_]/)[0];
  const payload: ElevenLabsTtsPayload = {
    text: input.text.normalize('NFC').trim(),
    model_id: modelId,
  };

  if (modelId === 'eleven_multilingual_v2') {
    // eleven_multilingual_v2는 language_code 파라미터를 지원하지 않으므로 반드시 생략
    if (input.applyTextNormalization) {
      payload.apply_text_normalization = input.applyTextNormalization;
    }
  } else if (modelId === 'eleven_flash_v2_5') {
    payload.language_code = normalizedLang || 'ko';
    payload.apply_text_normalization = input.applyTextNormalization || 'on';
  } else {
    // eleven_v4_turbo, eleven_v4 및 기타 최신 모델
    if (normalizedLang || input.koreanLanguageLock !== false) {
      payload.language_code = normalizedLang || 'ko';
    }
    if (input.applyTextNormalization) {
      payload.apply_text_normalization = input.applyTextNormalization;
    }
  }

  if (input.voiceSettings && Object.keys(input.voiceSettings).length > 0) {
    payload.voice_settings = { ...input.voiceSettings };
  }
  return payload;
}
