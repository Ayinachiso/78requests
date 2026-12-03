# Backend team setup: use the hosted frontend

Use the hosted frontend to test the API without cloning or running the frontend repository.

## 1. Start the API on your computer

You still need the backend repository and Docker Desktop. Ask the backend repository owner for access if you do not have it yet.

```sh
git clone https://github.com/israeladenuga-rgb/78requests-api.git
cd 78requests-api
cp .env.example .env
```

Fill in the required test values in `.env` as described in the backend README. Set the frontend origin to the hosted site:

```env
FRONTEND_ORIGIN=https://ayinachiso.github.io
```

For local development, follow the backend team's current guide for `TWO_FACTOR_ENFORCE`. The hosted frontend does not currently include the two factor setup screens, so the backend guide may require `TWO_FACTOR_ENFORCE=false` for local testing. Do not use that local development setting in production.

Start the API:

```sh
docker compose up --build
```

Keep this Terminal window open while testing. The API should listen on port `8080`. Useful local pages:

- API: <http://localhost:8080>
- API reference: <http://localhost:8080/scalar>
- Mailpit inbox for invitation emails: <http://localhost:8025>

## 2. Open the hosted frontend pointed at your API

Open this link in the same computer's browser where Docker is running:

<https://ayinachiso.github.io/78requests/?apiBaseUrl=http%3A%2F%2Flocalhost%3A8080>

The link tells the frontend to send API calls to `http://localhost:8080`. In your browser, `localhost` means your own computer, so it reaches the API you just started. You do not need to clone, install, or run the frontend.

Sign in with an account that exists in the API database. For the initial Super Admin, use the email and password configured when that database was first created. To test an invitation, invite a test user in the app, then open the email in Mailpit.

## 3. Know which data you are viewing

With this setup, the API and database are local to you. Other developers who open the same link connect to their own `localhost:8080` and their own local database. This is useful for testing your backend changes from the shared UI, but it does not give the team shared test data.

If the team needs one shared environment, the backend must be hosted at a public HTTPS address. Then the frontend can use that API address and all testers can access the same backend environment, subject to their accounts and permissions.

## Troubleshooting

- **Could not reach the API:** make sure Docker is running and `docker compose up --build` is still active. Check that the API is listening on port `8080`.
- **CORS error:** confirm the backend `.env` has exactly `FRONTEND_ORIGIN=https://ayinachiso.github.io`, with no `/78requests/` path or trailing slash, then restart the API.
- **Sign-in or account setup is blocked:** confirm you are using an account seeded or invited in this API database. Local databases do not share accounts.
- **Need to stop the API:** press `Ctrl+C` in the Terminal running Compose. To start it again later, run `docker compose up -d` from the backend repository folder.

The API override is in the page URL. Open the regular frontend link to use its default API configuration again.
