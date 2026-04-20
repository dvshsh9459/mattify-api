const Product = require('../models/Product')
const { parseDiscountValue } = require('./normalizeProductFields')

const migrateProductDiscounts = async () => {
  const products = await Product.find({
    $or: [
      { discount: { $type: 'string' } },
      { discount: { $exists: false } }
    ]
  }).select('id discount').lean()

  if (!products.length) return 0

  let migratedCount = 0

  for (const product of products) {
    await Product.collection.updateOne(
      { id: product.id },
      {
        $set: { discount: parseDiscountValue(product.discount, 0) }
      }
    )

    migratedCount += 1
  }

  return migratedCount
}

module.exports = {
  migrateProductDiscounts
}
