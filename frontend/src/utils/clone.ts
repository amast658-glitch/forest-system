/**
 * 安全深拷贝纯 JSON 数据（兼容 Vue 3 Reactive Proxy，避免 structuredClone 抛出 DataCloneError）
 */
export function cloneData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}
