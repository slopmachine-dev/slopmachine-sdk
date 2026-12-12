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
  AspectRatioDimensions,
  AudioSubtype,
  BackgroundRemovalStepConfig,
  BoundingBox,
  DecomposedLayerOutput,
  DepthColormap,
  DepthMapStepConfig,
  DepthPerceptionMode,
  ImageAspectRatio,
  ImageBackgroundMode,
  ImageBrandKitDirective,
  ImageColorDirective,
  ImageFontDirective,
  ImageFontStyle,
  ImageGenerationStepConfig,
  ImageLayerDecompositionStepConfig,
  ImageSize,
  ImageStepStyleOptions,
  ImageThinkingLevel,
  ImageTransformationStepConfig,
  ImageUpscaleStepConfig,
  ImageUpscaleTargetSize,
  LayeredSvgStepConfig,
  NormalMapStepConfig,
  PipelineStepConfigMap,
  PipelineStepInput,
  PipelineStepType,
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
  IMAGE_ASPECT_RATIOS,
  IMAGE_SIZES,
  PIPELINE_STEP_TYPES,
  VIDEO_ASPECT_RATIOS,
  preloadImage,
  preloadVideo,
  preloadText,
  preloadAudio,
  preloadVector,
  executePipeline,
  buildPipelineUrl,
  mapStepResults,
  resolveCssAspectRatio,
  resolveAspectRatioDimensions,
  hasExternalSvgResources,
  sanitizeSvgMarkup,
  prepareInlineSvgMarkup,
  buildSandboxedSvgDocument,
  SlopMachineError,
} from "@slopmachine/core";
