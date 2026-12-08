---
description: Reference documentation for the Slop Machine Render Vector API (static vectors and animated SVGs).
---

# Render Vector API

The Render Vector API is the primary endpoint for generating and retrieving scalable SVG vectors and animated SVGs from Slop Machine. Both `vector` buckets and SVG `animation` buckets resolve through `renderVector`.

Behind the scenes, the API handles template resolution, heavy caching, concurrency protection, and on-demand SVG generation, ensuring your application remains fast and cost-effective.

## Endpoint Details

- **Method**: `GET`
- **Base URL**: `https://us-central1-slopmachine-12bfb.cloudfunctions.net/renderVector`
- **Authentication**: Publicly accessible (secured by your bucket configurations)

## Constructing the URL

You can consume the API by constructing a URL with the appropriate query parameters. The easiest way to do this in JavaScript/TypeScript is using the `@slopmachine/core` package.

### Using `@slopmachine/core`

The `buildVectorUrl` utility function safely constructs the URL, automatically handling URL-encoding for your variables.

```typescript
import { buildVectorUrl } from "@slopmachine/core";

const vectorUrl = buildVectorUrl({
  bucketId: "your-bucket-id",
  variables: {
    mascot: "owl",
  },
});

// Use it directly in an <img> tag or <SlopVector />!
// <img src={vectorUrl} alt="Generated vector" />
```

### Preloading Vectors

If you know you will need a vector or SVG animation soon, you can preload it into the browser's cache using the `preloadVector` function.

```typescript
import { preloadVector } from "@slopmachine/core";

await preloadVector({
  bucketId: "your-bucket-id",
  variables: {
    mascot: "owl",
  },
});
```

### Manual URL Construction

If you are not using JavaScript or prefer to build the URL yourself, you can append the parameters directly to the base URL.

**Important:** The `variables` and `metadata` parameters must be valid, URL-encoded JSON strings.

```text
https://us-central1-slopmachine-12bfb.cloudfunctions.net/renderVector?bucketId=your-bucket-id&variables=%7B%22mascot%22%3A%22owl%22%7D
```

## Query Parameters

| Parameter     | Type       | Required | Default   | Description                                                                                                                                                    |
| :------------ | :--------- | :------: | :-------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bucketId`    | `string`   | **Yes**  |           | The unique identifier of the vector or SVG animation Bucket.                                                                                                   |
| `variables`   | `string`   |    No    | `{}`      | A URL-encoded JSON string containing variables to inject into your prompt templates. Example: `{"mascot": "owl"}`. Extraneous or unused variables are ignored.   |
| `metadata`    | `string`   |    No    | `{}`      | A URL-encoded JSON string containing arbitrary user metadata to attach to the generation request or result document. Example: `{"userId": "123"}`.               |
| `attachments` | `string[]` |    No    |           | An array of string URLs representing uploaded temporary file attachments. Can be repeated in the query string or passed as a URL-encoded JSON array.           |
| `aspectRatio` | `string`   |    No    | _Bucket_  | Target aspect ratio (`"1:1"`, `"2:3"`, `"3:2"`, `"3:4"`, `"4:3"`, `"4:5"`, `"5:4"`, `"9:16"`, `"16:9"`, `"21:9"`).                                             |
| `duration`    | `number`   |    No    | _Bucket_  | Target loop duration in seconds for SVG animation buckets.                                                                                                     |
| `model`       | `string`   |    No    | _Bucket_  | Overrides the AI model used for generation.                                                                                                                    |
| `version`     | `number`   |    No    | _Current_ | The specific version number of the Bucket to target. Defaults to the active version.                                                                           |
| `resultId`    | `string`   |    No    |           | If provided, directly returns a specific, previously generated result by its ID, ignoring all other parameters.                                                |
| `original`    | `boolean`  |    No    | `false`   | If `true` (or `?raw=true`), returns the original generated SVG asset directly from storage.                                                                    |

## How It Works

### 1. Automatic Redirects

On a successful request, the API responds with an HTTP `302 Found` redirect pointing directly to the final `.svg` file (`image/svg+xml`). Both static vectors and CSS/SMIL-animated SVGs render natively inside `<img>` tags and `<SlopVector />`.

::: tip Pipeline Animations
Shader-based or video `flair_effect` animations that output `.mp4` should be rendered with `<SlopVideo />`, while `vector` and SVG `animation` buckets or pipelines should use `<SlopVector />`.
:::

### 2. Intelligent Caching & Concurrency Control

Vector outputs are cached by resolved prompt and variables, with distributed locking to prevent duplicate concurrent generations.

### 3. Graceful Error Handling

Validation errors return HTTP `400` or `404` JSON `{ "error": "..." }`. Internal generation errors return HTTP `500` with an `image/svg+xml` error graphic.
