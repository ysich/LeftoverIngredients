export const API_BASE_URL = 'http://localhost:3000'

function normalizeError(err) {
  if (typeof err === 'string') return err
  if (err && err.errMsg) return err.errMsg
  return '请求失败'
}

export function requestPlan(payload) {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${API_BASE_URL}/api/plan`,
      method: 'POST',
      data: payload,
      header: {
        'content-type': 'application/json'
      },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }

        reject(new Error(res.data?.message || res.data?.error || `HTTP ${res.statusCode}`))
      },
      fail: (err) => {
        reject(new Error(normalizeError(err)))
      }
    })
  })
}
