import type { AuxiliaryModelRouting, MlKitGenAiSettings } from '../types/studio';

export const DEFAULT_AUXILIARY_MODEL_ROUTING: AuxiliaryModelRouting = {
  ltm: { engine: 'main' },
  scenePrompt: { engine: 'main' },
  utility: { engine: 'main' },
  autoRamGuard: true,
  ramThresholdGB: 3.5,
  auxIdleUnloadSec: 15,
  allowAiCoreCoexistWhenRamHigh: true,
};

export const DEFAULT_MLKIT_GENAI_SETTINGS: MlKitGenAiSettings = {
  enabled: true,
  disabledFeatures: [],
  enableAgentToolsInChat: true,
  enableSemanticGallerySearch: true,
  enableSemanticRagRerank: true,
  preferredSpeechLocale: 'ko-KR',
  preferredTtsVoice: '',
  preferredTtsRate: 1.0,
  preferredTtsPitch: 1.0,
};

export const DEFAULT_AUTONOMOUS_TOOL_SETTINGS = {
  autonomousToolsEnabled: true,
  autonomousWebSearchEnabled: true,
} as const;
