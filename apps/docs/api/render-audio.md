---
description: Reference documentation for the Slop Machine Render Audio API.
---

# Render Audio API

The Render Audio API is the primary endpoint for generating and retrieving speech voiceovers and instrumental music tracks from Slop Machine. It is designed to be used directly in your application's `<audio>` tags or anywhere else you'd normally use an audio URL.

Behind the scenes, the API handles template resolution, heavy caching, concurrency protection, and on-demand audio generation, ensuring your application remains fast and cost-effective.

## Endpoint Details

- **Method**: `GET`
- **Base URL**: `https://us-central1-slopmachine-12bfb.cloudfunctions.net/renderAudio`
- **Authentication**: Publicly accessible (secured by your bucket configurations)

## Constructing the URL

You can consume the API by constructing a URL with the appropriate query parameters. The easiest way to do this in JavaScript/TypeScript is using the `@slopmachine/core` package.

### Using `@slopmachine/core`

The `buildAudioUrl` utility function safely constructs the URL, automatically handling URL-encoding for your variables.

```typescript
import { buildAudioUrl } from "@slopmachine/core";

const audioUrl = buildAudioUrl({
  bucketId: "your-bucket-id",
  audioSubtype: "speech",
  voice: "Aoede",
  variables: {
    productName: "Slop Machine",
  },
});

// Use it directly in an audio tag!
// <audio src={audioUrl} controls />
```

### Preloading Audio

If you know you will need an audio track soon, you can warm the cache using the `preloadAudio` function.

```typescript
import { preloadAudio } from "@slopmachine/core";

// Initiates the request to load the audio and returns a promise
await preloadAudio({
  bucketId: "your-bucket-id",
  audioSubtype: "music",
  duration: 15,
  genre: "synthwave",
});
```

### Manual URL Construction

If you are not using JavaScript or prefer to build the URL yourself, you can append the parameters directly to the base URL.

**Important:** The `variables` and `metadata` parameters must be valid, URL-encoded JSON strings.

```text
https://us-central1-slopmachine-12bfb.cloudfunctions.net/renderAudio?bucketId=your-bucket-id&voice=Aoede&variables=%7B%22productName%22%3A%22Slop%20Machine%22%7D
```

## Query Parameters

| Parameter        | Type       | Required | Default   | Description                                                                                                                                                    |
| :--------------- | :--------- | :------: | :-------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bucketId`       | `string`   | **Yes**  |           | The unique identifier of the Bucket you are generating audio from.                                                                                             |
| `audioSubtype`   | `string`   |    No    | `"speech"` (or Bucket version setting) | Target audio subtype: `"speech"` (TTS voiceover) or `"music"` (instrumental track). |
| `voice`          | `string`   |    No    | `"Aoede"` (or Bucket version setting) | Voice preset for `"speech"` buckets (`"Aoede"`, `"Kore"`, `"Zephyr"`, `"Leda"`, `"Puck"`, `"Charon"`, `"Fenrir"`). |
| `genre`          | `string`   |    No    |           | Musical genre hint for `"music"` buckets (e.g. `"synthwave"`).                                                                                                 |
| `duration`       | `number`   |    No    | `15` (music) | Target duration in seconds for `"music"` buckets.                                                                                                           |
| `negativePrompt` | `string`   |    No    |           | Negative prompt to exclude unwanted elements in `"music"` buckets.                                                                                             |
| `variables`      | `string`   |    No    | `{}`      | A URL-encoded JSON string containing variables to inject into your prompt templates. Example: `{"name": "Alice"}`. Extraneous or unused variables are ignored. |
| `metadata`       | `string`   |    No    | `{}`      | A URL-encoded JSON string containing arbitrary user metadata to attach to the generation request or result document. Example: `{"userId": "123"}`.               |
| `attachments`    | `string[]` |    No    |           | An array of string URLs representing uploaded temporary file attachments. Can be repeated in the query string or passed as a URL-encoded JSON array.           |
| `model`          | `string`   |    No    | _Bucket_  | Overrides the AI model used for generation.                                                                                                                    |
| `version`        | `number`   |    No    | _Current_ | The specific version number of the Bucket to target. Defaults to the active version.                                                                           |
| `resultId`       | `string`   |    No    |           | If provided, directly returns a specific, previously generated result by its ID, ignoring all other parameters.                                                |
| `original`       | `boolean`  |    No    | `false`   | If `true` (or `?raw=true`), serves the original generated asset directly from storage.                                                                         |

## How It Works

### 1. Automatic Redirects

On a successful request, the API responds with an HTTP `302 Found` redirect pointing directly to the final audio file (`.mp3` or `.wav` hosted on storage/CDN). This means you can place the API URL directly into an `<audio src="...">` attribute without needing to fetch and parse a JSON response first.

### 2. Intelligent Caching & Concurrency Control

Audio tracks are cached by resolved prompt, variables, and subtype-specific parameters (`voice` for speech; `duration`, `genre`, and `negativePrompt` for music). Concurrent identical requests share a single generation via distributed locking and resolve together once complete.

### 3. Graceful Error Handling

If validation fails (e.g., missing required variables), the API responds with HTTP `400`/`404` JSON `{ "error": "..." }`. If generation fails internally, the API responds with HTTP `500`.
