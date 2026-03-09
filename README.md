# LeftoverIngredients

输入现有食材，生成减脂食谱，并输出热量/蛋白质/脂肪/碳水/纤维及其占每日推荐摄入比例。

## 技术架构（方案A）
- 后端 API: `Node.js + Express`
- Web 前端: 静态页面（可替换为 React/Vue）
- 小程序迁移: 使用 `uni-app` 客户端（位于 `uni-app/`）直接复用后端 API
- LLM 接入: 配置化 provider/model/baseURL，不写死模型

## 目录
- `server/`: API 服务、LLM 适配层、Prompt 构造
- `public/`: Web 页面
- `uni-app/`: uni-app 客户端（H5/微信小程序）
- `config/app.config.json`: 项目配置
- `.env.example`: 环境变量示例

## 运行（后端 + Web）
1. 安装依赖
```bash
npm install
```

2. 配置模型 Key（3选1）
- 方式A：复制 `.env.example` 为 `.env`，填入：
```env
ZHIPU_API_KEY=你的key
LLM_PROVIDER=zhipu
LLM_MODEL=glm-4.7
```
- 方式B：环境变量
```powershell
$env:ZHIPU_API_KEY="你的key"
```
- 方式C：配置文件
在 `config/app.config.json` 中设置：`llm.apiKey`

3. 启动
```bash
npm run dev
```

4. 访问
- [http://localhost:3000](http://localhost:3000)

## 运行（uni-app 客户端）
```bash
cd uni-app
npm install
npm run dev:h5
# 或 npm run dev:mp-weixin
```

详细说明见：`uni-app/README.md`

## Ubuntu 一键部署
服务器上可以直接拉取并安装：

```bash
git clone <你的仓库地址> /tmp/LeftoverIngredients
cd /tmp/LeftoverIngredients
ZHIPU_API_KEY="你的智谱Key" APP_DOMAIN="recipe.example.com" bash deploy/ubuntu-install.sh <你的仓库地址>
```

可选环境变量：
- `APP_DOMAIN`: 你的域名，不填则 Nginx 使用 `_`
- `APP_PORT`: 服务端口，默认 `3000`

部署完成后可用这些命令排查：

```bash
pm2 status
pm2 logs leftover-ingredients
curl http://127.0.0.1:3000/api/health
```

## LLM 配置（核心）
编辑 `config/app.config.json`：
- `llm.provider`: `zhipu` 或 `openai-compatible`
- `llm.model`: 例如 `glm-4.7`
- `llm.baseURL`: provider API 地址
- `llm.apiKeyEnv`: API Key 环境变量名（例如 `ZHIPU_API_KEY`）
- `llm.apiKey`: 可选，直接填写 key（仅本地开发建议）

默认示例已是智谱：
- provider: `zhipu`
- model: `glm-4.7`
- apiKeyEnv: `ZHIPU_API_KEY`

## API
### `GET /api/config`
返回 `llm.hasApiKey` 用于排查是否拿到密钥。

### `POST /api/plan`
请求：
```json
{
  "ingredients": ["鸡胸肉", "鸡蛋", "西兰花"],
  "goals": "晚餐低碳水"
}
```

响应关注字段：
- `meals`
- `dayTotal`
- `target`
- `percentageOfTarget`
- `notes`
- `source`（`llm` 或 `fallback`）
- `fallbackReason`（仅 fallback 时返回）
