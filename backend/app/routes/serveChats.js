const router = require('express').Router()
const { pool } = require('../models/db')

// POST /chat  — load room messages (non-DM)
router.post('/', async (req, res) => {
  try {
    const user = req.body.user
    const room = req.body.room

    // Equivalent to old Mongo filter:
    // { $or: [ { room, unicast: false }, { broadcast: 1 } ] }
    const result = await pool.query(
      `SELECT time, "user", room, data, type, broadcast, unicast, to_user AS "toUser"
       FROM chats
       WHERE (room = $1 AND unicast = false)
          OR broadcast = 1`,
      [room]
    )
    res.status(200).json(result.rows)
  } catch (error) {
    console.error(error)
    res.status(500).send()
  }
})

// POST /chat/dm  — load direct messages for a user
router.post('/dm', async (req, res) => {
  try {
    const user = req.body.user

    // Equivalent to old Mongo filter:
    // { $or: [ { unicast:true, user }, { unicast:true, toUser: user } ] }
    const result = await pool.query(
      `SELECT time, "user", room, data, type, broadcast, unicast, to_user AS "toUser"
       FROM chats
       WHERE unicast = true
         AND ("user" = $1 OR to_user = $1)`,
      [user]
    )
    res.status(200).json(result.rows)
  } catch (error) {
    console.error(error)
    res.status(500).send()
  }
})

module.exports = router
