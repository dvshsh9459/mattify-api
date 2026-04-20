const Product = require('../models/Product')

const migrateProductImages = async () => {
  const products = await Product.find({
    $or: [
      { image: { $exists: true } },
      { images: { $exists: false } }
    ]
  }).select('id image images').lean()

  if (!products.length) return 0

  let migratedCount = 0

  for (const product of products) {
    const legacyImage = typeof product.image === 'string' ? product.image.trim() : ''
    const nextImages = Array.isArray(product.images)
      ? product.images.map((value) => String(value || '').trim()).filter(Boolean)
      : []

    if (legacyImage && !nextImages.includes(legacyImage)) {
      nextImages.unshift(legacyImage)
    }

    const uniqueImages = [...new Set(nextImages)]

    await Product.collection.updateOne(
      { id: product.id },
      {
        $set: { images: uniqueImages },
        $unset: { image: '' }
      }
    )

    migratedCount += 1
  }

  return migratedCount
}

module.exports = {
  migrateProductImages
}
