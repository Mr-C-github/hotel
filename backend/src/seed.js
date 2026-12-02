import { seedDatabase, dbFile, db } from './db.js'

const force = process.argv.includes('--force') || process.argv.includes('--reset')

const result = seedDatabase({ force })

if (result.seeded) {
  console.log(`[seed] 已写入初始数据: ${result.rooms} 个房型 / ${result.orders} 笔订单`)
} else {
  console.log('[seed] 数据库已有数据，跳过。使用 --force 可强制重建。')
}
console.log(`[seed] 数据库文件: ${dbFile}`)

try {
  db.pragma('wal_checkpoint(TRUNCATE)')
  db.close()
} catch {
  /* ignore */
}
