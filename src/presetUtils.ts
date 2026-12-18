import { getCoreAiAdapters } from './adapters';
export const buildNormalizedRemoteSamplingPayload = (...a: any[]) => getCoreAiAdapters().presetUtils.buildNormalizedRemoteSamplingPayload(...a);
export const normalizeMinP = (...a: any[]) => getCoreAiAdapters().presetUtils.normalizeMinP(...a);
export const normalizePenalty = (...a: any[]) => getCoreAiAdapters().presetUtils.normalizePenalty(...a);
export const normalizeRepetitionPenalty = (...a: any[]) => getCoreAiAdapters().presetUtils.normalizeRepetitionPenalty(...a);
export const normalizeTemperature = (...a: any[]) => getCoreAiAdapters().presetUtils.normalizeTemperature(...a);
export const normalizeTopP = (...a: any[]) => getCoreAiAdapters().presetUtils.normalizeTopP(...a);
