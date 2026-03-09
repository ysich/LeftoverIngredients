const ingredientsEl = document.getElementById("ingredients");
const goalsEl = document.getElementById("goals");
const generateBtn = document.getElementById("generateBtn");
const resultEl = document.getElementById("result");
const errorBoxEl = document.getElementById("errorBox");
const configMetaEl = document.getElementById("configMeta");

const MEAL_LABELS = {
  breakfast: "早餐",
  lunch: "午餐",
  dinner: "晚餐"
};

const NUTRITION_ITEMS = [
  { key: "calories", label: "热量", unit: "kcal" },
  { key: "protein", label: "蛋白质", unit: "g" },
  { key: "fat", label: "脂肪", unit: "g" },
  { key: "carbs", label: "碳水", unit: "g" },
  { key: "fiber", label: "纤维", unit: "g" }
];

function parseIngredients(text) {
  return text
    .split(/[\n,，]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function mealTypeLabel(type) {
  return MEAL_LABELS[type] || type || "餐次";
}

function nutritionMetric(metric, nutrition, pct) {
  const value = nutrition?.[metric.key] ?? 0;
  const pctValue = pct?.[metric.key];

  return `
    <div class="metric-card">
      <div class="metric-label">${metric.label}</div>
      <div class="metric-value">${value} <span>${metric.unit}</span></div>
      <div class="metric-pct">${pctValue == null ? "未提供目标占比" : `达目标 ${pctValue}%`}</div>
    </div>
  `;
}

function nutritionSummary(title, nutrition, pct) {
  return `
    <section class="result-section">
      <div class="section-head">
        <h4>${title}</h4>
      </div>
      <div class="metrics-grid">
        ${NUTRITION_ITEMS.map((metric) => nutritionMetric(metric, nutrition, pct)).join("")}
      </div>
    </section>
  `;
}

function ingredientsChips(items) {
  if (!items.length) {
    return `<div class="chips"><span class="chip muted">无</span></div>`;
  }

  return `
    <div class="chips">
      ${items
        .map((item) => `<span class="chip">${escapeHtml(item.name)} ${escapeHtml(item.amount || "适量")}</span>`)
        .join("")}
    </div>
  `;
}

function stepsList(steps) {
  if (!steps.length) {
    return "<p class=\"empty-copy\">暂无步骤</p>";
  }

  return `
    <ol class="steps-list">
      ${steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}
    </ol>
  `;
}

function mealCard(meal) {
  return `
    <article class="meal-card">
      <div class="meal-header">
        <span class="badge">${mealTypeLabel(meal.type)}</span>
        <div>
          <h5>${escapeHtml(meal.name || "未命名餐食")}</h5>
          <p>${meal.nutrition?.calories ?? 0} kcal · 蛋白 ${meal.nutrition?.protein ?? 0}g · 碳水 ${meal.nutrition?.carbs ?? 0}g</p>
        </div>
      </div>
      <div class="meal-block">
        <strong>食材</strong>
        ${ingredientsChips(Array.isArray(meal.ingredients) ? meal.ingredients : [])}
      </div>
      <div class="meal-block">
        <strong>做法</strong>
        ${stepsList(Array.isArray(meal.steps) ? meal.steps : [])}
      </div>
    </article>
  `;
}

function notesList(notes) {
  if (!notes.length) {
    return "<p class=\"empty-copy\">暂无建议</p>";
  }

  return `
    <ul class="notes-list">
      ${notes.map((note) => `<li>${escapeHtml(note)}</li>`).join("")}
    </ul>
  `;
}

function renderResult(data) {
  const meals = Array.isArray(data.meals) ? data.meals : [];
  const notes = Array.isArray(data.notes) ? data.notes : [];

  resultEl.innerHTML = `
    <div class="result-shell">
      <div class="result-topbar">
        <span class="result-source ${data.source === "llm" ? "is-llm" : "is-fallback"}">
          ${data.source === "llm" ? "大模型生成" : "本地降级方案"}
        </span>
      </div>
      ${nutritionSummary("全日营养总计", data.dayTotal || {}, data.percentageOfTarget || {})}
      <section class="result-section">
        <div class="section-head">
          <h4>三餐详情</h4>
          <p>${meals.length} 餐</p>
        </div>
        <div class="meals-grid">
          ${meals.map(mealCard).join("") || "<p class=\"empty-copy\">暂无餐食结果</p>"}
        </div>
      </section>
      <section class="result-section">
        <div class="section-head">
          <h4>饮食建议</h4>
        </div>
        ${notesList(notes)}
      </section>
    </div>
  `;
}

async function loadConfig() {
  const res = await fetch("/api/config");
  if (!res.ok) return;
  const cfg = await res.json();

  configMetaEl.textContent = `模型: ${cfg.llm.model} | LLM启用: ${cfg.llm.enabled ? "是" : "否"} | 目标热量: ${cfg.nutritionTargets.calories} kcal`;
}

async function generate() {
  errorBoxEl.textContent = "";
  const ingredients = parseIngredients(ingredientsEl.value);

  if (!ingredients.length) {
    errorBoxEl.textContent = "请至少输入一个食材";
    return;
  }

  generateBtn.disabled = true;
  generateBtn.textContent = "生成中...";

  try {
    const res = await fetch("/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ingredients,
        goals: goalsEl.value.trim()
      })
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || data.error || "生成失败");
    }

    renderResult(data);
  } catch (error) {
    errorBoxEl.textContent = error.message;
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = "生成食谱";
  }
}

generateBtn.addEventListener("click", generate);
loadConfig();
