import DOMPurify from "dompurify";
import { marked } from "marked";

/**
 * All 14 official Nano Banana 3 aspect ratios supported by the renderImage endpoint.
 * Keep in sync with `AspectRatioSchema` in `@pixerate/schemas`.
 */
export const IMAGE_ASPECT_RATIOS = [
  "1:1",
  "1:4",
  "1:8",
  "2:3",
  "3:2",
  "3:4",
  "4:1",
  "4:3",
  "4:5",
  "5:4",
  "8:1",
  "9:16",
  "16:9",
  "21:9",
] as const;

/**
 * Aspect ratios supported by the renderImage endpoint.
 * Keep in sync with `AspectRatioSchema` in the backend's `@pixerate/schemas`.
 */
export type ImageAspectRatio = (typeof IMAGE_ASPECT_RATIOS)[number];

/**
 * Aspect ratios supported by the renderVideo endpoint.
 * Keep in sync with `VideoAspectRatioSchema` in `@pixerate/schemas`.
 */
export const VIDEO_ASPECT_RATIOS = ["9:16", "16:9"] as const;

/**
 * Aspect ratios supported by the renderVideo endpoint.
 * Keep in sync with `VideoAspectRatioSchema` in the backend's `@pixerate/schemas`.
 */
export type VideoAspectRatio = (typeof VIDEO_ASPECT_RATIOS)[number];

/**
 * Union of all supported media aspect ratios across image and video endpoints.
 */
export type AspectRatio = ImageAspectRatio | VideoAspectRatio;

/**
 * Supported output image resolution tiers for Nano Banana 3 image steps and buckets.
 */
export const IMAGE_SIZES = ["512", "1K", "2K", "4K", "8K"] as const;

/**
 * Supported output image resolution tiers (`512` through `8K`).
 */
export type ImageSize = (typeof IMAGE_SIZES)[number];

/**
 * Supported target resolutions for `image_upscale` pipeline steps.
 */
export type ImageUpscaleTargetSize = "2K" | "4K" | "8K";

/**
 * Background transparency modes supported by Nano Banana 3 image generation.
 */
export type ImageBackgroundMode = "auto" | "transparent" | "opaque";

/**
 * Reasoning budget levels supported by Nano Banana 3 image models.
 */
export type ImageThinkingLevel = "minimal" | "medium" | "high";

/**
 * Font style directive for typography rendered inside generated images.
 */
export type ImageFontStyle = "normal" | "italic";

/**
 * Colormap presets for `depth_map` perception steps.
 */
export type DepthColormap =
  | "grayscale"
  | "inferno"
  | "magma"
  | "plasma"
  | "viridis";

/**
 * Depth estimation mode for `depth_map` perception steps.
 */
export type DepthPerceptionMode = "relative" | "metric";

/**
 * Exact hex color directive for Nano Banana 3 image generation and editing.
 */
export interface ImageColorDirective {
  /** Hex color value in `#RRGGBB` format. */
  hex: string;
  /** Optional semantic role (e.g. `"primary"`, `"background"`, `"accent"`). */
  role?: string;
  /** Optional human-readable color name. */
  name?: string;
}

/**
 * Named typography directive for Nano Banana 3 image generation and editing.
 */
export interface ImageFontDirective {
  /** Exact typeface family name (e.g. `"Rubik Wet Paint"`, `"Inter"`). */
  family: string;
  /** Optional font weight (e.g. `700` or `"bold"`). */
  weight?: string | number;
  /** Optional font style (`"normal"` or `"italic"`). */
  style?: ImageFontStyle;
  /** Optional typography role (e.g. `"headline"`, `"body"`, `"badge"`). */
  role?: string;
}

/**
 * Structured brand kit style directive applied to image generation steps.
 */
export interface ImageBrandKitDirective {
  /** Optional brand or campaign name. */
  name?: string;
  /** Brand palette color directives. */
  colors?: ImageColorDirective[];
  /** Brand typography directives. */
  fonts?: ImageFontDirective[];
  /** Additional art-direction rules (e.g. `"flat matte finish"`, `"high contrast"`). */
  rules?: string[];
}

/**
 * Normalized bounding box region for regional image transformations.
 */
export type BoundingBox =
  | [ymin: number, xmin: number, ymax: number, xmax: number]
  | { ymin: number; xmin: number; ymax: number; xmax: number }
  | { x: number; y: number; width: number; height: number };

/**
 * Supported Slop Machine pipeline step type identifiers.
 */
export const PIPELINE_STEP_TYPES = [
  "image_generation",
  "image_transformation",
  "background_removal",
  "image_upscale",
  "image_layer_decomposition",
  "depth_map",
  "normal_map",
  "image_compositing",
  "image_analysis",
  "thumbnail_generation",
  "vector",
  "layered_svg",
  "animation",
  "flair_effect",
  "video_generation",
  "video_modification",
  "video_upscale",
  "video_compositing",
  "video_transcoding",
  "video_analysis",
  "speech_generation",
  "music_generation",
  "audio_transcription",
  "audio_processing",
  "text_generation",
  "text_modification",
  "json_generation",
  "code_generation",
  "document_generation",
  "instagram_publish",
] as const;

/**
 * Union of all supported Slop Machine pipeline step types.
 */
export type PipelineStepType = (typeof PIPELINE_STEP_TYPES)[number];

/**
 * Shared Nano Banana 3 styling and generation directives for image pipeline steps.
 */
export interface ImageStepStyleOptions {
  /** Output resolution tier (`"512" | "1K" | "2K" | "4K" | "8K"`). */
  imageSize?: ImageSize;
  /** Background mode (`"auto" | "transparent" | "opaque"`). */
  background?: ImageBackgroundMode;
  /** Model reasoning budget (`"minimal" | "medium" | "high"`). */
  thinkingLevel?: ImageThinkingLevel;
  /** Exact `#RRGGBB` color directives. */
  colors?: ImageColorDirective[];
  /** Named typography directives. */
  fonts?: ImageFontDirective[];
  /** Brand kit colors, fonts, and rules. */
  brandKit?: ImageBrandKitDirective;
  /** Enable Google Image Search grounding for real-world visual accuracy. */
  googleSearch?: boolean;
}

/**
 * Configuration options for `image_generation` pipeline steps.
 */
export interface ImageGenerationStepConfig extends ImageStepStyleOptions {
  /** Generation prompt supporting `{variable}` placeholders and `{{template}}` fragments. */
  prompt?: string;
  /** Elements or artifacts to avoid. */
  negativePrompt?: string;
  /** Quality preset (`"fast"` or `"high"`). */
  quality?: "fast" | "high";
  /** Output aspect ratio across all 14 official NB3 ratios. */
  aspectRatio?: ImageAspectRatio;
}

/**
 * Configuration options for `image_transformation` pipeline steps.
 */
export interface ImageTransformationStepConfig extends ImageStepStyleOptions {
  /** Editing or inpainting instruction prompt. */
  prompt?: string;
  /** Short description of requested changes. */
  changes?: string;
  /** Optional mask image URL or upstream step output reference for pixel-locked regional editing. */
  mask?: string;
  /** Optional foreground subject description to constrain transformation or isolation. */
  subject?: string;
  /** Optional bounding box for localized edits. */
  boundingBox?: BoundingBox;
  /** Output aspect ratio, or `"auto"` to preserve source image proportions. */
  aspectRatio?: ImageAspectRatio | "auto";
}

/**
 * Configuration options for `background_removal` pipeline steps.
 */
export interface BackgroundRemovalStepConfig {
  /** Optional extra isolation instructions. */
  prompt?: string;
  /** Explicit subject description to isolate (e.g. `"the red sneaker"`). */
  subject?: string;
  /** Optional mask image URL or upstream step output reference. */
  mask?: string;
  /** When true, generates a matte and leaves original source RGB pixels untouched. */
  preserveOriginalRgb?: boolean;
  /** Alpha clamp floor (`0..254`). */
  blackPoint?: number;
  /** Alpha clamp ceiling (`1..255`). */
  whitePoint?: number;
}

/**
 * Configuration options for `image_upscale` pipeline steps.
 */
export interface ImageUpscaleStepConfig {
  /** Target upscale tier (`"2K"`, `"4K"`, or `"8K"`). */
  targetSize?: ImageUpscaleTargetSize;
  /** Alias for `targetSize`. */
  imageSize?: ImageUpscaleTargetSize;
}

/**
 * Configuration options for `layered_svg` pipeline steps (`task: 'SVG_LAYERING'`).
 */
export interface LayeredSvgStepConfig extends ImageStepStyleOptions {
  /** Prompt describing the poster, card, or graphic with editable SVG typography and raster layers. */
  prompt?: string;
  /** Output aspect ratio across all 14 official NB3 ratios. */
  aspectRatio?: ImageAspectRatio;
}

/**
 * Configuration options for `image_layer_decomposition` pipeline steps.
 */
export interface ImageLayerDecompositionStepConfig {
  /** Optional scene/grouping hint (e.g. `"split character, props, and background clean plate"`). */
  prompt?: string;
  /** Target number of semantic layers (hint to the model). */
  targetLayerCount?: number;
  /** Reasoning budget (`"minimal" | "medium" | "high"`). */
  thinkingLevel?: ImageThinkingLevel;
  /** Alpha threshold (`0..254`) below which foreground fringe noise is zeroed. */
  blackPoint?: number;
  /** Preserves exact original pixels on unoccluded background areas via dilated foreground alpha masking. */
  preserveUnoccludedBackground?: boolean;
  /** Dilation radius in pixels around foreground layers where inpainted background is kept. */
  backgroundMaskDilationPx?: number;
}

/**
 * Configuration options for `depth_map` perception pipeline steps.
 */
export interface DepthMapStepConfig {
  /** Optional additional steering instructions. */
  prompt?: string;
  /** `"relative"` monotonic grayscale or `"metric"` physical meters depth encoding. */
  mode?: DepthPerceptionMode;
  /** Maximum physical distance in meters when `mode === "metric"`. */
  maxDepthMeters?: number;
  /** Visualization colormap (`"grayscale" | "inferno" | "magma" | "plasma" | "viridis"`). */
  colormap?: DepthColormap;
  /** Flip depth polarity when true. */
  invert?: boolean;
  /** Reasoning budget (`"minimal" | "medium" | "high"`). */
  thinkingLevel?: ImageThinkingLevel;
}

/**
 * Configuration options for `normal_map` perception pipeline steps.
 */
export interface NormalMapStepConfig {
  /** Optional additional steering instructions. */
  prompt?: string;
  /** Reasoning budget (`"minimal" | "medium" | "high"`). */
  thinkingLevel?: ImageThinkingLevel;
}

/**
 * Maps typed Nano Banana 3 pipeline step types to their step configuration schemas.
 */
export interface PipelineStepConfigMap {
  image_generation: ImageGenerationStepConfig;
  image_transformation: ImageTransformationStepConfig;
  background_removal: BackgroundRemovalStepConfig;
  image_upscale: ImageUpscaleStepConfig;
  layered_svg: LayeredSvgStepConfig;
  image_layer_decomposition: ImageLayerDecompositionStepConfig;
  depth_map: DepthMapStepConfig;
  normal_map: NormalMapStepConfig;
}

/**
 * Definition of a single step within a Slop Machine pipeline.
 */
export interface PipelineStepInput<
  TType extends PipelineStepType | (string & {}) = PipelineStepType | (string & {}),
> {
  /** Unique step identifier within the pipeline version. */
  id?: string;
  /** Human-readable display label. */
  name?: string;
  /** Pipeline step type identifier. */
  type: TType;
  /** Step-specific configuration dictionary. */
  config?: TType extends keyof PipelineStepConfigMap
    ? PipelineStepConfigMap[TType]
    : Record<string, any>;
  /** Output variable key exposed to downstream steps as `{outputKey}`. */
  outputKey?: string;
  /** Upstream variable key to read primary input from instead of the previous step. */
  inputKey?: string;
  /** Allow runtime `attachments` overrides for this step. */
  allowRuntimeAttachments?: boolean;
  /** Allow runtime `aspectRatio` overrides for this step. */
  allowRuntimeAspectRatio?: boolean;
  /** Allow runtime `duration` overrides for this step. */
  allowRuntimeDuration?: boolean;
  /** Enable audio generation/preservation on video or Flair effect steps. */
  enableAudio?: boolean;
}

const API_URL = "https://us-central1-slopmachine-12bfb.cloudfunctions.net";

// A per-call `baseUrl` is a full endpoint URL that replaces the default one
function endpoint(name: string, baseUrl?: string): string {
  return baseUrl || `${API_URL}/${name}`;
}

type QueryValue = string | number | boolean | object | null | undefined;

// Serializes params in the given order, skipping empty values (undefined, null,
// false, "", 0, and empty objects/arrays); objects are JSON-encoded. The order
// is part of each URL's cache identity, so don't reorder entries in callers
// (see test/url-stability.test.ts).
function toQuery(entries: Array<[string, QueryValue]>): string {
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    if (!value) continue;
    if (typeof value === "object") {
      if (Object.keys(value).length > 0) params.set(key, JSON.stringify(value));
    } else {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

export interface PipelineQueryOptions {
  siloId?: string;
  prompt?: string;
  resultId?: string;
  variables?: Record<string, string | number | undefined | null>;
  metadata?: Record<string, any>;
  version?: number;
  aspectRatio?: AspectRatio | Record<string, AspectRatio>;
  duration?: number | Record<string, number>;
  attachments?: string[] | Record<string, string[]>;
}

// Query for a component-driven pipeline run: media redirects to the output, text waits for it
function pipelineQuery(
  pipelineId: string,
  mode: "redirect" | "sync",
  options: PipelineQueryOptions,
): string {
  return toQuery([
    ["pipelineId", pipelineId],
    [mode, true],
    ["siloId", options.siloId],
    ["prompt", options.prompt],
    ["resultId", options.resultId],
    ["variables", options.variables],
    ["metadata", options.metadata],
    ["version", options.version],
    ["aspectRatio", options.aspectRatio],
    ["duration", options.duration],
    ["attachments", options.attachments],
  ]);
}

const warnedOptions = new Set<string>();

// Components rebuild URLs on every render, so each distinct warning is logged once.
function warnOnce(id: string, message: string): void {
  if (warnedOptions.has(id)) return;
  warnedOptions.add(id);
  console.warn(message);
}

// Mirrors what `toQuery` would serialize: empty arrays/objects and falsy values don't count.
function isOptionSet(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object" && value !== null) {
    return Object.keys(value).length > 0;
  }
  return Boolean(value);
}

function isStepMap(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// renderPipeline has no equivalent for these bucket-only options, so they are
// dropped from the URL; warn once per option so the omission isn't silent.
function warnIgnoredPipelineOptions(
  options: object,
  keys: readonly string[],
): void {
  for (const key of keys) {
    if (!isOptionSet((options as Record<string, unknown>)[key])) continue;
    warnOnce(
      `pipeline:${key}`,
      `[slopmachine] "${key}" is only supported for buckets (bucketId) and is ignored when pipelineId is set.`,
    );
  }
}

// Per-step `Record<stepId, …>` maps only make sense for pipelines. In bucket
// mode they are dropped (never JSON-encoded into the URL) with a one-time
// warning. Returns `undefined` for a dropped map, otherwise the value unchanged,
// so URLs for valid bucket inputs are not affected.
function dropStepMap<T>(
  key: string,
  value: T,
): Exclude<T, Record<string, unknown>> | undefined {
  if (!isStepMap(value)) return value as Exclude<T, Record<string, unknown>>;
  if (isOptionSet(value)) {
    warnOnce(
      `bucket-map:${key}`,
      `[slopmachine] A per-step map for "${key}" is only supported for pipelines (pipelineId) and is ignored when bucketId is set.`,
    );
  }
  return undefined;
}

// Options the bucket endpoint for this media type doesn't accept at all.
function warnIgnoredBucketOptions(
  options: object,
  keys: readonly string[],
): void {
  for (const key of keys) {
    if (!isOptionSet((options as Record<string, unknown>)[key])) continue;
    warnOnce(
      `bucket:${key}`,
      `[slopmachine] "${key}" is only supported for pipelines (pipelineId) and is ignored when bucketId is set.`,
    );
  }
}

export interface AspectRatioDimensions {
  /** Canonical intrinsic pixel width matching the resolved aspect ratio. */
  width: number;
  /** Canonical intrinsic pixel height matching the resolved aspect ratio. */
  height: number;
  /** Numeric `width / height` ratio. */
  ratio: number;
}

const CANONICAL_ASPECT_DIMENSIONS: Record<
  ImageAspectRatio,
  { width: number; height: number }
> = {
  "1:1": { width: 1024, height: 1024 },
  "1:4": { width: 512, height: 2048 },
  "1:8": { width: 384, height: 3072 },
  "2:3": { width: 832, height: 1248 },
  "3:2": { width: 1248, height: 832 },
  "3:4": { width: 864, height: 1152 },
  "4:1": { width: 2048, height: 512 },
  "4:3": { width: 1152, height: 864 },
  "4:5": { width: 896, height: 1120 },
  "5:4": { width: 1120, height: 896 },
  "8:1": { width: 3072, height: 384 },
  "9:16": { width: 720, height: 1280 },
  "16:9": { width: 1280, height: 720 },
  "21:9": { width: 1344, height: 576 },
};

const VALID_ASPECT_RATIO_RE = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/;

function pickAspectRatioString(
  aspectRatio: AspectRatio | Record<string, AspectRatio> | null | undefined,
  fallback: AspectRatio,
): string {
  let candidate: string = fallback;
  if (typeof aspectRatio === "string" && aspectRatio.length > 0) {
    candidate = aspectRatio;
  } else if (isStepMap(aspectRatio)) {
    const values = Object.values(aspectRatio).filter(
      (v): v is AspectRatio => typeof v === "string" && v.length > 0,
    );
    if (values.length > 0) candidate = values[values.length - 1];
  }
  const match = VALID_ASPECT_RATIO_RE.exec(candidate.trim());
  if (match && Number(match[1]) > 0 && Number(match[2]) > 0) {
    return `${match[1]}:${match[2]}`;
  }
  return fallback;
}

/**
 * Resolves an `aspectRatio` option to a CSS `aspect-ratio` value (e.g. `"16/9"` or `"8/1"`)
 * for sizing a component's layout box before the media loads.
 *
 * Rule:
 * - A ratio string (e.g. `"16:9"`, `"4:1"`, `"1:8"`) is used as-is.
 * - A per-step `Record<stepId, AspectRatio>` map uses its **last** non-empty
 *   value in `Object.values()` order (insertion order for non-numeric keys),
 *   on the assumption that the final step produces the rendered media.
 * - Anything else (unset, empty map, non-`W:H` string) uses `fallback`.
 *
 * This only affects layout: it never changes what is sent to the API.
 *
 * @param aspectRatio - The component's `aspectRatio` option.
 * @param fallback - The ratio to use when none can be resolved (e.g. `"1:1"` for images, `"16:9"` for videos).
 * @returns The ratio with `:` replaced by `/`, ready for the CSS `aspect-ratio` property.
 */
export function resolveCssAspectRatio(
  aspectRatio: AspectRatio | Record<string, AspectRatio> | null | undefined,
  fallback: AspectRatio,
): string {
  return pickAspectRatioString(aspectRatio, fallback).replace(":", "/");
}

/**
 * Resolves canonical intrinsic pixel dimensions (`width`, `height`, `ratio`) for an
 * `aspectRatio` option across all 14 official Nano Banana 3 ratios (including `1:4`, `4:1`,
 * `1:8`, `8:1`), so media elements reserve accurate intrinsic layout boxes without CLS.
 *
 * @param aspectRatio - The component's `aspectRatio` option.
 * @param fallback - Fallback ratio when `aspectRatio` is unset or invalid.
 * @returns Canonical `{ width, height, ratio }` matching the resolved aspect ratio.
 */
export function resolveAspectRatioDimensions(
  aspectRatio: AspectRatio | Record<string, AspectRatio> | null | undefined,
  fallback: AspectRatio,
): AspectRatioDimensions {
  const ratioString = pickAspectRatioString(aspectRatio, fallback);
  const canonical = CANONICAL_ASPECT_DIMENSIONS[ratioString as ImageAspectRatio];
  if (canonical) {
    return {
      width: canonical.width,
      height: canonical.height,
      ratio: canonical.width / canonical.height,
    };
  }

  const match = VALID_ASPECT_RATIO_RE.exec(ratioString);
  const w = match ? Number(match[1]) : 1;
  const h = match ? Number(match[2]) : 1;
  const maxSide = Math.max(w, h);
  return {
    width: Math.max(1, Math.round(1024 * (w / maxSide))),
    height: Math.max(1, Math.round(1024 * (h / maxSide))),
    ratio: w / h,
  };
}

export interface DecomposedLayerOutput {
  /** Zero-based layer index (`0` for background clean plate, `1..N` for foreground layers). */
  index?: number;
  /** URL of the separated layer asset. */
  url: string;
  /** Whether this layer represents the clean-plate background (`Layer 0`). */
  isBackground?: boolean;
  /** Tight normalized `[ymin, xmin, ymax, xmax]` (0-1000) bounding box of the layer content. */
  boundingBox?: [number, number, number, number] | null;
  /** Pixel width of the decomposed layer. */
  width?: number;
  /** Pixel height of the decomposed layer. */
  height?: number;
  /** Optional model-generated description of the layer contents. */
  description?: string;
}

export interface PipelineStepResult {
  stepId: string;
  stepName?: string;
  outputKey?: string;
  type: PipelineStepType | (string & {});
  outputUrl?: string;
  outputText?: string;
  outputData?: any;
  /** Clean-plate background URL emitted by `image_layer_decomposition` steps (`{step.backgroundUrl}`). */
  backgroundUrl?: string;
  /** Ordered foreground/all layer URLs emitted by `image_layer_decomposition` steps (`{step.layerUrls}`). */
  layerUrls?: string[];
  /** Detailed layer metadata and URLs emitted by `image_layer_decomposition` steps (`{step.layers}`). */
  layers?: DecomposedLayerOutput[];
  computeTimeMs?: number;
  fuelCost?: number;
  error?: string;
  warnings?: string[];
}

export interface PipelineResult {
  id: string;
  pipelineId: string;
  siloId: string;
  url?: string;
  text?: string;
  data?: any;
  resultType: string;
  status: "completed" | "failed" | "pending";
  stepResults: PipelineStepResult[];
  /**
   * Dictionary of step results keyed by `stepId` and `outputKey` (when present)
   * for direct multi-output lookup (e.g. `result.steps.heroVideo?.outputUrl`).
   */
  steps?: Record<string, PipelineStepResult>;
  totalComputeTimeMs: number;
  totalFuelCost: number;
  metadata?: Record<string, any>;
  timestamp: any;
  error?: string;
}

/**
 * Maps a pipeline result's `stepResults` array into a dictionary keyed by
 * both `stepId` and `outputKey` (when present) for convenient multi-output lookup.
 *
 * @param resultOrSteps - A `PipelineResult` object or `PipelineStepResult[]` array.
 * @returns A dictionary mapping each step's `stepId` and `outputKey` to its `PipelineStepResult`.
 */
export function mapStepResults(
  resultOrSteps:
    | Pick<PipelineResult, "stepResults">
    | PipelineStepResult[]
    | null
    | undefined,
): Record<string, PipelineStepResult> {
  const list = Array.isArray(resultOrSteps)
    ? resultOrSteps
    : resultOrSteps?.stepResults;
  const steps: Record<string, PipelineStepResult> = {};
  if (!Array.isArray(list)) return steps;
  for (const step of list) {
    if (!step) continue;
    if (step.stepId) {
      steps[step.stepId] = step;
    }
    if (step.outputKey) {
      steps[step.outputKey] = step;
    }
  }
  return steps;
}

export interface SlopPipelineOptions {
  /**
   * The unique identifier of the pipeline to execute.
   */
  pipelineId: string;
  /**
   * Optional silo identifier for direct pipeline path resolution.
   */
  siloId?: string;
  /**
   * Dynamic runtime prompt to feed into the pipeline.
   */
  prompt?: string;
  /**
   * Variables to interpolate into prompt or step configs.
   */
  variables?: Record<string, string | number | undefined | null>;
  /**
   * Arbitrary user metadata to attach to the pipeline result document.
   */
  metadata?: Record<string, any>;
  /**
   * The specific version of the pipeline to execute or retrieve from.
   * If omitted, the pipeline's current version is used.
   */
  version?: number;
  /**
   * Runtime aspect ratio override(s) — either a single ratio string for a single-step
   * pipeline or a `Record<stepId, AspectRatio>` map for multi-step pipelines.
   */
  aspectRatio?: AspectRatio | Record<string, AspectRatio>;
  /**
   * Runtime duration override(s) in seconds — either a number for a single-step
   * pipeline or a `Record<stepId, number>` map for multi-step pipelines.
   */
  duration?: number | Record<string, number>;
  /**
   * Runtime attachment URLs — either a `string[]` array or a `Record<stepId, string[]>`
   * map for multi-step pipelines.
   */
  attachments?: string[] | Record<string, string[]>;
  /**
   * Whether to wait for full execution (default true) or return a job ID immediately.
   */
  sync?: boolean;
  /**
   * Whether to redirect to the primary media output URL upon completion.
   */
  redirect?: boolean;
  /**
   * Result ID to retrieve a specific previously generated result.
   */
  resultId?: string;
  /**
   * Full endpoint URL to send this request to instead of the default
   * production `renderPipeline` endpoint.
   */
  baseUrl?: string;
}

export interface ExecutePipelineOptions {
  /**
   * The unique identifier of the pipeline to execute.
   */
  pipelineId: string;
  /**
   * Optional silo identifier for direct pipeline path resolution.
   */
  siloId?: string;
  /**
   * Dynamic runtime prompt to feed into the pipeline.
   */
  prompt?: string;
  /**
   * Result ID to retrieve a specific previously generated pipeline result.
   */
  resultId?: string;
  /**
   * The specific version of the pipeline to execute or retrieve from.
   * If omitted, the pipeline's current version is used.
   */
  version?: number;
  /**
   * Runtime aspect ratio override(s) — either a single ratio string for a single-step
   * pipeline or a `Record<stepId, AspectRatio>` map for multi-step pipelines.
   */
  aspectRatio?: AspectRatio | Record<string, AspectRatio>;
  /**
   * Runtime duration override(s) in seconds — either a number for a single-step
   * pipeline or a `Record<stepId, number>` map for multi-step pipelines.
   */
  duration?: number | Record<string, number>;
  /**
   * Runtime attachment URLs — either a `string[]` array or a `Record<stepId, string[]>`
   * map for multi-step pipelines.
   */
  attachments?: string[] | Record<string, string[]>;
  /**
   * Variables to interpolate into prompt or step configs.
   */
  variables?: Record<string, string | number | undefined | null>;
  /**
   * Arbitrary user metadata to attach to the pipeline result document.
   */
  metadata?: Record<string, any>;
  /**
   * Full endpoint URL to send this request to instead of the default
   * production `renderPipeline` endpoint.
   */
  baseUrl?: string;
  /**
   * Optional `AbortSignal` to cancel the pipeline execution request.
   */
  signal?: AbortSignal;
}

export interface SlopImageOptions {
  /**
   * The unique identifier of your Slop Machine bucket.
   * Required when using a bucket unless pipelineId is provided.
   */
  bucketId?: string;
  /**
   * The unique identifier of your Slop Machine pipeline.
   * Required when targeting a pipeline instead of a bucket.
   */
  pipelineId?: string;
  /**
   * Optional silo identifier.
   */
  siloId?: string;
  /**
   * Dynamic runtime prompt (used when targeting a pipeline).
   */
  prompt?: string;
  /**
   * Arbitrary user metadata to attach to the generation request / result document.
   */
  metadata?: Record<string, any>;
  /**
   * The specific version of the prompt/settings to use.
   * If omitted, the latest version will be used.
   */
  version?: number;
  /**
   * Result ID to retrieve a specific previously generated image
   * instead of generating a new one.
   */
  resultId?: string;
  /**
   * The aspect ratio of the generated image. For buckets, defaults to "1:1";
   * with `pipelineId`, nothing is sent unless set.
   * Common values: "1:1", "16:9", "9:16", "4:3", "3:4".
   * When `pipelineId` is set, may also be a `Record<stepId, AspectRatio>` map
   * (a map is ignored with a console warning for buckets).
   */
  aspectRatio?: ImageAspectRatio | Record<string, AspectRatio>;
  /**
   * Runtime duration override(s) in seconds when targeting a pipeline (`pipelineId`).
   * Ignored with a console warning for buckets.
   */
  duration?: number | Record<string, number>;
  /**
   * Overrides the AI model used for generation.
   * If omitted, the bucket version's configured model is used.
   */
  model?: string;
  /**
   * Dynamic variables to interpolate into the prompt.
   * E.g., if prompt is "A photo of a {color} dog", pass { color: "brown" }.
   */
  variables?: Record<string, string | number | undefined | null>;
  /**
   * Full endpoint URL to send this request to instead of the default
   * production `renderImage` endpoint.
   * When `pipelineId` is set, this must be the `renderPipeline` endpoint.
   */
  baseUrl?: string;
  /**
   * If `true` (or `?raw=true`), bypasses the WebP optimized media and returns the original generated file (e.g., PNG/JPEG).
   * Defaults to false.
   */
  original?: boolean;
  /**
   * Array of attachment URLs (or a `Record<stepId, string[]>` map for pipelines) to include with the request.
   * A map is ignored with a console warning for buckets.
   */
  attachments?: string[] | Record<string, string[]>;
  /**
   * Output image resolution tier (`"512" | "1K" | "2K" | "4K" | "8K"`, buckets only).
   */
  imageSize?: ImageSize;
  /**
   * Background transparency mode (`"auto" | "transparent" | "opaque"`, buckets only).
   */
  background?: ImageBackgroundMode;
  /**
   * Model reasoning budget (`"minimal" | "medium" | "high"`, buckets only).
   */
  thinkingLevel?: ImageThinkingLevel;
  /**
   * Enable Google Image Search grounding (buckets only).
   */
  googleSearch?: boolean;
  /**
   * Exact `#RRGGBB` hex color directives (buckets only).
   */
  colors?: ImageColorDirective[];
  /**
   * Named font directives (buckets only).
   */
  fonts?: ImageFontDirective[];
  /**
   * Structured brand kit style directive (buckets only).
   */
  brandKit?: ImageBrandKitDirective;
}

/**
 * Error raised when Slop Machine fails to generate or serve a result.
 */
export class SlopMachineError extends Error {
  /**
   * The HTTP status returned by the API (e.g. `400` for validation errors,
   * `500` for generation failures). Undefined when the media element itself
   * failed to load and no API status is known.
   */
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "SlopMachineError";
    this.status = status;
  }
}

/**
 * Checks that a render URL resolves successfully, without downloading the media body.
 *
 * The `HEAD` request is also a deliberate warm-up: it tells the backend a result
 * is about to be requested, so generation starts immediately even if the media
 * element defers its own `GET` (e.g. `loading="lazy"`). Results are cached by
 * input, so the HEAD and the later GET never produce duplicate generations.
 *
 * Sends a `HEAD` request. If the API responds with an error status, the error
 * detail is read from the JSON response body and thrown as a `SlopMachineError`.
 * Network-level failures (offline, CORS, aborted) are rethrown as-is, so callers
 * can tell "the API reported an error" apart from "the check could not be made".
 *
 * @param url - A URL produced by `buildImageUrl`, `buildVideoUrl`, `buildAudioUrl`, `buildVectorUrl`, or `buildTextUrl`.
 * @param init - Optional `AbortSignal` to cancel the check.
 * @returns A promise that resolves if the URL is servable.
 */
export async function checkRenderUrl(
  url: string,
  init?: { signal?: AbortSignal },
): Promise<void> {
  const response = await fetch(url, { method: "HEAD", signal: init?.signal });
  if (response.ok) return;

  // HEAD responses have no body, so fetch again to read the error detail.
  let message = statusMessage(response);
  try {
    const errorResponse = await fetch(url, { signal: init?.signal });
    message = await readErrorMessage(errorResponse, message);
  } catch (err) {
    if (isAbortError(err)) throw err;
    // Otherwise fall back to the status text
  }
  throw new SlopMachineError(message, response.status);
}

/**
 * Fetches generated text from a URL produced by `buildTextUrl`.
 *
 * Bypasses the HTTP cache, so remounting always shows the latest result.
 *
 * @param url - A URL produced by `buildTextUrl`.
 * @param init - Optional `AbortSignal` to cancel the request.
 * @returns The generated text (usually Markdown; see `renderMarkdown`).
 * @throws `SlopMachineError` with the API's message and HTTP `status` if generation
 *   fails, or without a status if the request could not be made. Aborts are rethrown as-is.
 */
export async function fetchRenderedText(
  url: string,
  init?: { signal?: AbortSignal },
): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", signal: init?.signal });
  } catch (err) {
    if (isAbortError(err)) throw err;
    throw new SlopMachineError("Failed to load text");
  }
  if (!response.ok) {
    throw new SlopMachineError(
      await readErrorMessage(response, statusMessage(response)),
      response.status,
    );
  }
  return response.text();
}

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === "AbortError";
}

function statusMessage(response: Response): string {
  return response.statusText || `Request failed with status ${response.status}`;
}

// Reads `{ error: string }` or `{ error: { message } }` from an API error body
async function readErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const errorData = JSON.parse(await response.text());
    if (typeof errorData.error === "string") return errorData.error;
    if (typeof errorData.error?.message === "string") {
      return errorData.error.message;
    }
  } catch (err) {
    if (isAbortError(err)) throw err;
    // Not JSON: use the fallback
  }
  return fallback;
}

export interface RenderUrlMonitor {
  /**
   * Starts checking `url`, cancelling any check for a different URL.
   * Reports an error if the API rejects the URL.
   */
  watch(url: string): void;
  /**
   * Call when the `<img>`/`<video>` element fires its `error` event for `url`.
   * Waits for the URL check so the API's error message and status are reported
   * when available, falling back to a `SlopMachineError(fallbackMessage)`.
   *
   * Pass the component's current URL only. This may run before `watch(url)`
   * (the element can fail before an effect runs), so it starts the check itself.
   */
  mediaFailed(url: string, fallbackMessage: string): void;
  /**
   * Cancels the current check. Pending results for it are discarded.
   */
  stop(): void;
}

/**
 * Low-level helper for framework components that render a media URL.
 *
 * A failing render URL is noticed twice: by the `HEAD` check (which can read the
 * API's error detail) and by the media element's `error` event (which usually
 * fires first but carries no detail). The monitor shares one check per URL
 * between both, reports at most one error per URL, and drops results for URLs
 * that are no longer current.
 *
 * @param onError - Called at most once per watched URL with the best available error.
 */
export function createRenderUrlMonitor(
  onError: (error: SlopMachineError, url: string) => void,
): RenderUrlMonitor {
  let current: {
    url: string;
    controller: AbortController;
    result: Promise<SlopMachineError | null>;
  } | null = null;
  let reportedUrl: string | null = null;

  function check(url: string): Promise<SlopMachineError | null> {
    if (current?.url === url) return current.result;
    current?.controller.abort();
    const controller = new AbortController();
    const result = checkRenderUrl(url, { signal: controller.signal }).then(
      () => null,
      // Network, CORS and abort failures carry no API detail
      (err) => (err instanceof SlopMachineError ? err : null),
    );
    current = { url, controller, result };
    return result;
  }

  function report(error: SlopMachineError, url: string) {
    if (current?.url !== url || reportedUrl === url) return;
    reportedUrl = url;
    onError(error, url);
  }

  return {
    watch(url) {
      if (current?.url !== url) {
        current?.controller.abort();
        current = null;
        reportedUrl = null;
      }
      check(url).then((error) => {
        if (error) report(error, url);
      });
    },
    mediaFailed(url, fallbackMessage) {
      check(url).then((error) =>
        report(error ?? new SlopMachineError(fallbackMessage), url),
      );
    },
    stop() {
      current?.controller.abort();
      current = null;
    },
  };
}

export function interpolatePrompt(
  prompt?: string,
  variables?: Record<string, string | number | undefined | null>,
): string {
  if (!prompt) return "";
  let text = prompt;
  if (!variables) return text;

  for (const [key, value] of Object.entries(variables)) {
    if (value !== undefined && value !== null) {
      // split/join rather than a RegExp: keys may contain regex metacharacters
      // and values may contain `$` replacement patterns
      text = text.split(`{${key}}`).join(String(value));
    }
  }
  return text;
}

/**
 * Builds a URL to render or retrieve an image from Slop Machine.
 *
 * Supports both standard Buckets (via `bucketId`) and multi-step Pipelines (via `pipelineId`).
 *
 * @param options - Configuration options for the image generation.
 * @returns A string containing the fully constructed URL.
 */
export function buildImageUrl(options: SlopImageOptions): string {
  const { bucketId, pipelineId, resultId, baseUrl } = options;

  if (pipelineId) {
    warnIgnoredPipelineOptions(options, [
      "model",
      "original",
      "imageSize",
      "background",
      "thinkingLevel",
      "googleSearch",
      "colors",
      "fonts",
      "brandKit",
    ]);
    return `${endpoint("renderPipeline", baseUrl)}?${pipelineQuery(pipelineId, "redirect", options)}`;
  }

  // A dropped step map falls back to the default, exactly as if it were unset
  const { aspectRatio = "1:1" } = {
    aspectRatio: dropStepMap("aspectRatio", options.aspectRatio),
  };
  const attachments = dropStepMap("attachments", options.attachments);
  // renderImage has no duration parameter (pipelines only)
  warnIgnoredBucketOptions(options, ["duration"]);

  const query = resultId
    ? toQuery([
        ["bucketId", bucketId],
        ["resultId", resultId],
      ])
    : toQuery([
        ["bucketId", bucketId],
        ["aspectRatio", aspectRatio],
        ["model", options.model],
        ["version", options.version],
        ["original", options.original],
        ["variables", options.variables],
        ["metadata", options.metadata],
        ["attachments", attachments],
        ["imageSize", options.imageSize],
        ["background", options.background],
        ["thinkingLevel", options.thinkingLevel],
        ["googleSearch", options.googleSearch],
        ["colors", options.colors],
        ["fonts", options.fonts],
        ["brandKit", options.brandKit],
      ]);
  return `${endpoint("renderImage", baseUrl)}?${query}`;
}

/**
 * Preloads an image from Slop Machine into the browser's cache.
 * Useful for ensuring images are ready before displaying them.
 *
 * @param options - Configuration options for the image generation.
 * @returns A promise that resolves when the image has been loaded.
 */
export function preloadImage(options: SlopImageOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }

    const img = new Image();
    img.onload = () => resolve();
    img.onerror = (err) => reject(err);
    img.src = buildImageUrl(options);
  });
}

export interface SlopVideoOptions {
  /**
   * The unique identifier of your Slop Machine bucket.
   * Required when using a bucket unless pipelineId is provided.
   */
  bucketId?: string;
  /**
   * The unique identifier of your Slop Machine pipeline.
   * Required when targeting a pipeline instead of a bucket.
   */
  pipelineId?: string;
  /**
   * Optional silo identifier.
   */
  siloId?: string;
  /**
   * Dynamic runtime prompt (used when targeting a pipeline).
   */
  prompt?: string;
  /**
   * Arbitrary user metadata to attach to the generation request / result document.
   */
  metadata?: Record<string, any>;
  /**
   * The specific version of the prompt/settings to use.
   * If omitted, the latest version will be used.
   */
  version?: number;
  /**
   * Result ID to retrieve a specific previously generated video
   * instead of generating a new one.
   */
  resultId?: string;
  /**
   * The aspect ratio of the generated video. For buckets, defaults to "16:9";
   * with `pipelineId`, nothing is sent unless set.
   * When `pipelineId` is set, may also be a `Record<stepId, AspectRatio>` map
   * (a map is ignored with a console warning for buckets).
   */
  aspectRatio?: VideoAspectRatio | Record<string, AspectRatio>;
  /**
   * Dynamic variables to interpolate into the prompt.
   * E.g., if prompt is "A video of a {color} dog", pass { color: "brown" }.
   */
  variables?: Record<string, string | number | undefined | null>;
  /**
   * The duration of the generated video in seconds (or a `Record<stepId, number>` map for pipelines).
   * If not specified, defaults to the bucket/pipeline version's configured duration (or 4).
   * For buckets, a map is ignored with a console warning, and the value is ignored when `resultId` is set.
   */
  duration?: number | Record<string, number>;
  /**
   * Full endpoint URL to send this request to instead of the default
   * production `renderVideo` endpoint.
   * When `pipelineId` is set, this must be the `renderPipeline` endpoint.
   */
  baseUrl?: string;
  /**
   * If true, serves the original generated uncompressed asset directly from storage.
   */
  original?: boolean;
  /**
   * Array of runtime image attachments (URLs) or a `Record<stepId, string[]>` map for pipelines.
   * Only allowed if the bucket or pipeline step has runtime attachments enabled.
   * A map is ignored with a console warning for buckets.
   */
  attachments?: string[] | Record<string, string[]>;
}

/**
 * Builds the URL to render or stream an AI-generated video.
 * Supports both standard Buckets (via `bucketId`) and multi-step Pipelines (via `pipelineId`).
 *
 * @param options - Configuration options for the video generation.
 * @returns A string containing the fully constructed URL.
 */
export function buildVideoUrl(options: SlopVideoOptions): string {
  const { bucketId, pipelineId, resultId, baseUrl } = options;

  if (pipelineId) {
    warnIgnoredPipelineOptions(options, ["original"]);
    return `${endpoint("renderPipeline", baseUrl)}?${pipelineQuery(pipelineId, "redirect", options)}`;
  }

  // A dropped step map falls back to the default, exactly as if it were unset
  const { aspectRatio = "16:9" } = {
    aspectRatio: dropStepMap("aspectRatio", options.aspectRatio),
  };
  const duration = dropStepMap("duration", options.duration);
  const attachments = dropStepMap("attachments", options.attachments);

  const query = resultId
    ? toQuery([
        ["bucketId", bucketId],
        ["resultId", resultId],
      ])
    : toQuery([
        ["bucketId", bucketId],
        ["aspectRatio", aspectRatio],
        ["version", options.version],
        ["duration", duration],
        ["original", options.original],
        ["variables", options.variables],
        ["metadata", options.metadata],
        ["attachments", attachments],
      ]);
  return `${endpoint("renderVideo", baseUrl)}?${query}`;
}

/**
 * Preloads a video from Slop Machine into the browser's cache.
 * Useful for ensuring videos are ready before displaying them.
 *
 * @param options - Configuration options for the video generation.
 * @returns A promise that resolves when the video preload request has been initiated.
 */
export function preloadVideo(options: SlopVideoOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }

    fetch(buildVideoUrl(options), { mode: "no-cors" })
      .then(() => resolve())
      .catch((err) => reject(err));
  });
}

export interface SlopTextOptions {
  /**
   * The unique identifier of your Slop Machine bucket.
   * Required when using a bucket unless pipelineId is provided.
   */
  bucketId?: string;
  /**
   * The unique identifier of your Slop Machine pipeline.
   * Required when targeting a pipeline instead of a bucket.
   */
  pipelineId?: string;
  /**
   * Optional silo identifier.
   */
  siloId?: string;
  /**
   * Dynamic runtime prompt (used when targeting a pipeline).
   */
  prompt?: string;
  /**
   * Arbitrary user metadata to attach to the generation request / result document.
   */
  metadata?: Record<string, any>;
  /**
   * The specific version of the prompt/settings to use.
   * If omitted, the latest version will be used.
   */
  version?: number;
  /**
   * Result ID to retrieve a specific previously generated text
   * instead of generating a new one.
   */
  resultId?: string;
  /**
   * Runtime aspect ratio override(s) when targeting a pipeline (`pipelineId`).
   * Ignored with a console warning for buckets.
   */
  aspectRatio?: AspectRatio | Record<string, AspectRatio>;
  /**
   * Runtime duration override(s) in seconds when targeting a pipeline (`pipelineId`).
   * Ignored with a console warning for buckets.
   */
  duration?: number | Record<string, number>;
  /**
   * Overrides the AI model used for generation.
   * If omitted, the bucket version's configured model is used.
   */
  model?: string;
  /**
   * Dynamic variables to interpolate into the prompt.
   * E.g., if prompt is "A story about a {color} dog", pass { color: "brown" }.
   */
  variables?: Record<string, string | number | undefined | null>;
  /**
   * Full endpoint URL to send this request to instead of the default
   * production `renderText` endpoint.
   * When `pipelineId` is set, this must be the `renderPipeline` endpoint.
   */
  baseUrl?: string;
  /**
   * Array of attachment URLs (or a `Record<stepId, string[]>` map for pipelines) to include with the request.
   * A map is ignored with a console warning for buckets.
   */
  attachments?: string[] | Record<string, string[]>;
  /**
   * Output image resolution tier (`"512" | "1K" | "2K" | "4K" | "8K"`, buckets only).
   */
  imageSize?: ImageSize;
  /**
   * Background transparency mode (`"auto" | "transparent" | "opaque"`, buckets only).
   */
  background?: ImageBackgroundMode;
  /**
   * Model reasoning budget (`"minimal" | "medium" | "high"`, buckets only).
   */
  thinkingLevel?: ImageThinkingLevel;
  /**
   * Enable Google Image Search grounding (buckets only).
   */
  googleSearch?: boolean;
  /**
   * Exact `#RRGGBB` hex color directives (buckets only).
   */
  colors?: ImageColorDirective[];
  /**
   * Named font directives (buckets only).
   */
  fonts?: ImageFontDirective[];
  /**
   * Structured brand kit style directive (buckets only).
   */
  brandKit?: ImageBrandKitDirective;
}

/**
 * Builds a URL to render or retrieve text from Slop Machine.
 *
 * Supports both standard Buckets (via `bucketId`) and multi-step Pipelines (via `pipelineId`).
 *
 * @param options - Configuration options for the text generation.
 * @returns A string containing the fully constructed URL.
 */
export function buildTextUrl(options: SlopTextOptions): string {
  const { bucketId, pipelineId, resultId, baseUrl } = options;

  if (pipelineId) {
    warnIgnoredPipelineOptions(options, ["model"]);
    return `${endpoint("renderPipeline", baseUrl)}?${pipelineQuery(pipelineId, "sync", options)}`;
  }

  // renderText has no aspectRatio or duration parameters (pipelines only)
  warnIgnoredBucketOptions(options, ["aspectRatio", "duration"]);
  const attachments = dropStepMap("attachments", options.attachments);

  const query = resultId
    ? toQuery([
        ["bucketId", bucketId],
        ["resultId", resultId],
      ])
    : toQuery([
        ["bucketId", bucketId],
        ["model", options.model],
        ["version", options.version],
        ["variables", options.variables],
        ["metadata", options.metadata],
        ["attachments", attachments],
      ]);
  return `${endpoint("renderText", baseUrl)}?${query}`;
}

/**
 * Preloads text from Slop Machine into the browser's cache.
 * Useful for ensuring text is ready before displaying it.
 *
 * @param options - Configuration options for the text generation.
 * @returns A promise that resolves when the text preload request has been initiated.
 */
export function preloadText(options: SlopTextOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }

    fetch(buildTextUrl(options), { mode: "no-cors" })
      .then(() => resolve())
      .catch((err) => reject(err));
  });
}

/**
 * Audio bucket subtype supported by the `renderAudio` endpoint.
 */
export type AudioSubtype = "speech" | "music";

export interface SlopAudioOptions {
  /**
   * The unique identifier of your Slop Machine bucket.
   * Required when using a bucket unless pipelineId is provided.
   */
  bucketId?: string;
  /**
   * The unique identifier of your Slop Machine pipeline.
   * Required when targeting a pipeline instead of a bucket.
   */
  pipelineId?: string;
  /**
   * Optional silo identifier.
   */
  siloId?: string;
  /**
   * Dynamic runtime prompt (used when targeting a pipeline).
   */
  prompt?: string;
  /**
   * Arbitrary user metadata to attach to the generation request / result document.
   */
  metadata?: Record<string, any>;
  /**
   * The specific version of the prompt/settings to use.
   * If omitted, the latest version will be used.
   */
  version?: number;
  /**
   * Result ID to retrieve a specific previously generated audio asset
   * instead of generating a new one.
   */
  resultId?: string;
  /**
   * Audio generation subtype (`"speech"` or `"music"`, buckets only).
   * If omitted, defaults to the bucket version's configured subtype (or `"speech"`).
   */
  audioSubtype?: AudioSubtype;
  /**
   * Speech voice preset (e.g. `"Aoede"`, `"Kore"`, `"Zephyr"`, `"Leda"`, `"Puck"`, `"Charon"`, `"Fenrir"`).
   * Supported for speech buckets only.
   */
  voice?: string;
  /**
   * Music genre hint (e.g. `"synthwave"`).
   * Supported for music buckets only.
   */
  genre?: string;
  /**
   * Duration in seconds (used for music buckets, or a `Record<stepId, number>` map for pipelines).
   * For buckets, a step map is ignored with a console warning, and the value is ignored when `resultId` is set.
   */
  duration?: number | Record<string, number>;
  /**
   * Negative prompt to exclude unwanted elements from music generation (buckets only).
   */
  negativePrompt?: string;
  /**
   * Runtime aspect ratio override(s) when targeting a pipeline (`pipelineId`).
   * Ignored with a console warning for buckets.
   */
  aspectRatio?: AspectRatio | Record<string, AspectRatio>;
  /**
   * Overrides the AI model used for generation (buckets only).
   * If omitted, the bucket version's configured model is used.
   */
  model?: string;
  /**
   * Dynamic variables to interpolate into the prompt.
   * E.g., if prompt is "Welcome to {productName}", pass { productName: "Slop Machine" }.
   */
  variables?: Record<string, string | number | undefined | null>;
  /**
   * Full endpoint URL to send this request to instead of the default
   * production `renderAudio` endpoint.
   * When `pipelineId` is set, this must be the `renderPipeline` endpoint.
   */
  baseUrl?: string;
  /**
   * If `true`, serves the original generated asset directly from storage.
   * Supported for buckets only.
   */
  original?: boolean;
  /**
   * Array of attachment URLs (or a `Record<stepId, string[]>` map for pipelines) to include with the request.
   * A map is ignored with a console warning for buckets.
   */
  attachments?: string[] | Record<string, string[]>;
  /**
   * Output image resolution tier (`"512" | "1K" | "2K" | "4K" | "8K"`, buckets only).
   */
  imageSize?: ImageSize;
  /**
   * Background transparency mode (`"auto" | "transparent" | "opaque"`, buckets only).
   */
  background?: ImageBackgroundMode;
  /**
   * Model reasoning budget (`"minimal" | "medium" | "high"`, buckets only).
   */
  thinkingLevel?: ImageThinkingLevel;
  /**
   * Enable Google Image Search grounding (buckets only).
   */
  googleSearch?: boolean;
  /**
   * Exact `#RRGGBB` hex color directives (buckets only).
   */
  colors?: ImageColorDirective[];
  /**
   * Named font directives (buckets only).
   */
  fonts?: ImageFontDirective[];
  /**
   * Structured brand kit style directive (buckets only).
   */
  brandKit?: ImageBrandKitDirective;
}

/**
 * Builds a URL to render or stream audio (speech or music) from Slop Machine.
 *
 * Supports both standard Buckets (via `bucketId`) and multi-step Pipelines (via `pipelineId`).
 *
 * @param options - Configuration options for the audio generation.
 * @returns A string containing the fully constructed URL.
 */
export function buildAudioUrl(options: SlopAudioOptions): string {
  const { bucketId, pipelineId, resultId, baseUrl } = options;

  if (pipelineId) {
    warnIgnoredPipelineOptions(options, [
      "model",
      "original",
      "audioSubtype",
      "voice",
      "genre",
      "negativePrompt",
    ]);
    return `${endpoint("renderPipeline", baseUrl)}?${pipelineQuery(pipelineId, "redirect", options)}`;
  }

  // renderAudio has no aspectRatio parameter (pipelines only)
  warnIgnoredBucketOptions(options, ["aspectRatio"]);
  const duration = dropStepMap("duration", options.duration);
  const attachments = dropStepMap("attachments", options.attachments);

  const query = resultId
    ? toQuery([
        ["bucketId", bucketId],
        ["resultId", resultId],
      ])
    : toQuery([
        ["bucketId", bucketId],
        ["audioSubtype", options.audioSubtype],
        ["voice", options.voice],
        ["genre", options.genre],
        ["duration", duration],
        ["negativePrompt", options.negativePrompt],
        ["model", options.model],
        ["version", options.version],
        ["original", options.original],
        ["variables", options.variables],
        ["metadata", options.metadata],
        ["attachments", attachments],
      ]);
  return `${endpoint("renderAudio", baseUrl)}?${query}`;
}

/**
 * Preloads audio from Slop Machine into the browser's cache.
 * Useful for ensuring audio is ready before playing it.
 *
 * @param options - Configuration options for the audio generation.
 * @returns A promise that resolves when the audio preload request has been initiated.
 */
export function preloadAudio(options: SlopAudioOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }

    fetch(buildAudioUrl(options), { mode: "no-cors" })
      .then(() => resolve())
      .catch((err) => reject(err));
  });
}

export interface SlopVectorOptions {
  /**
   * The unique identifier of your Slop Machine bucket.
   * Required when using a bucket unless pipelineId is provided.
   */
  bucketId?: string;
  /**
   * The unique identifier of your Slop Machine pipeline.
   * Required when targeting a pipeline instead of a bucket.
   */
  pipelineId?: string;
  /**
   * Optional silo identifier.
   */
  siloId?: string;
  /**
   * Dynamic runtime prompt (used when targeting a pipeline).
   */
  prompt?: string;
  /**
   * Arbitrary user metadata to attach to the generation request / result document.
   */
  metadata?: Record<string, any>;
  /**
   * The specific version of the prompt/settings to use.
   * If omitted, the latest version will be used.
   */
  version?: number;
  /**
   * Result ID to retrieve a specific previously generated vector or SVG animation
   * instead of generating a new one.
   */
  resultId?: string;
  /**
   * The aspect ratio of the generated vector or SVG animation (or a `Record<stepId, AspectRatio>` map for pipelines).
   * Omitted from bucket URLs when unset so the bucket's configured ratio applies.
   * A map is ignored with a console warning for buckets.
   */
  aspectRatio?: ImageAspectRatio | Record<string, AspectRatio>;
  /**
   * Duration in seconds (used for animation buckets, or a `Record<stepId, number>` map for pipelines).
   * A map is ignored with a console warning for buckets.
   */
  duration?: number | Record<string, number>;
  /**
   * Overrides the AI model used for generation (buckets only).
   * If omitted, the bucket version's configured model is used.
   */
  model?: string;
  /**
   * Dynamic variables to interpolate into the prompt.
   * E.g., if prompt is "A flat icon of a {subject}", pass { subject: "rocket" }.
   */
  variables?: Record<string, string | number | undefined | null>;
  /**
   * Full endpoint URL to send this request to instead of the default
   * production `renderVector` endpoint.
   * When `pipelineId` is set, this must be the `renderPipeline` endpoint.
   */
  baseUrl?: string;
  /**
   * If `true`, serves the original generated SVG asset directly from storage.
   * Supported for buckets only.
   */
  original?: boolean;
  /**
   * Array of attachment URLs (or a `Record<stepId, string[]>` map for pipelines) to include with the request.
   * A map is ignored with a console warning for buckets.
   */
  attachments?: string[] | Record<string, string[]>;
  /**
   * Output image resolution tier (`"512" | "1K" | "2K" | "4K" | "8K"`, buckets only).
   */
  imageSize?: ImageSize;
  /**
   * Background transparency mode (`"auto" | "transparent" | "opaque"`, buckets only).
   */
  background?: ImageBackgroundMode;
  /**
   * Model reasoning budget (`"minimal" | "medium" | "high"`, buckets only).
   */
  thinkingLevel?: ImageThinkingLevel;
  /**
   * Enable Google Image Search grounding (buckets only).
   */
  googleSearch?: boolean;
  /**
   * Exact `#RRGGBB` hex color directives (buckets only).
   */
  colors?: ImageColorDirective[];
  /**
   * Named font directives (buckets only).
   */
  fonts?: ImageFontDirective[];
  /**
   * Structured brand kit style directive (buckets only).
   */
  brandKit?: ImageBrandKitDirective;
}

/**
 * Builds a URL to render or retrieve a static vector or animated SVG from Slop Machine.
 *
 * Supports both standard Buckets (via `bucketId`, routed to `renderVector`) and multi-step Pipelines (via `pipelineId`).
 *
 * @param options - Configuration options for the vector/animation generation.
 * @returns A string containing the fully constructed URL.
 */
export function buildVectorUrl(options: SlopVectorOptions): string {
  const { bucketId, pipelineId, resultId, baseUrl } = options;

  if (pipelineId) {
    warnIgnoredPipelineOptions(options, ["model", "original"]);
    return `${endpoint("renderPipeline", baseUrl)}?${pipelineQuery(pipelineId, "redirect", options)}`;
  }

  const aspectRatio = dropStepMap("aspectRatio", options.aspectRatio);
  const duration = dropStepMap("duration", options.duration);
  const attachments = dropStepMap("attachments", options.attachments);

  const query = resultId
    ? toQuery([
        ["bucketId", bucketId],
        ["resultId", resultId],
      ])
    : toQuery([
        ["bucketId", bucketId],
        ["aspectRatio", aspectRatio],
        ["duration", duration],
        ["model", options.model],
        ["version", options.version],
        ["original", options.original],
        ["variables", options.variables],
        ["metadata", options.metadata],
        ["attachments", attachments],
      ]);
  return `${endpoint("renderVector", baseUrl)}?${query}`;
}

/**
 * Preloads a vector or SVG animation from Slop Machine into the browser's cache.
 * Useful for ensuring vectors are ready before displaying them.
 *
 * @param options - Configuration options for the vector generation.
 * @returns A promise that resolves when the vector has been loaded.
 */
export function preloadVector(options: SlopVectorOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }

    const img = new Image();
    img.onload = () => resolve();
    img.onerror = (err) => reject(err);
    img.src = buildVectorUrl(options);
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Converts generated Markdown into sanitized HTML that is safe to inject into the DOM.
 *
 * Generated text can be steered by user-supplied prompts and variables, so the
 * HTML produced by `marked` is always passed through DOMPurify to strip scripts,
 * event handlers, and other active content.
 *
 * Without a DOM (e.g. during SSR) DOMPurify cannot sanitize and would return its
 * input unchanged, so the Markdown is returned HTML-escaped instead.
 *
 * @param markdown - The Markdown text returned by the renderText endpoint.
 * @returns A sanitized HTML string.
 */
export function renderMarkdown(markdown: string): string {
  if (!markdown) return "";
  const purifier = getPurifier();
  if (!purifier) return escapeHtml(markdown);
  const html = marked.parse(markdown, { async: false });
  return purifier.sanitize(html);
}

let purifierInstance: ReturnType<typeof DOMPurify> | undefined;
let svgPurifierInstance: ReturnType<typeof DOMPurify> | undefined;

// Bind DOMPurify to `window` lazily: the default export is initialised at import
// time and stays unsupported forever if no DOM existed yet (e.g. jsdom set up later).
function getPurifier() {
  if (typeof window === "undefined") return undefined;
  purifierInstance ??= DOMPurify(window);
  return purifierInstance.isSupported ? purifierInstance : undefined;
}

const SVG_ANIMATION_TAGS = new Set([
  "animate",
  "set",
  "animatetransform",
  "animatemotion",
]);

const SVG_SANITIZE_CONFIG = {
  USE_PROFILES: { svg: true, svgFilters: true },
  ADD_TAGS: [
    "animate",
    "set",
    "animatetransform",
    "animatemotion",
    "mpath",
    "style",
    "image",
    "feImage",
  ],
  ADD_ATTR: [
    "href",
    "xlink:href",
    "preserveAspectRatio",
    "attributeName",
    "attributeType",
    "values",
    "dur",
    "repeatCount",
    "repeatDur",
    "begin",
    "end",
    "keyTimes",
    "keySplines",
    "keyPoints",
    "calcMode",
    "from",
    "to",
    "by",
    "additive",
    "accumulate",
    "restart",
    "rotate",
    "path",
  ],
  FORBID_TAGS: ["foreignObject", "script", "iframe", "object", "embed"],
};

const SAFE_SVG_DATA_IMAGE_RE =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

function isSafeSvgHref(rawHref: string): boolean {
  const trimmed = rawHref.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("#")) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  return SAFE_SVG_DATA_IMAGE_RE.test(trimmed);
}

function getSvgPurifier() {
  if (typeof window === "undefined") return undefined;
  if (!svgPurifierInstance) {
    const instance = DOMPurify(window);
    if (instance.isSupported) {
      // Strip SMIL animation elements that mutate hrefs, styles, or event handler attributes.
      instance.addHook("uponSanitizeElement", (node, data) => {
        if (!SVG_ANIMATION_TAGS.has(data.tagName)) return;
        const element = node as Element;
        const target = (element.getAttribute?.("attributeName") ?? "")
          .trim()
          .toLowerCase();
        if (
          !target ||
          target.includes("href") ||
          target.startsWith("on") ||
          target === "style"
        ) {
          element.remove();
        }
      });
      instance.addHook("uponSanitizeAttribute", (_node, data) => {
        const attrName = data.attrName?.toLowerCase();
        if (attrName !== "href" && attrName !== "xlink:href") return;
        if (!isSafeSvgHref(data.attrValue ?? "")) {
          data.keepAttr = false;
        }
      });
    }
    svgPurifierInstance = instance;
  }
  return svgPurifierInstance.isSupported ? svgPurifierInstance : undefined;
}

const EXTERNAL_SVG_IMAGE_HREF_RE =
  /<(?:image|feImage)\b[^>]*?\b(?:xlink:)?href\s*=\s*(?:["']\s*(?:https?:)?\/\/|(?:https?:)?\/\/)/i;
const EXTERNAL_SVG_STYLE_IMPORT_RE =
  /@import\s+(?:url\(\s*)?["']?\s*(?:https?:)?\/\//i;

/**
 * Returns `true` when an SVG document references external network subresources such as
 * externalized `<image href="https://...">` Cloud Storage raster layers or CSS `@import` fonts,
 * which browsers block when rendering the SVG inside an `<img>` tag.
 */
export function hasExternalSvgResources(rawSvg: string): boolean {
  if (!rawSvg || !/<svg[\s>]/i.test(rawSvg)) return false;
  return (
    EXTERNAL_SVG_IMAGE_HREF_RE.test(rawSvg) ||
    EXTERNAL_SVG_STYLE_IMPORT_RE.test(rawSvg)
  );
}

/**
 * Sanitizes SVG markup with DOMPurify's SVG profile so layered SVGs (containing external
 * `<image href="https://...">` raster layers, `<style>` `@import` fonts, editable `<text>`,
 * and safe SMIL animations) can be safely injected into the DOM without scripts, event handlers,
 * `foreignObject`, or dangerous `href` / SMIL link-rewriting attacks.
 *
 * Returns `""` when no DOM is available (e.g. during SSR).
 */
export function sanitizeSvgMarkup(rawSvg: string): string {
  if (!rawSvg) return "";
  const purifier = getSvgPurifier();
  if (!purifier) return "";
  const sanitized = purifier.sanitize(rawSvg, SVG_SANITIZE_CONFIG);
  return typeof sanitized === "string" ? sanitized : String(sanitized);
}

/**
 * Maps a CSS `object-fit` value to the corresponding SVG `preserveAspectRatio` attribute.
 */
export function resolveSvgPreserveAspectRatio(objectFit?: string): string {
  if (objectFit === "cover") return "xMidYMid slice";
  if (objectFit === "fill") return "none";
  return "xMidYMid meet";
}

function setOrReplaceSvgAttr(attrs: string, name: string, value: string): string {
  const attrRe = new RegExp(`\\s${name}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+)`, "gi");
  const stripped = attrs.replace(attrRe, "");
  return `${stripped} ${name}="${value}"`;
}

/**
 * Sanitizes SVG markup and configures the root `<svg>` element with `viewBox` (when absent
 * and numeric `width`/`height` are present), `preserveAspectRatio`, and responsive `100%` sizing
 * for inline `<SlopVector />` rendering.
 */
export function prepareInlineSvgMarkup(
  rawSvg: string,
  options?: { objectFit?: string },
): string {
  const sanitized = sanitizeSvgMarkup(rawSvg).trim();
  if (!sanitized) return "";

  const preserveAspectRatio = resolveSvgPreserveAspectRatio(options?.objectFit);
  return sanitized.replace(/<svg\b([^>]*)>/i, (_match, rawAttrs: string) => {
    let attrs = rawAttrs;
    if (!/\bviewBox\s*=/i.test(attrs)) {
      const wMatch = /\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i.exec(attrs);
      const hMatch = /\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i.exec(attrs);
      if (wMatch && hMatch && Number(wMatch[1]) > 0 && Number(hMatch[1]) > 0) {
        attrs += ` viewBox="0 0 ${wMatch[1]} ${hMatch[1]}"`;
      }
    }
    attrs = setOrReplaceSvgAttr(attrs, "preserveAspectRatio", preserveAspectRatio);
    attrs = setOrReplaceSvgAttr(attrs, "width", "100%");
    attrs = setOrReplaceSvgAttr(attrs, "height", "100%");
    const styleMatch = /\sstyle\s*=\s*(["'])([\s\S]*?)\1/i.exec(attrs);
    const baseStyle = "display: block; width: 100%; height: 100%;";
    if (styleMatch) {
      const existing = styleMatch[2].trim().replace(/;?$/, ";");
      attrs = attrs.replace(
        styleMatch[0],
        ` style="${existing} ${baseStyle}"`,
      );
    } else {
      attrs += ` style="${baseStyle}"`;
    }
    return `<svg${attrs}>`;
  });
}

/**
 * Builds a URL to execute or inspect a multi-step Pipeline from Slop Machine.
 *
 * @param options - Configuration options for the pipeline execution.
 * @returns A string containing the fully constructed URL.
 */
export function buildPipelineUrl(options: SlopPipelineOptions): string {
  const query = toQuery([
    ["pipelineId", options.pipelineId],
    ["siloId", options.siloId],
    ["prompt", options.prompt],
    ["resultId", options.resultId],
    // Always sent, including an explicit sync=false
    ["sync", String(options.sync ?? true)],
    ["redirect", options.redirect],
    ["variables", options.variables],
    ["metadata", options.metadata],
    ["version", options.version],
    ["aspectRatio", options.aspectRatio],
    ["duration", options.duration],
    ["attachments", options.attachments],
  ]);
  return `${endpoint("renderPipeline", options.baseUrl)}?${query}`;
}

/**
 * Executes a Slop Machine multi-step Pipeline programmatically and returns the full typed result payload.
 *
 * @param options - Execution parameters including the pipelineId and runtime prompt/variables/metadata/overrides.
 * @param init - Optional `AbortSignal` to cancel the request.
 * @returns A promise resolving to the completed PipelineResult document with `steps` mapped by `stepId` and `outputKey`.
 */
export async function executePipeline(
  options: ExecutePipelineOptions,
  init?: { signal?: AbortSignal },
): Promise<PipelineResult> {
  const {
    pipelineId,
    siloId,
    prompt,
    resultId,
    version,
    aspectRatio,
    duration,
    attachments,
    variables,
    metadata,
    baseUrl,
    signal,
  } = options;

  const hasAspectRatio =
    typeof aspectRatio === "string"
      ? aspectRatio.length > 0
      : Boolean(aspectRatio && Object.keys(aspectRatio).length > 0);
  const hasDuration =
    typeof duration === "number"
      ? duration > 0
      : Boolean(duration && Object.keys(duration).length > 0);
  const hasAttachments = Array.isArray(attachments)
    ? attachments.length > 0
    : Boolean(attachments && Object.keys(attachments).length > 0);

  const effectiveSignal = init?.signal ?? signal;
  let response: Response;
  try {
    response = await fetch(endpoint("renderPipeline", baseUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      ...(effectiveSignal ? { signal: effectiveSignal } : {}),
      body: JSON.stringify({
        pipelineId,
        ...(siloId ? { siloId } : {}),
        ...(prompt ? { prompt } : {}),
        ...(resultId ? { resultId } : {}),
        ...(version ? { version } : {}),
        ...(hasAspectRatio ? { aspectRatio } : {}),
        ...(hasDuration ? { duration } : {}),
        ...(hasAttachments ? { attachments } : {}),
        variables,
        metadata,
        sync: true,
      }),
    });
  } catch (err) {
    if (isAbortError(err)) throw err;
    throw new SlopMachineError(
      err instanceof Error ? err.message : "Pipeline execution failed",
    );
  }

  if (!response.ok) {
    const errorDetail = await readErrorMessage(response, response.statusText);
    throw new SlopMachineError(
      `Pipeline execution failed (${response.status}): ${errorDetail}`,
      response.status,
    );
  }

  const rawResult = (await response.json()) as PipelineResult;
  return {
    ...rawResult,
    steps: mapStepResults(rawResult),
  };
}

/**
 * Uploads a base64 encoded file as a temporary attachment to be used in generation requests.
 *
 * @param base64 - The base64 encoded file data (without the data:mime/type;base64, prefix).
 * @param mimeType - The MIME type of the file.
 * @returns A promise that resolves to an object containing the URL of the uploaded attachment.
 */
export async function uploadTempAttachment(
  base64: string,
  mimeType: string,
): Promise<{ url: string }> {
  const response = await fetch(endpoint("uploadTempAttachment"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ data: { base64, mimeType } }),
  });
  if (!response.ok) {
    throw new Error(`Failed to upload attachment: ${response.statusText}`);
  }
  const json = await response.json();
  if (json.error) {
    throw new Error(
      `Failed to upload attachment: ${json.error.message || JSON.stringify(json.error)}`,
    );
  }
  return { url: json.result.url };
}

export type ResultRating = "good" | "bad" | null;

const DEFAULT_API_BASE_URL = "https://slopmachine.dev";

export interface RateResultOptions {
  /**
   * API key (`x-api-key`) used to authenticate the rating request.
   * Must only be used on the server — never expose your API key in browser code.
   */
  apiKey: string;
  /**
   * Base URL of the Slop Machine web API (defaults to `https://slopmachine.dev`).
   */
  apiBaseUrl?: string;
}

export interface RateResultResponse {
  success: boolean;
  resultId: string;
  rating: ResultRating;
}

/**
 * Rates a previously generated result as "good", "bad", or clears its rating (null).
 *
 * **Server-side use only:** This function requires a Slop Machine API key (`apiKey`),
 * which grants write access to your silos and must never be used in browser code.
 *
 * @param resultId - The unique ID of the result to rate.
 * @param rating - The rating to apply ("good", "bad", or null to clear).
 * @param options - Configuration options including the required `apiKey` and optional `apiBaseUrl`.
 * @returns A promise resolving to the rating update response.
 */
export async function rateResult(
  resultId: string,
  rating: ResultRating,
  options: RateResultOptions,
): Promise<RateResultResponse> {
  if (!resultId) {
    throw new Error("resultId is required");
  }
  const apiKey = options?.apiKey?.trim();
  if (!apiKey) {
    throw new Error("apiKey is required to rate a result");
  }

  const baseUrl = (options.apiBaseUrl || DEFAULT_API_BASE_URL).replace(
    /\/+$/,
    "",
  );
  const url = `${baseUrl}/api/results/${encodeURIComponent(resultId)}/rating`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify({
      rating,
    }),
  });

  if (!response.ok) {
    let errorDetail = response.statusText;
    try {
      const errorJson = await response.json();
      if (errorJson.error) {
        errorDetail = errorJson.error;
      }
    } catch {
      // Use statusText
    }
    throw new Error(
      `Failed to rate result (${response.status}): ${errorDetail}`,
    );
  }

  return (await response.json()) as RateResultResponse;
}
