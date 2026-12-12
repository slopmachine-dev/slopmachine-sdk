// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SlopAudio,
  SlopImage,
  SlopText,
  SlopVector,
  SlopVideo,
  useSlopPipeline,
  type UseSlopPipelineOptions,
  type UseSlopPipelineResult,
} from "../src/index";

// Enable React act() environment in jsdom
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

type Handler = (url: string, init?: RequestInit) => Promise<Response>;

let fetchMock: ReturnType<typeof vi.fn<Handler>>;
let container: HTMLDivElement;
let root: Root;

function mockFetch(handler: Handler) {
  fetchMock = vi.fn<Handler>(handler);
  vi.stubGlobal("fetch", fetchMock);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useSlopPipeline", () => {
  it("executes the pipeline, exposes steps keyed by stepId and outputKey, and supports refetch", async () => {
    let callCount = 0;
    mockFetch(async () => {
      callCount += 1;
      return json({
        id: `res_${callCount}`,
        pipelineId: "pipe_1",
        siloId: "silo_1",
        status: "completed",
        resultType: "video",
        url: "https://cdn/hero.mp4",
        stepResults: [
          {
            stepId: "step_json",
            outputKey: "brief",
            type: "json_generation",
            outputData: {
              headline: `Drop #${callCount}`,
              seoDescription: "Limited edition",
            },
          },
          {
            stepId: "step_video",
            outputKey: "heroVideo",
            type: "video_generation",
            outputUrl: "https://cdn/hero.mp4",
          },
          {
            stepId: "step_thumb",
            outputKey: "poster",
            type: "thumbnail_generation",
            outputUrl: "https://cdn/poster.webp",
          },
        ],
        totalComputeTimeMs: 900,
        totalFuelCost: 12,
        timestamp: 1000,
      });
    });

    let latestState: UseSlopPipelineResult | null = null;

    function TestView(props: UseSlopPipelineOptions) {
      const state = useSlopPipeline(props);
      latestState = state;
      return (
        <div>
          <span data-testid="loading">{String(state.isLoading)}</span>
          <span data-testid="headline">
            {state.steps.brief?.outputData?.headline ?? ""}
          </span>
          <span data-testid="video-url">
            {state.steps.heroVideo?.outputUrl ?? ""}
          </span>
          <span data-testid="poster-url">
            {state.steps.poster?.outputUrl ?? ""}
          </span>
        </div>
      );
    }

    await act(async () => {
      root.render(
        <TestView
          pipelineId="pipe_1"
          siloId="silo_1"
          prompt="launch reel"
          version={3}
          aspectRatio={{ step_video: "16:9" }}
          duration={{ step_video: 6 }}
          attachments={{ step_video: ["https://cdn/ref.png"] }}
          variables={{ brand: "SlopKicks" }}
          metadata={{ userId: "u1" }}
        />,
      );
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init?.body as string)).toEqual({
      pipelineId: "pipe_1",
      siloId: "silo_1",
      prompt: "launch reel",
      version: 3,
      aspectRatio: { step_video: "16:9" },
      duration: { step_video: 6 },
      attachments: { step_video: ["https://cdn/ref.png"] },
      variables: { brand: "SlopKicks" },
      metadata: { userId: "u1" },
      sync: true,
    });

    expect(latestState?.isLoading).toBe(false);
    expect(latestState?.error).toBeNull();
    expect(latestState?.data?.id).toBe("res_1");
    expect(latestState?.steps.brief?.outputData?.headline).toBe("Drop #1");
    expect(latestState?.steps.step_json?.outputData?.headline).toBe("Drop #1");
    expect(latestState?.steps.heroVideo?.outputUrl).toBe(
      "https://cdn/hero.mp4",
    );
    expect(latestState?.steps.poster?.outputUrl).toBe(
      "https://cdn/poster.webp",
    );

    await act(async () => {
      await latestState?.refetch();
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(latestState?.data?.id).toBe("res_2");
    expect(latestState?.steps.brief?.outputData?.headline).toBe("Drop #2");
  });

  it("surfaces SlopMachineError and invokes onGenerationError on failure", async () => {
    mockFetch(async () => json({ error: "Missing variable 'brand'" }, 400));
    const onError = vi.fn();
    let latestState: UseSlopPipelineResult | null = null;

    function TestErrorView() {
      latestState = useSlopPipeline({
        pipelineId: "pipe_err",
        onGenerationError: onError,
      });
      return null;
    }

    await act(async () => {
      root.render(<TestErrorView />);
    });

    expect(latestState?.isLoading).toBe(false);
    expect(latestState?.error?.status).toBe(400);
    expect(latestState?.error?.message).toContain("Missing variable 'brand'");
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("respects enabled: false until refetch() is called", async () => {
    mockFetch(async () =>
      json({
        id: "res_manual",
        pipelineId: "pipe_manual",
        siloId: "s1",
        status: "completed",
        resultType: "text",
        stepResults: [],
        totalComputeTimeMs: 100,
        totalFuelCost: 1,
        timestamp: 1,
      }),
    );

    let latestState: UseSlopPipelineResult | null = null;

    function TestManualView() {
      latestState = useSlopPipeline({
        pipelineId: "pipe_manual",
        enabled: false,
      });
      return null;
    }

    await act(async () => {
      root.render(<TestManualView />);
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(latestState?.isLoading).toBe(false);
    expect(latestState?.data).toBeNull();

    await act(async () => {
      await latestState?.refetch();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(latestState?.data?.id).toBe("res_manual");
  });
});

describe("useSlopPipeline refetch overrides and cleanup", () => {
  it("merges refetch(overrideOptions) over the current options for that run only", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    mockFetch(async (_url, init) => {
      const body = JSON.parse(init?.body as string);
      bodies.push(body);
      return json({
        id: `res_${bodies.length}`,
        pipelineId: body.pipelineId,
        siloId: "s1",
        status: "completed",
        resultType: "text",
        stepResults: [],
        totalComputeTimeMs: 1,
        totalFuelCost: 1,
        timestamp: 1,
      });
    });

    let latestState: UseSlopPipelineResult | null = null;
    const onSuccess = vi.fn();
    const onOverrideSuccess = vi.fn();

    function TestView() {
      latestState = useSlopPipeline({
        pipelineId: "pipe_o",
        prompt: "original",
        version: 1,
        onSuccess,
      });
      return null;
    }

    await act(async () => {
      root.render(<TestView />);
    });
    expect(bodies).toHaveLength(1);
    expect(onSuccess).toHaveBeenCalledTimes(1);

    await act(async () => {
      await latestState?.refetch({
        prompt: "override",
        duration: { step_1: 6 },
        onSuccess: onOverrideSuccess,
      });
    });

    expect(bodies[1]).toMatchObject({
      pipelineId: "pipe_o",
      prompt: "override",
      version: 1,
      duration: { step_1: 6 },
    });
    expect(onOverrideSuccess).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(latestState?.data?.id).toBe("res_2");

    // Overrides don't stick
    await act(async () => {
      await latestState?.refetch();
    });
    expect(bodies[2]).toMatchObject({ prompt: "original", version: 1 });
    expect(bodies[2]).not.toHaveProperty("duration");
  });

  it("aborts an in-flight manual refetch on unmount when enabled is false", async () => {
    const signals: AbortSignal[] = [];
    mockFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal as AbortSignal;
          signals.push(signal);
          signal.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    );

    let latestState: UseSlopPipelineResult | null = null;
    const onError = vi.fn();

    function TestView() {
      latestState = useSlopPipeline({
        pipelineId: "pipe_manual",
        enabled: false,
        onGenerationError: onError,
      });
      return null;
    }

    await act(async () => {
      root.render(<TestView />);
    });

    let pending: Promise<unknown> | undefined;
    await act(async () => {
      pending = latestState?.refetch();
    });
    expect(signals).toHaveLength(1);
    expect(signals[0].aborted).toBe(false);
    expect(latestState?.isLoading).toBe(true);

    await act(async () => {
      root.unmount();
    });
    expect(signals[0].aborted).toBe(true);
    await expect(pending).resolves.toBeNull();
    expect(onError).not.toHaveBeenCalled();

    // afterEach unmounts again
    root = createRoot(container);
  });
});

describe("React components in pipelineId mode", () => {
  it("forwards version, aspectRatio, duration and attachments in SlopImage, SlopVideo and SlopText", async () => {
    mockFetch(async (url, init) => {
      if (init?.method === "HEAD") return new Response(null, { status: 200 });
      if (url.includes("sync=true")) return new Response("Hello", { status: 200 });
      return new Response(null, { status: 200 });
    });

    await act(async () => {
      root.render(
        <div>
          <SlopImage
            pipelineId="p_img"
            version={3}
            aspectRatio={{ step_img: "16:9" }}
            duration={{ step_vid: 4 }}
            attachments={{ step_img: ["https://cdn/a.png"] }}
          />
          <SlopVideo
            pipelineId="p_vid"
            version={2}
            aspectRatio="9:16"
            duration={6}
            attachments={["https://cdn/b.png"]}
          />
          <SlopText
            pipelineId="p_txt"
            version={5}
            aspectRatio="1:1"
            duration={4}
            attachments={["https://cdn/c.png"]}
          />
        </div>,
      );
    });

    const img = container.querySelector("img");
    const video = container.querySelector("video");
    expect(img?.getAttribute("src")).toContain("pipelineId=p_img");
    expect(img?.getAttribute("src")).toContain("version=3");
    expect(img?.getAttribute("src")).toContain(
      "aspectRatio=%7B%22step_img%22%3A%2216%3A9%22%7D",
    );
    expect(img?.getAttribute("src")).toContain(
      "duration=%7B%22step_vid%22%3A4%7D",
    );
    expect(img?.getAttribute("src")).toContain(
      "attachments=%7B%22step_img%22%3A%5B%22https%3A%2F%2Fcdn%2Fa.png%22%5D%7D",
    );

    expect(video?.getAttribute("src")).toContain("pipelineId=p_vid");
    expect(video?.getAttribute("src")).toContain("version=2");
    expect(video?.getAttribute("src")).toContain("aspectRatio=9%3A16");
    expect(video?.getAttribute("src")).toContain("duration=6");
    expect(video?.getAttribute("src")).toContain(
      "attachments=%5B%22https%3A%2F%2Fcdn%2Fb.png%22%5D",
    );

    const textFetchCall = fetchMock.mock.calls.find(([u]) =>
      u.includes("pipelineId=p_txt"),
    );
    expect(textFetchCall?.[0]).toContain("version=5");
    expect(textFetchCall?.[0]).toContain("aspectRatio=1%3A1");
    expect(textFetchCall?.[0]).toContain("duration=4");
    expect(textFetchCall?.[0]).toContain(
      "attachments=%5B%22https%3A%2F%2Fcdn%2Fc.png%22%5D",
    );
  });
});

describe("SlopAudio and SlopVector React components", () => {
  it("renders bucket and pipeline URLs, clears loading on media load, and renders errorFallback on API error", async () => {
    mockFetch(async (url, init) => {
      if (url.includes("bucketId=bad_audio")) {
        return init?.method === "HEAD"
          ? new Response(null, { status: 400 })
          : json({ error: "Voice unavailable" }, 400);
      }
      return new Response(null, { status: 200 });
    });

    const onAudioError = vi.fn();

    await act(async () => {
      root.render(
        <div>
          <SlopAudio bucketId="aud_1" voice="Aoede" audioSubtype="speech" />
          <SlopAudio
            pipelineId="p_aud"
            duration={{ step_music: 15 }}
          />
          <SlopVector
            bucketId="vec_1"
            duration={4}
            variables={{ mascot: "owl" }}
          />
          <SlopVector
            pipelineId="p_vec"
            aspectRatio={{ step_vec: "16:9" }}
          />
          <SlopAudio
            bucketId="bad_audio"
            onGenerationError={onAudioError}
            errorFallback={(err) => (
              <span data-testid="aud-err">Err: {err.message}</span>
            )}
          />
        </div>,
      );
    });

    const audios = container.querySelectorAll("audio");
    const imgs = container.querySelectorAll("img");
    expect(audios).toHaveLength(3);
    expect(imgs).toHaveLength(2);

    expect(audios[0]?.getAttribute("src")).toContain("/renderAudio?");
    expect(audios[0]?.getAttribute("src")).toContain("bucketId=aud_1");
    expect(audios[0]?.getAttribute("src")).toContain("voice=Aoede");

    expect(audios[1]?.getAttribute("src")).toContain("/renderPipeline?");
    expect(audios[1]?.getAttribute("src")).toContain("pipelineId=p_aud");
    expect(audios[1]?.getAttribute("src")).toContain("redirect=true");

    expect(imgs[0]?.getAttribute("src")).toContain("/renderVector?");
    expect(imgs[0]?.getAttribute("src")).toContain("bucketId=vec_1");
    expect(imgs[0]?.getAttribute("src")).toContain("duration=4");
    expect(imgs[0]?.style.objectFit).toBe("contain");

    expect(imgs[1]?.getAttribute("src")).toContain("/renderPipeline?");
    expect(imgs[1]?.getAttribute("src")).toContain("pipelineId=p_vec");
    expect(imgs[1]?.getAttribute("src")).toContain("redirect=true");

    // Simulate media load events
    await act(async () => {
      audios[0]?.dispatchEvent(new Event("loadedmetadata", { bubbles: true }));
      imgs[0]?.dispatchEvent(new Event("load", { bubbles: true }));
    });
    expect(audios[0]?.style.opacity).toBe("1");
    expect(imgs[0]?.style.opacity).toBe("1");

    expect(onAudioError).toHaveBeenCalledTimes(1);
    expect(onAudioError.mock.calls[0][0].message).toBe("Voice unavailable");
    expect(onAudioError.mock.calls[0][0].status).toBe(400);
    expect(container.querySelector('[data-testid="aud-err"]')?.textContent).toBe(
      "Err: Voice unavailable",
    );
  });

  it("supports panoramic ratios & NB3 options on SlopImage and renders layered SVGs in a sandboxed iframe on SlopVector", async () => {
    const layeredSvg = `<svg viewBox="0 0 1024 256">
      <image href="https://storage.googleapis.com/bucket/layer0.png" width="1024" height="256" />
      <text x="32" y="128">LAYERED</text>
      <script>alert(1)</script>
    </svg>`;

    mockFetch(async (url, init) => {
      if (init?.method === "HEAD") return new Response(null, { status: 200 });
      if (url.includes("bucketId=layered_vec")) {
        return new Response(layeredSvg, {
          status: 200,
          headers: { "Content-Type": "image/svg+xml" },
        });
      }
      return new Response(null, { status: 200 });
    });

    const onVectorLoad = vi.fn();

    await act(async () => {
      root.render(
        <div>
          <SlopImage
            bucketId="nb3_banner"
            aspectRatio="8:1"
            imageSize="4K"
            background="transparent"
            thinkingLevel="high"
            googleSearch={true}
            colors={[{ hex: "#FF5500", role: "accent" }]}
            fonts={[{ family: "Inter", weight: 700 }]}
            brandKit={{ name: "Brand", rules: ["crisp lighting"] }}
          />
          <SlopVector
            bucketId="layered_vec"
            aspectRatio="4:1"
            objectFit="cover"
            onLoad={onVectorLoad}
          />
        </div>,
      );
      await new Promise((r) => setTimeout(r, 0));
    });

    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("src")).toContain("aspectRatio=8%3A1");
    expect(img?.getAttribute("src")).toContain("imageSize=4K");
    expect(img?.getAttribute("src")).toContain("background=transparent");
    expect(img?.getAttribute("src")).toContain("thinkingLevel=high");
    expect(img?.getAttribute("src")).toContain("googleSearch=true");
    expect(img?.getAttribute("width")).toBe("3072");
    expect(img?.getAttribute("height")).toBe("384");
    expect(img?.hasAttribute("imageSize")).toBe(false);
    expect(img?.hasAttribute("colors")).toBe(false);
    const imgWrapper = img?.closest(".slop-wrapper") as HTMLElement | null;
    expect(imgWrapper?.style.aspectRatio).toBe("8 / 1");

    const inlineWrapper = container.querySelector(
      '[data-slop-layered-svg="true"]',
    );
    expect(inlineWrapper).not.toBeNull();
    // Rendered in a sandboxed iframe so its styles and ids can't leak into the page
    expect(inlineWrapper?.querySelector("svg")).toBeNull();
    const frame = inlineWrapper?.querySelector("iframe");
    expect(frame?.getAttribute("sandbox")).toBe("");
    const srcdoc = frame?.getAttribute("srcdoc") ?? "";
    expect(srcdoc).toContain('preserveAspectRatio="xMidYMid slice"');
    expect(srcdoc).toContain("https://storage.googleapis.com/bucket/layer0.png");
    expect(srcdoc).toContain("LAYERED");
    expect(srcdoc).not.toContain("<script");
    expect(onVectorLoad).toHaveBeenCalledTimes(1);
  });
});
