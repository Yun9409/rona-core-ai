import type { KoraOnDevicePlugin } from './nativeBridge';

export interface CoreAiAdapters {
  nativeBridge: {
    isNativeAndroidApp: () => boolean;
    KoraOnDevice: any;
    buildStartLlamaParams: (model: any, settings: any, extra?: any) => any;
    getLocalLlmAuthPort: () => number;
    getLocalLlmAuthToken: () => string;
    setLocalLlmAuthToken: (token?: string, port?: number) => void;
  };
  presetUtils: {
    buildNormalizedRemoteSamplingPayload: (...args: any[]) => any;
    normalizeMinP: (...args: any[]) => any;
    normalizePenalty: (...args: any[]) => any;
    normalizeRepetitionPenalty: (...args: any[]) => any;
    normalizeTemperature: (...args: any[]) => any;
    normalizeTopP: (...args: any[]) => any;
  };
  sdHelpers: {
    getSelectedSdModelConfig: (settings: any) => any;
    isExcludedImageModelPath: (pathOrName?: string) => boolean;
  };
}

let currentAdapters: CoreAiAdapters = {
  nativeBridge: {
    isNativeAndroidApp: () => false,
    KoraOnDevice: new Proxy({}, {
      get(_t, prop) {
        return async () => { throw new Error('KoraOnDevice.' + String(prop) + ' adapter not configured'); };
      },
    }),
    buildStartLlamaParams: () => ({}),
    getLocalLlmAuthPort: () => 8080,
    getLocalLlmAuthToken: () => '',
    setLocalLlmAuthToken: () => {},
  },
  presetUtils: {
    buildNormalizedRemoteSamplingPayload: () => ({}),
    normalizeMinP: (v: any) => v,
    normalizePenalty: (v: any) => v,
    normalizeRepetitionPenalty: (v: any) => v,
    normalizeTemperature: (v: any) => v,
    normalizeTopP: (v: any) => v,
  },
  sdHelpers: {
    getSelectedSdModelConfig: () => null,
    isExcludedImageModelPath: () => false,
  },
};

export function configureCoreAiAdapters(partial: {
  nativeBridge?: Partial<CoreAiAdapters['nativeBridge']>;
  presetUtils?: Partial<CoreAiAdapters['presetUtils']>;
  sdHelpers?: Partial<CoreAiAdapters['sdHelpers']>;
}): void {
  currentAdapters = {
    nativeBridge: { ...currentAdapters.nativeBridge, ...(partial.nativeBridge || {}) },
    presetUtils: { ...currentAdapters.presetUtils, ...(partial.presetUtils || {}) },
    sdHelpers: { ...currentAdapters.sdHelpers, ...(partial.sdHelpers || {}) },
  };
}

export function getCoreAiAdapters(): CoreAiAdapters {
  return currentAdapters;
}

/** Adapter-injected KoraOnDevice bridge accessor (avoids bundling a duplicate nativeBridge runtime). */
export const coreAiNativeBridge = {
  KoraOnDevice: new Proxy({} as KoraOnDevicePlugin, {
    get(_target, prop) {
      const impl = currentAdapters.nativeBridge.KoraOnDevice;
      const value = impl?.[prop as keyof typeof impl];
      return typeof value === 'function' ? value.bind(impl) : value;
    },
  }),
  isNativeAndroidApp: (): boolean => currentAdapters.nativeBridge.isNativeAndroidApp(),
  buildStartLlamaParams: (...args: any[]): any =>
    (currentAdapters.nativeBridge.buildStartLlamaParams as any)(...args),
  getLocalLlmAuthPort: (): number => currentAdapters.nativeBridge.getLocalLlmAuthPort(),
  getLocalLlmAuthToken: (): string => currentAdapters.nativeBridge.getLocalLlmAuthToken(),
  setLocalLlmAuthToken: (token?: string, port?: number): void =>
    currentAdapters.nativeBridge.setLocalLlmAuthToken(token, port),
};
