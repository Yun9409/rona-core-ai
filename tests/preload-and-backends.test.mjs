import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import {
  cancelLocalLlmIdleUnload,
  configureCoreAiAdapters,
  ensureLocalLlmLoaded,
  getMlKitCapabilitiesSnapshot,
  isLocalOrLanUrl,
  preloadLocalLlm,
  resolveAuxiliaryRouteSettings,
  runWithImageBackendLifecycle,
  runWithLocalLlmLifecycle,
  sendLocalLlmChat,
  unloadAllLocalLlm,
} from '../dist/index.js';

function makeGgufModel(overrides = {}) {
  return {
    id: 'local-gguf-1',
    category: 'llm',
    format: 'GGUF',
    fileName: 'gemma-4-12b-q4_k_m.gguf',
    filePath: '/data/user/0/com.korastudio.app/files/models/gemma-4-12b-q4_k_m.gguf',
    sizeBytes: 4_000_000_000,
    ...overrides,
  };
}

function makeSettings(overrides = {}) {
  return {
    activeLlmRuntime: 'llama_native',
    activeLocalModelId: 'local-gguf-1',
    llmBaseUrl: 'http://127.0.0.1:8080/v1',
    llmModelName: 'gemma-4-12b-q4_k_m',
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
    nGpuLayers: 99,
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

describe('rona-core-ai v1.0.5 preload, MTP signature, and local backend protocol', () => {
  let nativeAndroid = true;
  let llamaRunning = false;
  let llamaLoadedPath = '';
  let getEngineStatusCalls = 0;
  let startLlamaCalls = 0;
  let loadLiteRtCalls = 0;
  let checkAiCoreCalls = 0;
  let unloadAllCalls = 0;
  let startDelayMs = 0;
  let scheduledDelays = [];
  let origSetTimeout;
  let origClearTimeout;
  let origWindow;
  let fakeTimerId = 1000;
  const pendingTimers = new Map();

  beforeEach(async () => {
    nativeAndroid = true;
    llamaRunning = false;
    llamaLoadedPath = '';
    getEngineStatusCalls = 0;
    startLlamaCalls = 0;
    loadLiteRtCalls = 0;
    checkAiCoreCalls = 0;
    unloadAllCalls = 0;
    startDelayMs = 0;
    scheduledDelays = [];
    pendingTimers.clear();
    origSetTimeout = globalThis.setTimeout;
    origClearTimeout = globalThis.clearTimeout;
    origWindow = globalThis.window;

    const fakeWindow = {
      setTimeout(fn, ms) {
        const id = ++fakeTimerId;
        scheduledDelays.push(ms);
        pendingTimers.set(id, { fn, ms });
        return id;
      },
      clearTimeout(id) {
        pendingTimers.delete(id);
      },
      dispatchEvent() {
        return true;
      },
    };
    globalThis.window = fakeWindow;

    configureCoreAiAdapters({
      nativeBridge: {
        isNativeAndroidApp: () => nativeAndroid,
        buildStartLlamaParams: (modelPath, settings) => ({
          modelPath,
          specMtp: Boolean(settings.llamaSpecMtpEnabled),
          specMtpPath: settings.llamaSpecMtpModelPath || '',
          specMtpDraftMax: settings.llamaSpecMtpDraftMax ?? 2,
        }),
        getLocalLlmAuthPort: () => 8080,
        getLocalLlmAuthToken: () => 'test-token',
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
              liteRtLoaded: false,
              sdRunning: false,
              aiCoreLoaded: false,
            };
          },
          async startLlamaServer(params) {
            startLlamaCalls += 1;
            if (startDelayMs > 0) {
              await new Promise((r) => origSetTimeout(r, startDelayMs));
            }
            llamaRunning = true;
            llamaLoadedPath = params.modelPath;
            return {
              modelPath: params.modelPath,
              modelName: 'gemma-4-12b-q4_k_m.gguf',
              contextSize: 8192,
              requestedContextSize: 8192,
              port: 8080,
            };
          },
          async unloadAllLocalEngines() {
            unloadAllCalls += 1;
            llamaRunning = false;
            llamaLoadedPath = '';
          },
          async stopLlamaServer() {
            llamaRunning = false;
            llamaLoadedPath = '';
          },
          async loadLiteRtModel() {
            loadLiteRtCalls += 1;
            return { modelPath: '', modelName: '', backend: 'gpu', maxTokens: 4096 };
          },
          async checkAiCoreStatus() {
            checkAiCoreCalls += 1;
            return { status: 'available', loaded: false, modelName: 'Gemini Nano' };
          },
          async unloadLiteRtModel() {},
          async cancelLiteRtChat() {},
          async cancelAiCoreGeneration() {},
          async unloadAiCoreModel() {},
          async stopMlKitTts() {},
          async stopMlKitSpeechRecognition() {},
          async stopMlKitSpeechTranslation() {},
          async releaseMlKitGenAiFeature() {},
        },
      },
      sdHelpers: {
        getSelectedSdModelConfig: () => null,
        isExcludedImageModelPath: () => false,
      },
    });

    await unloadAllLocalLlm();
    getEngineStatusCalls = 0;
    loadLiteRtCalls = 0;
    checkAiCoreCalls = 0;
    unloadAllCalls = 0;
    scheduledDelays = [];
    pendingTimers.clear();
  });

  afterEach(async () => {
    cancelLocalLlmIdleUnload();
    await unloadAllLocalLlm();
    globalThis.window = origWindow;
    globalThis.setTimeout = origSetTimeout;
    globalThis.clearTimeout = origClearTimeout;
  });

  it('preloadLocalLlm skips cleanly when non-Android, non-local runtime, missing model, or busy', async () => {
    const models = [makeGgufModel()];

    nativeAndroid = false;
    assert.equal(await preloadLocalLlm(makeSettings(), models), false);
    nativeAndroid = true;

    assert.equal(
      await preloadLocalLlm(makeSettings({ activeLlmRuntime: 'api' }), models),
      false
    );
    assert.equal(
      await preloadLocalLlm(makeSettings({ activeLlmRuntime: 'aicore' }), models),
      false
    );
    assert.equal(await preloadLocalLlm(makeSettings(), []), false);
    assert.equal(startLlamaCalls, 0);

    // Busy with local SD image generation
    let preloadDuringSd = null;
    await runWithImageBackendLifecycle(
      makeSettings({ imageBackend: 'sd', sdBaseUrl: 'http://127.0.0.1:8081' }),
      async () => {
        preloadDuringSd = await preloadLocalLlm(makeSettings(), models);
      }
    );
    assert.equal(preloadDuringSd, false);
    assert.equal(startLlamaCalls, 0);

    // Busy with active LLM request
    let preloadDuringLlm = null;
    await runWithLocalLlmLifecycle(makeSettings(), models, async () => {
      preloadDuringLlm = await preloadLocalLlm(makeSettings(), models);
    });
    assert.equal(preloadDuringLlm, false);
    assert.equal(startLlamaCalls, 1);
  });

  it('preloadLocalLlm coalesces concurrent calls, refreshes idle timer on hit, and uses 45s grace when llmIdleUnloadSec===0', async () => {
    startDelayMs = 25;
    const models = [makeGgufModel()];
    const zeroIdleSettings = makeSettings({ llmIdleUnloadSec: 0 });

    const [r1, r2, r3] = await Promise.all([
      preloadLocalLlm(zeroIdleSettings, models),
      preloadLocalLlm(zeroIdleSettings, models),
      preloadLocalLlm(zeroIdleSettings, models),
    ]);
    assert.equal(r1, true);
    assert.equal(r2, true);
    assert.equal(r3, true);
    assert.equal(startLlamaCalls, 1, 'concurrent preloads must share one in-flight load');
    assert.equal(
      scheduledDelays[scheduledDelays.length - 1],
      45000,
      'llmIdleUnloadSec===0 must use 45s typing grace on preload'
    );

    // Already loaded with same signature -> no reload, only timer refresh
    const prevTimerCount = scheduledDelays.length;
    const hit = await preloadLocalLlm(zeroIdleSettings, models);
    assert.equal(hit, true);
    assert.equal(startLlamaCalls, 1);
    assert.equal(scheduledDelays.length, prevTimerCount + 1);
    assert.equal(scheduledDelays[scheduledDelays.length - 1], 45000);

    // Firing the idle timer unloads cleanly
    const activeTimerEntries = Array.from(pendingTimers.values());
    assert.equal(activeTimerEntries.length, 1);
    activeTimerEntries[0].fn();
    await new Promise((r) => origSetTimeout(r, 20));
    assert.equal(llamaRunning, false, 'idle timer must unload preloaded model when untouched');
  });

  it('buildLocalLlmLoadSignature triggers reload when MTP settings change', async () => {
    const models = [makeGgufModel()];
    const base = makeSettings({
      llamaSpecMtpEnabled: false,
      llamaSpecMtpModelPath: '',
      llamaSpecMtpDraftMax: 2,
    });
    await ensureLocalLlmLoaded(base, models);
    assert.equal(startLlamaCalls, 1);

    // Same settings -> no reload
    await ensureLocalLlmLoaded(base, models);
    assert.equal(startLlamaCalls, 1);

    // Toggle MTP enabled -> must reload
    const mtpOn = makeSettings({
      llamaSpecMtpEnabled: true,
      llamaSpecMtpModelPath: '',
      llamaSpecMtpDraftMax: 2,
    });
    await ensureLocalLlmLoaded(mtpOn, models);
    assert.equal(startLlamaCalls, 2);
    assert.equal(unloadAllCalls, 1);

    // Change MTP draft max -> must reload
    const mtpDraft4 = makeSettings({
      llamaSpecMtpEnabled: true,
      llamaSpecMtpModelPath: '',
      llamaSpecMtpDraftMax: 4,
    });
    await ensureLocalLlmLoaded(mtpDraft4, models);
    assert.equal(startLlamaCalls, 3);

    // Change MTP external model path -> must reload
    const mtpExt = makeSettings({
      llamaSpecMtpEnabled: true,
      llamaSpecMtpModelPath: '/vault/gemma4-mtp.gguf',
      llamaSpecMtpDraftMax: 4,
    });
    await ensureLocalLlmLoaded(mtpExt, models);
    assert.equal(startLlamaCalls, 4);
  });

  it('isLocalOrLanUrl treats Tailscale .ts.net hosts as local/LAN', () => {
    assert.equal(isLocalOrLanUrl('https://my-laptop.tail9f2a1.ts.net:48720/v1'), true);
    assert.equal(isLocalOrLanUrl('http://desktop.ts.net/v1'), true);
    assert.equal(isLocalOrLanUrl('http://100.64.1.20:48720'), true);
    assert.equal(isLocalOrLanUrl('https://api.openai.com/v1'), false);
    assert.equal(isLocalOrLanUrl('https://openrouter.ai/api/v1'), false);
  });

  it('sendLocalLlmChat sends cache_prompt default true and reasoning_budget_tokens=0 without reasoning_budget', async () => {
    const capturedBodies = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (_url, init) => {
      capturedBodies.push(JSON.parse(String(init?.body || '{}')));
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    try {
      const settings = makeSettings({
        activeLlmRuntime: 'api',
        llmBaseUrl: 'https://my-laptop.tail1234.ts.net:48720/v1',
        llmModelName: 'gemma-4-26b-a4b',
        streamEnabled: false,
        enableThinking: false,
        cachePrompt: undefined,
      });

      const res = await sendLocalLlmChat(
        settings,
        'You are a helpful assistant.',
        [{ role: 'user', content: 'hello' }]
      );
      assert.equal(res.text, 'ok');
      assert.equal(capturedBodies.length, 1);
      const body = capturedBodies[0];
      assert.equal(body.cache_prompt, true, 'cache_prompt must default to true when unset');
      assert.equal(body.reasoning_budget_tokens, 0);
      assert.deepEqual(body.chat_template_kwargs, { enable_thinking: false });
      assert.equal('reasoning_budget' in body, false, 'legacy reasoning_budget key must not be sent');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('uses Korean-only feature labels and omits raw HTTP status codes from user errors', async () => {
    const snap = getMlKitCapabilitiesSnapshot();
    for (const feat of Object.values(snap.features)) {
      assert.doesNotMatch(feat.label, /\([^)]*[가-힣][^)]*\)/);
    }

    const origFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response('invalid key', { status: 401, headers: { 'Content-Type': 'text/plain' } });

    try {
      await assert.rejects(
        () =>
          sendLocalLlmChat(
            makeSettings({
              activeLlmRuntime: 'api',
              llmBaseUrl: 'https://my-laptop.tail1234.ts.net:48720/v1',
              llmModelName: 'test-model',
              streamEnabled: false,
            }),
            'sys',
            [{ role: 'user', content: 'hi' }]
          ),
        (err) => {
          assert.equal(err.status, 401);
          assert.doesNotMatch(err.message, /HTTP\s*\d{3}/i);
          assert.match(err.message, /인증 실패/);
          return true;
        }
      );
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('api runtime bypasses all native on-device engine calls and keeps aux routes on main when no local file is bound', async () => {
    const models = [makeGgufModel()];
    const openRouterSettings = makeSettings({
      activeLlmRuntime: 'api',
      llmBaseUrl: 'https://openrouter.ai/api/v1',
      llmModelName: 'google/gemini-4-neon',
      auxiliaryModelRouting: {
        ltm: { engine: 'aicore' },
        scenePrompt: { engine: 'local_model', localModelId: 'missing-model-id' },
        utility: { engine: 'local_model', localModelId: '' },
        autoRamGuard: true,
        ramThresholdGB: 3.5,
        auxIdleUnloadSec: 15,
        allowAiCoreCoexistWhenRamHigh: true,
      },
    });

    await ensureLocalLlmLoaded(openRouterSettings, models);
    assert.equal(await preloadLocalLlm(openRouterSettings, models), false);
    const taskResult = await runWithLocalLlmLifecycle(openRouterSettings, models, async () => 'remote-ok');
    assert.equal(taskResult, 'remote-ok');
    assert.equal(getEngineStatusCalls, 0);
    assert.equal(startLlamaCalls, 0);
    assert.equal(loadLiteRtCalls, 0);
    assert.equal(checkAiCoreCalls, 0);
    assert.equal(unloadAllCalls, 0);

    const ltmRoute = resolveAuxiliaryRouteSettings(openRouterSettings, models, 'ltm');
    assert.equal(ltmRoute.routeKind, 'main');
    assert.equal(ltmRoute.usedAuxModel, false);
    assert.equal(ltmRoute.effectiveSettings.activeLlmRuntime, 'api');

    const sceneRoute = resolveAuxiliaryRouteSettings(openRouterSettings, models, 'scene_prompt');
    assert.equal(sceneRoute.routeKind, 'main');
    assert.equal(sceneRoute.usedAuxModel, false);
    assert.equal(sceneRoute.effectiveSettings.activeLlmRuntime, 'api');

    const utilRoute = resolveAuxiliaryRouteSettings(openRouterSettings, models, 'utility');
    assert.equal(utilRoute.routeKind, 'main');
    assert.equal(utilRoute.usedAuxModel, false);
    assert.equal(utilRoute.effectiveSettings.activeLlmRuntime, 'api');
  });
});
