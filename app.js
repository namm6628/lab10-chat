const express = require('express')
const bodyParser = require('body-parser')
const session = require('express-session')
const passport = require('passport')
const GoogleStrategy = require('passport-google-oauth20').Strategy
const path = require('path')
const http = require('http')
const socketio = require('socket.io')
const sharedSession = require('express-socket.io-session')

const app = express()

// ====== SESSION ======
const expressSession = session({
  secret: 'my-secret',
  resave: true,
  saveUninitialized: true
})

app.use(expressSession)

// ====== BODY PARSER ======
app.use(bodyParser.urlencoded({ extended: false }))
app.use(bodyParser.json())

// ====== VIEW ENGINE ======
app.set('view engine', 'ejs')
app.set('views', path.join(__dirname, 'views'))

// ====== STATIC ======
app.use(express.static(path.join(__dirname, 'public')))

// ====== PASSPORT CONFIG ======
app.use(passport.initialize())
app.use(passport.session())

passport.serializeUser((user, done) => {
  done(null, user)
})

passport.deserializeUser((obj, done) => {
  done(null, obj)
})

// TODO: thay clientID, clientSecret, callbackURL cho đúng của bạn
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET
const ALLOWED_DOMAIN = process.env.ALLOWED_DOMAIN || 'student.tdtu.edu.vn'


passport.use(
  new GoogleStrategy(
    {
      clientID: GOOGLE_CLIENT_ID,
      clientSecret: GOOGLE_CLIENT_SECRET,
      callbackURL: '/auth/google/callback'
    },
    (accessToken, refreshToken, profile, done) => {
      const email = profile.emails && profile.emails[0].value
      if (!email || !email.endsWith('@' + ALLOWED_DOMAIN)) {
        // không đúng domain sinh viên
        return done(null, false, { message: 'Invalid email domain' })
      }

      const user = {
        id: profile.id,
        displayName: profile.displayName,
        email
      }

      return done(null, user)
    }
  )
)

// ====== MIDDLEWARE CHECK LOGIN ======
function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated()) {
    return next()
  }
  res.redirect('/login')
}

// ====== ROUTES ======
app.get('/login', (req, res) => {
  res.render('login')
})

app.get('/auth/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
)

app.get(
  '/auth/google/callback',
  passport.authenticate('google', {
    failureRedirect: '/login'
  }),
  (req, res) => {
    // lưu thêm username vào session cho socket.io dùng giống tutorial
    req.session.username = req.user.displayName
    res.redirect('/')
  }
)

app.get('/logout', (req, res, next) => {
  req.logout(err => {
    if (err) return next(err)
    req.session.destroy(() => {
      res.redirect('/login')
    })
  })
})

app.get('/', ensureAuthenticated, (req, res) => {
  res.render('index', { user: req.user })
})

// ====== TẠO HTTP SERVER & SOCKET.IO ======
const server = http.createServer(app)
const io = socketio(server)

// chia sẻ session cho socket.io
io.use(
  sharedSession(expressSession, {
    autoSave: true
  })
)

// ====== SOCKET.IO LOGIC ======
let users = []
let messages = []

io.on('connection', socket => {
  console.log('New socket connected:', socket.id)

  const sess = socket.handshake.session

  // nếu chưa login thì disconnect
  if (!sess || !sess.username) {
    console.log('Socket without session, disconnect')
    socket.disconnect()
    return
  }

  const username = sess.username
  const user = { socket_id: socket.id, username }

  // thêm vào list user online
  users.push(user)

  console.log(`Client ${socket.id} (${username}) connected`)

  // gửi init cho chính nó
  socket.emit('init', { users, messages, user })

  // báo cho các user khác
  socket.broadcast.emit('new_user', user)

  // nhận message từ client
  socket.on('message', message => {
    console.log('message: ', message)
    messages.push(message)
    // gửi cho các client khác
    socket.broadcast.emit('new_message', message)
  })

  // khi disconnect
  socket.on('disconnect', () => {
    console.log(`Client ${socket.id} disconnected`)
    const index = users.findIndex(u => u.socket_id === socket.id)
    if (index !== -1) {
      const removedUser = users[index]
      users.splice(index, 1)
      socket.broadcast.emit('remove_user', removedUser)
    }
  })
})

// ====== START SERVER ======
const PORT = process.env.PORT || 8080
server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`)
})
