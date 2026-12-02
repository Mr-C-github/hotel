// Worker 环境的鉴权实现：
// - Token：HMAC-SHA256（crypto.subtle）
// - 密码：PBKDF2-SHA256（Workers 不支持 scrypt）
// 与 Node 版的字段格式保持一致，便于前端无感切换。

const enc = new TextEncoder()
const TOKEN_TTL = 1000 * 60 * 60 * 24 * 14 // 14 天
const PBKDF2_ITERATIONS = 100000
const FALLBACK_SECRET = 'yunding-hotel-demo-fallback-secret-please-set-AUTH_SECRET'

function b64urlEncode(bytes) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function b64urlDecode(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4))
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

function toHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function fromHex(hex) {
  const clean = String(hex || '').replace(/[^0-9a-fA-F]/g, '')
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  return out
}

export function secretOf(env) {
  const s = env && env.AUTH_SECRET
  return s && String(s).length >= 16
    ? { value: String(s), source: 'env' }
    : { value: FALLBACK_SECRET, source: 'fallback' }
}

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign'
  ])
}

async function sign(payload, secret) {
  const key = await hmacKey(secret)
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload))
  return b64urlEncode(new Uint8Array(sig))
}

function timingSafeEqualStr(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function signToken({ sub, role = 'member' }, secret) {
  const body = { sub, role, iat: Date.now(), exp: Date.now() + TOKEN_TTL }
  const payload = b64urlEncode(enc.encode(JSON.stringify(body)))
  const sig = await sign(payload, secret)
  return `${payload}.${sig}`
}

export async function verifyToken(token, secret) {
  if (!token || typeof token !== 'string' || token.indexOf('.') < 1) return null
  const idx = token.lastIndexOf('.')
  const payload = token.slice(0, idx)
  const sig = token.slice(idx + 1)
  const expected = await sign(payload, secret)
  if (!timingSafeEqualStr(sig, expected)) return null
  try {
    const body = JSON.parse(new TextDecoder().decode(b64urlDecode(payload)))
    if (!body || !body.exp || body.exp < Date.now()) return null
    return body
  } catch {
    return null
  }
}

/* ---------------- 密码 ---------------- */
export async function hashPassword(password, saltHex) {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', enc.encode(String(password)), 'PBKDF2', false, [
    'deriveBits'
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    key,
    256
  )
  return `pbkdf2:${toHex(salt)}:${toHex(new Uint8Array(bits))}`
}

export async function verifyPassword(password, stored) {
  if (!stored) return false
  const parts = String(stored).split(':')
  if (parts.length !== 3) return false
  const [algo, saltHex, hashHex] = parts
  if (algo !== 'pbkdf2') return false
  const candidate = await hashPassword(password, saltHex)
  const candHash = candidate.split(':')[2]
  return timingSafeEqualStr(candHash, hashHex)
}

/* ---------------- 请求上下文 ---------------- */
export function readToken(req) {
  const h = req.headers.get('authorization') || ''
  if (h.toLowerCase().startsWith('bearer ')) return h.slice(7).trim()
  return req.headers.get('x-token') || null
}

export async function resolveAuth(req, env) {
  const { value } = secretOf(env)
  const payload = await verifyToken(readToken(req), value)
  return payload || null
}
