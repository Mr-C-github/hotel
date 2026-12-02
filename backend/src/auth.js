import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data')
const secretFile = path.join(dataDir, '.auth-secret')

function loadSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET
  try {
    if (fs.existsSync(secretFile)) {
      const s = fs.readFileSync(secretFile, 'utf8').trim()
      if (s) return s
    }
  } catch {
    /* ignore */
  }
  const s = crypto.randomBytes(32).toString('hex')
  try {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true })
    fs.writeFileSync(secretFile, s, 'utf8')
  } catch {
    /* ignore */
  }
  return s
}

const SECRET = loadSecret()
const TOKEN_TTL = 1000 * 60 * 60 * 24 * 14 // 14 天

/* ---------- 密码 ---------- */
export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex')
  return `scrypt:${salt}:${hash}`
}

export function verifyPassword(password, stored) {
  if (!stored) return false
  const [algo, salt, hash] = String(stored).split(':')
  if (algo !== 'scrypt' || !salt || !hash) return false
  const candidate = crypto.scryptSync(String(password), salt, 64).toString('hex')
  const a = Buffer.from(candidate, 'hex')
  const b = Buffer.from(hash, 'hex')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

/* ---------- Token (HMAC 签名) ---------- */
const b64url = (buf) => Buffer.from(buf).toString('base64url')

function sign(payload) {
  return crypto.createHmac('sha256', SECRET).update(payload).digest('base64url')
}

export function signToken({ sub, role = 'member' }) {
  const body = { sub, role, iat: Date.now(), exp: Date.now() + TOKEN_TTL }
  const payload = b64url(JSON.stringify(body))
  return `${payload}.${sign(payload)}`
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null
  const idx = token.lastIndexOf('.')
  if (idx <= 0) return null
  const payload = token.slice(0, idx)
  const sig = token.slice(idx + 1)
  const expected = sign(payload)
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    const body = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (!body.exp || body.exp < Date.now()) return null
    return body
  } catch {
    return null
  }
}

/* ---------- 中间件 ---------- */
function readToken(req) {
  const h = req.headers.authorization || ''
  if (h.toLowerCase().startsWith('bearer ')) return h.slice(7).trim()
  return req.headers['x-token'] || null
}

export function authOptional(req, res, next) {
  const payload = verifyToken(readToken(req))
  req.auth = payload || null
  next()
}

export function requireAuth(req, res, next) {
  const payload = verifyToken(readToken(req))
  if (!payload) return res.status(401).json({ error: '请先登录' })
  req.auth = payload
  next()
}

export function requireAdmin(req, res, next) {
  const payload = verifyToken(readToken(req))
  if (!payload || payload.role !== 'admin') {
    return res.status(403).json({ error: '需要管理员权限' })
  }
  req.auth = payload
  next()
}
