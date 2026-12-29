import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import {
  configureCoreAiAdapters,
  ensureLocalLlmLoaded,
  sendLocalLlmChat,
  unloadAllLocalLlm,
} from '../dist/index.js';

function makeModel() {
  return {
    id: 'local-qwen-1',
    category: 'llm',
    format: 'GGUF',
    fileName: 'qwen3-8b-q4_k_m.gguf',
    filePath: '/data/user/0/com.korastudio.app/files/models/qwen3-8b-q4_k_m.gguf',
    sizeBytes: 5_000_000_000,
  };
}

function makeSettings(overrides = {}) {
  return {
    activeLlmRuntime: 'llama_native',
    activeLocalModelId: 'local-qwen-1',
    llmBaseUrl: 'http://127.0.0.1:8080/v1',
    llmModelName: 'qwen3-8b-q4_k_m',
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
    streamEnabled: false,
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

describe('Batch 10 Step 2 OPT-07: Android thinking toggle without model reload', () => {
  let llamaRunning = false;
  let loadedPath = '';
  let startCalls = 0;
  let unloadCalls = 0;

  beforeEach(async () => {
    llamaRunning = false;
    loadedPath = '';
    startCalls = 0;
    unloadCalls = 0;
    configureCoreAiAdapters({
      nativeBridge: {
        isNativeAndroidApp: () => true,
        buildStartLlamaParams: (modelPath, settings) => ({
          modelPath,
          contextSize: settings.contextSize,
        }),
        getLocalLlmAuthPort: () => 8080,
        getLocalLlmAuthToken: () => 'test-token',
        setLocalLlmAuthToken: () => {},
        KoraOnDevice: {
          async getEngineStatus() {
            return {
              llamaRunning,
              llamaLoadedPath: loadedPath,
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
          async startLlamaServer(opts) {
            startCalls += 1;
            llamaRunning = true;
            loadedPath = opts.modelPath;
            return {
              ok: true,
              port: 8080,
              backend: 'Vulkan',
              modelName: 'qwen3-8b-q4_k_m.gguf',
              contextSize: opts.contextSize,
            };
          },
          async stopLlamaServer() {
            llamaRunning = false;
            loadedPath = '';
            return { ok: true };
          },
          async unloadAllLocalEngines() {
            unloadCalls += 1;
            llamaRunning = false;
            loadedPath = '';
            return { ok: true };
          },
          async unloadLiteRtModel() {
            return { ok: true };
          },
          async unloadAiCoreModel() {
            return { ok: true };
          },
          async cancelAiCoreGeneration() {
            return { ok: true };
          },
          async cancelLiteRtChat() {
            return { ok: true };
          },
          async stopSdServer() {
            return { ok: true };
          },
        },
      },
    });
    await unloadAllLocalLlm();
    unloadCalls = 0;
  });

  afterEach(async () => {
    await unloadAllLocalLlm();
  });

  it('OPT-07: toggling enableThinking does not trigger model reload and controls thinking per request payload', async () => {
    const models = [makeModel()];
    const thinkingOn = makeSettings({ enableThinking: true });
    const thinkingOff = makeSettings({ enableThinking: false });

    await ensureLocalLlmLoaded(thinkingOn, models);
    assert.equal(startCalls, 1);

    await ensureLocalLlmLoaded(thinkingOff, models);
    assert.equal(startCalls, 1, 'disabling enableThinking must NOT restart llama-server');
    assert.equal(unloadCalls, 0);

    await ensureLocalLlmLoaded(thinkingOn, models);
    assert.equal(startCalls, 1, 're-enabling enableThinking must NOT restart llama-server');

    const capturedBodies = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (_url, init) => {
      capturedBodies.push(JSON.parse(String(init?.body || '{}')));
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };
    try {
      await sendLocalLlmChat(thinkingOn, 'sys', [{ role: 'user', content: 'turn 1' }], undefined, undefined, undefined, {
        activeLocalModelName: 'qwen3-8b-q4_k_m.gguf',
      });
      await sendLocalLlmChat(thinkingOff, 'sys', [{ role: 'user', content: 'turn 2' }], undefined, undefined, undefined, {
        activeLocalModelName: 'qwen3-8b-q4_k_m.gguf',
      });
      assert.deepEqual(capturedBodies[0].chat_template_kwargs, { enable_thinking: true });
      assert.equal(capturedBodies[0].reasoning_budget_tokens, undefined);
      assert.deepEqual(capturedBodies[1].chat_template_kwargs, { enable_thinking: false });
      assert.equal(capturedBodies[1].reasoning_budget_tokens, 0);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
