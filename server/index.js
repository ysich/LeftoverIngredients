const express = require("express");
const path = require("path");
const { loadConfig } = require("./config");
const { buildRecipePrompt } = require("./prompt");
const { generateRecipeWithLLM } = require("./llmProviders");

const app = express();
const config = loadConfig();

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(process.cwd(), "public")));

function n(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function emptyNutrition() {
  return {
    calories: 0,
    protein: 0,
    fat: 0,
    carbs: 0,
    fiber: 0
  };
}

function sumNutritions(items) {
  return items.reduce((acc, item) => {
    const nutrition = item?.nutrition || {};
    acc.calories += n(nutrition.calories);
    acc.protein += n(nutrition.protein);
    acc.fat += n(nutrition.fat);
    acc.carbs += n(nutrition.carbs);
    acc.fiber += n(nutrition.fiber);
    return acc;
  }, emptyNutrition());
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function withRoundedNutrition(nutrition) {
  return {
    calories: round2(n(nutrition.calories)),
    protein: round2(n(nutrition.protein)),
    fat: round2(n(nutrition.fat)),
    carbs: round2(n(nutrition.carbs)),
    fiber: round2(n(nutrition.fiber))
  };
}

function buildPercentages(actual, target) {
  return {
    calories: target.calories > 0 ? round2((actual.calories / target.calories) * 100) : 0,
    protein: target.protein > 0 ? round2((actual.protein / target.protein) * 100) : 0,
    fat: target.fat > 0 ? round2((actual.fat / target.fat) * 100) : 0,
    carbs: target.carbs > 0 ? round2((actual.carbs / target.carbs) * 100) : 0,
    fiber: target.fiber > 0 ? round2((actual.fiber / target.fiber) * 100) : 0
  };
}

function fallbackRecipe(ingredients, nutritionTargets, fallbackReason) {
  const pool = ingredients.length > 0 ? ingredients : ["鸡蛋", "西兰花", "鸡胸肉", "燕麦"];

  const meals = [
    {
      type: "breakfast",
      name: "高蛋白燕麦蛋碗",
      ingredients: [
        { name: pool[0] || "燕麦", amount: "50g" },
        { name: pool[1] || "鸡蛋", amount: "2个" }
      ],
      steps: ["将主食材煮熟", "加入蛋类或蛋白来源搅拌", "小火加热至成型"],
      nutrition: { calories: 420, protein: 30, fat: 12, carbs: 48, fiber: 7 }
    },
    {
      type: "lunch",
      name: "清煎蛋白主菜配蔬菜",
      ingredients: [
        { name: pool[2] || "鸡胸肉", amount: "180g" },
        { name: pool[3] || "西兰花", amount: "200g" }
      ],
      steps: ["蛋白主菜少油煎熟", "蔬菜焯水后拌盐胡椒", "组合装盘"],
      nutrition: { calories: 530, protein: 50, fat: 16, carbs: 34, fiber: 10 }
    },
    {
      type: "dinner",
      name: "低脂杂蔬蛋白碗",
      ingredients: [
        { name: pool[1] || "鸡蛋", amount: "1个" },
        { name: pool[3] || "生菜", amount: "250g" }
      ],
      steps: ["食材切块", "少油快炒", "用香料调味并收汁"],
      nutrition: { calories: 480, protein: 38, fat: 15, carbs: 40, fiber: 9 }
    }
  ];

  const dayTotal = withRoundedNutrition(sumNutritions(meals));

  return {
    meals,
    dayTotal,
    notes: [
      "优先保证每餐有蛋白来源，帮助维持肌肉量。",
      "烹饪时控制用油，尽量使用蒸煮焯。",
      "若训练日饥饿感明显，可适当提高碳水摄入。"
    ],
    target: nutritionTargets,
    percentageOfTarget: buildPercentages(dayTotal, nutritionTargets),
    source: "fallback",
    fallbackReason
  };
}

function normalizeResult(raw, nutritionTargets) {
  const meals = Array.isArray(raw?.meals) ? raw.meals : [];
  if (meals.length === 0) {
    throw new Error("LLM result has no meals");
  }

  const normalizedMeals = meals.map((meal, index) => ({
    type: meal?.type || ["breakfast", "lunch", "dinner"][index] || `meal-${index + 1}`,
    name: meal?.name || `Meal ${index + 1}`,
    ingredients: Array.isArray(meal?.ingredients) ? meal.ingredients : [],
    steps: Array.isArray(meal?.steps) ? meal.steps : [],
    nutrition: withRoundedNutrition(meal?.nutrition || emptyNutrition())
  }));

  const dayTotal = raw?.dayTotal
    ? withRoundedNutrition(raw.dayTotal)
    : withRoundedNutrition(sumNutritions(normalizedMeals));

  return {
    meals: normalizedMeals,
    dayTotal,
    notes: Array.isArray(raw?.notes) ? raw.notes : [],
    target: nutritionTargets,
    percentageOfTarget: buildPercentages(dayTotal, nutritionTargets),
    source: "llm"
  };
}

function resolveApiKey(llmConfig) {
  if (llmConfig.apiKey && String(llmConfig.apiKey).trim()) {
    return String(llmConfig.apiKey).trim();
  }

  if (llmConfig.apiKeyEnv && process.env[llmConfig.apiKeyEnv]) {
    return String(process.env[llmConfig.apiKeyEnv]).trim();
  }

  return "";
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    provider: config.llm.provider,
    model: config.llm.model,
    hasApiKey: Boolean(resolveApiKey(config.llm))
  });
});

app.get("/api/config", (_req, res) => {
  res.json({
    llm: {
      enabled: config.llm.enabled,
      provider: config.llm.provider,
      model: config.llm.model,
      apiKeyEnv: config.llm.apiKeyEnv,
      hasApiKey: Boolean(resolveApiKey(config.llm))
    },
    nutritionTargets: config.nutritionTargets
  });
});

app.post("/api/plan", async (req, res) => {
  try {
    const ingredients = (req.body?.ingredients || [])
      .map((item) => String(item).trim())
      .filter(Boolean)
      .slice(0, 30);

    const goals = String(req.body?.goals || "").trim();

    if (ingredients.length === 0) {
      return res.status(400).json({ error: "ingredients is required" });
    }

    if (!config.llm.enabled) {
      return res.json(fallbackRecipe(ingredients, config.nutritionTargets, "llm_disabled"));
    }

    const apiKey = resolveApiKey(config.llm);
    if (!apiKey) {
      return res.json(fallbackRecipe(ingredients, config.nutritionTargets, "missing_api_key"));
    }

    const prompt = buildRecipePrompt({
      ingredients,
      nutritionTargets: config.nutritionTargets,
      goals
    });

    const llmResult = await generateRecipeWithLLM({
      prompt,
      llmConfig: config.llm,
      apiKey
    });

    return res.json(normalizeResult(llmResult, config.nutritionTargets));
  } catch (error) {
    return res.status(500).json({
      error: "failed_to_generate_plan",
      message: error.message
    });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(process.cwd(), "public", "index.html"));
});

app.listen(config.server.port, () => {
  console.log(`Server running at http://localhost:${config.server.port}`);
});
