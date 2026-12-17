export const draftKey = (userId, orderId) => `sabzi.order:${userId}:${orderId || 'new'}`

export function readDraft(key) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key))
    if (!saved || !Array.isArray(saved.items) || typeof saved.note !== 'string') return null
    if (!saved.items.every(item => item && typeof item.vegetable_id === 'string' && typeof item.unit === 'string' && ['string', 'number'].includes(typeof item.quantity))) return null
    return saved
  } catch { return null }
}

export function orderDraft(items, note = '') {
  return { note: note || '', items: items.map(item => ({
    vegetable_id: item.vegetable_id,
    name_en: item.name_en || '', name_ur: item.name_ur || '',
    quantity: String(item.quantity), unit: item.unit,
  })) }
}
