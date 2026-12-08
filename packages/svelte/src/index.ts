export { default as SlopImage, type SlopImageProps } from "./SlopImage.svelte";
export { default as SlopVideo, type SlopVideoProps } from "./SlopVideo.svelte";
export { default as SlopText, type SlopTextProps } from "./SlopText.svelte";
export { default as SlopAudio, type SlopAudioProps } from "./SlopAudio.svelte";
export { default as SlopVector, type SlopVectorProps } from "./SlopVector.svelte";
export {
  createSlopPipeline,
  type CreateSlopPipelineOptions,
  type SlopPipelineState,
  type SlopPipelineStore,
} from "./createSlopPipeline.svelte.js";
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
