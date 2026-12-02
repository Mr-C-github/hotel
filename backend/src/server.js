import express from 'express'
import cors from 'cors'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { api } from './api.js'
import { seedDatabase, dbFile, db } from './db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.join(__dirname, '..', '..')
const distDir = path.join(rootDir, 'frontend', 'dist')

const PORT = Number(process.env.PORT) || 3000
const HOST = process.env.HOST || '0.0.0.0'

const app = express()

app.disable('x-powered-by')
app.use(
  cors({
    origin: true,
    credentials: false,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Token']
  })
)
app.use(express.json({ limit: '1mb' }))

app.use((req, res, next) => {
  const start = Date.now()
  res.on('finish', () => {
    const ms = Date.now() - start
    if (!req.path.startsWith('/assets/') && !req.path.startsWith('/img/')) {
      console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`)
    }
  })
  next()
})

app.use('/api', api)

// 同源部署时顺带托管前端构建产物（本地全栈模式）
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: 'index.html' }))
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next()
    res.sendFile(path.join(distDir, 'index.html'))
  })
} else {
  app.get('/', (req, res) => {
    res.type('html').send(
      `<h1>云顶大酒店 API 服务运行中</h1>
       <p>数据库：${dbFile}</p>
       <p>健康检查：<a href="/api/health">/api/health</a></p>
       <p>前端构建产物未找到，请先在 frontend 目录执行 npm run build。</p>`
    )
  })
}

// 统一错误处理
app.use((err, req, res, next) => {
  const status = err.status || 500
  if (status >= 500) console.error('[error]', err)
  res.status(status).json({ error: err.message || '服务器内部错误' })
})

const seeded = seedDatabase()
if (seeded.seeded) {
  console.log(`[db] 初始化种子数据完成：${seeded.rooms} 个房型 / ${seeded.orders} 笔订单`)
}

const server = app.listen(PORT, HOST, () => {
  console.log(`[api] 服务已启动: http://localhost:${PORT}`)
  console.log(`[api] 健康检查: http://localhost:${PORT}/api/health`)
  console.log(`[db] SQLite: ${dbFile}`)
})

function shutdown(signal) {
  console.log(`\n[api] 收到 ${signal}，正在关闭...`)
  server.close(() => {
    try {
      db.pragma('wal_checkpoint(TRUNCATE)')
      db.close()
    } catch {
      /* ignore */
    }
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

export default app
