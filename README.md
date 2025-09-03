# Calendar App (React + Express + PostgreSQL + Google OAuth)

## Prerequisites

- Docker & Docker Compose
<!-- - Google Cloud OAuth 2.0 Web Client (authorized redirect URI: `http://localhost:4000/auth/google/callback`) -->

## Environment

Create `.env` in repo root:

```
GOOGLE_CLIENT_ID=your_client_id
GOOGLE_CLIENT_SECRET=your_client_secret
```

## Run (Docker)

```
docker compose up -d --build
```

- Frontend: http://localhost:5173
- Backend: http://localhost:4000

## Running the app

- Open the app at http://localhost:5173 and click on _Continue with google_
- App is not yet verified by Google so you migh be alerted that the app is unsafe
- Proceed with clicking on _Advanced_ and then Go to _calendar-app (unsafe)_
- Allow the neccesary permissions and use the app normally
