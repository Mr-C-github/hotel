// Cloudflare Worker 入口：路由分发、CORS、统一错误处理
import { routes, HttpError } from './api.js'
import { ensureReady } from './db.js'
import { resolveAuth } from './auth.js'

const API_PREFIX = '/api'

/* ---------------- 路由预处理 ---------------- */
const compiled = routes.map((r) => ({
  ...r,
  parts: r.path.split('/').filter(Boolean)
}))

function matchRoute(method, pathParts) {
  for (const r of compiled) {
    if (r.method !== method) continue
    if (r.parts.length !== pathParts.length) continue
    const params = {}
    let ok = true
    for (let i = 0; i < r.parts.length; i++) {
      const p = r.parts[i]
      if (p.startsWith(':')) {
        params[p.slice(1)] = decodeURIComponent(pathParts[i])
      } else if (p !== pathParts[i]) {
        ok = false
        break
      }
    }
    if (ok) return { route: r, params }
  }
  return null
}

/* ---------------- CORS ---------------- */
function corsHeaders(req) {
  const origin = req.headers.get('origin') || '*'
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Token',
    'Access-Control-Max-Age': '86400',
    'Access-Control-Expose-Headers': 'X-Request-Id',
    Vary: 'Origin'
  }
}

function json(data, status, req) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(req ? corsHeaders(req) : {})
    }
  })
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    const method = request.method.toUpperCase()

    // 预检
    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) })
    }

    // 根路径：给个可读的说明页
    if (url.pathname === '/' || url.pathname === '') {
      return new Response(
        `<html><head><meta charset="utf-8"><title>云顶大酒店 API</title></head>
         <body style="font-family:system-ui;padding:40px;line-height:1.8">
           <h1>云顶大酒店 API 服务运行中</h1>
           <p>运行时：Cloudflare Workers + D1（SQLite）</p>
           <p>健康检查：<a href="/api/health">/api/health</a></p>
           <p>前端站点：<a href="https://mr-c-github.github.io/hotel/">https://mr-c-github.github.io/hotel/</a></p>
         </body></html>`,
        { headers: { 'Content-Type': 'text/html; charset=utf-8', ...corsHeaders(request) } }
      )
    }

    if (!url.pathname.startsWith(API_PREFIX)) {
      return json({ error: '接口不存在: ' + url.pathname }, 404, request)
    }

    const pathParts = url.pathname.slice(API_PREFIX.length).split('/').filter(Boolean)
    const matched = matchRoute(method, pathParts)

    if (!matched) {
      return json({ error: `接口不存在: ${method} ${url.pathname}` }, 404, request)
    }

    const { route, params } = matched

    try {
      // 首次请求时建表 + 写入种子数据（模块级缓存，每个 isolate 只执行一次）
      await ensureReady(env)

      let auth = null
      if (route.auth !== 'none') {
        auth = await resolveAuth(request, env)
      }

      if (route.auth === 'any' || route.auth === 'admin') {
        if (!auth) throw new HttpError('请先登录', 401)
        if (route.auth === 'admin' && auth.role !== 'admin') {
          throw new HttpError('需要管理员权限', 403)
        }
      }
      if (route.auth === 'optional') {
        auth = auth || null
      }

      let body = null
      if (method === 'POST' || method === 'PATCH' || method === 'PUT') {
        const text = await request.text()
        if (text) {
          try {
            body = JSON.parse(text)
          } catch {
            throw new HttpError('请求体不是合法 JSON', 400)
          }
        }
      }

      const query = Object.fromEntries(url.searchParams.entries())
      const data = await route.handler({ env, req: request, url, params, query, auth, body })
      return json(data, route.status || 200, request)
    } catch (e) {
      if (e instanceof HttpError) {
        return json({ error: e.message }, e.status, request)
      }
      console.error('[worker-error]', e && e.stack ? e.stack : e)
      return json({ error: (e && e.message) || '服务器内部错误' }, 500, request)
    }
  }
}
