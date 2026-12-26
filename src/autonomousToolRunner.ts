import type { EngineSettings } from './types/studio';
import {
  sendLocalLlmChat,
  type LlmChatMessage,
  type LlmStreamUpdate,
} from './localBackends';

export interface AutonomousToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute: (
    args: Record<string, unknown>,
    signal: AbortSignal
  ) => Promise<string | Record<string, unknown>>;
  activityLabel?: (args: Record<string, unknown>) => string;
}

export interface ParsedAutonomousToolCall {
  name: string;
  arguments: Record<string, unknown>;
  raw: string;
}

export interface RunAutonomousLlmChatOptions {
  settings: EngineSettings;
  systemInstruction: string;
  messages: LlmChatMessage[];
  tools: AutonomousToolDefinition[];
  sendChat?: typeof sendLocalLlmChat;
  maxToolRounds?: number;
  signal?: AbortSignal;
  userPersonaName?: string;
  activeLocalModelName?: string;
  onStream?: (chunk: {
    content: string;
    thinking: string;
    isThinking: boolean;
    tokensPerSec?: number;
  }) => void;
  onToolActivity?: (label: string | null) => void;
}

export interface RunAutonomousLlmChatResult {
  text: string;
  thinking?: string;
  model: string;
  toolTraces: string[];
}

const TOOL_START_PREFIXES = ['<tool_call', '```tool_call', '<function='];
const MAX_TOOL_RESULT_CHARS = 12_000;

function createAbortError(): Error {
  const err = new Error('요청이 취소되었습니다.');
  err.name = 'AbortError';
  return err;
}

function stableJsonStringify(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableJsonStringify(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJsonStringify(obj[k])}`).join(',')}}`;
}

function stripReasoningTags(raw: string): string {
  return (raw || '')
    .replace(/<(think|thought)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(think|thought)\b[^>]*>[\s\S]*$/gi, '');
}

function extractInlineThinking(raw: string): string {
  const chunks: string[] = [];
  const re = /<(think|thought)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw || '')) !== null) {
    const t = (m[2] || '').trim();
    if (t) chunks.push(t);
  }
  return chunks.join('\n').trim();
}

function findBalancedJsonObjects(text: string): string[] {
  const objects: string[] = [];
  let inString = false;
  let escape = false;
  let depth = 0;
  let start = -1;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{') {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === '}' && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        objects.push(text.slice(start, i + 1));
        start = -1;
      }
    }
  }
  return objects;
}

function tryParseJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return null;

  const tryDirect = (src: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(src) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      /* fall through to recovery */
    }
    // Repair trailing commas before } or ]
    try {
      const repaired = src.replace(/,\s*([}\]])/g, '$1');
      const parsed = JSON.parse(repaired) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      /* ignore */
    }
    return null;
  };

  const direct = tryDirect(cleaned);
  if (direct) return direct;

  const candidates = findBalancedJsonObjects(cleaned);
  for (const cand of candidates) {
    const parsed = tryDirect(cand);
    if (parsed) return parsed;
  }
  return null;
}

function normalizeParsedToolObject(
  obj: Record<string, unknown>,
  rawFallback: string
): ParsedAutonomousToolCall | null {
  const inner =
    obj.tool_call && typeof obj.tool_call === 'object' && !Array.isArray(obj.tool_call)
      ? (obj.tool_call as Record<string, unknown>)
      : obj;

  const rawName = typeof inner.name === 'string' ? inner.name.trim() : '';
  if (!rawName) return null;

  let argsObj: Record<string, unknown> = {};
  const rawArgs = inner.arguments ?? inner.args ?? inner.parameters;
  if (typeof rawArgs === 'string') {
    const parsedArgs = tryParseJsonObject(rawArgs);
    if (parsedArgs) argsObj = parsedArgs;
  } else if (rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)) {
    argsObj = rawArgs as Record<string, unknown>;
  }

  return {
    name: rawName,
    arguments: argsObj,
    raw: rawFallback,
  };
}

export function parseAutonomousToolCalls(rawText: string): ParsedAutonomousToolCall[] {
  const bodyOnly = stripReasoningTags(rawText || '');
  if (!bodyOnly.trim()) return [];

  const results: ParsedAutonomousToolCall[] = [];

  // 1) Standard <tool_call>...</tool_call> blocks
  const xmlRe = /<tool_call\b[^>]*>([\s\S]*?)<\/tool_call>/gi;
  let match: RegExpExecArray | null;
  while ((match = xmlRe.exec(bodyOnly)) !== null) {
    const inner = match[1] || '';
    const jsonObjs = findBalancedJsonObjects(inner);
    const candidates = jsonObjs.length > 0 ? jsonObjs : [inner];
    for (const cand of candidates) {
      const obj = tryParseJsonObject(cand);
      if (!obj) continue;
      const normalized = normalizeParsedToolObject(obj, match[0]);
      if (normalized) results.push(normalized);
    }
  }

  // 2) Fenced ```tool_call ... ``` blocks
  const fenceRe = /```tool_call\s*([\s\S]*?)```/gi;
  while ((match = fenceRe.exec(bodyOnly)) !== null) {
    const inner = match[1] || '';
    const jsonObjs = findBalancedJsonObjects(inner);
    const candidates = jsonObjs.length > 0 ? jsonObjs : [inner];
    for (const cand of candidates) {
      const obj = tryParseJsonObject(cand);
      if (!obj) continue;
      const normalized = normalizeParsedToolObject(obj, `<tool_call>${JSON.stringify(obj)}</tool_call>`);
      if (normalized) results.push(normalized);
    }
  }

  // 3) <function=name>{...}</function> blocks
  const fnRe = /<function=([^>\s]+)>([\s\S]*?)<\/function>/gi;
  while ((match = fnRe.exec(bodyOnly)) !== null) {
    const fnName = (match[1] || '').trim();
    const inner = (match[2] || '').trim();
    if (!fnName) continue;
    const args = tryParseJsonObject(inner) || {};
    results.push({
      name: fnName,
      arguments: args,
      raw: `<tool_call>${JSON.stringify({ name: fnName, arguments: args })}</tool_call>`,
    });
  }

  // 4) Unclosed trailing <tool_call>{...} recovery if model stopped before </tool_call>
  if (results.length === 0) {
    const unclosedIdx = bodyOnly.toLowerCase().lastIndexOf('<tool_call');
    if (unclosedIdx >= 0) {
      const tail = bodyOnly.slice(unclosedIdx);
      if (!/<\/tool_call>/i.test(tail)) {
        const gtIdx = tail.indexOf('>');
        const inner = gtIdx >= 0 ? tail.slice(gtIdx + 1) : '';
        const jsonObjs = findBalancedJsonObjects(inner);
        for (const cand of jsonObjs) {
          const obj = tryParseJsonObject(cand);
          if (!obj) continue;
          const normalized = normalizeParsedToolObject(obj, `<tool_call>${cand}</tool_call>`);
          if (normalized) results.push(normalized);
        }
      }
    }
  }

  return results;
}

export function stripAutonomousToolCalls(rawText: string): string {
  const withoutTags = (rawText || '')
    .replace(/<tool_call\b[^>]*>[\s\S]*?<\/tool_call>/gi, '')
    .replace(/```tool_call[\s\S]*?```/gi, '')
    .replace(/<function=[^>\s]+>[\s\S]*?<\/function>/gi, '')
    .replace(/<tool_call\b[^>]*>[\s\S]*$/gi, '');
  return withoutTags.trim();
}

function findTrailingPartialPrefixLength(text: string): number {
  const lower = text.toLowerCase();
  let maxHeld = 0;
  for (const marker of TOOL_START_PREFIXES) {
    const maxLen = Math.min(marker.length - 1, lower.length);
    for (let len = maxLen; len >= 1; len -= 1) {
      if (lower.endsWith(marker.slice(0, len))) {
        if (len > maxHeld) maxHeld = len;
        break;
      }
    }
  }
  return maxHeld;
}

export interface ToolCallStreamFilter {
  /** Filters a cumulative content string and returns safe visible text without any tool tag leakage. */
  pushCumulative: (fullContent: string) => { visible: string; suppressing: boolean };
  reset: () => void;
}

export function createToolCallStreamFilter(): ToolCallStreamFilter {
  let suppressing = false;

  const sanitize = (fullContent: string): { visible: string; suppressing: boolean } => {
    const src = fullContent || '';
    if (!src) return { visible: '', suppressing: false };

    // Remove all completed tool call blocks first
    let cleaned = src
      .replace(/<tool_call\b[^>]*>[\s\S]*?<\/tool_call>/gi, '')
      .replace(/```tool_call[\s\S]*?```/gi, '')
      .replace(/<function=[^>\s]+>[\s\S]*?<\/function>/gi, '');

    // Check if an unclosed tool call block has started
    const lower = cleaned.toLowerCase();
    let earliestStart = -1;
    for (const marker of TOOL_START_PREFIXES) {
      const idx = lower.indexOf(marker);
      if (idx >= 0 && (earliestStart === -1 || idx < earliestStart)) {
        earliestStart = idx;
      }
    }

    if (earliestStart >= 0) {
      suppressing = true;
      return {
        visible: cleaned.slice(0, earliestStart).trimEnd(),
        suppressing: true,
      };
    }

    // Hold back any trailing partial prefix (e.g. "<", "<tool_", "```tool")
    const heldLen = findTrailingPartialPrefixLength(cleaned);
    if (heldLen > 0) {
      suppressing = true;
      return {
        visible: cleaned.slice(0, cleaned.length - heldLen),
        suppressing: true,
      };
    }

    suppressing = false;
    return {
      visible: cleaned,
      suppressing: false,
    };
  };

  return {
    pushCumulative: sanitize,
    reset: () => {
      suppressing = false;
    },
  };
}

function buildAutonomousToolSystemBlock(tools: AutonomousToolDefinition[]): string {
  const toolLines = tools.map((t) => {
    let paramsStr = '{}';
    try {
      paramsStr = JSON.stringify(t.parameters ?? {});
    } catch {
      paramsStr = '{}';
    }
    return `- ${t.name}: ${t.description} | 인자: ${paramsStr}`;
  });

  return [
    '[자율 도구 사용 규약]',
    '- 일상 인사, 감정 교류, 이미 문맥에 있는 일반 롤플레잉 대사에는 절대 도구를 호출하지 말고 즉시 응답하세요.',
    '- 최신 정보 · 현실 지식 · 외부 사실 · 웹 URL 확인이 필요할 때만 web_search 또는 read_webpage를 호출하세요.',
    '- 현재 프롬프트에 없는 캐릭터 세부 설정이나 과거 기억 확인이 필요할 때만 search_lorebook 또는 search_ltm을 호출하세요.',
    '- 도구가 필요할 때만 반드시 <tool_call>{"name":"도구명","arguments":{...}}</tool_call> 형식으로 출력하고, 일반 답변에서는 이 태그를 절대 쓰지 마세요.',
    '사용 가능한 도구:',
    ...toolLines,
  ].join('\n');
}

function defaultActivityLabel(name: string, args: Record<string, unknown>): string {
  const q = typeof args.query === 'string' ? args.query.trim().slice(0, 28) : '';
  if (name === 'web_search') {
    return q ? `웹 검색 중 · ${q}` : '웹 검색 중';
  }
  if (name === 'read_webpage') {
    const rawUrl = typeof args.url === 'string' ? args.url.trim() : '';
    let host = '';
    if (rawUrl) {
      try {
        host = new URL(rawUrl).hostname;
      } catch {
        host = '';
      }
    }
    return host ? `웹문서 읽는 중 · ${host}` : '웹문서 읽는 중';
  }
  if (name === 'search_lorebook') {
    return q ? `로어북 검색 중 · ${q}` : '로어북 검색 중';
  }
  if (name === 'search_ltm') {
    return q ? `장기기억 검색 중 · ${q}` : '장기기억 검색 중';
  }
  return q ? `도구 조회 중 · ${q}` : `도구 조회 중 · ${name}`;
}

function serializeToolOutput(out: string | Record<string, unknown>): string {
  let raw: string;
  if (typeof out === 'string') {
    raw = out;
  } else {
    try {
      raw = JSON.stringify(out);
    } catch {
      raw = String(out);
    }
  }
  if (raw.length > MAX_TOOL_RESULT_CHARS) {
    return `${raw.slice(0, MAX_TOOL_RESULT_CHARS)}\n...(이하 생략)`;
  }
  return raw;
}

export async function runAutonomousLlmChatWithTools(
  options: RunAutonomousLlmChatOptions
): Promise<RunAutonomousLlmChatResult> {
  const sendChatFn = options.sendChat ?? sendLocalLlmChat;
  const tools = Array.isArray(options.tools) ? options.tools : [];
  const chatOptions = options.activeLocalModelName
    ? { activeLocalModelName: options.activeLocalModelName }
    : undefined;

  // Fast path: no tools registered -> 0 overhead direct pass-through
  if (tools.length === 0) {
    const res = await sendChatFn(
      options.settings,
      options.systemInstruction,
      options.messages,
      options.signal,
      options.userPersonaName,
      options.onStream,
      chatOptions
    );
    return {
      text: res.text,
      thinking: res.thinking,
      model: res.model,
      toolTraces: [],
    };
  }

  const maxToolRounds = Math.max(1, Math.min(4, Math.trunc(options.maxToolRounds ?? 3)));
  const toolMap = new Map<string, AutonomousToolDefinition>();
  for (const t of tools) {
    if (t?.name) toolMap.set(t.name, t);
  }

  const toolSystemBlock = buildAutonomousToolSystemBlock(tools);
  const augmentedSystem = options.systemInstruction.trim()
    ? `${options.systemInstruction.trim()}\n\n${toolSystemBlock}`
    : toolSystemBlock;

  const conversation: LlmChatMessage[] = options.messages.map((m) => ({ ...m }));
  const executedSignatures = new Set<string>();
  const toolTraces: string[] = [];
  let lastModel = '';
  let lastThinking = '';

  const fallbackController = new AbortController();
  const effectiveSignal = options.signal ?? fallbackController.signal;

  const runFilteredRound = async (
    sysPrompt: string,
    msgs: LlmChatMessage[]
  ) => {
    const filter = createToolCallStreamFilter();
    let lastEmittedVisible = '';
    let lastEmittedThinking = '';
    let lastEmittedIsThinking = false;
    let emittedAny = false;

    const onRoundStream = options.onStream
      ? (chunk: LlmStreamUpdate) => {
          const filtered = filter.pushCumulative(chunk.content || '');
          const nextVisible = filtered.visible;
          const nextThinking = chunk.thinking || '';
          const nextIsThinking = Boolean(chunk.isThinking);
          // Avoid leaking empty frames when the entire chunk is a suppressed tool call with no thinking
          if (!nextVisible && !nextThinking && !emittedAny && filtered.suppressing) {
            return;
          }
          if (
            emittedAny &&
            nextVisible === lastEmittedVisible &&
            nextThinking === lastEmittedThinking &&
            nextIsThinking === lastEmittedIsThinking
          ) {
            return;
          }
          emittedAny = true;
          lastEmittedVisible = nextVisible;
          lastEmittedThinking = nextThinking;
          lastEmittedIsThinking = nextIsThinking;
          options.onStream?.({
            content: nextVisible,
            thinking: nextThinking,
            isThinking: nextIsThinking,
            tokensPerSec: chunk.tokensPerSec,
          });
        }
      : undefined;

    const res = await sendChatFn(
      options.settings,
      sysPrompt,
      msgs,
      effectiveSignal,
      options.userPersonaName,
      onRoundStream,
      chatOptions
    );
    return { res, emittedAny };
  };

  try {
    for (let round = 0; round <= maxToolRounds; round += 1) {
      if (effectiveSignal.aborted) {
        throw createAbortError();
      }

      const { res, emittedAny } = await runFilteredRound(augmentedSystem, conversation);
      lastModel = res.model || lastModel;
      const inlineThinking = extractInlineThinking(res.text || '');
      const roundThinking = (res.thinking || inlineThinking || '').trim();
      if (roundThinking) lastThinking = roundThinking;

      const parsedCalls = parseAutonomousToolCalls(res.text || '');

      // No tool calls -> normal completion (round 0 takes 1 LLM call, 0 overhead)
      if (parsedCalls.length === 0) {
        options.onToolActivity?.(null);
        const cleanText = stripAutonomousToolCalls(stripReasoningTags(res.text || '')).trim();
        return {
          text: cleanText,
          thinking: lastThinking || undefined,
          model: lastModel,
          toolTraces,
        };
      }

      // Deduplicate against previously executed (name, normalized arguments) pairs
      const freshCalls: Array<{ call: ParsedAutonomousToolCall; sig: string }> = [];
      for (const call of parsedCalls) {
        const sig = `${call.name}:${stableJsonStringify(call.arguments)}`;
        if (executedSignatures.has(sig)) continue;
        if (freshCalls.some((f) => f.sig === sig)) continue;
        freshCalls.push({ call, sig });
      }

      // Reached round cap or duplicate-only calls -> prevent infinite loop, produce final answer once
      if (round >= maxToolRounds || freshCalls.length === 0) {
        const strippedText = stripAutonomousToolCalls(stripReasoningTags(res.text || '')).trim();
        if (strippedText) {
          options.onToolActivity?.(null);
          return {
            text: strippedText,
            thinking: lastThinking || undefined,
            model: lastModel,
            toolTraces,
          };
        }
        // Issue one final answer pass without tool protocol so the model summarizes gathered context
        options.onToolActivity?.(null);
        const finalMessages: LlmChatMessage[] = [
          ...conversation,
          {
            role: 'user',
            content:
              '이미 필요한 도구 조회가 완료되었습니다. 더 이상 도구 태그를 출력하지 말고 지금까지 얻은 정보만으로 자연스럽게 최종 응답을 작성하세요.',
          },
        ];
        const finalPass = await runFilteredRound(options.systemInstruction, finalMessages);
        lastModel = finalPass.res.model || lastModel;
        const finalText = stripAutonomousToolCalls(
          stripReasoningTags(finalPass.res.text || '')
        ).trim();
        return {
          text: finalText,
          thinking: (finalPass.res.thinking || lastThinking || '').trim() || undefined,
          model: lastModel,
          toolTraces,
        };
      }

      // Execute fresh tool calls sequentially
      const toolResponseBlocks: string[] = [];
      for (const { call, sig } of freshCalls) {
        if (effectiveSignal.aborted) {
          throw createAbortError();
        }
        executedSignatures.add(sig);

        const tool = toolMap.get(call.name);
        if (!tool) {
          toolResponseBlocks.push(
            `<tool_response name="${call.name}">${JSON.stringify({
              error: `등록되지 않은 도구입니다: ${call.name}`,
            })}</tool_response>`
          );
          continue;
        }

        const label = tool.activityLabel
          ? tool.activityLabel(call.arguments)
          : defaultActivityLabel(call.name, call.arguments);
        options.onToolActivity?.(label);
        toolTraces.push(label);

        let serialized: string;
        try {
          const out = await tool.execute(call.arguments, effectiveSignal);
          serialized = serializeToolOutput(out);
        } catch (err) {
          if (effectiveSignal.aborted || (err instanceof Error && err.name === 'AbortError')) {
            throw err;
          }
          const msg = err instanceof Error ? err.message : String(err);
          serialized = JSON.stringify({ error: msg });
        }
        toolResponseBlocks.push(`<tool_response name="${call.name}">${serialized}</tool_response>`);
      }

      options.onToolActivity?.(null);

      // Append assistant tool call + user tool response block for the next round
      conversation.push({
        role: 'assistant',
        content: freshCalls.map(({ call }) => call.raw).join('\n'),
      });
      conversation.push({
        role: 'user',
        content: `${toolResponseBlocks.join('\n\n')}\n위 도구 조회 결과를 바탕으로 태그 없이 자연스럽게 최종 응답을 작성하세요.`,
      });

      // If anything was already streamed in this tool round, reset visible buffer before next round
      if (emittedAny) {
        options.onStream?.({ content: '', thinking: '', isThinking: false });
      }
    }

    return {
      text: '',
      thinking: lastThinking || undefined,
      model: lastModel,
      toolTraces,
    };
  } finally {
    options.onToolActivity?.(null);
  }
}
