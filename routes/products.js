const express = require('express')
const router = express.Router()
const ds = require('../utils/dataStore')
const { normalizeCloudinaryImageUrl } = require('../utils/cloudinary')
const Product = require('../models/Product')
const { parseDiscountValue } = require('../utils/normalizeProductFields')

const normalizeProduct = (product) => {
  const rawImages = Array.isArray(product.images) ? product.images : []
  const fallbackImage = typeof product.image === 'string' ? product.image : ''
  const images = (rawImages.length ? rawImages : [fallbackImage])
    .filter(Boolean)
    .map(normalizeCloudinaryImageUrl)

  return {
    ...product,
    discount: parseDiscountValue(product.discount, 0),
    image: images[0] || '',
    images
  }
}

router.get('/', async (req, res) => {
  try {
    const { category, search, sort } = req.query
    const query = {}

    if (category && category !== 'All') query.category = category
    if (search) query.name = { $regex: search, $options: 'i' }

    const sortQuery = {}
    if (sort === 'price-asc') sortQuery.price = 1
    if (sort === 'price-desc') sortQuery.price = -1
    if (sort === 'rating') sortQuery.rating = -1

    const products = await Product.find(query).sort(sortQuery).select('-_id').lean()
    return res.json(products.map(normalizeProduct))
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch products', details: error.message })
  }
})

router.get('/:id', async (req, res) => {
  try {
    const productId = Number(req.params.id)
    if (!Number.isFinite(productId)) {
      return res.status(400).json({ error: 'Invalid product id' })
    }

    const product = await Product.findOne({ id: productId }).select('-_id').lean()
    if (!product) return res.status(404).json({ error: 'Product not found' })

    const productReviews = ds.reviews.filter((r) => r.productId === product.id)
    return res.json({ ...normalizeProduct(product), reviews: productReviews })
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch product', details: error.message })
  }
})

module.exports = router
