const express = require('express')
const router = express.Router()
const Product = require('../models/Product')

router.get('/', async (req, res) => {
  const { q } = req.query
  if (!q) return res.json([])

  try {
    const results = await Product.find({
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } }
      ]
    }).select('-_id').lean()
    return res.json(results)
  } catch (error) {
    return res.status(500).json({ error: 'Search failed', details: error.message })
  }
})

module.exports = router
