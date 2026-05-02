import React from "react"
import axios from "axios"
import socketIOClient from "socket.io-client"

const ENDPOINT = "https://bchat-backend.loca.lt"
var socket = socketIOClient(ENDPOINT, { 
  transports: ["websocket"],
  extraHeaders: {
    "Bypass-Tunnel-Reminder": "true"
  }
})

/* ── helpers ── */
const initials = (name) => (name ? name.slice(0, 2).toUpperCase() : "?")
const fmtTime  = (t)    => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })

const App = () => {
  const [input,       setInput]       = React.useState("")
  const [room,        setRoom]        = React.useState("")
  const [user,        setUser]        = React.useState("")
  const [messages,    setMessages]    = React.useState([])
  const [newMsg,      setNewMsg]      = React.useState(null)
  const [roomlist,    setRoomlist]    = React.useState([])
  const [userlist,    setUserlist]    = React.useState([])
  const [connected,   setConnected]   = React.useState(false)
  const [img,         setImg]         = React.useState(null)
  const [isBroadCast, setIsBroadCast] = React.useState(false)
  const [toUser,      setToUser]      = React.useState("")
  const [filter,      setFilter]      = React.useState("group") // "group" | "dm"
  const msgEndRef = React.useRef(null)

  // socket listeners
  React.useEffect(() => {
    socket.on("message", msg => {
      try { setNewMsg(JSON.parse(msg)) } catch (_) {}
    })
    socket.on("roomusers", msg => {
      try {
        const data = JSON.parse(msg)
        setUserlist([...new Set(data)])
      } catch (_) {}
    })
    socket.on("room", msg => {
      try { setRoomlist(JSON.parse(msg)) } catch (_) {}
    })
    socket.on("log", msg => console.log("[socket]", msg))
    return () => {
      socket.off("message")
      socket.off("roomusers")
      socket.off("room")
      socket.off("log")
    }
  }, [])

  React.useEffect(() => {
    if (newMsg) setMessages(prev => [...prev, newMsg])
  }, [newMsg])

  // auto scroll
  React.useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const connect = () => {
    if (!user.trim()) { alert("Please enter a username"); return }
    setConnected(true)
    socket.emit("join", JSON.stringify({ room: room || "general", user }))
    socket.emit("message", JSON.stringify({
      time: new Date(), user: "", room: room || "general",
      data: `${user} has joined the room`, type: "system",
      broadcast: 0, unicast: false, toUser: ""
    }))
    axios.post(`${ENDPOINT}/chat`, { room: room || "general", user }, { headers: { "Bypass-Tunnel-Reminder": "true" } })
      .then(res => { if (res.status === 200) setMessages(res.data) })
      .catch(() => {})
    if (!room) setRoom("general")
  }

  const loadDM = () => {
    setFilter("dm")
    axios.post(`${ENDPOINT}/chat/dm`, { room, user }, { headers: { "Bypass-Tunnel-Reminder": "true" } })
      .then(res => { if (res.status === 200) setMessages(res.data) })
      .catch(() => {})
  }

  const loadGroup = () => {
    setFilter("group")
    axios.post(`${ENDPOINT}/chat`, { room, user }, { headers: { "Bypass-Tunnel-Reminder": "true" } })
      .then(res => { if (res.status === 200) setMessages(res.data) })
      .catch(() => {})
  }

  const send = () => {
    const isUnicast = !isBroadCast && toUser.trim() !== ""
    if (!room && !isBroadCast && !isUnicast) {
      alert("Join a room, enable Broadcast, or specify a DM recipient")
      return
    }

    if (img) {
      const reader = new FileReader()
      reader.readAsDataURL(img)
      reader.onload = () => {
        socket.emit("message", JSON.stringify({
          time: new Date(), user, room, data: reader.result, type: "image",
          broadcast: Number(isBroadCast), unicast: isUnicast, toUser
        }))
        setImg(null)
      }
    }

    if (input.trim()) {
      socket.emit("message", JSON.stringify({
        time: new Date(), user, room, data: input, type: "text",
        broadcast: Number(isBroadCast), unicast: isUnicast, toUser
      }))
      setInput("")
      setToUser("")
    }
  }

  const handleKey = (e) => { if (e.key === "Enter") send() }

  /* ── filtered messages ── */
  const visibleMessages = messages.filter(m => {
    if (!m) return false
    if (filter === "dm")    return m.unicast
    if (filter === "group") return !m.unicast
    return true
  })

  /* ── JOIN SCREEN ── */
  if (!connected) {
    return (
      <div className="app-shell" style={{ alignItems: "center", justifyContent: "center",
        background: "radial-gradient(ellipse at 40% 40%, rgba(108,99,255,0.08) 0%, transparent 70%)" }}>
        <div className="join-card">
          <div className="join-card-icon">💬</div>
          <h2>Join BChat</h2>
          <p>Enter your username and a room name to start chatting in real-time.</p>

          <div className="field-group">
            <label className="field-label">Username</label>
            <input
              className="field-input"
              placeholder="e.g. alice"
              value={user}
              onChange={e => setUser(e.target.value)}
              onKeyDown={e => e.key === "Enter" && connect()}
              autoFocus
            />
          </div>
          <div className="field-group">
            <label className="field-label">Room (optional)</label>
            <input
              className="field-input"
              placeholder="e.g. general"
              value={room}
              onChange={e => setRoom(e.target.value)}
              onKeyDown={e => e.key === "Enter" && connect()}
            />
          </div>
          <button className="btn-primary" onClick={connect}>
            Connect →
          </button>
        </div>
      </div>
    )
  }

  /* ── CHAT SCREEN ── */
  return (
    <div className="app-shell">

      {/* ── Sidebar ── */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="brand">
            <div className="brand-icon">💬</div>
            <span className="brand-name"><span>B</span>Chat</span>
          </div>
          <div className="brand-tagline">Distributed · Real-time</div>
        </div>

        <div className="sidebar-section">
          <div className="section-label">Rooms</div>
          {roomlist.length === 0 && (
            <div style={{ fontSize: 12, color: "var(--text-muted)", padding: "8px 10px" }}>No rooms yet</div>
          )}
          {roomlist.map((r, i) => (
            <div key={i} className="sidebar-item">
              <span className="item-icon">#</span>
              <span>{r}</span>
              {r === room && <span className="item-dot" />}
            </div>
          ))}

          <div className="section-label" style={{ marginTop: 20 }}>Online Users</div>
          {userlist.length === 0 && (
            <div style={{ fontSize: 12, color: "var(--text-muted)", padding: "8px 10px" }}>No users yet</div>
          )}
          {userlist.map((u, i) => (
            <div key={i} className="sidebar-item">
              <div style={{
                width: 22, height: 22, borderRadius: "50%",
                background: "linear-gradient(135deg, var(--accent), #a78bfa)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 10, fontWeight: 700, color: "#fff", flexShrink: 0
              }}>{initials(u)}</div>
              <span>{u}</span>
              <span className="item-dot" />
            </div>
          ))}
        </div>

        {/* User strip */}
        <div className="user-strip">
          <div className="user-strip-avatar">{initials(user)}</div>
          <div className="user-strip-info">
            <div className="user-strip-name">{user}</div>
            <div className="user-strip-room">#{room}</div>
          </div>
          <button className="edit-btn" onClick={() => { setConnected(false); setMessages([]) }}>Edit</button>
        </div>

        <div className="sidebar-footer">
          <div className="server-status">
            <div className="status-dot" />
            4 servers · Redis · NeonDB
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="main-area">

        {/* Top bar */}
        <div className="topbar">
          <div className="topbar-left">
            <div className="room-badge">
              <span className="room-hash">#</span>
              {room}
            </div>
            <div className="topbar-pill">
              <span className="pill-dot" />
              {userlist.length} online
            </div>
          </div>
          <div className="topbar-pill" style={{ fontSize: 11 }}>
            🗄️ NeonDB · ⚡ Redis Pub/Sub · ⚖️ HAProxy LB
          </div>
        </div>

        {/* Filter tabs */}
        <div className="filter-tabs">
          <button
            className={`filter-tab ${filter === "group" ? "active" : ""}`}
            onClick={loadGroup}
          >
            💬 Group Messages
          </button>
          <button
            className={`filter-tab ${filter === "dm" ? "active" : ""}`}
            onClick={loadDM}
          >
            🔒 Direct Messages
          </button>
        </div>

        {/* Messages */}
        <div className="messages-area">
          {visibleMessages.length === 0 ? (
            <div className="messages-empty">
              <div className="empty-icon">💭</div>
              <p>No messages yet. Say hello!</p>
            </div>
          ) : (
            visibleMessages.map((msg, i) => {
              if (!msg) return null

              // system message
              if (msg.type === "system" || (!msg.user && msg.data?.includes("has joined"))) {
                return (
                  <div key={i} className="msg-system">{msg.data}</div>
                )
              }

              const tag = msg.broadcast
                ? <span className="msg-tag broadcast">📢 Broadcast</span>
                : msg.unicast
                  ? <span className="msg-tag unicast">🔒 DM → {msg.toUser || msg.to_user}</span>
                  : <span className="msg-tag group">💬 Group</span>

              return (
                <div key={i} className="msg-row">
                  <div className="msg-avatar">{initials(msg.user)}</div>
                  <div className="msg-bubble-wrap">
                    <div className="msg-meta">
                      <span className="msg-author">{msg.user || "System"}</span>
                      <span className="msg-time">{fmtTime(msg.time)}</span>
                      {tag}
                    </div>
                    <div className="msg-bubble">
                      {msg.type === "image"
                        ? <img src={msg.data} alt="shared" />
                        : msg.data
                      }
                    </div>
                  </div>
                </div>
              )
            })
          )}
          <div ref={msgEndRef} />
        </div>

        {/* Input bar */}
        <div className="input-bar">
          <div className="input-options">
            {/* Broadcast toggle */}
            <label className={`opt-toggle ${isBroadCast ? "active" : ""}`}>
              <input
                type="checkbox"
                checked={isBroadCast}
                onChange={e => setIsBroadCast(e.currentTarget.checked)}
              />
              📢 Broadcast
            </label>

            {/* DM field */}
            <div className="dm-input-wrap">
              <span>🔒</span>
              <input
                value={toUser}
                onChange={e => setToUser(e.target.value)}
                placeholder="DM @username"
              />
            </div>
          </div>

          <div className="input-row">
            {/* Image upload */}
            <input
              type="file"
              id="img-upload"
              accept="image/*"
              style={{ display: "none" }}
              onChange={e => setImg(e.target.files[0])}
            />
            <label htmlFor="img-upload" className={`upload-btn ${img ? "has-file" : ""}`} title="Upload image">
              {img ? "✅" : "📎"}
            </label>

            <input
              className="msg-input"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder={`Message #${room}…`}
            />
            <button className="send-btn" onClick={send} title="Send">
              ➤
            </button>
          </div>

          {img && (
            <div style={{ marginTop: 8, fontSize: 12, color: "var(--green)" }}>
              📎 {img.name} · {Math.round(img.size / 1024)} KB
              <span
                style={{ marginLeft: 8, cursor: "pointer", color: "var(--red)" }}
                onClick={() => setImg(null)}
              >✕</span>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default App
