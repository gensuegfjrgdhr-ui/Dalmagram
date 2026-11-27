# Dalmagram

Dalmagram is being developed as a web-first messaging platform, followed by an Android app using the same API.

## Website
The first web interface is in `web/`. It includes a responsive landing page and username/password auth screens. To enable registration and login, deploy the API from `backend/` and set `API_BASE_URL` in `web/app.js` to its HTTPS URL.

The site is configured for GitHub Pages deployment through `.github/workflows/pages.yml`. Enable GitHub Pages with **GitHub Actions** as the build and deployment source in repository Settings → Pages.

## Backend
Node.js + Express + PostgreSQL authentication API. See [backend/README.md](backend/README.md).

## Android
The Android project is in `app/`. It will be connected to the same API after the web version and backend are working.

## Important
The current web interface is an initial frontend, not a fully functioning messenger yet. Real-time chats, groups, media, channels, notifications, calls, account recovery, privacy policy, account deletion and abuse reporting still need implementation and testing. Do not collect real user credentials until the production API, HTTPS, security review and privacy documentation are ready.
