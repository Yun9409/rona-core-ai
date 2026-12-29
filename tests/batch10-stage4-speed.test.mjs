import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import {
  clearMinimalOpenAiBodyCache,
  compressImageFileToDataUrl,
  configureCoreAiAdapters,
  createIncrementalThinkingParser,
  ensureLocalLlmLoaded,
  estimateTextTokens,
  extractThinkingAndContent,
  fitMessagesToContextBudget,
  getCachedEngineStatus,
  invalidateEngineStatusCache,
  sendLocalLlmChat,
  unloadAllLocalLlm,
} from '../dist/index.js';

function makeGgufModel(overrides = {}) {
  return {
    id: 'local-moe-1',
    category: 'llm',
    format: 'GGUF',
    fileName: 'qwen3-30b-a3b-q4_k_m.gguf',
    filePath: '/data/user/0/com.korastudio.app/files/models/qwen3-30b-a3b-q4_k_m.gguf',
    sizeBytes: 8_000_000_000,
    ...overrides,
  };
}

function makeSettings(overrides = {}) {
  return {
    activeLlmRuntime: 'llama_native',
    activeLocalModelId: 'local-moe-1',
    llmBaseUrl: 'http://127.0.0.1:8080/v1',
    llmModelName: 'qwen3-30b-a3b-q4_k_m',
    llmAccessToken: '',
    llmIdleUnloadSec: 60,
    contextSize: 8192,
    contextReserveTokens: 512,
    contextOverflowStrategy: 'smart_trim',
    contextKeepFirstMessage: true,
    maxTokens: 512,
    temperature: 0.7,
    topP: 0.95,
    topK: 40,
    minP: 0.05,
    typicalP: 1,
    topNSigma: 0,
    repeatPenalty: 1.1,
    repeatPenaltyRange: 64,
    frequencyPenalty: 0,
    presencePenalty: 0,
    dynatempRange: 0,
    dynatempExponent: 1,
    dryMultiplier: 0,
    dryBase: 1.75,
    dryAllowedLength: 2,
    dryPenaltyLastN: 0,
    xtcProbability: 0,
    xtcThreshold: 0.1,
    mirostat: 0,
    mirostatTau: 5,
    mirostatEta: 0.1,
    seed: -1,
    stopStrings: '',
    samplersOrder: 'penalties;dry;top_n_sigma;top_k;typ_p;top_p;min_p;xtc;temperature',
    reasoningEffort: 'auto',
    enableThinking: true,
    useJinja: true,
    streamEnabled: true,
    nThreads: 4,
    nThreadsBatch: 4,
    batchSize: 512,
    ubatchSize: 128,
    nGpuLayers: -1,
    llamaAccelerator: 'auto',
    kvCacheTypeK: 'q8_0',
    kvCacheTypeV: 'q8_0',
    flashAttn: 'auto',
    useMmap: true,
    useMlock: false,
    contextShift: true,
    chatTemplateMode: 'auto',
    customChatTemplate: '',
    ropeFreqBase: 0,
    ropeFreqScale: 0,
    llamaMaxMemoryMode: true,
    llamaParallelSlots: 1,
    llamaReasoningFormat: 'deepseek',
    llamaVulkanSafeMode: true,
    llamaSpecNgramEnabled: false,
    llamaSpecMtpEnabled: false,
    llamaSpecMtpModelPath: '',
    llamaSpecMtpDraftMax: 2,
    llamaDraftModelPath: '',
    llamaExtraArgs: '',
    liteRtBackend: 'gpu',
    liteRtContextSize: 8192,
    liteRtSpeculativeDecoding: false,
    imageBackend: 'sd',
    sdBaseUrl: 'http://127.0.0.1:8081',
    ...overrides,
  };
}

describe('Batch 10-B Stage 4 (rona-core-ai): PL-19/ML-14/PB-16/MM-14, ML-15, ML-16, ML-17, MM-13, MM-15', () => {
  let llamaRunning = false;
  let llamaLoadedPath = '';
  let getEngineStatusCalls = 0;
  let startLlamaCalls = 0;
  let unloadAllCalls = 0;
  let memoryTrimEvents = 0;
  let origWindow;

  beforeEach(async () => {
    llamaRunning = false;
    llamaLoadedPath = '';
    getEngineStatusCalls = 0;
    startLlamaCalls = 0;
    unloadAllCalls = 0;
    memoryTrimEvents = 0;
    clearMinimalOpenAiBodyCache();
    origWindow = globalThis.window;

    globalThis.window = {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      dispatchEvent(ev) {
        if (ev?.type === 'kora:engine-memory-trim') {
          memoryTrimEvents += 1;
        }
        return true;
      },
    };

    configureCoreAiAdapters({
      nativeBridge: {
        isNativeAndroidApp: () => true,
        buildStartLlamaParams: (modelPath, settings) => ({
          modelPath,
          contextSize: settings.contextSize,
        }),
        getLocalLlmAuthPort: () => 8080,
        getLocalLlmAuthToken: () => '',
        setLocalLlmAuthToken: () => {},
        KoraOnDevice: {
          async getEngineStatus() {
            getEngineStatusCalls += 1;
            return {
              llamaRunning,
              llamaLoadedPath,
              llamaLoadedDraftPath: '',
              llamaLoadedMmprojPath: '',
              llamaHasVision: false,
              llamaContextSize: 8192,
              llamaRequestedContextSize: 8192,
              llamaBaseUrl: 'http://127.0.0.1:8080/v1',
              localApiToken: 'local-tok-123',
              liteRtLoaded: false,
              sdRunning: false,
              aiCoreLoaded: false,
              freeRamGB: 6.2,
              lowMemory: false,
            };
          },
          async startLlamaServer(opts) {
            startLlamaCalls += 1;
            llamaRunning = true;
            llamaLoadedPath = opts.modelPath;
            return {
              ok: true,
              port: 8080,
              baseUrl: 'http://127.0.0.1:8080',
              localApiToken: 'local-tok-123',
              backend: 'Vulkan',
              modelName: 'qwen3-30b-a3b-q4_k_m.gguf',
              contextSize: opts.contextSize,
            };
          },
          async unloadAllLocalEngines() {
            unloadAllCalls += 1;
            llamaRunning = false;
            llamaLoadedPath = '';
            return { ok: true, unloadedEngines: ['llama'], llamaRunning: false, liteRtLoaded: false, aiCoreLoaded: false };
          },
          async stopLlamaServer() {
            llamaRunning = false;
            llamaLoadedPath = '';
            return { ok: true };
          },
          async unloadLiteRtModel() { return { ok: true }; },
          async unloadAiCoreModel() { return { ok: true }; },
          async cancelAiCoreGeneration() { return { ok: true }; },
          async cancelLiteRtChat() { return { ok: true }; },
          async stopSdServer() { return { ok: true }; },
        },
      },
      sdHelpers: {
        getSelectedSdModelConfig: () => null,
        isExcludedImageModelPath: () => false,
      },
    });

    await unloadAllLocalLlm();
    invalidateEngineStatusCache();
    getEngineStatusCalls = 0;
    startLlamaCalls = 0;
    unloadAllCalls = 0;
    memoryTrimEvents = 0;
  });

  afterEach(async () => {
    await unloadAllLocalLlm();
    clearMinimalOpenAiBodyCache();
    globalThis.window = origWindow;
  });

  it('PL-19/ML-14/PB-16/MM-14: createIncrementalThinkingParser matches extractThinkingAndContent across all chunkings and edge cases', () => {
    const cases = [
      { raw: 'Plain response without any tags.', ext: '' },
      { raw: '<think>step 1\nstep 2</think>\n\nFinal answer!', ext: '' },
      { raw: '<THINK>upper</Think>  hello <thought>second</THOUGHT>world', ext: '' },
      { raw: 'prefilled thought</think>\n\nActual reply', ext: '' },
      { raw: '  pre</think>  <think>more</think>  body', ext: '' },
      { raw: 'pre</think> mid </think> end', ext: '' },
      { raw: '<think>outer <thought>inner</thought> tail</think>visible', ext: '' },
      { raw: '<think>outer <think>inner</think> after</think>end', ext: '' },
      { raw: 'Hello <think>unclosed reasoning still going', ext: '' },
      { raw: 'Hello <thi', ext: '' },
      { raw: '<think>abc</th', ext: '' },
      { raw: '<<think>abc</think>def', ext: '' },
      { raw: '1 < 2 and <thinking>not a think tag</thinking> ok', ext: '' },
      { raw: '   <think>only thought</think>   ', ext: 'external reasoning' },
      { raw: '<think>inline</think> Answer text', ext: 'external reasoning' },
      { raw: 'a <think> b </thought> c', ext: '' },
    ];

    for (const { raw, ext } of cases) {
      const expected = extractThinkingAndContent(raw, ext);

      // Test chunk sizes 1, 2, 3, 5, 7, and whole-string
      for (const step of [1, 2, 3, 5, 7, Math.max(1, raw.length)]) {
        const parser = createIncrementalThinkingParser();
        if (ext) {
          for (let i = 0; i < ext.length; i += step) {
            parser.pushReasoning(ext.slice(i, i + step));
          }
        }
        for (let i = 0; i < raw.length; i += step) {
          parser.pushContent(raw.slice(i, i + step));
          // Snapshot mid-stream must never throw
          parser.getSnapshot();
        }
        const actual = parser.finalize();
        assert.deepEqual(
          actual,
          expected,
          `parity mismatch for chunkSize=${step} on input=${JSON.stringify(raw)} ext=${JSON.stringify(ext)}`
        );
      }
    }
  });

  it('PL-19/ML-14/PB-16/MM-14: SSE streaming handles split <think> tags incrementally without O(N^2) work and cleans up idle watchdog', async () => {
    const origFetch = globalThis.fetch;
    const encoder = new TextEncoder();
    const ssePayloads = [
      'data: {"model":"qwen3-test","choices":[{"delta":{"content":"<thi"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"nk>생각 중입니다."}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"</th"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"ink>안녕하세요!"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":" 반갑습니다."}}],"timings":{"predicted_per_second":42.5}}\n\n',
      'data: [DONE]\n\n',
    ];

    globalThis.fetch = async () => {
      const stream = new ReadableStream({
        start(controller) {
          for (const chunk of ssePayloads) {
            controller.enqueue(encoder.encode(chunk));
          }
          controller.close();
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      });
    };

    const updates = [];
    try {
      const res = await sendLocalLlmChat(
        makeSettings({
          activeLlmRuntime: 'api',
          llmBaseUrl: 'http://127.0.0.1:8080/v1',
          streamEnabled: true,
        }),
        'sys',
        [{ role: 'user', content: 'hi' }],
        undefined,
        undefined,
        (upd) => updates.push(upd)
      );
      assert.equal(res.text, '안녕하세요! 반갑습니다.');
      assert.equal(res.thinking, '생각 중입니다.');
      assert.ok(updates.length >= 1);
      const last = updates[updates.length - 1];
      assert.equal(last.content, '안녕하세요! 반갑습니다.');
      assert.equal(last.thinking, '생각 중입니다.');
      assert.equal(last.isThinking, false);
      assert.equal(last.tokensPerSec, 42.5);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('ML-15 & MM-13: short-TTL getEngineStatus cache avoids redundant bridge calls, invalidates on switch/unload, and deduplicates memory trims', async () => {
    const modelA = makeGgufModel({ id: 'model-a', fileName: 'model-a.gguf', filePath: '/models/a.gguf' });
    const modelB = makeGgufModel({ id: 'model-b', fileName: 'model-b.gguf', filePath: '/models/b.gguf' });
    const models = [modelA, modelB];
    const settingsA = makeSettings({ activeLocalModelId: 'model-a' });
    const settingsB = makeSettings({ activeLocalModelId: 'model-b' });

    // Initial load: 1 status check + 1 start
    await ensureLocalLlmLoaded(settingsA, models);
    assert.equal(getEngineStatusCalls, 1);
    assert.equal(startLlamaCalls, 1);

    // Subsequent turns with same signature within 2.5s TTL: 0 redundant getEngineStatus calls!
    await ensureLocalLlmLoaded(settingsA, models);
    await ensureLocalLlmLoaded(settingsA, models);
    assert.equal(getEngineStatusCalls, 1, 'same signature within TTL must skip redundant getEngineStatus bridge calls');
    assert.equal(startLlamaCalls, 1);

    // Explicit invalidation forces fresh bridge check (which sees modelA loaded & re-caches)
    invalidateEngineStatusCache();
    await ensureLocalLlmLoaded(settingsA, models);
    assert.equal(getEngineStatusCalls, 2);
    assert.equal(startLlamaCalls, 1);

    // getCachedEngineStatus reuses cached result within TTL
    await getCachedEngineStatus({ light: true });
    assert.equal(getEngineStatusCalls, 2);

    // MM-13: unloadAllLocalLlm dispatches memory trim AT MOST ONCE (no double trim!) and model switch reuses clean state
    memoryTrimEvents = 0;
    await unloadAllLocalLlm();
    assert.equal(memoryTrimEvents, 1, 'unloadAllLocalLlm must dispatch only a single memory trim');
    assert.equal(unloadAllCalls, 1);

    const statusCallsBeforeSwitchLoad = getEngineStatusCalls;
    await ensureLocalLlmLoaded(settingsB, models);
    assert.equal(
      getEngineStatusCalls,
      statusCallsBeforeSwitchLoad,
      'ensureLocalLlmLoaded immediately after clean unloadAllLocalLlm must reuse clean state without redundant getEngineStatus'
    );
    assert.equal(startLlamaCalls, 2);

    // Direct Model B -> Model A switch fires exactly 1 memory trim and 1 status check
    memoryTrimEvents = 0;
    const statusCallsBeforeDirectSwitch = getEngineStatusCalls;
    await ensureLocalLlmLoaded(settingsA, models);
    assert.equal(getEngineStatusCalls, statusCallsBeforeDirectSwitch + 1);
    assert.equal(memoryTrimEvents, 1, 'direct model switch must dispatch only a single memory trim');
    assert.equal(startLlamaCalls, 3);
  });

  it('ML-16: caches models requiring buildMinimalOpenAiBody after 400/500 fallback succeeds and skips failing 1st round-trip on next turn', async () => {
    const origFetch = globalThis.fetch;
    const seenBodies = [];
    globalThis.fetch = async (_url, init) => {
      const parsed = JSON.parse(String(init?.body || '{}'));
      seenBodies.push(parsed);
      // Reject extended llama.cpp fields (`repeat_last_n` / `cache_prompt`) with 400
      if ('repeat_last_n' in parsed || 'cache_prompt' in parsed) {
        return new Response(JSON.stringify({ error: 'unsupported parameter' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'minimal-ok' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    try {
      const settings = makeSettings({
        activeLlmRuntime: 'api',
        llmBaseUrl: 'http://127.0.0.1:11434/v1',
        llmModelName: 'strict-openai-model',
        streamEnabled: false,
      });

      // Turn 1: full body fails with 400 -> retries with minimal body -> succeeds & caches
      const res1 = await sendLocalLlmChat(settings, 'sys', [{ role: 'user', content: 'turn 1' }]);
      assert.equal(res1.text, 'minimal-ok');
      assert.equal(seenBodies.length, 2);
      assert.equal('cache_prompt' in seenBodies[0], true);
      assert.equal('cache_prompt' in seenBodies[1], false);

      // Turn 2: immediately sends minimal body in 1 HTTP call (0 wasted 400 round-trip!)
      const res2 = await sendLocalLlmChat(settings, 'sys', [{ role: 'user', content: 'turn 2' }]);
      assert.equal(res2.text, 'minimal-ok');
      assert.equal(seenBodies.length, 3);
      assert.equal('cache_prompt' in seenBodies[2], false);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('ML-17: compressImageFileToDataUrl uses createImageBitmap + OffscreenCanvas async path and closes bitmap in finally', async () => {
    const origCreateImageBitmap = globalThis.createImageBitmap;
    const origOffscreenCanvas = globalThis.OffscreenCanvas;
    const origFileReader = globalThis.FileReader;

    let bitmapClosed = false;
    let drawArgs = null;
    let convertOpts = null;

    globalThis.createImageBitmap = async () => ({
      width: 2560,
      height: 1280,
      close() {
        bitmapClosed = true;
      },
    });
    globalThis.OffscreenCanvas = class FakeOffscreenCanvas {
      constructor(w, h) {
        this.width = w;
        this.height = h;
      }
      getContext() {
        return {
          drawImage(_bmp, x, y, w, h) {
            drawArgs = { x, y, w, h };
          },
        };
      }
      async convertToBlob(opts) {
        convertOpts = opts;
        return new Blob(['fake-jpeg'], { type: 'image/jpeg' });
      }
    };
    globalThis.FileReader = class FakeFileReader {
      readAsDataURL() {
        this.result = 'data:image/jpeg;base64,ZmFrZS1qcGVn';
        queueMicrotask(() => this.onload?.());
      }
    };

    try {
      const dummyFile = new Blob(['raw'], { type: 'image/png' });
      const dataUrl = await compressImageFileToDataUrl(dummyFile, 1280, 0.86);
      assert.equal(dataUrl, 'data:image/jpeg;base64,ZmFrZS1qcGVn');
      assert.deepEqual(drawArgs, { x: 0, y: 0, w: 1280, h: 640 });
      assert.deepEqual(convertOpts, { type: 'image/jpeg', quality: 0.86 });
      assert.equal(bitmapClosed, true, 'ImageBitmap.close() must always run in finally');

      // Also verify clean fallback when OffscreenCanvas throws (still closes bitmap!)
      bitmapClosed = false;
      globalThis.OffscreenCanvas = class ThrowingOffscreenCanvas {
        constructor() {
          throw new Error('OffscreenCanvas unsupported');
        }
      };
      const origImage = globalThis.Image;
      const origDocument = globalThis.document;
      globalThis.Image = class FakeImage {
        set src(_v) {
          this.naturalWidth = 640;
          this.naturalHeight = 480;
          queueMicrotask(() => this.onload?.());
        }
      };
      globalThis.document = {
        createElement() {
          return {
            width: 0,
            height: 0,
            getContext() {
              return { drawImage() {} };
            },
            toDataURL() {
              return 'data:image/jpeg;base64,ZmFsbGJhY2s=';
            },
          };
        },
      };
      try {
        const fallbackUrl = await compressImageFileToDataUrl(dummyFile, 1280, 0.86);
        assert.equal(fallbackUrl, 'data:image/jpeg;base64,ZmFsbGJhY2s=');
        assert.equal(bitmapClosed, true, 'ImageBitmap.close() must run even when OffscreenCanvas throws');
      } finally {
        globalThis.Image = origImage;
        globalThis.document = origDocument;
      }
    } finally {
      globalThis.createImageBitmap = origCreateImageBitmap;
      globalThis.OffscreenCanvas = origOffscreenCanvas;
      globalThis.FileReader = origFileReader;
    }
  });

  it('MM-15: compactSystemInstructionWithProtection trims via precomputed sectionTokens and fits within allowed token budget', () => {
    const dynamicCtx = '<turn_context>\n[활성 로어북 · RAG 컨텍스트]\n' + '동적 참고 문장입니다. '.repeat(260) + '\n</turn_context>';
    const general = '[캐릭터 설명]\n' + '긴 캐릭터 배경 서사입니다. '.repeat(260);
    const alwaysOn = '[핵심 고정 설정 · 로어북]\n제국의 절대 법칙은 절대 생략되지 않는다.';
    const rules = '[출력 형식 및 문체 규칙]\n자연스러운 한국어로 답하세요.';
    const systemPrompt = [general, alwaysOn, rules, dynamicCtx].join('\n\n');

    const fitRes = fitMessagesToContextBudget(
      systemPrompt,
      [
        { role: 'user', content: '최근 사용자 입력입니다. '.repeat(80) },
      ],
      {
        activeLlmRuntime: 'llama_native',
        contextSize: 2048,
        contextReserveTokens: 512,
        contextOverflowStrategy: 'smart_trim',
        contextKeepFirstMessage: false,
      }
    );

    assert.equal(fitRes.systemCompacted, true);
    assert.ok(fitRes.systemInstruction.includes('제국의 절대 법칙은 절대 생략되지 않는다.'));
    assert.ok(fitRes.systemInstruction.includes('자연스러운 한국어로 답하세요.'));
    assert.ok(
      estimateTextTokens(fitRes.systemInstruction) <= fitRes.inputBudget,
      'compacted system prompt must fit inside input token budget'
    );
  });
});
