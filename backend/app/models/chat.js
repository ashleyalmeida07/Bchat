const { pool } = require('./db');

/**
 * Insert a chat message row into NeonDB.
 * @param {Object} data - message object with fields matching the chats table
 */
async function saveChat(data) {
  const { time, user, room, data: msgData, type, broadcast, unicast, toUser } = data;
  await pool.query(
    `INSERT INTO chats (time, "user", room, data, type, broadcast, unicast, to_user)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      time || new Date(),
      user || null,
      room || null,
      msgData || null,
      type || null,
      broadcast ? 1 : 0,
      unicast ? true : false,
      toUser || null,
    ]
  );
}

module.exports = { saveChat };