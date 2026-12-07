import { AIError } from "./errors";

export const CHAT_MODEL_ATTEMPT_TIMEOUT_MS = 60_000;
export const CHAT_TOTAL_TIMEOUT_MS = 90_000;

export async function runModelFallback<T>(
  models: readonly string[],
  options: { deadline: number; attemptTimeoutMs: number },
  call: (model: string, timeoutMs: number) => Promise<T>,
): Promise<T> {
  let lastError: unknown;

  for (let index = 0; index < models.length; index += 1) {
    const remainingMs = options.deadline - Date.now();
    if (remainingMs <= 0) break;

    try {
      return await call(models[index]!, Math.min(options.attemptTimeoutMs, remainingMs));
    } catch (error) {
      lastError = error;
      const canTryAnotherModel =
        index < models.length - 1 &&
        error instanceof AIError &&
        (error.type === "server" || error.type === "timeout");
      if (!canTryAnotherModel) throw error;
    }
  }

  if (lastError !== undefined) throw lastError;
  throw new AIError("timeout", "AI request exceeded its total retry budget");
}
