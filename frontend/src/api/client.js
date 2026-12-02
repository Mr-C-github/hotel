// 真实后端 API 客户端：支持运行时配置、超时降级与统一错误处理

const LS_BASE = 'hotel-api-base'
const LS_TOKEN = 'hotel-token'
const LS_ADMIN = 'hotel-admin-token'
const TIMEOUT = 9000

let baseCache = null
let basePromise = null

export const tokens = {
  get member() {
    try {
      return localStorage.getItem(LS_TOKEN) || ''
    } catch {
      return ''
    }
  },
  set member(v) {
    try {
      if (v) localStorage.setItem(LS_TOKEN, v)
      else localStorage.removeItem(LS_TOKEN)
    } catch {
      /* ignore */
    }
  },
  get admin() {
    try {
      return localStorage.getItem(LS_ADMIN) || ''
    } catch {
      return ''
    }
  },
  set admin(v) {
    try {
      if (v) localStorage.setItem(LS_ADMIN, v)
      else localStorage.removeItem(LS_ADMIN)
    } catch {
      /* ignore */
    }
  },
  clear() {
    this.member = ''
    this.admin = ''
  }
}

async function loadConfig() {
  try {
    const res = await fetch('./config.json?t=' + Date.now(), { cache: 'no-store' })
    if (!res.ok) return null
    const cfg = await res.json()
    return cfg && typeof cfg.apiBase === 'string' ? cfg.apiBase : null
  } catch {
    return null
  }
}

export async function resolveApiBase() {
  if (baseCache !== null) return baseCache
  if (basePromise) return basePromise

  basePromise = (async () => {
    let base = ''
    try {
      const override = localStorage.getItem(LS_BASE)
      if (override !== null) base = override
    } catch {
      /* ignore */
    }

    if (!base) {
      const cfg = await loadConfig()
      if (cfg !== null) base = cfg
      else base = import.meta.env.VITE_API_BASE || ''
    }

    // 同源部署（后端托管前端产物）时自动检测
    if (!base) {
      const origin = typeof location !== 'undefined' ? location.origin : ''
      if (origin) base = origin
    }

    baseCache = base.replace(/\/$/, '')
    return baseCache
  })()

  return basePromise
}

export function setApiBase(base) {
  try {
    localStorage.setItem(LS_BASE, base || '')
  } catch {
    /* ignore */
  }
  baseCache = (base || '').replace(/\/$/, '')
  basePromise = Promise.resolve(baseCache)
}

export class ApiError extends Error {
  constructor(message, status, payload) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

async function request(method, path, { body, token, timeout = TIMEOUT } = {}) {
  const base = await resolveApiBase()
  const url = `${base}/api${path}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    })
  } catch (e) {
    clearTimeout(timer)
    if (e.name === 'AbortError') {
      throw new ApiError('请求超时，请检查后端服务是否可用', 0)
    }
    throw new ApiError('无法连接后端服务（' + url + '）', 0)
  }
  clearTimeout(timer)

  const text = await res.text()
  let payload = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = { raw: text }
    }
  }

  if (!res.ok) {
    const msg = (payload && (payload.error || payload.message)) || `请求失败 (${res.status})`
    throw new ApiError(msg, res.status, payload)
  }
  return payload
}

export const api = {
  get: (path, opts) => request('GET', path, opts),
  post: (path, body, opts) => request('POST', path, { ...opts, body }),
  patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
  del: (path, opts) => request('DELETE', path, opts)
}

export async function healthCheck(timeout = 20000) {
  try {
    const base = await resolveApiBase()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeout)
    const res = await fetch(`${base}/api/health`, { signal: controller.signal, cache: 'no-store' })
    clearTimeout(timer)
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

export const ping = () => healthCheck(4000)
