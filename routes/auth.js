const express = require('express')
const crypto = require('crypto')
const router = express.Router()

const DEMO_TOKEN_TTL_MS = 1000 * 60 * 60 * 24
const demoSessions = new Map()

const extractBearer = (req) => {
  const auth = req.headers.authorization || ''
  if (!auth) return ''
  return auth.startsWith('Bearer ') ? auth.slice(7) : auth
}

const normalizeMobile = (value) => String(value ?? '').trim()

const createToken = () => `demo_${crypto.randomBytes(24).toString('hex')}`

const buildDemoUser = (mobile) => {
  const digits = String(mobile || '').replace(/\D/g, '')
  const suffix = digits.slice(-4) || '0000'
  return {
    name: 'Demo User',
    email: `demo${suffix}@mattify.local`,
    contactNo: mobile,
    mobile,
  }
}

const getSession = (token) => {
  const session = demoSessions.get(token)
  if (!session) return null
  if (Date.now() - session.createdAt > DEMO_TOKEN_TTL_MS) {
    demoSessions.delete(token)
    return null
  }
  return session
}

// Demo auth: accepts any mobile number and logs in successfully.
// POST /api/auth/demo/login { mobile, code }
router.post('/demo/login', (req, res) => {
  const mobile = normalizeMobile(req.body.mobile || req.body.phone || req.body.number)
  const code = normalizeMobile(req.body.code)
  if (!mobile) return res.status(400).json({ error: 'mobile required' })
  if (!code) return res.status(400).json({ error: 'code required' })

  const user = buildDemoUser(mobile)
  const token = createToken()
  demoSessions.set(token, { mobile, user, createdAt: Date.now() })

  return res.json({
    success: true,
    token,
    user,
  })
})

// GET /api/auth/demo/me
// Authorization: Bearer <demo token>
router.get('/demo/me', (req, res) => {
  const token = extractBearer(req)
  if (!token) return res.status(401).json({ error: 'Not authenticated' })

  const session = getSession(token)
  if (!session) return res.status(401).json({ error: 'Invalid or expired token' })

  return res.json({ user: session.user || buildDemoUser(session.mobile) })
})

// POST /api/auth/demo/logout
// Authorization: Bearer <demo token>
router.post('/demo/logout', (req, res) => {
  const token = extractBearer(req)
  if (!token) return res.status(401).json({ error: 'Not authenticated' })

  demoSessions.delete(token)
  return res.json({ success: true })
})

module.exports = router
