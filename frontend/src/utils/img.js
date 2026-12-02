// 统一处理图片路径，兼容 GitHub Pages 子路径部署
export function img(name) {
  const base = import.meta.env.BASE_URL || './'
  return base.replace(/\/$/, '') + '/img/' + name
}
