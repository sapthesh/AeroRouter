import { HTTP_STATUS } from "../../config/runtimeConfig.js";
import { trackPendingRequest, appendRequestLog, saveRequestDetail, saveUsageStats, trackProviderError } from "@/lib/usageDb.js";

/**
 * Extract token usage from a response body, supporting OpenAI, Claude, Gemini, and Responses shapes.
 * @param {object} responseBody
 * @returns {{ prompt_tokens: number, completion_tokens: number, total_tokens: number, cached_tokens?: number, reasoning_tokens?: number } | null}
 */
export function extractUsageFromResponse(responseBody) {
  if (!responseBody || typeof responseBody !== "object") return null;

  // OpenAI Chat Completions shape
  if (responseBody.usage) {
    const u = responseBody.usage;
    const prompt = u.prompt_tokens ?? u.input_tokens ?? 0;
    const completion = u.completion_tokens ?? u.output_tokens ?? 0;
    const usage = {
      prompt_tokens: prompt,
      completion_tokens: completion,
      total_tokens: u.total_tokens ?? (prompt + completion),
    };
    if (u.prompt_tokens_details?.cached_tokens != null) usage.cached_tokens = u.prompt_tokens_details.cached_tokens;
    if (u.completion_tokens_details?.reasoning_tokens != null) usage.reasoning_tokens = u.completion_tokens_details.reasoning_tokens;
    return usage;
  }

  // Claude shape
  if (responseBody.input_tokens != null || responseBody.output_tokens != null) {
    const prompt = responseBody.input_tokens ?? 0;
    const completion = responseBody.output_tokens ?? 0;
    return { prompt_tokens: prompt, completion_tokens: completion, total_tokens: prompt + completion };
  }

  // Gemini shape
  if (responseBody.usageMetadata) {
    const u = responseBody.usageMetadata;
    const prompt = (u.promptTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0);
    const completion = u.candidatesTokenCount ?? 0;
    const usage = {
      prompt_tokens: prompt,
      completion_tokens: completion,
      total_tokens: u.totalTokenCount ?? (prompt + completion),
    };
    if (u.thoughtsTokenCount > 0) usage.reasoning_tokens = u.thoughtsTokenCount;
    return usage;
  }

  return null;
}

export function extractRequestConfig(body, stream) {
  return {
    model: body?.model || "unknown",
    stream,
    temperature: body?.temperature,
    max_tokens: body?.max_tokens ?? body?.max_output_tokens,
    thinking: body?.thinking ?? (body?.reasoning_effort ? { effort: body.reasoning_effort } : undefined),
  };
}

export function formatDoneLine({ usage, latency, model, provider }) {
  if (!usage) return null;
  const parts = [];
  if (usage.prompt_tokens != null) parts.push(`IN:${usage.prompt_tokens}`);
  if (usage.completion_tokens != null) parts.push(`OUT:${usage.completion_tokens}`);
  if (usage.total_tokens != null) parts.push(`TOT:${usage.total_tokens}`);
  if (usage.cached_tokens != null) parts.push(`CACHE:${usage.cached_tokens}`);
  if (usage.reasoning_tokens != null) parts.push(`THINK:${usage.reasoning_tokens}`);
  if (latency?.ttft) parts.push(`TTFT:${latency.ttft}ms`);
  if (latency?.total) parts.push(`${latency.total}ms`);
  return parts.join(" · ");
}

export function buildRequestDetail(data, opts = {}) {
  const { provider, model, connectionId, latency, tokens, request, providerRequest, providerResponse, response, pxpipe, status } = data;
  const { endpoint } = opts;
  return {
    provider,
    model,
    connectionId,
    endpoint: endpoint || null,
    timestamp: Date.now(),
    latency: latency || { ttft: 0, total: 0 },
    tokens: tokens || { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
    request: request || null,
    providerRequest: providerRequest || null,
    providerResponse: providerResponse || null,
    response: response || null,
    pxpipe: pxpipe || null,
    status: status || "unknown",
  };
}

export { saveUsageStats, trackProviderError };
