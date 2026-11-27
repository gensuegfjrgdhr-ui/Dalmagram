# Dalmagram API

Node.js + Express + PostgreSQL API for username/password accounts. It does not collect phone numbers or email addresses.

## Requirements
- Node.js 20+
- PostgreSQL
- A random JWT secret of at least 32 characters

## Run locally
1. Create a PostgreSQL database.
2. Run `psql "$DATABASE_URL" -f schema.sql`.
3. Copy `.env.example` to `.env` and fill in the database URL and JWT secret.
4. Run `npm install` and `npm start`.

## Endpoints
- `GET /health`
- `POST /auth/register` with `username`, `password`, `displayName`
- `POST /auth/login` with `username`, `password`
- `GET /me` with `Authorization: Bearer <token>`

Usernames are lowercase Latin letters, digits and underscores (3–24 chars). Passwords are hashed with bcrypt cost 12. Auth endpoints are rate-limited. SQL uses parameterized queries.

## Important
There is no password reset yet because this product intentionally does not collect email or phone. Add one-time recovery codes before public launch. Configure HTTPS and a strong secret in the hosting provider; never commit real secrets or production database credentials.