const express = require('express')
const {
  cloudinary,
  configureCloudinary,
  normalizeCloudinaryImageUrl
} = require('../utils/cloudinary')
const ds = require('../utils/dataStore')

const router = express.Router()

router.post('/image', async (req, res) => {
  try {
    if (!configureCloudinary()) {
      return res.status(500).json({ message: 'Cloudinary credentials are not configured' })
    }

    const { url, folder = 'products', publicId, overwrite = true, productId } = req.body
    if (!url) return res.status(400).json({ message: 'url is required in request body' })
    const result = await cloudinary.uploader.upload(url, {
      folder,
      public_id: publicId || undefined,
      overwrite: overwrite === true || overwrite === 'true'
    })

    let updatedProduct = null
    if (productId !== undefined && productId !== null && productId !== '') {
      const numericId = Number(productId)
      if (Number.isFinite(numericId)) {
        const nextProducts = ds.products.map((product) => (
          product.id === numericId
            ? { ...product, image: normalizeCloudinaryImageUrl(result.secure_url) }
            : product
        ))
        const found = nextProducts.find((product) => product.id === numericId)
        if (found) {
          ds.products = nextProducts
          ds.saveJSON('products.json', nextProducts)
          updatedProduct = { id: found.id, image: found.image }
        }
      }
    }

    return res.json({
      message: 'Uploaded successfully',
      url: normalizeCloudinaryImageUrl(result.secure_url),
      public_id: result.public_id,
      ...(updatedProduct ? { updatedProduct } : {})
    })
  } catch (err) {
    const isTimeout = typeof err.message === 'string' && err.message.includes('timed out')
    const status = isTimeout ? 504 : 500
    return res.status(status).json({ message: 'Upload failed', error: err.message })
  }
})

module.exports = router
