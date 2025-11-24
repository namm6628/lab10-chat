var user = null
var users = []
var messages = []
const socket = io()

// ===== UI FUNCTIONS =====
function refreshUserList(usersList) {
  let user_list_div = document.getElementById('user_list')
  user_list_div.innerHTML = ''

  for (const u of usersList) {
    let first_char = '' + u.username[0]
    const user_list_item = `
      <div class="user" id="${u.socket_id}">
        <div class="avatar">${first_char.toUpperCase()}</div>
        <div class="user-info">
          <div class="user-name">${u.username}</div>
          <div class="online">Truy cập</div>
        </div>
      </div>
    `
    user_list_div.innerHTML += user_list_item
  }

  document.getElementById('count').innerText = usersList.length + ''
}

function initMessageList(messageList) {
  let message_list_div = document.getElementById('message_list')
  message_list_div.innerHTML = ''

  for (const m of messageList) {
    let message_html = ''
    const timeStr = m.time || ''

    if (user && user.socket_id === m.user.socket_id) {
      // message của mình
      message_html = `
        <div class="message my-message">
          ${renderMessageContent(m)}
          <span class="time">${timeStr}</span>
        </div>
      `
    } else {
      // message của người khác
      message_html = `
        <div class="message their-message">
          ${renderMessageContent(m)}
          <span class="time">${timeStr}</span>
        </div>
      `
    }

    message_list_div.innerHTML = message_html + message_list_div.innerHTML
  }
}

function addMessage(message) {
  let message_list_div = document.getElementById('message_list')

  const timeStr = message.time || ''
  let message_html = ''

  if (user && user.socket_id === message.user.socket_id) {
    message_html = `
      <div class="message my-message">
        ${renderMessageContent(message)}
        <span class="time">${timeStr}</span>
      </div>
    `
  } else {
    message_html = `
      <div class="message their-message">
        ${renderMessageContent(message)}
        <span class="time">${timeStr}</span>
      </div>
    `
  }

  messages.push(message)
  message_list_div.innerHTML = message_html + message_list_div.innerHTML
}

function addUser(u) {
  let user_list_div = document.getElementById('user_list')
  let first_char = '' + u.username[0]
  const user_list_item = `
    <div class="user" id="${u.socket_id}">
      <div class="avatar">${first_char.toUpperCase()}</div>
      <div class="user-info">
        <div class="user-name">${u.username}</div>
        <div class="online">Truy cập</div>
      </div>
    </div>
  `
  users.push(u)
  user_list_div.innerHTML = user_list_item + user_list_div.innerHTML
  document.getElementById('count').innerText = users.length + ''
}

function removeUser(u) {
  let user_div = document.getElementById(u.socket_id)
  if (user_div) {
    user_div.remove()
  }
  let foundIndex = users.findIndex(x => x.socket_id === u.socket_id)
  if (foundIndex !== -1) {
    users.splice(foundIndex, 1)
  }
  document.getElementById('count').innerText = users.length + ''
}

// ===== HELPER: RENDER TEXT/IMAGE =====
function renderMessageContent(message) {
  if (message.type === 'image') {
    return `<img src="${message.text}" class="chat-image"/>`
  }
  return message.text
}

// ===== SEND MESSAGE (TEXT) =====
function sendMessage() {
  let input = document.getElementById('message_input')
  let message_content = input.value.trim()
  if (!message_content) return

  const now = new Date()
  const timeStr = now.getHours().toString().padStart(2, '0') + ':' +
                  now.getMinutes().toString().padStart(2, '0')

  let message = {
    socket_id: socket.id,
    text: message_content,
    type: 'text',
    time: timeStr,
    user
  }

  console.log('sendMessage: ', message)
  socket.emit('message', message)
  addMessage(message)

  input.value = ''
}

// ===== DRAG & DROP IMAGE =====
window.addEventListener('load', () => {
  const inputArea = document.getElementById('message_input')

  inputArea.addEventListener('dragover', e => {
    e.preventDefault()
  })

  inputArea.addEventListener('drop', e => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (!file) return
    if (!file.type.startsWith('image/')) return

    const reader = new FileReader()
    reader.onload = () => {
      const now = new Date()
      const timeStr = now.getHours().toString().padStart(2, '0') + ':' +
                      now.getMinutes().toString().padStart(2, '0')

      const message = {
        socket_id: socket.id,
        text: reader.result, // base64
        type: 'image',
        time: timeStr,
        user
      }

      socket.emit('message', message)
      addMessage(message)
    }
    reader.readAsDataURL(file)
  })
})

// ===== SOCKET EVENTS =====
window.onload = () => {
  socket.on('connect', () => {
    console.log('socket connected')
  })

  socket.on('init', data => {
    console.log('init', data)
    users = data.users
    messages = data.messages
    user = data.user
    refreshUserList(users)
    initMessageList(messages)
  })

  socket.on('new_user', u => {
    console.log('new_user', u)
    addUser(u)
  })

  socket.on('remove_user', u => {
    console.log('remove_user', u)
    removeUser(u)
  })

  socket.on('new_message', message => {
    console.log('new_message: ', message)
    addMessage(message)
  })

  socket.on('disconnect', () => {
    console.log('socket disconnected')
  })

  socket.on('error', e => {
    console.log('socket error: ' + e.message)
  })
}
