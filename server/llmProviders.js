function parseJsonFromText(text) {
  if (!text) {
    throw new Error("LLM returned empty content");
  }

  const direct = text.trim();
  try {
    return JSON.parse(direct);
  } catch (_) {}

  const fenced = direct.match(/```json\s*([\s\S]*?)\s*```/i);
  if (fenced && fenced[1]) {
    return JSON.parse(fenced[1]);
  }

  const firstBrace = direct.indexOf("{");
  const lastBrace = direct.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return JSON.parse(direct.slice(firstBrace, lastBrace + 1));
  }

  throw new Error("Failed to parse JSON from LLM response");
}

async function callOpenAICompatible({ prompt, llmConfig, apiKey }) {
  const url = `${llmConfig.baseURL.replace(/\/$/, "")}/chat/completions`;
  const body = {
    model: llmConfig.model,
    temperature: llmConfig.temperature,
    max_tokens: llmConfig.maxTokens,
    messages: [
      {
        role: "system",
        content: "你是一个严谨的营养食谱生成助手，只返回合法JSON。"
      },
      {
        role: "user",
        content: prompt
      }
    ]
  };

  if (llmConfig.provider === "zhipu") {
    body.response_format = { type: "json_object" };
    body.thinking = { type: "disabled" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), llmConfig.timeoutMs || 45000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`LLM request failed (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    return parseJsonFromText(content);
  } finally {
    clearTimeout(timer);
  }
}

async function generateRecipeWithLLM({ prompt, llmConfig, apiKey }) {
  if (llmConfig.provider === "openai-compatible" || llmConfig.provider === "zhipu") {
    return callOpenAICompatible({ prompt, llmConfig, apiKey });
  }

  throw new Error(`Unsupported provider: ${llmConfig.provider}`);
}

module.exports = {
  generateRecipeWithLLM
};
