require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");

const app = express();
const port = Number(process.env.PORT || 3000);
const jwtSecret = process.env.JWT_SECRET;
if (!process.env.DATABASE_URL || !jwtSecret || jwtSecret.length < 32) {
  throw new Error("DATABASE_URL and a JWT_SECRET of at least 32 characters are required.");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: false }
});

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : true }));
app.use(express.json({ limit: "4mb" }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Слишком много попыток. Попробуй позже." }
});

const usernamePattern = /^[a-z0-9_]{3,24}$/;
const publicUser = (row) => ({
  id: row.id,
  username: row.username,
  displayName: row.display_name,
  createdAt: row.created_at
});

function issueToken(user) {
  return jwt.sign({ sub: user.id, username: user.username }, jwtSecret, { expiresIn: "7d", issuer: "dalmagram-api", audience: "dalmagram-android" });
}

function requireAuth(req, res, next) {
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  try {
    req.auth = jwt.verify(token, jwtSecret, { issuer: "dalmagram-api", audience: "dalmagram-android" });
    next();
  } catch (_) {
    res.status(401).json({ error: "Сессия недействительна. Войди снова." });
  }
}

app.get("/health", (_req, res) => res.json({ ok: true, service: "dalmagram-api" }));

app.post("/auth/register", authLimiter, async (req, res, next) => {
  try {
    const username = String(req.body.username || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const displayName = String(req.body.displayName || "").trim();
    if (!usernamePattern.test(username)) return res.status(400).json({ error: "Никнейм: 3–24 символа, латинские буквы, цифры и _." });
    if (password.length < 10 || password.length > 72) return res.status(400).json({ error: "Пароль должен содержать от 10 до 72 символов." });
    if (!displayName || displayName.length > 40) return res.status(400).json({ error: "Укажи отображаемое имя (до 40 символов)." });

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      "INSERT INTO users (username, display_name, password_hash) VALUES ($1, $2, $3) RETURNING id, username, display_name, created_at",
      [username, displayName, passwordHash]
    );
    const user = result.rows[0];
    res.status(201).json({ token: issueToken(user), user: publicUser(user), username: user.username });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Этот никнейм уже занят." });
    next(error);
  }
});

app.post("/auth/login", authLimiter, async (req, res, next) => {
  try {
    const username = String(req.body.username || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!usernamePattern.test(username) || !password) return res.status(400).json({ error: "Проверь никнейм и пароль." });
    const result = await pool.query(
      "SELECT id, username, display_name, password_hash, created_at FROM users WHERE username = $1",
      [username]
    );
    const user = result.rows[0];
    const valid = user ? await bcrypt.compare(password, user.password_hash) : false;
    if (!valid) return res.status(401).json({ error: "Неверный никнейм или пароль." });
    res.json({ token: issueToken(user), user: publicUser(user), username: user.username });
  } catch (error) {
    next(error);
  }
});

app.get("/me", requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT id, username, display_name, created_at FROM users WHERE id = $1",
      [req.auth.sub]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "Аккаунт не найден." });
    res.json({ user: publicUser(result.rows[0]) });
  } catch (error) {
    next(error);
  }
});


app.patch("/me", requireAuth, async (req, res, next) => {
  try {
    const displayName = String(req.body.displayName || "").trim();
    if (!displayName || displayName.length > 40) return res.status(400).json({ error: "Имя должно содержать от 1 до 40 символов." });
    const result = await pool.query(
      "UPDATE users SET display_name=$1 WHERE id=$2 RETURNING id, username, display_name, created_at",
      [displayName, req.auth.sub]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "Аккаунт не найден." });
    res.json({ user: publicUser(result.rows[0]) });
  } catch (error) { next(error); }
});

app.get("/users/search", requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim().replace(/^@/, "").toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (q.length < 2) return res.json({ users: [] });
    const result = await pool.query(
      "SELECT id, username, display_name, created_at FROM users WHERE username LIKE $1 AND id <> $2 ORDER BY username LIMIT 20",
      [q + "%", req.auth.sub]
    );
    res.json({ users: result.rows.map(publicUser) });
  } catch (error) { next(error); }
});

app.get("/conversations", requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT c.id, c.created_at,
        COALESCE(json_agg(json_build_object('id', u.id, 'username', u.username, 'displayName', u.display_name))
          FILTER (WHERE u.id <> $1), '[]'::json) AS participants,
        (SELECT body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
        (SELECT created_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at
      FROM conversations c
      JOIN conversation_members mine ON mine.conversation_id = c.id AND mine.user_id = $1
      JOIN conversation_members cm ON cm.conversation_id = c.id
      JOIN users u ON u.id = cm.user_id
      GROUP BY c.id ORDER BY COALESCE((SELECT MAX(created_at) FROM messages WHERE conversation_id=c.id), c.created_at) DESC
    `, [req.auth.sub]);
    res.json({ conversations: result.rows });
  } catch (error) { next(error); }
});

app.post("/conversations/direct", requireAuth, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const username = String(req.body.username || "").trim().replace(/^@/, "").toLowerCase();
    if (!usernamePattern.test(username)) return res.status(400).json({ error: "Укажи корректный никнейм." });
    const target = await client.query("SELECT id FROM users WHERE username=$1", [username]);
    if (!target.rows[0]) return res.status(404).json({ error: "Пользователь не найден." });
    const otherId = target.rows[0].id;
    if (String(otherId) === String(req.auth.sub)) return res.status(400).json({ error: "Нельзя создать диалог с самим собой." });
    await client.query("BEGIN");
    const existing = await client.query(`
      SELECT c.id FROM conversations c
      JOIN conversation_members a ON a.conversation_id=c.id AND a.user_id=$1
      JOIN conversation_members b ON b.conversation_id=c.id AND b.user_id=$2
      WHERE (SELECT COUNT(*) FROM conversation_members WHERE conversation_id=c.id)=2
      LIMIT 1
    `, [req.auth.sub, otherId]);
    let conversationId;
    if (existing.rows[0]) conversationId = existing.rows[0].id;
    else {
      const created = await client.query("INSERT INTO conversations DEFAULT VALUES RETURNING id");
      conversationId = created.rows[0].id;
      await client.query("INSERT INTO conversation_members (conversation_id,user_id) VALUES ($1,$2),($1,$3)", [conversationId, req.auth.sub, otherId]);
    }
    await client.query("COMMIT");
    res.status(200).json({ conversationId });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    next(error);
  } finally { client.release(); }
});

app.get("/conversations/:id/messages", requireAuth, async (req, res, next) => {
  try {
    const id = req.params.id;
    const member = await pool.query("SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND user_id=$2", [id, req.auth.sub]);
    if (!member.rowCount) return res.status(404).json({ error: "Диалог не найден." });
    const result = await pool.query(`
      SELECT m.id, m.body, m.message_type, m.media_data, m.created_at, u.id AS sender_id, u.username, u.display_name
      FROM messages m JOIN users u ON u.id=m.sender_id
      WHERE m.conversation_id=$1 ORDER BY m.created_at ASC LIMIT 200
    `, [id]);
    res.json({ messages: result.rows });
  } catch (error) { next(error); }
});

app.post("/conversations/:id/messages", requireAuth, async (req, res, next) => {
  try {
    const body = String(req.body.body || "").trim();
    const messageType = String(req.body.messageType || "text");
    const mediaData = req.body.mediaData == null ? null : String(req.body.mediaData);
    if (!["text", "voice", "video"].includes(messageType)) return res.status(400).json({ error: "Неизвестный тип сообщения." });
    if (messageType === "text" && (!body || body.length > 4000)) return res.status(400).json({ error: "Сообщение должно содержать от 1 до 4000 символов." });
    if (messageType !== "text") {
      const expected = messageType === "video" ? /^data:video\/(webm|mp4);base64,[A-Za-z0-9+/]+=*$/ : /^data:audio\/(webm|mp4|ogg);base64,[A-Za-z0-9+/]+=*$/;
      if (!mediaData || mediaData.length > 3500000 || !expected.test(mediaData)) return res.status(400).json({ error: "Запись не подходит по формату или слишком большая." });
    }
    const member = await pool.query("SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND user_id=$2", [req.params.id, req.auth.sub]);
    if (!member.rowCount) return res.status(404).json({ error: "Диалог не найден." });
    const result = await pool.query(
      "INSERT INTO messages (conversation_id,sender_id,body,message_type,media_data) VALUES ($1,$2,$3,$4,$5) RETURNING id,body,message_type,created_at",
      [req.params.id, req.auth.sub, body || (messageType === "video" ? "Видеосообщение" : "Голосовое сообщение"), messageType, mediaData]
    );
    res.status(201).json({ message: result.rows[0] });
  } catch (error) { next(error); }
});


app.patch("/conversations/:id/messages/:messageId", requireAuth, async (req, res, next) => {
  try {
    const body = String(req.body.body || "").trim();
    if (!body || body.length > 4000) return res.status(400).json({ error: "Сообщение должно содержать от 1 до 4000 символов." });
    const result = await pool.query(
      "UPDATE messages SET body=$1 WHERE id=$2 AND conversation_id=$3 AND sender_id=$4 RETURNING id, body, created_at",
      [body, req.params.messageId, req.params.id, req.auth.sub]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "Сообщение не найдено или принадлежит другому пользователю." });
    res.json({ message: result.rows[0] });
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: "Внутренняя ошибка сервера." });
});

const initSql =
  "CREATE TABLE IF NOT EXISTS users (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, username VARCHAR(24) NOT NULL UNIQUE, display_name VARCHAR(40) NOT NULL, password_hash VARCHAR(100) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());" +
  "CREATE TABLE IF NOT EXISTS conversations (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());" +
  "CREATE TABLE IF NOT EXISTS conversation_members (conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (conversation_id, user_id));" +
  "CREATE TABLE IF NOT EXISTS messages (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, body VARCHAR(4000) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());" +
  "ALTER TABLE messages ADD COLUMN IF NOT EXISTS message_type VARCHAR(12) NOT NULL DEFAULT 'text';" +
  "ALTER TABLE messages ADD COLUMN IF NOT EXISTS media_data TEXT;" +
  "CREATE INDEX IF NOT EXISTS conversation_members_user_idx ON conversation_members(user_id, conversation_id);" +
  "CREATE INDEX IF NOT EXISTS messages_conversation_created_idx ON messages(conversation_id, created_at);";
pool.query(initSql).then(() => {
  app.listen(port, "0.0.0.0", () => console.log("Dalmagram API listening on " + port));
}).catch((error) => {
  console.error("Database connection failed:", error.message);
  process.exit(1);
});
