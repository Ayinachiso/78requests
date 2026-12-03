# Hosting the frontend

The React app is built by Vite and can be hosted as a static site. GitHub Actions builds and publishes it to GitHub Pages whenever changes are merged into `main`.

## Enable GitHub Pages

1. Open the repository's **Settings → Pages**: <https://github.com/Ayinachiso/78requests/settings/pages>.
2. Under **Build and deployment**, select **GitHub Actions** as the source.
3. The first deployment starts after the workflow file is pushed to `main`. Open the repository's **Actions** tab to follow it.
4. The site address will be <https://ayinachiso.github.io/78requests/>.

The GitHub Actions workflow installs the locked npm dependencies, runs the Vite production build, and publishes the `dist/` folder. Vite uses `/78requests/` as the asset base for Pages. Other hosting providers can continue to serve the app at the domain root.

## Let backend developers test from the hosted frontend

For the complete backend setup, see [Backend team setup](backend-team-setup.md). The frontend is already hosted at <https://ayinachiso.github.io/78requests/>. A backend developer can run the API on their own computer and open the hosted app with this API override:

`https://ayinachiso.github.io/78requests/?apiBaseUrl=http%3A%2F%2Flocalhost%3A8080`

The override is read by the browser when the page loads. On that developer's computer, `localhost:8080` means their own API, so they do not need to clone or run the frontend. They still need to clone and start the backend repository, with Docker running. In the backend `.env`, set `FRONTEND_ORIGIN=https://ayinachiso.github.io` so its CORS policy allows the hosted frontend. The origin excludes the `/78requests/` path.

This setup uses the backend developer's local database, so other people will not see that developer's data. To have the whole team use the same live data and API without running the backend locally, the backend team needs to host a shared test API over HTTPS.

Without an `apiBaseUrl` override, the site uses the build-time `VITE_API_BASE_URL` value. Never set the hosted app's API address to `http://localhost:8080` as a build default, because each visitor's browser would send requests to their own computer.

When the backend team has a public HTTPS API address:

1. Add a GitHub Actions repository variable named `VITE_API_BASE_URL` with the API base address, such as `https://api.example.com`. Do not add `/api` to the end.
2. Re-run the **Deploy frontend to GitHub Pages** workflow from the Actions tab, or merge another change into `main` to rebuild with the variable.
3. Give the backend team the frontend origin `https://ayinachiso.github.io` so they can allow it in ASP.NET Core CORS. CORS uses the origin only, without the `/78requests/` path.

`VITE_API_BASE_URL` is public browser configuration. Never put passwords, JWT signing keys, database credentials, or other secrets in frontend variables.

## Deploying a change

Merge a pull request into `main`. GitHub Actions will build and publish the new frontend automatically. To publish the current `main` again without code changes, use **Actions → Deploy frontend to GitHub Pages → Run workflow**.
