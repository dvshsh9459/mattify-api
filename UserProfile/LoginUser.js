const express = require('express')
const router = express.Router()
const { connectPostgresDb } = require('../config/postgresdb')

const normalizeContactNo = (input) => {
  if (!input) return null
  let s = String(input).trim()
  s = s.replace(/[^\+\d]/g, '')
  if (s.startsWith('+')) {
    s = '+' + s.slice(1).replace(/\+/g, '')
  } else {
    s = s.replace(/\+/g, '')
  }
  return /^\+?\d{7,15}$/.test(s) ? s : null
}

// Create or find user in database
const createOrFindByContact = async (mobileNo) => {
  const pool = await connectPostgresDb()
  const client = await pool.connect()
  try {
    // Try to find existing user
    const selectQuery = 'SELECT * FROM "user" WHERE contact_no = $1 LIMIT 1'
    const result = await client.query(selectQuery, [mobileNo])
    
    if (result.rows && result.rows.length > 0) {
      return result.rows[0]
    }

    // If not found, create new user with default name and email
    const defaultName = 'USer'
    const defaultEmail = `user_${mobileNo.replace(/\D/g, '')}@mattify.local`
    const insertQuery = 'INSERT INTO "user" (contact_no, name, email, created_at, updated_at) VALUES ($1, $2, $3, NOW(), NOW()) RETURNING *'
    const insertResult = await client.query(insertQuery, [mobileNo, defaultName, defaultEmail])
    return insertResult.rows[0]
  } finally {
    client.release()
  }
}

// POST /api/userLogin/contact - Login with mobile and code (any code works)
router.post('/contact', async (req, res) => {
  try {
    const { mobileNo, code } = req.body

    // Validate mobile number
    const normalizedMobile = normalizeContactNo(mobileNo)
    if (!normalizedMobile) {
      return res.status(400).json({ error: 'Invalid mobile number' })
    }

    // Validate code is provided
    if (!code || String(code).trim() === '') {
      return res.status(400).json({ error: 'Code is required' })
    }

    // Create or find user
    const user = await createOrFindByContact(normalizedMobile)

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        mobileNo: normalizedMobile,

      }
    })
  } catch (error) {
    console.error('Login error:', error && error.message ? error.message : error)
    return res.status(500).json({ error: 'Login failed' })
  }
})

module.exports = router