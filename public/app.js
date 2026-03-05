const ingredientsEl = document.getElementById("ingredients");
const goalsEl = document.getElementById("goals");
const generateBtn = document.getElementById("generateBtn");
const resultEl = document.getElementById("result");
const errorBoxEl = document.getElementById("errorBox");
const configMetaEl = document.getElementById("configMeta");

function parseIngredients(text) {
  return text
    .split(/[\n,，]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function nutritionRows(title, nutrition, pct) {
  return `
    <h4>${title}</h4>
    <table class="table">
      <thead>
        <tr>
          <th>指标</th>
          <th>值</th>
          <th>占每日推荐</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>热量</td><td>${nutrition.calories} kcal</td><td>${pct?.calories ?? "-"}%</td></tr>
        <tr><td>蛋白质</td><td>${nutrition.protein} g</td><td>${pct?.protein ?? "-"}%</td></tr>
        <tr><td>脂肪</td><td>${nutrition.fat} g</td><td>${pct?.fat ?? "-"}%</td></tr>
        <tr><td>碳水</td><td>${nutrition.carbs} g</td><td>${pct?.carbs ?? "-"}%</td></tr>
        <tr><td>纤维</td><td>${nutrition.fiber} g</td><td>${pct?.fiber ?? "-"}%</td></tr>
      </tbody>
    </table>
  `;
}

function mealCard(meal) {
  const ingredients = (meal.ingredients || [])
    .map((it) => `<li>${it.name} - ${it.amount || "适量"}</li>`)
    .join("");

  const steps = (meal.steps || []).map((s) => `<li>${s}</li>`).join("");

  return `
    <div class="meal-card">
      <div class="meal-title">
        <span class="badge">${meal.type}</span>
        <strong>${meal.name}</strong>
      </div>
      ${nutritionRows("营养", meal.nutrition, null)}
      <div><strong>食材</strong><ul>${ingredients || "<li>无</li>"}</ul></div>
      <div><strong>步骤</strong><ul>${steps || "<li>无</li>"}</ul></div>
    </div>
  `;
}

function renderResult(data) {
  const mealsHtml = (data.meals || []).map(mealCard).join("");
  const notesHtml = (data.notes || []).map((n) => `<li>${n}</li>`).join("");

  resultEl.innerHTML = `
    <div class="meta">生成来源：${data.source === "llm" ? "大模型" : "本地降级方案"}</div>
    ${nutritionRows("全日营养总计", data.dayTotal, data.percentageOfTarget)}
    <h4>三餐详情</h4>
    ${mealsHtml}
    <h4>建议</h4>
    <ul>${notesHtml || "<li>无</li>"}</ul>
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
