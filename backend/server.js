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
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : false }));
app.use(express.json({ limit: "16kb" }));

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

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: "Внутренняя ошибка сервера." });
});

pool.query("SELECT 1").then(() => {
  app.listen(port, "0.0.0.0", () => console.log("Dalmagram API listening on " + port));
}).catch((error) => {
  console.error("Database connection failed:", error.message);
  process.exit(1);
});