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
const loginUserRouter = require('./UserProfile/LoginUser')
const setUsercreadentials= require('./UserProfile/userCredentials')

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
app.use('/api/userLogin', loginUserRouter)
app.use('/api/userCredentials',setUsercreadentials)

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
      <button id="saveContactBtn" style="background:#10b981;margin-top:8px">Save Contact</button>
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

      document.getElementById('saveContactBtn').addEventListener('click', async () => {
        err.textContent = ''
        const mobile = document.getElementById('mobile').value.trim()
        if (!mobile) { err.textContent = 'Please enter a mobile number.'; return }
        try {
          const res = await fetch('/api/userLogin/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contactNo: mobile })
          })
          const data = await res.json()
          if (!res.ok) {
            err.textContent = data.error || 'Failed to save contact'
            return
          }
          err.style.color = '#047857'
          err.textContent = 'Contact saved: ' + (data.contactNo || mobile)
          setTimeout(() => { err.textContent = ''; err.style.color = ''; }, 3000)
        } catch (e) {
          err.textContent = 'Failed to save contact. Please try again.'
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
      body { font-family: Arial, sans-serif; background:#f6f7fb; margin:0; padding:16px; }
      .wrap { max-width:600px; margin:5vh auto; background:#fff; padding:32px; border-radius:16px; box-shadow:0 10px 30px rgba(0,0,0,0.08); }
      h1 { margin:0 0 16px; font-size:24px; }
      .form-group { margin-bottom:16px; }
      label { display:block; font-size:13px; font-weight:600; color:#374151; margin-bottom:6px; }
      input, textarea { width:100%; padding:10px 12px; border:1px solid #d9dce3; border-radius:8px; font-size:14px; box-sizing:border-box; }
      textarea { resize:vertical; min-height:80px; }
      input:focus, textarea:focus { outline:none; border-color:#2874f0; box-shadow:0 0 0 3px rgba(40,116,240,0.1); }
      .btn-group { display:flex; gap:8px; margin-top:20px; }
      button { flex:1; padding:10px 14px; border:1px solid #d9dce3; border-radius:8px; background:#fff; font-size:14px; cursor:pointer; transition:all 0.2s; }
      button:hover { background:#f9fafb; border-color:#9ca3af; }
      .btn-primary { background:#2874f0; color:#fff; border-color:#2874f0; }
      .btn-primary:hover { background:#1e5bc8; border-color:#1e5bc8; }
      .btn-success { background:#10b981; color:#fff; border-color:#10b981; }
      .btn-success:hover { background:#059669; border-color:#059669; }
      .btn-danger { background:#ef4444; color:#fff; border-color:#ef4444; }
      .btn-danger:hover { background:#dc2626; border-color:#dc2626; }
      .alert { margin:16px 0; padding:12px 14px; border-radius:8px; font-size:13px; }
      .alert-error { background:#fee; color:#b91c1c; border:1px solid #fca5a5; }
      .alert-success { background:#efe; color:#047857; border:1px solid #a7f3d0; }
      .alert-info { background:#eef; color:#0369a1; border:1px solid #a5d8ff; }
      .profile-summary { background:#f9fafb; padding:16px; border-radius:8px; margin-bottom:20px; }
      .label-small { font-size:11px; color:#6b7280; text-transform:uppercase; }
      .value { font-size:16px; font-weight:600; margin-top:4px; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <h1>My Profile</h1>
      <div id="alert"></div>
      
      <div class="profile-summary" id="profileSummary"></div>

      <form id="profileForm">
        <div class="form-group">
          <label>Mobile Number</label>
          <input type="text" id="mobNumber" readonly style="background:#f3f4f6; cursor:not-allowed;" />
        </div>

        <div class="form-group">
          <label>Name</label>
          <input type="text" id="fullName" placeholder="Enter your full name" />
        </div>

        <div class="form-group">
          <label>Email</label>
          <input type="email" id="email" placeholder="Enter your email" />
        </div>

        <div class="form-group">
          <label>City</label>
          <input type="text" id="city" placeholder="Enter your city" />
        </div>

        <div class="form-group">
          <label>State</label>
          <input type="text" id="state" placeholder="Enter your state" />
        </div>

        <div class="form-group">
          <label>Pincode</label>
          <input type="text" id="pincode" placeholder="Enter your pincode" />
        </div>

        <div class="form-group">
          <label>Address</label>
          <textarea id="address" placeholder="Enter your address"></textarea>
        </div>

        <div class="btn-group">
          <button type="submit" class="btn-primary">Save Profile</button>
          <button type="button" id="logoutBtn" class="btn-danger">Logout</button>
        </div>
      </form>
    </div>

    <script>
      const alert = document.getElementById('alert')
      const params = new URLSearchParams(window.location.search)
      const token = params.get('token')
      const mobNum = document.getElementById('mobNumber')
      const profileForm = document.getElementById('profileForm')
      const profileSummary = document.getElementById('profileSummary')

      const showAlert = (msg, type = 'info') => {
        alert.innerHTML = \`<div class="alert alert-\${type}">\${msg}</div>\`
        setTimeout(() => { alert.innerHTML = '' }, 4000)
      }

      const loadProfile = async (mobile) => {
        if (!mobile) return
        try {
          const res = await fetch(\`/api/userCredentials/profile/\${encodeURIComponent(mobile)}\`)
          const data = await res.json()
          if (!res.ok || !data.user) {
            showAlert('Profile not found', 'error')
            return
          }
          const u = data.user
          mobNum.value = u.contact_no || mobile
          document.getElementById('fullName').value = u.name || ''
          document.getElementById('email').value = u.email || ''
          document.getElementById('city').value = u.city || ''
          document.getElementById('state').value = u.state || ''
          document.getElementById('pincode').value = u.pincode || ''
          document.getElementById('address').value = u.address || ''
          updateSummary(u)
        } catch (e) {
          showAlert('Failed to load profile: ' + e.message, 'error')
        }
      }

      const updateSummary = (u) => {
        profileSummary.innerHTML = \`
          <div class="label-small">Logged In</div>
          <div class="value">\${u.contact_no || 'No mobile'}</div>
          <div style="margin-top:12px; font-size:13px; color:#6b7280;">
            <strong>\${u.name || '(no name)'}</strong> | \${u.email || '(no email)'}
          </div>
        \`
      }

      profileForm.addEventListener('submit', async (e) => {
        e.preventDefault()
        try {
          const res = await fetch('/api/userCredentials/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contact_no: mobNum.value,
              name: document.getElementById('fullName').value || null,
              email: document.getElementById('email').value || null,
              city: document.getElementById('city').value || null,
              state: document.getElementById('state').value || null,
              pincode: document.getElementById('pincode').value || null,
              address: document.getElementById('address').value || null
            })
          })
          const data = await res.json()
          if (!res.ok) {
            showAlert(data.error || 'Save failed', 'error')
            return
          }
          updateSummary(data.user)
          showAlert('Profile saved successfully!', 'success')
        } catch (e) {
          showAlert('Save failed: ' + e.message, 'error')
        }
      })

      document.getElementById('logoutBtn').addEventListener('click', () => {
        if (token) {
          fetch('/api/auth/demo/logout', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + token }
          }).catch(() => {})
        }
        window.location.href = '/demo/login'
      })

      // Load profile on page load
      const loadMe = async () => {
        if (!token) {
          showAlert('No session. Please login first.', 'error')
          setTimeout(() => { window.location.href = '/demo/login' }, 2000)
          return
        }
        try {
          const res = await fetch('/api/auth/demo/me', {
            headers: { Authorization: 'Bearer ' + token }
          })
          const data = await res.json()
          if (!res.ok) {
            showAlert('Session expired', 'error')
            window.location.href = '/demo/login'
            return
          }
          await loadProfile(data.user.mobile)
        } catch (e) {
          showAlert('Failed to load session: ' + e.message, 'error')
        }
      }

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
    // PostgreSQL pool initialized on-demand from config/postgresdb.js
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
