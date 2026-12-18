export async function request(path, body) {
  const response = await fetch('/api/' + path, body === undefined ? {} : {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw new Error(data?.error || 'Không kết nối được máy chủ')
  return data
}

export function fetchOrders(filters) {
  const params = new URLSearchParams(Object.entries(filters).filter(([,v]) => v !== ''))
  return request('orders?' + params)
}
