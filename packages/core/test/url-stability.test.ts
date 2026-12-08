import { describe, expect, it } from "vitest";
import {
  buildAudioUrl,
  buildImageUrl,
  buildPipelineUrl,
  buildTextUrl,
  buildVectorUrl,
  buildVideoUrl,
} from "../src/index";

// Browsers and CDNs cache by the exact URL string, so the parameter order and
// encoding of generated URLs must not change. These are exact-string snapshots.
const API = "https://us-central1-slopmachine-12bfb.cloudfunctions.net";
const full = {
  variables: { theme: "dark", n: 2 },
  metadata: { userId: "u1" },
  attachments: ["https://a.dev/x.png"],
};

describe("generated URLs are byte-for-byte stable", () => {
  it("buildImageUrl (bucket)", () => {
    expect(
      buildImageUrl({
        bucketId: "b1",
        aspectRatio: "16:9",
        model: "gemini-flash",
        version: 2,
        original: true,
        ...full,
      }),
    ).toBe(
      `${API}/renderImage?bucketId=b1&aspectRatio=16%3A9&model=gemini-flash&version=2&original=true&variables=%7B%22theme%22%3A%22dark%22%2C%22n%22%3A2%7D&metadata=%7B%22userId%22%3A%22u1%22%7D&attachments=%5B%22https%3A%2F%2Fa.dev%2Fx.png%22%5D`,
    );
  });

  it("buildImageUrl (result)", () => {
    expect(buildImageUrl({ bucketId: "b1", resultId: "r1", model: "m" })).toBe(
      `${API}/renderImage?bucketId=b1&resultId=r1`,
    );
  });

  it("buildImageUrl (pipeline)", () => {
    expect(
      buildImageUrl({
        pipelineId: "p1",
        siloId: "s1",
        prompt: "a b",
        resultId: "r1",
        variables: full.variables,
        metadata: full.metadata,
      }),
    ).toBe(
      `${API}/renderPipeline?pipelineId=p1&redirect=true&siloId=s1&prompt=a+b&resultId=r1&variables=%7B%22theme%22%3A%22dark%22%2C%22n%22%3A2%7D&metadata=%7B%22userId%22%3A%22u1%22%7D`,
    );
  });

  it("buildImageUrl (pipeline with version, aspectRatio, duration, attachments)", () => {
    expect(
      buildImageUrl({
        pipelineId: "p1",
        siloId: "s1",
        prompt: "a b",
        version: 3,
        aspectRatio: "16:9",
        duration: { step_video: 6 },
        variables: full.variables,
        metadata: full.metadata,
        attachments: full.attachments,
      }),
    ).toBe(
      `${API}/renderPipeline?pipelineId=p1&redirect=true&siloId=s1&prompt=a+b&variables=%7B%22theme%22%3A%22dark%22%2C%22n%22%3A2%7D&metadata=%7B%22userId%22%3A%22u1%22%7D&version=3&aspectRatio=16%3A9&duration=%7B%22step_video%22%3A6%7D&attachments=%5B%22https%3A%2F%2Fa.dev%2Fx.png%22%5D`,
    );
  });

  it("buildVideoUrl (bucket)", () => {
    expect(
      buildVideoUrl({
        bucketId: "b1",
        aspectRatio: "9:16",
        version: 3,
        duration: 6,
        original: true,
        ...full,
      }),
    ).toBe(
      `${API}/renderVideo?bucketId=b1&aspectRatio=9%3A16&version=3&duration=6&original=true&variables=%7B%22theme%22%3A%22dark%22%2C%22n%22%3A2%7D&metadata=%7B%22userId%22%3A%22u1%22%7D&attachments=%5B%22https%3A%2F%2Fa.dev%2Fx.png%22%5D`,
    );
  });

  it("buildVideoUrl (pipeline)", () => {
    expect(buildVideoUrl({ pipelineId: "p1", prompt: "go" })).toBe(
      `${API}/renderPipeline?pipelineId=p1&redirect=true&prompt=go`,
    );
  });

  it("buildVideoUrl (pipeline with version, aspectRatio, duration, attachments)", () => {
    expect(
      buildVideoUrl({
        pipelineId: "p1",
        prompt: "go",
        version: 2,
        aspectRatio: { step_1: "9:16" },
        duration: 5,
        attachments: { step_1: ["https://a.dev/x.png"] },
      }),
    ).toBe(
      `${API}/renderPipeline?pipelineId=p1&redirect=true&prompt=go&version=2&aspectRatio=%7B%22step_1%22%3A%229%3A16%22%7D&duration=5&attachments=%7B%22step_1%22%3A%5B%22https%3A%2F%2Fa.dev%2Fx.png%22%5D%7D`,
    );
  });

  it("buildTextUrl (bucket)", () => {
    expect(
      buildTextUrl({
        bucketId: "b1",
        model: "gemini-pro",
        version: 1,
        ...full,
      }),
    ).toBe(
      `${API}/renderText?bucketId=b1&model=gemini-pro&version=1&variables=%7B%22theme%22%3A%22dark%22%2C%22n%22%3A2%7D&metadata=%7B%22userId%22%3A%22u1%22%7D&attachments=%5B%22https%3A%2F%2Fa.dev%2Fx.png%22%5D`,
    );
  });

  it("buildTextUrl (pipeline)", () => {
    expect(
      buildTextUrl({
        pipelineId: "p1",
        siloId: "s1",
        prompt: "go",
        resultId: "r1",
      }),
    ).toBe(
      `${API}/renderPipeline?pipelineId=p1&sync=true&siloId=s1&prompt=go&resultId=r1`,
    );
  });

  it("buildTextUrl (pipeline with version, aspectRatio, duration, attachments)", () => {
    expect(
      buildTextUrl({
        pipelineId: "p1",
        siloId: "s1",
        prompt: "go",
        version: 4,
        aspectRatio: "1:1",
        duration: 4,
        attachments: ["https://a.dev/x.png"],
      }),
    ).toBe(
      `${API}/renderPipeline?pipelineId=p1&sync=true&siloId=s1&prompt=go&version=4&aspectRatio=1%3A1&duration=4&attachments=%5B%22https%3A%2F%2Fa.dev%2Fx.png%22%5D`,
    );
  });

  it("buildPipelineUrl", () => {
    expect(
      buildPipelineUrl({
        pipelineId: "p1",
        siloId: "s1",
        prompt: "go",
        resultId: "r1",
        redirect: true,
        variables: { a: 1 },
        metadata: { b: 2 },
      }),
    ).toBe(
      `${API}/renderPipeline?pipelineId=p1&siloId=s1&prompt=go&resultId=r1&sync=true&redirect=true&variables=%7B%22a%22%3A1%7D&metadata=%7B%22b%22%3A2%7D`,
    );
  });

  it("buildPipelineUrl (with version, aspectRatio, duration, attachments)", () => {
    expect(
      buildPipelineUrl({
        pipelineId: "p1",
        siloId: "s1",
        prompt: "go",
        version: 3,
        aspectRatio: { s1: "16:9" },
        duration: { s1: 8 },
        attachments: { s1: ["https://a.dev/x.png"] },
        variables: { a: 1 },
        metadata: { b: 2 },
      }),
    ).toBe(
      `${API}/renderPipeline?pipelineId=p1&siloId=s1&prompt=go&sync=true&variables=%7B%22a%22%3A1%7D&metadata=%7B%22b%22%3A2%7D&version=3&aspectRatio=%7B%22s1%22%3A%2216%3A9%22%7D&duration=%7B%22s1%22%3A8%7D&attachments=%7B%22s1%22%3A%5B%22https%3A%2F%2Fa.dev%2Fx.png%22%5D%7D`,
    );
  });

  it("buildAudioUrl (bucket)", () => {
    expect(
      buildAudioUrl({
        bucketId: "b1",
        audioSubtype: "music",
        voice: "Aoede",
        genre: "synthwave",
        duration: 15,
        negativePrompt: "vocals",
        model: "lyria",
        version: 2,
        original: true,
        ...full,
      }),
    ).toBe(
      `${API}/renderAudio?bucketId=b1&audioSubtype=music&voice=Aoede&genre=synthwave&duration=15&negativePrompt=vocals&model=lyria&version=2&original=true&variables=%7B%22theme%22%3A%22dark%22%2C%22n%22%3A2%7D&metadata=%7B%22userId%22%3A%22u1%22%7D&attachments=%5B%22https%3A%2F%2Fa.dev%2Fx.png%22%5D`,
    );
  });

  it("buildAudioUrl (result)", () => {
    expect(buildAudioUrl({ bucketId: "b1", resultId: "r1", voice: "Puck" })).toBe(
      `${API}/renderAudio?bucketId=b1&resultId=r1`,
    );
  });

  it("buildAudioUrl (pipeline)", () => {
    expect(buildAudioUrl({ pipelineId: "p1", prompt: "go" })).toBe(
      `${API}/renderPipeline?pipelineId=p1&redirect=true&prompt=go`,
    );
  });

  it("buildAudioUrl (pipeline with version, duration, attachments)", () => {
    expect(
      buildAudioUrl({
        pipelineId: "p1",
        siloId: "s1",
        prompt: "go",
        version: 3,
        duration: { step_1: 15 },
        attachments: { step_1: ["https://a.dev/x.png"] },
      }),
    ).toBe(
      `${API}/renderPipeline?pipelineId=p1&redirect=true&siloId=s1&prompt=go&version=3&duration=%7B%22step_1%22%3A15%7D&attachments=%7B%22step_1%22%3A%5B%22https%3A%2F%2Fa.dev%2Fx.png%22%5D%7D`,
    );
  });

  it("buildVectorUrl (bucket minimal)", () => {
    expect(buildVectorUrl({ bucketId: "b1" })).toBe(
      `${API}/renderVector?bucketId=b1`,
    );
  });

  it("buildVectorUrl (bucket full)", () => {
    expect(
      buildVectorUrl({
        bucketId: "b1",
        aspectRatio: "16:9",
        duration: 4,
        model: "gemini",
        version: 2,
        original: true,
        ...full,
      }),
    ).toBe(
      `${API}/renderVector?bucketId=b1&aspectRatio=16%3A9&duration=4&model=gemini&version=2&original=true&variables=%7B%22theme%22%3A%22dark%22%2C%22n%22%3A2%7D&metadata=%7B%22userId%22%3A%22u1%22%7D&attachments=%5B%22https%3A%2F%2Fa.dev%2Fx.png%22%5D`,
    );
  });

  it("buildVectorUrl (result)", () => {
    expect(
      buildVectorUrl({ bucketId: "b1", resultId: "r1", aspectRatio: "1:1" }),
    ).toBe(`${API}/renderVector?bucketId=b1&resultId=r1`);
  });

  it("buildVectorUrl (pipeline)", () => {
    expect(buildVectorUrl({ pipelineId: "p1", prompt: "go" })).toBe(
      `${API}/renderPipeline?pipelineId=p1&redirect=true&prompt=go`,
    );
  });

  it("buildVectorUrl (pipeline with version, aspectRatio, duration, attachments)", () => {
    expect(
      buildVectorUrl({
        pipelineId: "p1",
        siloId: "s1",
        prompt: "go",
        version: 3,
        aspectRatio: { step_1: "1:1" },
        duration: { step_1: 4 },
        attachments: { step_1: ["https://a.dev/x.png"] },
      }),
    ).toBe(
      `${API}/renderPipeline?pipelineId=p1&redirect=true&siloId=s1&prompt=go&version=3&aspectRatio=%7B%22step_1%22%3A%221%3A1%22%7D&duration=%7B%22step_1%22%3A4%7D&attachments=%7B%22step_1%22%3A%5B%22https%3A%2F%2Fa.dev%2Fx.png%22%5D%7D`,
    );
  });
});
