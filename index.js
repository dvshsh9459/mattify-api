const fs = require('fs')
const path = require('path')
const express = require('express')
const cors = require('cors')
const { connectMongo } = require('./config/mongodb')
const { seedProductsIfEmpty } = require('./utils/seedProducts')
const { migrateProductImages } = require('./utils/migrateProductImages')
const { migrateProductDiscounts } = require('./utils/migrateProductDiscounts')

const loadEnvFile = () => {
  const envPath = path.join(__dirname, '.env')
  if (!fs.existsSync(envPath)) return

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  lines.forEach((line) => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) return
    const idx = trimmed.indexOf('=')
    if (idx < 1) return
    const key = trimmed.slice(0, idx).trim()
    const value = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '')
    if (!(key in process.env)) process.env[key] = value
  })
}

loadEnvFile()

const app = express()
const port = Number(process.env.PORT) || 5000

app.use(cors())
app.use(express.json())

const bannersRouter = require('./routes/banners')
const productsRouter = require('./routes/products')
const categoriesRouter = require('./routes/categories')
const searchRouter = require('./routes/search')
const cartRouter = require('./routes/cart')
const reviewsRouter = require('./routes/reviews')
const filtersRouter = require('./routes/filters')
const imagesRouter = require('./routes/images')
const authRouter = require('./routes/auth')
const uploadImagesRouter = require('./routes/uploadImages')

app.use('/api/banners', bannersRouter)
app.use('/api/products', productsRouter)
app.use('/api/categories', categoriesRouter)
app.use('/api/search', searchRouter)
app.use('/api/cart', cartRouter)
app.use('/api/reviews', reviewsRouter)
app.use('/api/filters', filtersRouter)
app.use('/api/images', imagesRouter)
app.use('/api/auth', authRouter)
app.use('/api/upload', uploadImagesRouter)

app.get('/demo/login', (req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Mattify Demo Login</title>
    <style>
      body { font-family: Arial, sans-serif; background:#f6f7fb; margin:0; }
      .wrap { max-width:420px; margin:10vh auto; background:#fff; padding:32px; border-radius:16px; box-shadow:0 10px 30px rgba(0,0,0,0.08); }
      h1 { margin:0 0 12px; font-size:22px; }
      label { display:block; font-size:14px; margin:14px 0 6px; }
      input { width:100%; padding:12px 14px; border:1px solid #d9dce3; border-radius:10px; font-size:16px; }
      button { width:100%; margin-top:16px; padding:12px 14px; border:0; border-radius:10px; background:#2874f0; color:#fff; font-size:16px; cursor:pointer; }
      .note { margin-top:10px; font-size:12px; color:#6b7280; }
      .error { margin-top:10px; color:#b91c1c; font-size:13px; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <h1>Login with Mobile</h1>
      <label for="mobile">Mobile number</label>
      <input id="mobile" placeholder="Enter any mobile number" />
      <label for="code">Code</label>
      <input id="code" placeholder="Enter any code" />
      <button id="loginBtn">Login</button>
      <div class="error" id="err"></div>
      <div class="note">Demo only: any number and any code logs in.</div>
    </div>
    <script>
      const btn = document.getElementById('loginBtn')
      const err = document.getElementById('err')
      btn.addEventListener('click', async () => {
        err.textContent = ''
        const mobile = document.getElementById('mobile').value.trim()
        const code = document.getElementById('code').value.trim()
        if (!mobile) { err.textContent = 'Please enter a mobile number.'; return }
        if (!code) { err.textContent = 'Please enter a code.'; return }
        try {
          const res = await fetch('/api/auth/demo/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mobile, code })
          })
          const data = await res.json()
          if (!res.ok) { err.textContent = data.error || 'Login failed'; return }
          const token = encodeURIComponent(data.token)
          window.location.href = '/demo/after-login?token=' + token
        } catch (e) {
          err.textContent = 'Login failed. Please try again.'
        }
      })
    </script>
  </body>
</html>`)
})

app.get('/demo/after-login', (req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Mattify Demo Account</title>
    <style>
      body { font-family: Arial, sans-serif; background:#f6f7fb; margin:0; }
      .wrap { max-width:520px; margin:10vh auto; background:#fff; padding:32px; border-radius:16px; box-shadow:0 10px 30px rgba(0,0,0,0.08); }
      h1 { margin:0 0 12px; font-size:22px; }
      .card { background:#f1f6ff; padding:16px; border-radius:12px; }
      .label { font-size:12px; color:#6b7280; }
      .value { font-size:18px; font-weight:600; margin-top:4px; }
      button { margin-top:16px; padding:10px 14px; border:1px solid #d9dce3; border-radius:10px; background:#fff; cursor:pointer; }
      .error { margin-top:10px; color:#b91c1c; font-size:13px; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <h1>Welcome back</h1>
      <div class="card">
        <div class="label">Logged in mobile</div>
        <div class="value" id="mobileValue">Loading...</div>
      </div>
      <button id="logoutBtn">Logout</button>
      <div class="error" id="err"></div>
    </div>
    <script>
      const err = document.getElementById('err')
      const params = new URLSearchParams(window.location.search)
      const token = params.get('token')
      const mobileValue = document.getElementById('mobileValue')

      const loadMe = async () => {
        if (!token) {
          mobileValue.textContent = 'No session found'
          return
        }
        try {
          const res = await fetch('/api/auth/demo/me', {
            headers: { Authorization: 'Bearer ' + token }
          })
          const data = await res.json()
          if (!res.ok) {
            mobileValue.textContent = 'Session expired'
            err.textContent = data.error || 'Session expired'
            return
          }
          mobileValue.textContent = data.user.mobile
        } catch (e) {
          mobileValue.textContent = 'Failed to load'
        }
      }

      document.getElementById('logoutBtn').addEventListener('click', async () => {
        if (!token) { window.location.href = '/demo/login'; return }
        await fetch('/api/auth/demo/logout', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token }
        })
        window.location.href = '/demo/login'
      })

      loadMe()
    </script>
  </body>
</html>`)
})

app.get('/', (req, res) => {
  res.json({ status: 'Mattify demo API running', version: '1.0' })
})

const startServer = async () => {
  try {
    await connectMongo()
    const migratedCount = await migrateProductImages()
    if (migratedCount > 0) {
      console.log(`Migrated ${migratedCount} products to images[] only`)
    }

    const migratedDiscountCount = await migrateProductDiscounts()
    if (migratedDiscountCount > 0) {
      console.log(`Migrated ${migratedDiscountCount} product discounts to numeric values`)
    }

    const seededCount = await seedProductsIfEmpty()
    if (seededCount > 0) {
      console.log(`Seeded ${seededCount} products into MongoDB`)
    }

    const maxPortAttempts = 10
    const tryListen = (nextPort, attemptsLeft) => {
      const server = app.listen(nextPort, () => {
        console.log(`Mattify demo API running on http://localhost:${nextPort}`)
      })

      server.on('error', (error) => {
        if (error.code === 'EADDRINUSE' && attemptsLeft > 0) {
          console.warn(`Port ${nextPort} is in use. Retrying on ${nextPort + 1}...`)
          return tryListen(nextPort + 1, attemptsLeft - 1)
        }

        console.error(`Failed to start server: ${error.message}`)
        process.exit(1)
      })
    }

    tryListen(port, maxPortAttempts)
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`)
    process.exit(1)
  }
}

startServer()
