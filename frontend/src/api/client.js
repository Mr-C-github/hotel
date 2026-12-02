// 真实后端 API 客户端：支持多候选地址自动探测、运行时配置、超时降级与统一错误处理

const LS_BASE = 'hotel-api-base'
const LS_TOKEN = 'hotel-token'
const LS_ADMIN = 'hotel-admin-token'
const TIMEOUT = 12000

let baseCache = null
let endpointPromise = null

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

/* ---------- 配置读取 ---------- */
async function loadConfig() {
  try {
    const res = await fetch('./config.json?t=' + Date.now(), { cache: 'no-store' })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

function normalize(base) {
  return String(base || '').trim().replace(/\/+$/, '')
}

function originOf() {
  try {
    return typeof location !== 'undefined' ? location.origin : ''
  } catch {
    return ''
  }
}

/**
 * 组装候选后端地址列表（按优先级）
 * 1. localStorage 手动覆盖（设置后强制使用）
 * 2. config.json 的 apiBases 数组（多地址自动切换）
 * 3. config.json 的 apiBase 单个地址
 * 4. 构建期环境变量 VITE_API_BASE
 * 5. 同源（后端托管前端产物时）
 */
async function candidateList() {
  const list = []
  const push = (v) => {
    const n = normalize(v)
    if (n && !list.includes(n)) list.push(n)
  }

  try {
    const override = localStorage.getItem(LS_BASE)
    if (override !== null && normalize(override)) {
      return [normalize(override)]
    }
  } catch {
    /* ignore */
  }

  const cfg = await loadConfig()
  if (cfg) {
    if (Array.isArray(cfg.apiBases)) cfg.apiBases.forEach(push)
    if (cfg.apiBase) push(cfg.apiBase)
    if (cfg.apiBaseFallback) push(cfg.apiBaseFallback)
  }

  const envBase = import.meta.env.VITE_API_BASE
  if (envBase) push(envBase)

  const origin = originOf()
  if (origin && origin !== 'null') push(origin)

  return list
}

async function probe(base, timeout) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const res = await fetch(`${base}/api/health`, { signal: controller.signal, cache: 'no-store' })
    if (!res.ok) return null
    const data = await res.json()
    return data && data.ok ? data : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 探测并选定一个可用后端。
 * @returns {{base: string, health: object|null, tried: Array<{base:string, ok:boolean}>}}
 */
export async function resolveEndpoint({ perTry = 7000, totalBudget = 20000 } = {}) {
  if (baseCache !== null) {
    return { base: baseCache, health: null, tried: [] }
  }
  if (endpointPromise) return endpointPromise

  endpointPromise = (async () => {
    const candidates = await candidateList()
    const tried = []
    const started = Date.now()

    for (const base of candidates) {
      if (Date.now() - started > totalBudget) break
      const remaining = Math.max(2500, totalBudget - (Date.now() - started))
      const health = await probe(base, Math.min(perTry, remaining))
      tried.push({ base, ok: !!health })
      if (health) {
        baseCache = base
        return { base, health, tried }
      }
    }

    // 全部不可达：缓存第一个候选，让请求快速失败并触发本地降级
    baseCache = candidates[0] || ''
    return { base: baseCache, health: null, tried }
  })()

  try {
    return await endpointPromise
  } finally {
    endpointPromise = null
  }
}

export async function resolveApiBase() {
  const ep = await resolveEndpoint()
  return ep.base
}

export function setApiBase(base) {
  const n = normalize(base)
  try {
    if (n) localStorage.setItem(LS_BASE, n)
    else localStorage.removeItem(LS_BASE)
  } catch {
    /* ignore */
  }
  baseCache = n
  endpointPromise = null
}

/** 清空缓存，下次请求重新探测（后端冷启动/隧道重启后使用） */
export function resetEndpointCache() {
  baseCache = null
  endpointPromise = null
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
      throw new ApiError('请求超时，请稍后重试', 0)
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

/** 单地址健康检查（不清缓存，用于状态展示） */
export async function healthCheck(timeout = 20000) {
  try {
    const base = await resolveApiBase()
    if (!base) return null
    return await probe(base, timeout)
  } catch {
    return null
  }
}

export const ping = () => healthCheck(4000)
