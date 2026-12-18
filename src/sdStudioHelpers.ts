import { getCoreAiAdapters } from './adapters';
export const getSelectedSdModelConfig = (s: any) => getCoreAiAdapters().sdHelpers.getSelectedSdModelConfig(s);
export const isExcludedImageModelPath = (p?: string) => getCoreAiAdapters().sdHelpers.isExcludedImageModelPath(p);
