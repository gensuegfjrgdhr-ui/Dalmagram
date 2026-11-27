# Dalmagram

Android messaging app project (Kotlin + Jetpack Compose) with a separate Node.js/PostgreSQL authentication API.

## Current development stage
- Android registration/login screens using username + password (no phone/email fields).
- Backend API source with bcrypt password hashing, JWT sessions, rate limiting, and PostgreSQL schema.
- Initial chat UI prototype remains a placeholder; realtime private/group messaging, media, push notifications, channels, and calls are not implemented yet.

## Project folders
- `app/` — Android app.
- `backend/` — authentication API and SQL schema.

## Setup
See [backend/README.md](backend/README.md). Set the Android `API_BASE_URL` in `app/build.gradle.kts` to the deployed HTTPS API URL before building a usable APK.

Do not publish until recovery codes, privacy policy, account deletion, abuse reporting, and production monitoring are added.