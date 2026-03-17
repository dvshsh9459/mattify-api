const express = require('express')
const upload = require('../config/multer')
const {
  cloudinary,
  configureCloudinary,
  isCloudinaryUrl,
  normalizeCloudinaryImageUrl
} = require('../utils/cloudinary')
const Product = require('../models/Product')

const router = express.Router()

const toBoolean = (value) => value === true || value === 'true' || value === 1 || value === '1'

const parseUrls = (value) => {
  if (Array.isArray(value)) return value
  if (typeof value !== 'string') return []

  const trimmed = value.trim()
  if (!trimmed) return []

  try {
    const parsed = JSON.parse(trimmed)
    return Array.isArray(parsed) ? parsed : [parsed]
  } catch (_) {
    return trimmed.split(',').map((item) => item.trim()).filter(Boolean)
  }
}

const fileToDataUri = (file) => {
  if (!file || !file.buffer) return ''
  const mimeType = file.mimetype || 'application/octet-stream'
  return `data:${mimeType};base64,${file.buffer.toString('base64')}`
}

const uploadSources = async ({ sources, folder, productId, overwrite }) => {
  const uploadedUrls = []

  for (let index = 0; index < sources.length; index += 1) {
    const source = sources[index]

    if (typeof source !== 'string' || !source.trim()) continue

    const trimmedSource = source.trim()
    if (isCloudinaryUrl(trimmedSource) && !toBoolean(overwrite)) {
      uploadedUrls.push(normalizeCloudinaryImageUrl(trimmedSource))
      continue
    }

    const result = await cloudinary.uploader.upload(trimmedSource, {
      folder,
      public_id: `product-${productId}-${Date.now()}-${index + 1}`,
      overwrite: toBoolean(overwrite)
    })

    uploadedUrls.push(normalizeCloudinaryImageUrl(result.secure_url))
  }

  return [...new Set(uploadedUrls)]
}

router.post('/images', upload.array('images', 20), async (req, res) => {
  try {
    if (!configureCloudinary()) {
      return res.status(500).json({ message: 'Cloudinary credentials are not configured' })
    }

    const productId = Number(req.body.productId)
    if (!Number.isFinite(productId)) {
      return res.status(400).json({ message: 'productId is required and must be a valid number' })
    }

    const files = Array.isArray(req.files) ? req.files : []
    const bodyUrls = parseUrls(req.body.urls)
    const sources = [
      ...files.map(fileToDataUri).filter(Boolean),
      ...bodyUrls.map((url) => String(url || '').trim()).filter(Boolean)
    ]

    if (sources.length === 0) {
      return res.status(400).json({ message: 'Provide images files or urls for upload' })
    }

    const product = await Product.findOne({ id: productId })
    if (!product) {
      return res.status(404).json({ message: 'Product not found' })
    }

    const folder = String(req.body.folder || 'mattify/products').trim() || 'mattify/products'
    const overwrite = req.body.overwrite
    const uploadedUrls = await uploadSources({
      sources,
      folder,
      productId,
      overwrite
    })

    const mergedImages = [...new Set([
      ...(Array.isArray(product.images) ? product.images : []),
      ...uploadedUrls
    ])].map(normalizeCloudinaryImageUrl)

    await Product.collection.updateOne(
      { id: productId },
      {
        $set: { images: mergedImages },
        $unset: { image: '' }
      }
    )

    return res.status(201).json({
      message: 'Images uploaded successfully',
      productId,
      images: mergedImages
    })
  } catch (error) {
    const isTimeout = typeof error.message === 'string' && error.message.includes('timed out')
    const status = isTimeout ? 504 : 500
    return res.status(status).json({ message: 'Image upload failed', error: error.message })
  }
})

module.exports = router
