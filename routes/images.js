const express = require('express')
const router = express.Router()
const ds = require('../utils/dataStore')
const {
  cloudinary,
  configureCloudinary,
  isCloudinaryUrl
} = require('../utils/cloudinary')
const Product = require('../models/Product')

const ensureCloudinary = (res) => {
  const configured = configureCloudinary()
  if (configured) return true
  res.status(500).json({
    error: 'Cloudinary is not configured',
    message: 'Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET in server/.env'
  })
  return false
}

const parseTags = (tags) => {
  if (!tags) return undefined
  if (Array.isArray(tags)) return tags
  return String(tags)
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
}

const toBoolean = (value) => value === true || value === 'true' || value === 1 || value === '1'

const uploadRemoteImage = (url, options) => cloudinary.uploader.upload(url, options)

const extractNumericId = (name) => {
  const match = name.match(/(\d+)$/)
  return match ? Number(match[1]) : null
}

const toImageUrlMap = (resources) => {
  const map = {}
  resources.forEach((resource) => {
    const lastSegment = resource.public_id.split('/').pop()
    const id = extractNumericId(lastSegment)
    if (id) map[id] = resource.secure_url
  })
  return map
}

router.get('/', async (req, res) => {
  if (!ensureCloudinary(res)) return

  try {
    const { prefix = '', max_results = 100 } = req.query
    const result = await cloudinary.api.resources({
      type: 'upload',
      resource_type: 'image',
      prefix,
      max_results: Math.min(Number(max_results) || 100, 500)
    })

    return res.json({
      count: result.resources.length,
      resources: result.resources.map((resource) => ({
        public_id: resource.public_id,
        format: resource.format,
        width: resource.width,
        height: resource.height,
        bytes: resource.bytes,
        created_at: resource.created_at,
        secure_url: resource.secure_url
      }))
    })
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch images from Cloudinary', details: error.message })
  }
})

router.get('/home-images', async (req, res) => {
  if (!ensureCloudinary(res)) return

  try {
    const [bannerResult, productResult] = await Promise.all([
      cloudinary.api.resources({
        type: 'upload',
        resource_type: 'image',
        prefix: 'mattify/banners/',
        max_results: 200
      }),
      cloudinary.api.resources({
        type: 'upload',
        resource_type: 'image',
        prefix: 'mattify/products/',
        max_results: 200
      })
    ])

    return res.json({
      banners: toImageUrlMap(bannerResult.resources),
      products: toImageUrlMap(productResult.resources)
    })
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch home images', details: error.message })
  }
})

router.post('/upload-remote', async (req, res) => {
  if (!ensureCloudinary(res)) return

  try {
    const { url, folder = 'mattify/uploads', publicId, tags, overwrite = false } = req.body
    if (!url) return res.status(400).json({ error: 'url is required' })

    const result = await uploadRemoteImage(url, {
      folder,
      public_id: publicId || undefined,
      tags: parseTags(tags),
      overwrite: toBoolean(overwrite)
    })

    return res.status(201).json({
      message: 'Remote image uploaded successfully',
      image: {
        public_id: result.public_id,
        secure_url: result.secure_url,
        width: result.width,
        height: result.height
      }
    })
  } catch (error) {
    return res.status(500).json({ error: 'Failed to upload remote image', details: error.message })
  }
})

router.post('/seed-demo', async (req, res) => {
  if (!ensureCloudinary(res)) return

  try {
    const { overwrite = false } = req.body
    let bannerUploads = 0
    let productUploads = 0

    const nextBanners = await Promise.all(ds.banners.map(async (banner) => {
      if (isCloudinaryUrl(banner.image) && !overwrite) return banner
      const result = await uploadRemoteImage(banner.image, {
        folder: 'mattify/banners',
        public_id: `banner-${banner.id}`,
        overwrite: toBoolean(overwrite)
      })
      bannerUploads += 1
      return { ...banner, image: result.secure_url }
    }))

    const mongoProducts = await Product.find().lean()
    const nextProducts = await Promise.all(mongoProducts.map(async (product) => {
      if (isCloudinaryUrl(product.image) && !overwrite) return product
      const result = await uploadRemoteImage(product.image, {
        folder: 'mattify/products',
        public_id: `product-${product.id}`,
        overwrite: toBoolean(overwrite)
      })
      productUploads += 1
      return {
        ...product,
        image: result.secure_url,
        images: Array.isArray(product.images) && product.images.length
          ? [result.secure_url, ...product.images.filter((url) => url !== result.secure_url)]
          : [result.secure_url]
      }
    }))

    ds.banners = nextBanners
    ds.saveJSON('banners.json', nextBanners)
    await Promise.all(nextProducts.map((product) => (
      Product.updateOne(
        { id: product.id },
        { $set: { image: product.image, images: product.images } }
      )
    )))

    return res.json({
      message: 'Demo images synced to Cloudinary',
      uploaded: {
        banners: bannerUploads,
        products: productUploads
      }
    })
  } catch (error) {
    return res.status(500).json({ error: 'Failed to sync demo images', details: error.message })
  }
})

router.get('/:filename', (req, res) => {
  const filename = req.params.filename
  const imageUrl = ds.imageMap[filename]
  if (!imageUrl) return res.status(404).json({ error: 'Image not found' })
  return res.redirect(imageUrl)
})

module.exports = router
