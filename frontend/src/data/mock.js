// 模拟数据源：房型、优惠券、积分商品、会员、订单

export function seedRooms() {
  const raw = [
    {
      name: '城景大床房', type: '大床房', price: 688, area: 32, bed: '1.8m 大床',
      capacity: 2, floor: '8-12F', stock: 12, rating: 4.7, img: 'hotel1.jpg',
      tags: ['含双早', '免费取消'], status: '在售',
      desc: '落地窗俯瞰城市天际线，配备 55 寸智能电视与独立办公区，适合商务出行与城市度假。',
      amenities: ['免费 WiFi', '中央空调', '55寸电视', '迷你吧', '独立卫浴', '24h 热水']
    },
    {
      name: '豪华双床房', type: '双床房', price: 788, area: 36, bed: '1.2m 双床',
      capacity: 2, floor: '9-15F', stock: 15, rating: 4.8, img: 'hotel2.jpg',
      tags: ['含双早', '亲子友好'], status: '在售',
      desc: '两张独立软床，配齐全套洗漱用品与儿童拖鞋，适合家庭或同伴出行。',
      amenities: ['免费 WiFi', '中央空调', '浴缸', '迷你吧', '儿童用品', '遮光窗帘']
    },
    {
      name: '江景大床房', type: '大床房', price: 988, area: 40, bed: '2.0m 大床',
      capacity: 2, floor: '16-20F', stock: 8, rating: 4.9, img: 'hotel3.jpg',
      tags: ['江景', '含双早'], status: '在售',
      desc: '正对江面的开阔视野，黄昏时分可见落日入江，房内提供定制香薰与迎宾水果。',
      amenities: ['江景落地窗', '免费 WiFi', '智能马桶', '胶囊咖啡机', '浴缸', '迎宾水果']
    },
    {
      name: '行政套房', type: '套房', price: 1288, area: 58, bed: '2.0m 大床',
      capacity: 3, floor: '21-25F', stock: 6, rating: 5.0, img: 'hotel4.jpg',
      tags: ['行政酒廊', '含双早'], status: '在售',
      desc: '独立会客区与卧室分离，专享行政酒廊下午茶与快速入住通道。',
      amenities: ['行政酒廊', '独立客厅', '免费 WiFi', '胶囊咖啡机', '浴缸', '专属管家']
    },
    {
      name: '家庭亲子房', type: '家庭房', price: 1088, area: 48, bed: '1.8m + 1.2m',
      capacity: 4, floor: '6-8F', stock: 10, rating: 4.8, img: 'hotel5.jpg',
      tags: ['亲子设施', '含四早'], status: '在售',
      desc: '内含儿童帐篷、滑梯与绘本角，配备婴儿床与温奶器，让亲子出行更从容。',
      amenities: ['儿童帐篷', '婴儿床', '温奶器', '免费 WiFi', '浴缸', '亲子洗漱包']
    },
    {
      name: '商务标准间', type: '双床房', price: 588, area: 28, bed: '1.2m 双床',
      capacity: 2, floor: '5-10F', stock: 20, rating: 4.5, img: 'hotel6.jpg',
      tags: ['性价比', '免费取消'], status: '在售',
      desc: '紧凑而完整的商务配置，书桌、护眼台灯与高速网络一应俱全。',
      amenities: ['免费 WiFi', '办公书桌', '护眼台灯', '独立卫浴', '24h 热水']
    },
    {
      name: '豪华江景套房', type: '套房', price: 1888, area: 76, bed: '2.0m 大床',
      capacity: 3, floor: '22-26F', stock: 4, rating: 5.0, img: 'hotel7.jpg',
      tags: ['全景江景', '行政酒廊'], status: '在售',
      desc: '270° 环幕江景，独立衣帽间与双洗手台，配私人管家与免费接送机。',
      amenities: ['270°江景', '衣帽间', '双洗手台', '免费接送机', '行政酒廊', '专属管家']
    },
    {
      name: '总统套房', type: '套房', price: 3888, area: 138, bed: '2.0m 大床',
      capacity: 4, floor: '顶层', stock: 2, rating: 5.0, img: 'hotel8.jpg',
      tags: ['顶层', '专属管家'], status: '在售',
      desc: '整层独享，含私人影音室、餐厅与按摩浴缸，配备 24 小时专属管家团队。',
      amenities: ['私人影音室', '按摩浴缸', '专属餐厅', '管家团队', '免费接送机', '行政酒廊']
    },
    {
      name: '阳光双床房', type: '双床房', price: 668, area: 30, bed: '1.2m 双床',
      capacity: 2, floor: '10-14F', stock: 14, rating: 4.6, img: 'hotel9.jpg',
      tags: ['朝南采光', '含双早'], status: '在售',
      desc: '朝南向阳，全天采光充足，配有加宽书桌与行李架。',
      amenities: ['免费 WiFi', '朝南采光', '加宽书桌', '独立卫浴', '24h 热水']
    },
    {
      name: '复式 LOFT 房', type: '特色房', price: 1188, area: 62, bed: '1.8m + 榻榻米',
      capacity: 3, floor: '3-5F', stock: 5, rating: 4.9, img: 'hotel10.jpg',
      tags: ['复式', '网红打卡'], status: '在售',
      desc: '挑高 5.2 米复式结构，下层起居上层卧眠，适合拍照与长住。',
      amenities: ['挑高复式', '榻榻米', '投屏电视', '免费 WiFi', '小厨房', '洗衣机']
    },
    {
      name: '花园别墅房', type: '别墅', price: 2288, area: 95, bed: '2.0m 大床',
      capacity: 4, floor: '独立庭院', stock: 3, rating: 5.0, img: 'hotel11.jpg',
      tags: ['独立庭院', '私汤'], status: '在售',
      desc: '独立庭院与露天私汤，独享 60㎡ 花园，提供烧烤设备与户外早餐。',
      amenities: ['独立庭院', '露天私汤', '户外早餐', '烧烤设备', '免费 WiFi', '专属管家']
    },
    {
      name: '无障碍客房', type: '大床房', price: 628, area: 34, bed: '1.8m 大床',
      capacity: 2, floor: '3F', stock: 4, rating: 4.7, img: 'hotel12.jpg',
      tags: ['无障碍', '宽敞卫浴'], status: '在售',
      desc: '全屋无障碍设计，加宽门洞、低位开关与扶手卫浴，紧急呼叫直达前台。',
      amenities: ['无障碍通道', '扶手卫浴', '紧急呼叫', '免费 WiFi', '低位开关']
    }
  ]
  return raw.map((r, i) => ({ id: 'R' + String(i + 1).padStart(3, '0'), ...r }))
}

export function seedCoupons() {
  return [
    { id: 'C001', name: '满 1000 减 100', type: '满减', value: 100, threshold: 1000, total: 500, used: 132, validUntil: '2027-06-30', status: '进行中' },
    { id: 'C002', name: '新客立减 50', type: '满减', value: 50, threshold: 300, total: 1000, used: 486, validUntil: '2027-03-31', status: '进行中' },
    { id: 'C003', name: '周末 9 折券', type: '折扣', value: 10, threshold: 0, total: 300, used: 78, validUntil: '2027-01-31', status: '进行中' },
    { id: 'C004', name: '生日礼券 200', type: '满减', value: 200, threshold: 1500, total: 200, used: 34, validUntil: '2027-12-31', status: '进行中' },
    { id: 'C005', name: '延迟退房至 18:00', type: '权益', value: 0, threshold: 0, total: 999, used: 213, validUntil: '2027-08-31', status: '进行中' },
    { id: 'C006', name: '免押金入住券', type: '权益', value: 0, threshold: 0, total: 600, used: 322, validUntil: '2027-05-31', status: '已结束' }
  ]
}

export function seedProducts() {
  return [
    { id: 'P001', name: '云顶定制浴袍', points: 1200, stock: 60, sold: 41, img: 'hotel1.jpg', status: '上架' },
    { id: 'P002', name: '白桃香薰礼盒', points: 800, stock: 120, sold: 96, img: 'hotel2.jpg', status: '上架' },
    { id: 'P003', name: '双人下午茶券', points: 600, stock: 200, sold: 154, img: 'hotel3.jpg', status: '上架' },
    { id: 'P004', name: '延迟退房券', points: 300, stock: 500, sold: 322, img: 'hotel4.jpg', status: '上架' },
    { id: 'P005', name: '100 元房费抵扣券', points: 1000, stock: 300, sold: 188, img: 'hotel5.jpg', status: '上架' },
    { id: 'P006', name: '手冲咖啡套装', points: 1500, stock: 40, sold: 12, img: 'hotel6.jpg', status: '下架' }
  ]
}

export function seedMembers() {
  return [
    { id: 'M001', name: '张伟', phone: '13800001111', level: '钻石', points: 12680, joined: '2022-03-11', totalSpend: 68420, orders: 23 },
    { id: 'M002', name: '李娜', phone: '13800002222', level: '金卡', points: 7320, joined: '2023-01-20', totalSpend: 32180, orders: 14 },
    { id: 'M003', name: '王芳', phone: '13800003333', level: '银卡', points: 2860, joined: '2024-05-08', totalSpend: 9860, orders: 6 },
    { id: 'M004', name: '刘强', phone: '13800004444', level: '普通', points: 640, joined: '2025-02-14', totalSpend: 2180, orders: 2 },
    { id: 'M005', name: '陈晨', phone: '13800005555', level: '金卡', points: 5410, joined: '2023-09-02', totalSpend: 24600, orders: 11 },
    { id: 'M006', name: '赵敏', phone: '13800006666', level: '钻石', points: 18900, joined: '2021-11-25', totalSpend: 92500, orders: 31 }
  ]
}

function iso(offsetDays) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

export function seedOrders() {
  return [
    { id: 'H20261201001', member: '张伟', phone: '13800001111', roomId: 'R004', roomName: '行政套房', checkIn: iso(-3), checkOut: iso(-1), nights: 2, guests: 2, amount: 2576, status: '已完成', createdAt: iso(-8) + ' 10:22' },
    { id: 'H20261202002', member: '李娜', phone: '13800002222', roomId: 'R003', roomName: '江景大床房', checkIn: iso(-1), checkOut: iso(1), nights: 2, guests: 2, amount: 1976, status: '已入住', createdAt: iso(-5) + ' 14:05' },
    { id: 'H20261203003', member: '陈晨', phone: '13800005555', roomId: 'R007', roomName: '豪华江景套房', checkIn: iso(0), checkOut: iso(2), nights: 2, guests: 2, amount: 3776, status: '已入住', createdAt: iso(-2) + ' 09:41' },
    { id: 'H20261203004', member: '王芳', phone: '13800003333', roomId: 'R001', roomName: '城景大床房', checkIn: iso(2), checkOut: iso(4), nights: 2, guests: 1, amount: 1376, status: '待入住', createdAt: iso(-1) + ' 20:13' },
    { id: 'H20261203005', member: '刘强', phone: '13800004444', roomId: 'R006', roomName: '商务标准间', checkIn: iso(5), checkOut: iso(6), nights: 1, guests: 2, amount: 588, status: '待入住', createdAt: iso(0) + ' 08:30' },
    { id: 'H20261201006', member: '赵敏', phone: '13800006666', roomId: 'R008', roomName: '总统套房', checkIn: iso(-6), checkOut: iso(-3), nights: 3, guests: 4, amount: 11664, status: '已完成', createdAt: iso(-12) + ' 16:48' },
    { id: 'H20261202007', member: '赵敏', phone: '13800006666', roomId: 'R011', roomName: '花园别墅房', checkIn: iso(7), checkOut: iso(9), nights: 2, guests: 3, amount: 4576, status: '待入住', createdAt: iso(0) + ' 11:02' }
  ]
}
