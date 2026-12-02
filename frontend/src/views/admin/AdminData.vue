<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import {
  state,
  money,
  addRoom,
  updateRoom,
  deleteRoom,
  checkInOrder,
  checkOutOrder,
  cancelOrder,
  updateMember,
  addProduct,
  updateProduct,
  addCoupon,
  updateCoupon
} from '../../store'
import { toast, toastError } from '../../composables/useToast'
import { img } from '../../utils/img'

const route = useRoute()

const keyword = ref('')
const showForm = ref(false)
const editingId = ref(null)
const form = ref({})

const resource = computed(() => route.meta.resource)

/* ---------- 配置 ---------- */
const configs = {
  rooms: {
    title: '房间管理',
    desc: '维护房型信息、房价与库存状态',
    addLabel: '+ 新增房型',
    searchKeys: ['id', 'name', 'type'],
    columns: [
      { key: 'id', label: '编号', mono: true },
      { key: 'name', label: '房型名称', bold: true },
      { key: 'type', label: '类型' },
      { key: 'price', label: '价格', format: (v) => money(v) },
      { key: 'area', label: '面积', format: (v) => v + '㎡' },
      { key: 'capacity', label: '可住', format: (v) => v + ' 人' },
      { key: 'stock', label: '库存' },
      { key: 'status', label: '状态', status: true }
    ],
    fields: [
      { key: 'name', label: '房型名称', type: 'text' },
      { key: 'type', label: '类型', type: 'select', options: ['大床房', '双床房', '套房', '家庭房', '特色房', '别墅'] },
      { key: 'price', label: '价格（元/晚）', type: 'number' },
      { key: 'area', label: '面积（㎡）', type: 'number' },
      { key: 'bed', label: '床型', type: 'text' },
      { key: 'capacity', label: '可住人数', type: 'number' },
      { key: 'floor', label: '楼层', type: 'text' },
      { key: 'stock', label: '库存', type: 'number' },
      { key: 'status', label: '状态', type: 'select', options: ['在售', '停售'] },
      { key: 'img', label: '图片文件', type: 'text' },
      { key: 'desc', label: '简介', type: 'textarea', full: true }
    ]
  },
  orders: {
    title: '订单管理',
    desc: '处理入住、退房与取消',
    searchKeys: ['id', 'member', 'roomName', 'phone'],
    columns: [
      { key: 'id', label: '订单号', mono: true },
      { key: 'member', label: '会员' },
      { key: 'roomName', label: '房型', bold: true },
      { key: 'checkIn', label: '入住' },
      { key: 'checkOut', label: '离店' },
      { key: 'nights', label: '晚数' },
      { key: 'amount', label: '金额', format: (v) => money(v) },
      { key: 'status', label: '状态', status: true }
    ]
  },
  members: {
    title: '会员管理',
    desc: '查看会员等级、积分与消费情况',
    searchKeys: ['id', 'name', 'phone', 'level'],
    columns: [
      { key: 'id', label: '编号', mono: true },
      { key: 'name', label: '姓名', bold: true },
      { key: 'phone', label: '手机号' },
      { key: 'level', label: '等级', status: true },
      { key: 'points', label: '积分', format: (v) => v.toLocaleString() },
      { key: 'orders', label: '订单数' },
      { key: 'totalSpend', label: '累计消费', format: (v) => money(v) },
      { key: 'joined', label: '加入时间' }
    ],
    fields: [
      { key: 'name', label: '姓名', type: 'text' },
      { key: 'phone', label: '手机号', type: 'text' },
      { key: 'level', label: '等级', type: 'select', options: ['普通', '银卡', '金卡', '钻石'] },
      { key: 'points', label: '积分', type: 'number' },
      { key: 'totalSpend', label: '累计消费', type: 'number' }
    ]
  },
  coupons: {
    title: '优惠券管理',
    desc: '配置优惠券发放与有效期',
    addLabel: '+ 新增优惠券',
    searchKeys: ['id', 'name', 'type'],
    columns: [
      { key: 'id', label: '编号', mono: true },
      { key: 'name', label: '名称', bold: true },
      { key: 'type', label: '类型' },
      { key: 'value', label: '面值', format: (v, row) => (row.type === '折扣' ? v + '%' : row.type === '权益' ? '—' : money(v)) },
      { key: 'threshold', label: '门槛', format: (v) => (v ? money(v) : '无') },
      { key: 'used', label: '已领/总量', format: (v, row) => v + ' / ' + row.total },
      { key: 'validUntil', label: '有效期至' },
      { key: 'status', label: '状态', status: true }
    ],
    fields: [
      { key: 'name', label: '名称', type: 'text' },
      { key: 'type', label: '类型', type: 'select', options: ['满减', '折扣', '权益'] },
      { key: 'value', label: '面值', type: 'number' },
      { key: 'threshold', label: '使用门槛', type: 'number' },
      { key: 'total', label: '发放总量', type: 'number' },
      { key: 'validUntil', label: '有效期至', type: 'date' },
      { key: 'status', label: '状态', type: 'select', options: ['进行中', '已结束'] }
    ]
  },
  products: {
    title: '积分商品',
    desc: '管理积分商城的礼品与库存',
    addLabel: '+ 新增商品',
    searchKeys: ['id', 'name'],
    columns: [
      { key: 'id', label: '编号', mono: true },
      { key: 'name', label: '商品名称', bold: true },
      { key: 'points', label: '所需积分', format: (v) => v.toLocaleString() },
      { key: 'stock', label: '库存' },
      { key: 'sold', label: '已兑' },
      { key: 'status', label: '状态', status: true }
    ],
    fields: [
      { key: 'name', label: '商品名称', type: 'text' },
      { key: 'points', label: '所需积分', type: 'number' },
      { key: 'stock', label: '库存', type: 'number' },
      { key: 'status', label: '状态', type: 'select', options: ['上架', '下架'] },
      { key: 'img', label: '图片文件', type: 'text' }
    ]
  }
}

const cfg = computed(() => configs[resource.value] || configs.rooms)

const rows = computed(() => {
  const arr = state[resource.value] || []
  const k = keyword.value.trim()
  if (!k) return arr
  const keys = cfg.value.searchKeys || []
  return arr.filter((r) => keys.some((key) => String(r[key] || '').includes(k)))
})

/* ---------- 操作 ---------- */
const statusClass = (s) => {
  if (['在售', '上架', '进行中', '已完成', '钻石', '金卡'].includes(s)) return 'badge-green'
  if (['停售', '下架', '已结束', '已取消'].includes(s)) return 'badge-red'
  if (['待入住', '银卡'].includes(s)) return 'badge-orange'
  if (['已入住', '普通'].includes(s)) return 'badge-blue'
  return ''
}

function openAdd() {
  editingId.value = null
  const base = {}
  cfg.value.fields.forEach((f) => {
    base[f.key] = f.type === 'number' ? 0 : f.type === 'select' ? f.options[0] : ''
  })
  if (resource.value === 'rooms') base.img = 'hotel1.jpg'
  if (resource.value === 'products') base.img = 'hotel1.jpg'
  form.value = base
  showForm.value = true
}

function openEdit(row) {
  editingId.value = row.id
  form.value = JSON.parse(JSON.stringify(row))
  showForm.value = true
}

async function save() {
  try {
    const payload = { ...form.value }
    const editing = editingId.value

    if (resource.value === 'rooms') {
      if (!payload.name) throw new Error('请填写房型名称')
      if (editing) await updateRoom(editing, payload)
      else await addRoom(payload)
    } else if (resource.value === 'members') {
      if (!payload.name) throw new Error('请填写姓名')
      await updateMember(editing, payload)
    } else if (resource.value === 'products') {
      if (!payload.name) throw new Error('请填写商品名称')
      if (editing) await updateProduct(editing, payload)
      else await addProduct(payload)
    } else if (resource.value === 'coupons') {
      if (!payload.name) throw new Error('请填写优惠券名称')
      if (editing) await updateCoupon(editing, payload)
      else await addCoupon(payload)
    }

    showForm.value = false
    toast(editing ? '保存成功' : '新增成功')
  } catch (e) {
    toastError(e)
  }
}

async function remove(row) {
  if (!confirm(`确定删除「${row.name}」吗？`)) return
  try {
    await deleteRoom(row.id)
    toast('已删除')
  } catch (e) {
    toastError(e)
  }
}

async function doCheckIn(o) {
  try {
    await checkInOrder(o.id)
    toast('已办理入住')
  } catch (e) {
    toastError(e)
  }
}

async function doCheckOut(o) {
  try {
    await checkOutOrder(o.id)
    toast('已办理退房')
  } catch (e) {
    toastError(e)
  }
}

async function doCancel(o) {
  try {
    await cancelOrder(o.id)
    toast('订单已取消')
  } catch (e) {
    toastError(e)
  }
}

async function toggleStatus(row) {
  try {
    if (resource.value === 'rooms') {
      await updateRoom(row.id, { status: row.status === '在售' ? '停售' : '在售' })
    } else if (resource.value === 'products') {
      await updateProduct(row.id, { status: row.status === '上架' ? '下架' : '上架' })
    } else if (resource.value === 'coupons') {
      await updateCoupon(row.id, { status: row.status === '进行中' ? '已结束' : '进行中' })
    }
    toast('状态已更新')
  } catch (e) {
    toastError(e)
  }
}

watch(resource, () => {
  keyword.value = ''
  showForm.value = false
})

onMounted(() => {
  if (!resource.value) {
    // nothing
  }
})
</script>

<template>
  <div>
    <div class="between page-bar">
      <div>
        <h2 class="page-title">{{ cfg.title }}</h2>
        <p class="small muted">{{ cfg.desc }} · 共 {{ rows.length }} 条记录</p>
      </div>
      <div class="row">
        <input v-model="keyword" class="input search" placeholder="搜索…" />
        <button v-if="cfg.addLabel" class="btn btn-sm" @click="openAdd">{{ cfg.addLabel }}</button>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th v-for="c in cfg.columns" :key="c.key">{{ c.label }}</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id">
            <td v-for="c in cfg.columns" :key="c.key" :class="{ mono: c.mono, bold: c.bold }">
              <span v-if="c.status" class="badge" :class="statusClass(row[c.key])">{{ row[c.key] }}</span>
              <span v-else-if="c.format">{{ c.format(row[c.key], row) }}</span>
              <span v-else>{{ row[c.key] }}</span>
            </td>
            <td>
              <div class="row actions">
                <template v-if="resource === 'rooms'">
                  <button class="btn btn-ghost btn-sm" @click="openEdit(row)">编辑</button>
                  <button class="btn btn-ghost btn-sm" @click="toggleStatus(row)">
                    {{ row.status === '在售' ? '停售' : '上架' }}
                  </button>
                  <button class="btn btn-danger btn-sm" @click="remove(row)">删除</button>
                </template>
                <template v-else-if="resource === 'orders'">
                  <button v-if="row.status === '待入住'" class="btn btn-sm" @click="doCheckIn(row)">办理入住</button>
                  <button v-if="row.status === '已入住'" class="btn btn-sm" @click="doCheckOut(row)">办理退房</button>
                  <button v-if="row.status === '待入住'" class="btn btn-danger btn-sm" @click="doCancel(row)">取消</button>
                  <span v-if="['已完成', '已取消'].includes(row.status)" class="small muted">—</span>
                </template>
                <template v-else-if="resource === 'members'">
                  <button class="btn btn-ghost btn-sm" @click="openEdit(row)">编辑</button>
                </template>
                <template v-else>
                  <button class="btn btn-ghost btn-sm" @click="openEdit(row)">编辑</button>
                  <button class="btn btn-ghost btn-sm" @click="toggleStatus(row)">
                    {{ row.status === '上架' || row.status === '进行中' ? '下架' : '上架' }}
                  </button>
                </template>
              </div>
            </td>
          </tr>
          <tr v-if="!rows.length">
            <td :colspan="cfg.columns.length + 1" class="empty-cell">没有匹配的记录</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 表单弹窗 -->
    <div v-if="showForm" class="modal-mask" @click.self="showForm = false">
      <div class="modal">
        <div class="modal-head">
          <h3>{{ editingId ? '编辑' : '新增' }} · {{ cfg.title }}</h3>
          <button class="close" @click="showForm = false">×</button>
        </div>
        <div class="modal-body">
          <div class="form-grid">
            <div v-for="f in cfg.fields" :key="f.key" class="field" :class="{ full: f.full }">
              <label>{{ f.label }}</label>
              <select v-if="f.type === 'select'" v-model="form[f.key]" class="select">
                <option v-for="o in f.options" :key="o" :value="o">{{ o }}</option>
              </select>
              <textarea v-else-if="f.type === 'textarea'" v-model="form[f.key]" class="textarea"></textarea>
              <input
                v-else
                v-model="form[f.key]"
                :type="f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'"
                class="input"
              />
            </div>
          </div>
          <div v-if="resource === 'rooms' && form.img" class="preview">
            <img :src="img(form.img)" alt="预览" />
            <span class="small muted">图片预览</span>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="showForm = false">取消</button>
          <button class="btn" @click="save">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page-bar {
  margin-bottom: 18px;
  flex-wrap: wrap;
  gap: 14px;
}

.page-title {
  font-family: var(--serif);
  font-size: 20px;
  font-weight: 600;
  margin-bottom: 2px;
}

.search {
  width: 220px;
  padding: 9px 14px;
  border-radius: 999px;
}

.actions {
  gap: 6px;
  flex-wrap: nowrap;
}

.mono {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 12.5px;
  color: #6b6355;
}

.bold {
  font-weight: 600;
}

.empty-cell {
  text-align: center;
  color: var(--muted);
  padding: 40px 16px !important;
}

.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(20, 20, 22, 0.5);
  backdrop-filter: blur(3px);
  display: grid;
  place-items: center;
  z-index: 150;
  padding: 20px;
}

.modal {
  width: 100%;
  max-width: 620px;
  background: #fff;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--line);
}

.modal-head h3 {
  font-family: var(--serif);
  font-size: 18px;
  font-weight: 600;
}

.close {
  background: transparent;
  border: none;
  font-size: 24px;
  line-height: 1;
  color: var(--muted);
  cursor: pointer;
}

.modal-body {
  padding: 22px 24px;
  overflow-y: auto;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 18px;
}

.field.full {
  grid-column: 1 / -1;
}

.preview {
  display: flex;
  align-items: center;
  gap: 14px;
}

.preview img {
  width: 120px;
  height: 80px;
  object-fit: cover;
  border-radius: 9px;
  border: 1px solid var(--line);
}

.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 24px;
  border-top: 1px solid var(--line);
  background: #faf9f6;
}

@media (max-width: 640px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
  .search {
    width: 100%;
  }
  .page-bar .row {
    width: 100%;
  }
}
</style>
