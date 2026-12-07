import { afterEach, describe, expect, it, vi } from "vitest";
import { AIError } from "@/lib/ai/errors";
import {
  CHAT_MODEL_ATTEMPT_TIMEOUT_MS,
  CHAT_TOTAL_TIMEOUT_MS,
  runModelFallback,
} from "@/lib/ai/model-fallback.server";

afterEach(() => {
  vi.useRealTimers();
});

describe("runModelFallback", () => {
  it("tries an alternate model after a timeout within the shared budget", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const call = vi.fn(async (model: string, timeoutMs: number) => {
      if (model === "slow-model") {
        await vi.advanceTimersByTimeAsync(timeoutMs);
        throw new AIError("timeout", "model timed out");
      }
      return { model, timeoutMs };
    });

    const result = await runModelFallback(
      ["slow-model", "fallback-model"],
      {
        deadline: Date.now() + CHAT_TOTAL_TIMEOUT_MS,
        attemptTimeoutMs: CHAT_MODEL_ATTEMPT_TIMEOUT_MS,
      },
      call,
    );

    expect(call.mock.calls).toEqual([
      ["slow-model", CHAT_MODEL_ATTEMPT_TIMEOUT_MS],
      ["fallback-model", CHAT_TOTAL_TIMEOUT_MS - CHAT_MODEL_ATTEMPT_TIMEOUT_MS],
    ]);
    expect(result).toEqual({
      model: "fallback-model",
      timeoutMs: CHAT_TOTAL_TIMEOUT_MS - CHAT_MODEL_ATTEMPT_TIMEOUT_MS,
    });
  });

  it("does not retry non-retryable provider errors", async () => {
    const call = vi.fn().mockRejectedValue(new AIError("auth", "invalid credentials"));

    await expect(
      runModelFallback(
        ["primary-model", "fallback-model"],
        {
          deadline: Date.now() + CHAT_TOTAL_TIMEOUT_MS,
          attemptTimeoutMs: CHAT_MODEL_ATTEMPT_TIMEOUT_MS,
        },
        call,
      ),
    ).rejects.toThrow("invalid credentials");

    expect(call).toHaveBeenCalledTimes(1);
  });

  it("does not exceed the total budget when every model times out", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const call = vi.fn(async (_model: string, timeoutMs: number) => {
      await vi.advanceTimersByTimeAsync(timeoutMs);
      throw new AIError("timeout", "model timed out");
    });

    await expect(
      runModelFallback(
        ["primary-model", "fallback-one", "fallback-two"],
        {
          deadline: Date.now() + CHAT_TOTAL_TIMEOUT_MS,
          attemptTimeoutMs: CHAT_MODEL_ATTEMPT_TIMEOUT_MS,
        },
        call,
      ),
    ).rejects.toThrow("model timed out");

    expect(call.mock.calls).toEqual([
      ["primary-model", CHAT_MODEL_ATTEMPT_TIMEOUT_MS],
      ["fallback-one", CHAT_TOTAL_TIMEOUT_MS - CHAT_MODEL_ATTEMPT_TIMEOUT_MS],
    ]);
  });
});
