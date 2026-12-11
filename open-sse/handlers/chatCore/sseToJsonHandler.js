import { HTTP_STATUS } from "../../config/runtimeConfig.js";

/**
 * Parse an SSE stream into a single OpenAI Chat Completions JSON response.
 * Used when a provider forces streaming (stream:true) but the client wants JSON (stream:false).
 * Also handles Responses-format SSE streams that need conversion to Chat Completions JSON.
 * @param {string} sseText - The raw SSE text from the provider response
 * @param {string} model - The model name for the response
 * @returns {object|null} Parsed OpenAI Chat Completions response, or null on parse failure
 */
export function parseSSEToOpenAIResponse(sseText, model) {
  if (!sseText || typeof sseText !== "string") return null;

  let id = `chatcmpl-${Date.now()}`;
  let created = Math.floor(Date.now() / 1000);
  let model_ = model || "unknown";
  let finishReason = null;
  const contentParts = [];
  const reasoningParts = [];
  const toolCalls = [];
  let usage = null;
  let error = null;

  // Track tool call argument accumulation
  const toolCallMap = new Map();

  const lines = sseText.split("\n");
  let currentData = null;

  for (const line of lines) {
    if (line.startsWith("data: ")) {
      currentData = line.slice(6).trim();
    } else if (line === "" && currentData) {
      // Process complete SSE event
      if (currentData === "[DONE]") {
        currentData = null;
        continue;
      }
      try {
        const chunk = JSON.parse(currentData);
        if (chunk.id) id = chunk.id;
        if (chunk.created) created = chunk.created;
        if (chunk.model) model_ = chunk.model;

        // Error in stream
        if (chunk.error) {
          error = chunk.error;
          currentData = null;
          continue;
        }

        // OpenAI Chat Completions streaming chunk
        if (chunk.choices?.[0]) {
          const choice = chunk.choices[0];
          const delta = choice.delta || {};

          if (delta.content) contentParts.push(delta.content);
          if (delta.reasoning_content) reasoningParts.push(delta.reasoning_content);

          // Accumulate tool calls
          if (delta.tool_calls) {
            for (const tc of delta.tool_calls) {
              const idx = tc.index ?? 0;
              if (!toolCallMap.has(idx)) {
                toolCallMap.set(idx, { index: idx, id: tc.id || "", type: "function", function: { name: "", arguments: "" } });
              }
              const existing = toolCallMap.get(idx);
              if (tc.id) existing.id = tc.id;
              if (tc.function?.name) existing.function.name += tc.function.name;
              if (tc.function?.arguments) existing.function.arguments += tc.function.arguments;
            }
          }

          if (choice.finish_reason) finishReason = choice.finish_reason;
        }

        // Usage info (sometimes in final chunk)
        if (chunk.usage) usage = chunk.usage;
      } catch { /* not JSON */ }
      currentData = null;
    }
  }

  // Process any remaining data
  if (currentData && currentData !== "[DONE]") {
    try {
      const chunk = JSON.parse(currentData);
      if (chunk.choices?.[0]?.finish_reason) finishReason = chunk.choices[0].finish_reason;
      if (chunk.usage) usage = chunk.usage;
    } catch { /* ignore */ }
  }

  if (error) {
    return { error: { message: error.message || String(error), status: error.status || HTTP_STATUS.BAD_GATEWAY } };
  }

  // Build tool calls array sorted by index
  for (const [, tc] of [...toolCallMap.entries()].sort((a, b) => a[0] - b[0])) {
    toolCalls.push(tc);
  }

  const message = { role: "assistant" };
  if (contentParts.length > 0) message.content = contentParts.join("");
  if (reasoningParts.length > 0) message.reasoning_content = reasoningParts.join("");
  if (toolCalls.length > 0) message.tool_calls = toolCalls;
  if (!message.content && !message.tool_calls) message.content = "";

  if (!finishReason) finishReason = toolCalls.length > 0 ? "tool_calls" : "stop";

  const result = {
    id,
    object: "chat.completion",
    created,
    model: model_,
    choices: [{ index: 0, message, finish_reason: finishReason }],
  };

  if (usage) {
    result.usage = {
      prompt_tokens: usage.prompt_tokens ?? usage.input_tokens ?? 0,
      completion_tokens: usage.completion_tokens ?? usage.output_tokens ?? 0,
      total_tokens: usage.total_tokens ?? (usage.prompt_tokens ?? 0) + (usage.completion_tokens ?? 0),
    };
  }

  return result;
}

/**
 * Handle forced SSE-to-JSON conversion when provider requires streaming but client wants JSON.
 * Returns the converted Response or null if the response is not SSE.
 */
export async function handleForcedSSEToJson({ providerResponse, provider, model, sourceFormat, targetFormat, body, stream, translatedBody, finalBody, requestStartTime, connectionId, apiKey, clientRawRequest, onRequestSuccess, reqLogger, toolNameMap, customToolNames, trackDone, appendLog, pxpipe, reqTag, log }) {
  const contentType = providerResponse.headers.get("content-type") || "";
  if (!contentType.includes("text/event-stream")) return null;

  trackDone();
  const sseText = await providerResponse.text();
  const parsed = parseSSEToOpenAIResponse(sseText, model);
  if (!parsed) {
    appendLog({ status: `FAILED ${HTTP_STATUS.BAD_GATEWAY}` });
    return createErrorResult(HTTP_STATUS.BAD_GATEWAY, "Invalid SSE response for non-streaming request");
  }
  if (parsed.error) {
    const upstreamStatus = Number(parsed.error.status);
    const status = Number.isInteger(upstreamStatus) && upstreamStatus >= 400 && upstreamStatus <= 599
      ? upstreamStatus
      : HTTP_STATUS.BAD_GATEWAY;
    appendLog({ status: `FAILED ${status}` });
    return createErrorResult(status, parsed.error.message || "Upstream SSE stream failed");
  }

  if (onRequestSuccess) {
    Promise.resolve().then(onRequestSuccess).catch(err => {
      console.error("[ChatCore] onRequestSuccess failed:", err?.message || err);
    });
  }

  const usage = parsed.usage || null;
  appendLog({ tokens: usage, status: "200 OK" });
  if (log?.line && usage) log.line(reqTag, "📊", formatDoneLine({ usage, latency: { total: Date.now() - requestStartTime } }));

  reqLogger?.logProviderResponse?.(200, "OK", providerResponse.headers, parsed);
  reqLogger?.logConvertedResponse?.(parsed);

  return {
    success: true,
    response: new Response(JSON.stringify(parsed), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    }),
  };
}

import { createErrorResult } from "../../utils/error.js";
import { formatDoneLine } from "./requestDetail.js";
