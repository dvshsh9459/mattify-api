const fs = require('fs')
const path = require('path')

const dataDir = path.join(__dirname, '..', 'data')

const loadJSON = (file) => {
  const raw = fs.readFileSync(path.join(dataDir, file), 'utf8')
  return JSON.parse(raw.replace(/^\uFEFF/, ''))
}
const saveJSON = (file, data) => fs.writeFileSync(path.join(dataDir, file), JSON.stringify(data, null, 2), 'utf8')

// Load initial datasets
let banners = loadJSON('banners.json')
let products = loadJSON('products.json')
let categories = loadJSON('categories.json')
let cart = loadJSON('cart.json')
let reviews = loadJSON('reviews.json')

const imageMap = {
  ...Object.fromEntries(
    banners.map((banner) => [`banner-${banner.id}.jpg`, banner.image || '/images/banner-placeholder.svg'])
  ),
  ...Object.fromEntries(
    products.map((product) => [`product-${product.id}.jpg`, product.image || '/images/product-placeholder.svg'])
  )
}

module.exports = {
  loadJSON,
  saveJSON,
  get banners() { return banners },
  set banners(v) { banners = v },
  get products() { return products },
  set products(v) { products = v },
  get categories() { return categories },
  set categories(v) { categories = v },
  get cart() { return cart },
  set cart(v) { cart = v },
  get reviews() { return reviews },
  set reviews(v) { reviews = v },
  imageMap
}
