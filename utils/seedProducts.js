const ds = require('./dataStore')
const Product = require('../models/Product')
const { parseDiscountValue } = require('./normalizeProductFields')

const seedProductsIfEmpty = async () => {
  const count = await Product.estimatedDocumentCount()
  if (count > 0) return 0

  const docs = ds.products.map((product) => {
    const { image, ...rest } = product
    const primaryImage = typeof image === 'string' ? image.trim() : ''
    return {
      ...rest,
      discount: parseDiscountValue(rest.discount, 0),
      images: primaryImage ? [primaryImage] : []
    }
  })

  if (!docs.length) return 0
  await Product.insertMany(docs, { ordered: false })
  return docs.length
}

module.exports = {
  seedProductsIfEmpty
}
