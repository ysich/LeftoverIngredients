<template>
  <view class="page">
    <view class="hero">
      <text class="title">剩余食材减脂食谱</text>
      <text class="subtitle">输入食材，生成三餐方案与营养占比</text>
    </view>

    <view class="card">
      <text class="label">已有食材（逗号/换行分隔）</text>
      <textarea v-model="ingredientsText" class="textarea" placeholder="鸡胸肉, 鸡蛋, 西兰花, 燕麦" />

      <text class="label">补充目标（可选）</text>
      <input v-model="goals" class="input" placeholder="例如：晚餐低碳水" />

      <button class="btn" :disabled="loading" @click="generatePlan">
        {{ loading ? '生成中...' : '生成食谱' }}
      </button>

      <text v-if="error" class="error">{{ error }}</text>
    </view>

    <view v-if="result" class="card">
      <text class="section-title">全日营养总计</text>
      <view class="table-row head">
        <text>指标</text>
        <text>数值</text>
        <text>占比</text>
      </view>
      <view class="table-row" v-for="row in nutritionRows" :key="row.key">
        <text>{{ row.label }}</text>
        <text>{{ row.value }}</text>
        <text>{{ row.pct }}</text>
      </view>

      <text class="section-title">三餐详情</text>
      <view v-for="meal in result.meals" :key="meal.type + meal.name" class="meal">
        <text class="meal-name">{{ meal.type }} · {{ meal.name }}</text>
        <text class="meal-meta">
          {{ meal.nutrition.calories }} kcal | 蛋白 {{ meal.nutrition.protein }}g | 脂肪 {{ meal.nutrition.fat }}g | 碳水 {{ meal.nutrition.carbs }}g
        </text>
        <text class="sub">食材</text>
        <text v-for="(item, i) in meal.ingredients" :key="meal.name + '-i-' + i" class="line">- {{ item.name }} {{ item.amount }}</text>
        <text class="sub">步骤</text>
        <text v-for="(step, i) in meal.steps" :key="meal.name + '-s-' + i" class="line">{{ i + 1 }}. {{ step }}</text>
      </view>

      <text class="section-title">建议</text>
      <text v-for="(note, i) in result.notes" :key="'note-' + i" class="line">- {{ note }}</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { requestPlan } from '../../utils/api'

const ingredientsText = ref('鸡胸肉, 鸡蛋, 西兰花, 燕麦')
const goals = ref('减脂优先，保证蛋白质摄入')
const loading = ref(false)
const error = ref('')
const result = ref(null)

function parseIngredients(text) {
  return text
    .split(/[\n,，]/)
    .map((v) => v.trim())
    .filter(Boolean)
}

const nutritionRows = computed(() => {
  if (!result.value) return []

  const n = result.value.dayTotal
  const p = result.value.percentageOfTarget || {}

  return [
    { key: 'calories', label: '热量', value: `${n.calories} kcal`, pct: `${p.calories ?? 0}%` },
    { key: 'protein', label: '蛋白质', value: `${n.protein} g`, pct: `${p.protein ?? 0}%` },
    { key: 'fat', label: '脂肪', value: `${n.fat} g`, pct: `${p.fat ?? 0}%` },
    { key: 'carbs', label: '碳水', value: `${n.carbs} g`, pct: `${p.carbs ?? 0}%` },
    { key: 'fiber', label: '纤维', value: `${n.fiber} g`, pct: `${p.fiber ?? 0}%` }
  ]
})

async function generatePlan() {
  error.value = ''
  const ingredients = parseIngredients(ingredientsText.value)

  if (!ingredients.length) {
    error.value = '请至少输入一个食材'
    return
  }

  loading.value = true
  try {
    result.value = await requestPlan({
      ingredients,
      goals: goals.value
    })
  } catch (e) {
    error.value = e.message || '生成失败'
  } finally {
    loading.value = false
  }
}
</script>

<style>
.page {
  padding: 24rpx;
}

.hero {
  background: linear-gradient(135deg, #f8ecd8 0%, #e9f6ed 100%);
  border: 1px solid #e6dccf;
  border-radius: 20rpx;
  padding: 24rpx;
  margin-bottom: 20rpx;
}

.title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
}

.subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 26rpx;
  color: #646464;
}

.card {
  background: #fffdfa;
  border: 1px solid #e6dccf;
  border-radius: 20rpx;
  padding: 20rpx;
  margin-bottom: 20rpx;
}

.label {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  margin-bottom: 10rpx;
}

.textarea {
  width: 100%;
  min-height: 180rpx;
  border: 1px solid #d8d1c5;
  border-radius: 14rpx;
  padding: 14rpx;
  background: #fff;
  margin-bottom: 16rpx;
}

.input {
  width: 100%;
  border: 1px solid #d8d1c5;
  border-radius: 14rpx;
  padding: 14rpx;
  background: #fff;
  margin-bottom: 16rpx;
}

.btn {
  background: #1b8f5a;
  color: #fff;
  border-radius: 14rpx;
  font-size: 28rpx;
}

.error {
  display: block;
  margin-top: 10rpx;
  color: #b42318;
  font-size: 24rpx;
}

.section-title {
  display: block;
  margin-top: 12rpx;
  margin-bottom: 12rpx;
  font-size: 28rpx;
  font-weight: 700;
}

.table-row {
  display: flex;
  justify-content: space-between;
  border-bottom: 1px solid #ece4da;
  padding: 10rpx 0;
  font-size: 24rpx;
}

.head {
  font-weight: 600;
}

.meal {
  border: 1px solid #ece4da;
  border-radius: 14rpx;
  padding: 12rpx;
  margin-bottom: 12rpx;
}

.meal-name {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
}

.meal-meta {
  display: block;
  margin: 8rpx 0;
  color: #5f5f5f;
  font-size: 23rpx;
}

.sub {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  font-weight: 600;
}

.line {
  display: block;
  margin-top: 4rpx;
  font-size: 23rpx;
}
</style>
