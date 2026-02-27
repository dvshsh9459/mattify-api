const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

const hasCloudinaryEnv = () => Boolean(
  process.env.CLOUDINARY_CLOUD_NAME
  && process.env.CLOUDINARY_API_KEY
  && process.env.CLOUDINARY_API_SECRET
)

const configureCloudinary = () => hasCloudinaryEnv()

const sha1 = (value) => crypto.createHash('sha1').update(value).digest('hex')

const buildSignature = (params) => {
  const serialized = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&')
  return sha1(`${serialized}${process.env.CLOUDINARY_API_SECRET}`)
}

const readLocalImageAsDataUri = (fileValue) => {
  if (typeof fileValue !== 'string' || !fileValue.startsWith('/images/')) return null
  const relPath = fileValue.replace(/^\/+/, '')
  const absPath = path.join(__dirname, '..', '..', 'public', relPath)
  if (!fs.existsSync(absPath)) return null

  const ext = path.extname(absPath).toLowerCase()
  const mimeMap = {
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif'
  }
  const mime = mimeMap[ext] || 'application/octet-stream'
  const buffer = fs.readFileSync(absPath)
  return `data:${mime};base64,${buffer.toString('base64')}`
}

const uploadRemote = async (fileValue, options = {}) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const timestamp = Math.floor(Date.now() / 1000)
  const localDataUri = readLocalImageAsDataUri(fileValue)
  const file = localDataUri || fileValue
  const isSvg = typeof fileValue === 'string' && /\.svg($|\?)/i.test(fileValue)
  const resourceType = isSvg ? 'raw' : 'image'

  const signedParams = {
    folder: options.folder,
    overwrite: options.overwrite === true || options.overwrite === 'true' ? 'true' : undefined,
    public_id: options.public_id,
    tags: Array.isArray(options.tags) ? options.tags.join(',') : options.tags,
    timestamp
  }

  const payload = new URLSearchParams({
    file,
    api_key: apiKey,
    timestamp: String(timestamp),
    signature: buildSignature(signedParams)
  })

  Object.entries(signedParams).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') payload.append(key, String(value))
  })

  const timeoutMs = Number(process.env.CLOUDINARY_UPLOAD_TIMEOUT_MS || 20000)
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  let response
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`, {
      method: 'POST',
      body: payload,
      signal: controller.signal
    })
  } catch (error) {
    if (error && error.name === 'AbortError') {
      throw new Error(`Cloudinary upload timed out after ${timeoutMs}ms`)
    }
    throw error
  } finally {
    clearTimeout(timeoutId)
  }

  const result = await response.json()
  if (!response.ok) {
    const message = result && result.error && result.error.message
      ? `${result.error.message} (status ${response.status})`
      : `Cloudinary upload failed (status ${response.status})`
    throw new Error(message)
  }

  return result
}

const listResources = async (options = {}) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  const query = new URLSearchParams()

  Object.entries(options).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.append(key, String(value))
  })

  const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/resources/image/upload?${query.toString()}`,
    { headers: { Authorization: `Basic ${auth}` } }
  )

  const result = await response.json()
  if (!response.ok) {
    const message = result && result.error && result.error.message ? result.error.message : 'Cloudinary resources fetch failed'
    throw new Error(message)
  }
  return result
}

const cloudinary = {
  uploader: {
    upload: uploadRemote
  },
  api: {
    resources: listResources
  }
}

const isCloudinaryUrl = (value) => {
  if (!value || typeof value !== 'string') return false
  return /res\.cloudinary\.com/i.test(value)
}

const normalizeCloudinaryImageUrl = (value) => {
  if (typeof value !== 'string') return value
  if (!isCloudinaryUrl(value)) return value
  return value.replace('/raw/upload/', '/image/upload/')
}

module.exports = {
  cloudinary,
  configureCloudinary,
  isCloudinaryUrl,
  normalizeCloudinaryImageUrl
}
