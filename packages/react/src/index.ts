export { SlopImage, type SlopImageProps } from "./components/SlopImage";
export { SlopVideo, type SlopVideoProps } from "./components/SlopVideo";
export { SlopText, type SlopTextProps } from "./components/SlopText";
export { SlopAudio, type SlopAudioProps } from "./components/SlopAudio";
export { SlopVector, type SlopVectorProps } from "./components/SlopVector";
export {
  useSlopPipeline,
  type UseSlopPipelineOptions,
  type UseSlopPipelineResult,
} from "./useSlopPipeline";
export type { SlopErrorFallback } from "./components/ErrorOverlay";

export type {
  AspectRatio,
  AudioSubtype,
  ImageAspectRatio,
  VideoAspectRatio,
  SlopImageOptions,
  SlopVideoOptions,
  SlopTextOptions,
  SlopAudioOptions,
  SlopVectorOptions,
  SlopPipelineOptions,
  ExecutePipelineOptions,
  PipelineResult,
  PipelineStepResult,
} from "@slopmachine/core";

export {
  preloadImage,
  preloadVideo,
  preloadText,
  preloadAudio,
  preloadVector,
  executePipeline,
  buildPipelineUrl,
  mapStepResults,
  SlopMachineError,
} from "@slopmachine/core";
