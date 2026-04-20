const toNumberOrDefault = (value, fallback = 0) => {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

const parseDiscountValue = (value, fallback = 0) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback
  if (typeof value !== 'string') return fallback

  const match = value.match(/-?\d+(\.\d+)?/)
  if (!match) return fallback

  const parsed = Number(match[0])
  return Number.isFinite(parsed) ? parsed : fallback
}

module.exports = {
  toNumberOrDefault,
  parseDiscountValue
}
