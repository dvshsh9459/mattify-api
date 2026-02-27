const express = require('express')
const router = express.Router()
const ds = require('../utils/dataStore')
const { normalizeCloudinaryImageUrl } = require('../utils/cloudinary')

router.get('/', (req, res) => {
  const banners = ds.banners.map((banner) => ({
    ...banner,
    image: normalizeCloudinaryImageUrl(banner.image)
  }))
  return res.json(banners)
})

module.exports = router
