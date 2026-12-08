# Procurement Workspace Frontend

This repository contains the React frontend for the 78 Requests procurement product. Authentication and workspace data come from the ASP.NET Core API; there are no demo login identities, password bypasses, or seeded dashboard rows in the frontend. If the backend has no records yet, the screens show empty states. Request, approval, finance, notification, user, role/permission, settings, audit, availability, invitation, and Super Admin handover flows use API routes.

The product is intended to become a Progressive Web App (PWA), so users can install it from a supported browser and launch it from a home screen. PWA support has not been configured yet; this README records the intended direction.

## Tech stack

- React 19 for the UI
- Vite for local development and production builds
- JavaScript with JSX
- Oxlint for linting

## Getting started

Install dependencies and start the development server:

```sh
npm install
npm run dev
```

Vite prints the local development URL in the terminal. The server supports hot updates while you edit files.

### Connect to the local API

The backend API runs at `http://localhost:8080` when started with Docker. After you have access to the backend repo, clone it and follow its “Run it with Docker” instructions. You need Docker Desktop and Git; you do not need to install .NET or PostgreSQL separately. Copy this frontend repo's `.env.example` to `.env.local` and keep `VITE_API_BASE_URL=http://localhost:8080`. During local development, Vite forwards `/api` calls to that address so the browser does not depend on CORS or whether you opened the frontend through `localhost` or `127.0.0.1`. In the backend repo's own `.env`, keep `FRONTEND_ORIGIN` set to the exact frontend origin Vite prints (for example `http://localhost:5173`) for links and any direct browser access. These settings belong in separate repositories. Restart Vite after changing `.env.local`, and never commit `.env` or `.env.local` files.

## Real account sign-in and onboarding

There is no public sign-up page or built-in demo login. `admin@company.com` and the other `@company.com` preview accounts are not real backend accounts and will not sign in.

1. On the backend's first startup, it creates the initial **Super Admin** using `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD` from the backend repository's `.env`. Use those exact credentials. Changing these values later does not replace the seeded user in an existing database.
2. The Super Admin signs in at the frontend. If the API returns `mustChangePassword: true`, choose a new password (12–128 characters, uppercase and lowercase letters, a number, and a symbol). Changing the password ends all sessions; sign in again with the new password.
3. The Super Admin creates other staff accounts and sends invitations. The invitee opens the one-time email link, chooses their password on the accept-invitation page, then signs in with their work email and password.

There is no public signup. Password reset and authenticator-based two-step verification use the current API endpoints. Single and CSV bulk invitations are restricted to the Super Admin. See the backend's [frontend guide](https://github.com/israeladenuga-rgb/78requests-api/blob/main/docs/frontend-guide.md) for the current contract.

## Useful commands

```sh
npm run dev      # Start the local development server
npm run build    # Create a production build in dist/
npm run preview  # Preview the production build locally
npm run lint     # Run Oxlint
```

## Hosting

The frontend is configured to deploy to GitHub Pages from the `main` branch. See [the hosting guide](docs/hosting.md) and [the backend team's hosted frontend setup](docs/backend-team-setup.md) for deployment and API connection steps. A developer can test a local API through the hosted frontend; a public HTTPS API is needed for a shared backend environment.

## Git and team workflow

Use `main` as the shared, stable branch. Avoid committing work directly to `main`; each contributor should create a short-lived branch for a task, push it to GitHub, and open a pull request (PR) back to `main`.

Suggested branch names:

```text
feat/request-list
fix/button-disabled-state
chore/project-setup
```

Typical workflow:

1. Update your local `main` from GitHub.
2. Create a branch for one task.
3. Make and commit a focused change, then push the branch.
4. Open a PR to `main`; describe the change and any decisions or follow-up work.
5. Have the other frontend contributor review it. Resolve feedback, then merge the PR.
6. Update local `main` and create a new branch for the next task.

### Step-by-step terminal guide

These Git commands are the same on macOS and Windows. On Windows, use Git Bash or the VS Code terminal with Git installed. The command to change folders can differ by terminal:

```sh
# macOS Terminal or Windows Git Bash (if the project is on your Desktop)
cd ~/Desktop/78requests
```

```powershell
# Windows PowerShell (if the project is on your Desktop)
cd "$HOME\Desktop\78requests"
```

#### First time on a computer

Clone the repository once, then install its dependencies:

```sh
git clone https://github.com/Ayinachiso/78requests.git
cd 78requests
npm install
```

#### Start work on a page

Before starting a new task, update your local `main` branch, then create a branch for the page or task. Choose a different branch name for each task:

```sh
git switch main
git pull
git switch -c feat/request-list-page
```

Replace `feat/request-list-page` with a clear task name, such as `feat/supplier-page`. Make your changes on that task branch.

#### Save and share work

When you are ready to save a snapshot and share your task branch:

```sh
git add .
git commit -m "feat: add request list page"
git push -u origin feat/request-list-page
```

Use a message that describes your change and use your actual branch name in the push command. The first push of a branch uses `-u`; later pushes to the same branch can use `git push`.

Pushing a branch does not merge it into `main`. On GitHub, open a PR from your task branch into `main`, ask the other frontend contributor to review it, then merge it when it is ready. After the PR is merged, both contributors should update local `main` before starting the next task:

```sh
git switch main
git pull
```

Do not work directly on `main`. If two people need to edit the same page at once, coordinate first to reduce conflicts. Working on different pages in separate task branches is easier to combine.

Example commands (replace the branch name with your task):

```sh
git switch main
git pull origin main
git switch -c feat/request-list
# make changes and commit them
git push -u origin feat/request-list
```

Use GitHub branch protection on `main` to require pull requests and at least one approval before merging. Enable a status check for `npm run build` (and optionally `npm run lint`) once GitHub Actions is configured. Keep task branches focused and merge them promptly so they do not drift.

### Backend handoff

The backend team can work in this repository if both teams agree on a shared repository layout and ownership, or in a separate backend repository. Decide this with the backend team before creating permanent backend branches. In either case, agree on the API contract (for example, endpoint paths, request and response shapes, authentication, and error formats) and keep that contract documented and versioned. Frontend branches should integrate against an agreed API contract or mock data until the backend is available.

Do not use a long-lived branch for each person or team: it makes integration and review harder. Use task branches and PRs. If a dedicated integration or staging branch becomes necessary later for deployment, define its purpose and merge rules separately.

## Project structure

```text
public/
└── favicon.svg            # Static favicon
src/
├── App.jsx                # Application-level component
├── main.jsx               # React entry point
├── assets/
│   ├── images/             # Images imported by the app
│   ├── icons/              # SVG and other icon assets
│   └── videos/             # Video assets imported by the app
├── components/             # Reusable UI components
├── data/                   # Navigation and onboarding configuration
├── pages/
│   ├── auth/                # Sign-in and invitation setup flow
│   ├── superadmin_dashboard/ # Super Admin pages
│   ├── employee/            # Employee dashboard and request flow
│   ├── approver/            # Approval queue and decision flow
│   ├── finance/             # Payment, payout, and reconciliation views
│   └── shared/              # Page building blocks shared by role pages
├── services/                # Shared API client and endpoint adapter
└── styles/                  # Shared JavaScript style objects and responsive rules
docs/
└── backend-handoff.md       # Product-wide API and ASP.NET Core integration guide
.env.example                 # Public API origin placeholder
```

The screens are grouped by product phase/role under `src/pages/`. Reusable controls and the responsive workspace shell live in `src/components/`; cross-page role widgets live in `src/pages/shared/`. After sign-in, the app selects the dashboard from the API user's role. Role routes use hash URLs, for example `#/employee/make-request` and `#/finance/payments`. Authentication begins at `#/auth/sign-in`; invitation and first-password steps use the API flow.

The workspace includes a persisted light/dark theme switch, collapsible desktop navigation, mobile bottom navigation, and API-backed role screens with loading, error, and empty states. The first-visit Super Admin tour is paused for later. Backend notes cover the C# API integration boundary in [`docs/backend-handoff.md`](docs/backend-handoff.md). Authentication requests are in `src/services/authApi.js`; management endpoints are in `src/services/managementApi.js`; workflow requests are in `src/services/workflowApi.js`.

### API authentication

The shared authentication flow lives in `src/pages/auth/`, with the API adapter at `src/services/authApi.js`. The backend seeds the initial Super Admin from its own `.env`; there is no public signup endpoint. That Super Admin signs in with the seeded Bank 78 email and temporary password, changes the password, then creates staff accounts and sends invitations. Other staff accept the one-time invitation link and choose their own password. Sign-in uses `POST /api/auth/login`, then `GET /api/auth/me`; the short-lived access token stays in memory while the rotating refresh token uses an HttpOnly cookie and DPoP device proof. Password reset and authenticator-based two-step verification use the API. `@company.com` demo credentials do not work.

Vite's `index.html` at the repository root is the browser document that loads `src/main.jsx` and provides the `#root` element where React renders. App screens and UI are written in JSX.

## PWA direction

The existing React and Vite setup can support a PWA. PWA support will be added as the app's identity and offline needs are defined. It is expected to include:

- A web app manifest with the app name, launch URL, display mode, theme colors, and install icons.
- App icons in the sizes and formats required by supported browsers and devices.
- A service worker to cache selected app files and provide the agreed offline behavior.
- Browser metadata and platform configuration needed for a good install and launch experience.

The manifest, service worker, and platform icons are browser-facing assets/configuration, so they do not need to be JSX. The manifest and icons may be served from `public/` when they need stable URLs; app media imported into the React UI remains under `src/assets/` for Vite to process. PWA installability and offline behavior should be checked against a production build served over HTTPS (localhost is suitable for local development).

## Shared conventions

- Put reusable interface elements, such as buttons, inputs, and navigation, in `src/components/`.
- Put page-level compositions in `src/pages/` and render the active page from `src/App.jsx`.
- Keep dashboard styling in shared inline styles and JavaScript style objects under `src/styles/`. The authentication pages share one `src/styles/auth.css` stylesheet; do not create a separate stylesheet for each JSX page.
- Store app images, icons, and videos under the corresponding `src/assets/` folders. Import them into JSX so Vite can include and process them in the build. For example:

  ```jsx
  import logo from '../assets/images/logo.png'

  function Brand() {
    return <img src={logo} alt="Company name" />
  }
  ```

- Keep `public/` for files that need a fixed public URL and should be copied as-is, such as the favicon. The favicon can be referenced from `index.html` as `/favicon.svg`.
- Use clear, descriptive component and file names so both contributors can find and reuse the same UI.

## API-backed screens

- `src/pages/` contains the Super Admin, Admin, Employee, Approver, and Finance screens. Lists and metrics use API responses; empty API results render empty states instead of fixture rows.
- `src/services/authApi.js`, `src/services/managementApi.js`, `src/services/auditApi.js`, and `src/services/workflowApi.js` hold the API adapters.
- The request form loads active categories from `GET /api/request-categories?active=true`. Both Procurement and General requests require a category because the backend uses it to select the approval rules.

The backend remains authoritative for permissions, request visibility, approval routing, passkey requirements, purchase order state, payments, and audit records. Approvers see requests only when the workflow reaches their step; list and detail requests use API-scoped responses. Procurement categories can route buying through a Procurement Officer, while passkey requirements can be configured per approval position and finance action. Frontend route visibility is not a security boundary. Requests can still fail when a category has no matching approval rule or the employee's role lacks the required permission; the UI displays the API error in those cases.
