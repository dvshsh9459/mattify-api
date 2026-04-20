const express = require('express')
const router = express.Router()
const { connectPostgresDb } = require('../config/postgresdb')

router.post("/", async (req, res) => {

  const {
    contact_no,
    name,
    email,
    city,
    state,
    pincode,
    address
  } = req.body

  try {

    const db = await connectPostgresDb()

    // Step 1: create address table if not exists
    await db.query(`
      CREATE TABLE IF NOT EXISTS address (
        id SERIAL PRIMARY KEY,
        user_id INT REFERENCES "user"(id) ON DELETE CASCADE,
        city VARCHAR(100),
        state VARCHAR(100),
        pincode VARCHAR(10),
        address TEXT
      );
    `)

    // Ensure a unique index exists on user_id so ON CONFLICT(user_id) works
    await db.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS address_user_id_uindex ON address(user_id);
    `)

    // Step 2: update user table
    const userResult = await db.query(
      `
      UPDATE "user"
      SET
        name = COALESCE($1, name),
        email = COALESCE($2, email)
      WHERE contact_no = $3
      RETURNING id
      `,
      [name, email, contact_no]
    )

    if (userResult.rows.length === 0) {
      return res.status(404).json({ message: "User not found" })
    }

    const userId = userResult.rows[0].id


    // Step 3: UPSERT address (insert OR update same row)
    await db.query(
      `
      INSERT INTO address (user_id, city, state, pincode, address)
      VALUES ($1, $2, $3, $4, $5)

      ON CONFLICT (user_id)
      DO UPDATE SET
        city = COALESCE(EXCLUDED.city, address.city),
        state = COALESCE(EXCLUDED.state, address.state),
        pincode = COALESCE(EXCLUDED.pincode, address.pincode),
        address = COALESCE(EXCLUDED.address, address.address)
      `,
      [userId, city, state, pincode, address]
    )

    // Step 4: Fetch and return the updated profile
    const updatedUserResult = await db.query(
      `SELECT id, name, email, contact_no FROM "user" WHERE id = $1 LIMIT 1`,
      [userId]
    )
    const updatedUser = updatedUserResult.rows[0]

    const updatedAddrResult = await db.query(
      `SELECT city, state, pincode, address FROM address WHERE user_id = $1 LIMIT 1`,
      [userId]
    )
    const updatedAddr = updatedAddrResult.rows && updatedAddrResult.rows.length > 0 ? updatedAddrResult.rows[0] : {
      city: null,
      state: null,
      pincode: null,
      address: null
    }

    res.json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: updatedUser.id,
        contact_no: updatedUser.contact_no,
        name: updatedUser.name || '',
        email: updatedUser.email || '',
        city: updatedAddr.city || '',
        state: updatedAddr.state || '',
        pincode: updatedAddr.pincode || '',
        address: updatedAddr.address || ''
      }
    })

  }
  catch (err) {

    console.error(err)

    res.status(500).json({
      success: false,
      error: "Database update failed"
    })

  }

})

module.exports = router

// GET profile by contact_no - returns user and a single address row (empty fields if none)
router.get('/profile/:contact_no', async (req, res) => {
  const contact_no = req.params.contact_no
  try {
    const db = await connectPostgresDb()

    const userResult = await db.query(
      `SELECT id, name, email, contact_no FROM "user" WHERE contact_no = $1 LIMIT 1`,
      [contact_no]
    )

    if (!userResult.rows || userResult.rows.length === 0) {
      return res.status(200).json({ user: null })
    }

    const user = userResult.rows[0]

    const addrResult = await db.query(
      `SELECT city, state, pincode, address FROM address WHERE user_id = $1 LIMIT 1`,
      [user.id]
    )

    const addr = addrResult.rows && addrResult.rows.length > 0 ? addrResult.rows[0] : {
      city: null,
      state: null,
      pincode: null,
      address: null
    }

    // Return empty strings for name/email if null so frontend shows blank fields
    return res.json({
      user: {
        id: user.id,
        contact_no: user.contact_no,
        name: user.name || '',
        email: user.email || '',
        city: addr.city || '',
        state: addr.state || '',
        pincode: addr.pincode || '',
        address: addr.address || ''
      }
    })
  } catch (err) {
    console.error('Profile fetch error:', err)
    return res.status(500).json({ error: 'Failed to fetch profile' })
  }
})