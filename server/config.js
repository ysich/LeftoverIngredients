require("dotenv").config();

const fs = require("fs");
const path = require("path");

const CONFIG_PATH = path.join(process.cwd(), "config", "app.config.json");

const PROVIDER_DEFAULTS = {
  "openai-compatible": {
    baseURL: "https://api.openai.com/v1",
    apiKeyEnv: "OPENAI_API_KEY"
  },
  zhipu: {
    baseURL: "https://open.bigmodel.cn/api/paas/v4",
    apiKeyEnv: "ZHIPU_API_KEY"
  }
};

function stripBom(text) {
  return text.replace(/^\uFEFF/, "");
}

function loadJsonConfig() {
  const raw = fs.readFileSync(CONFIG_PATH, "utf-8");
  return JSON.parse(stripBom(raw));
}

function toNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function pickProviderDefaults(provider) {
  return PROVIDER_DEFAULTS[provider] || PROVIDER_DEFAULTS["openai-compatible"];
}

function loadConfig() {
  const fileConfig = loadJsonConfig();

  const llm = fileConfig.llm || {};
  const server = fileConfig.server || {};
  const targets = fileConfig.nutritionTargets || {};

  const provider = process.env.LLM_PROVIDER || llm.provider || "openai-compatible";
  const providerDefaults = pickProviderDefaults(provider);

  return {
    server: {
      port: toNumber(process.env.PORT, server.port || 3000)
    },
    llm: {
      enabled: String(process.env.LLM_ENABLED || llm.enabled).toLowerCase() !== "false",
      provider,
      baseURL: process.env.LLM_BASE_URL || llm.baseURL || providerDefaults.baseURL,
      model: process.env.LLM_MODEL || llm.model,
      apiKeyEnv: process.env.LLM_API_KEY_ENV || llm.apiKeyEnv || providerDefaults.apiKeyEnv,
      apiKey: process.env.LLM_API_KEY || llm.apiKey || "",
      temperature: toNumber(process.env.LLM_TEMPERATURE, llm.temperature || 0.3),
      maxTokens: toNumber(process.env.LLM_MAX_TOKENS, llm.maxTokens || 1200),
      timeoutMs: toNumber(process.env.LLM_TIMEOUT_MS, llm.timeoutMs || 45000)
    },
    nutritionTargets: {
      calories: toNumber(process.env.TARGET_CALORIES, targets.calories || 1600),
      protein: toNumber(process.env.TARGET_PROTEIN, targets.protein || 120),
      fat: toNumber(process.env.TARGET_FAT, targets.fat || 50),
      carbs: toNumber(process.env.TARGET_CARBS, targets.carbs || 150),
      fiber: toNumber(process.env.TARGET_FIBER, targets.fiber || 25)
    }
  };
}

module.exports = {
  loadConfig
};
