# uni-app 客户端

该目录是 `LeftoverIngredients` 的 uni-app 前端，复用根项目后端 API：`POST /api/plan`。

## 运行
1. 安装依赖
```bash
cd uni-app
npm install
```

2. H5 调试
```bash
npm run dev:h5
```

3. 微信小程序调试
```bash
npm run dev:mp-weixin
```

## 后端地址配置
编辑 `src/utils/api.js`：
- `API_BASE_URL = 'http://localhost:3000'`

注意：
- 在微信开发者工具或真机上，`localhost` 指向设备自身，不是你的电脑。
- 联调时把 `API_BASE_URL` 改成你电脑局域网 IP，例如 `http://192.168.1.10:3000`。
- 小程序需要在微信后台配置 request 合法域名（正式环境）。

## 目录
- `src/pages/index/index.vue`: 食材输入与结果展示页
- `src/utils/api.js`: API 请求封装
- `src/pages.json`: 页面路由
- `src/manifest.json`: 小程序配置

## 与后端契约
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
- `percentageOfTarget`
- `notes`
- `source`
