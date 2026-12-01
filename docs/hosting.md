# Hosting the frontend

The React app is built by Vite and can be hosted as a static site. GitHub Actions builds and publishes it to GitHub Pages whenever changes are merged into `main`.

## Enable GitHub Pages

1. Open the repository's **Settings → Pages**: <https://github.com/Ayinachiso/78requests/settings/pages>.
2. Under **Build and deployment**, select **GitHub Actions** as the source.
3. The first deployment starts after the workflow file is pushed to `main`. Open the repository's **Actions** tab to follow it.
4. The site address will be <https://ayinachiso.github.io/78requests/>.

The GitHub Actions workflow installs the locked npm dependencies, runs the Vite production build, and publishes the `dist/` folder. Vite uses `/78requests/` as the asset base for Pages. Other hosting providers can continue to serve the app at the domain root.

## While the backend is still local

No production API environment variable is needed to publish the frontend. The login and app screens will load, but API-backed features cannot sign in or fetch company data until the API is reachable from the public internet. Do not set the deployed app to `http://localhost:8080`; that would point each visitor's browser at their own computer.

When the backend team has a public HTTPS API address:

1. Add a GitHub Actions repository variable named `VITE_API_BASE_URL` with the API base address, such as `https://api.example.com`. Do not add `/api` to the end.
2. Re-run the **Deploy frontend to GitHub Pages** workflow from the Actions tab, or merge another change into `main` to rebuild with the variable.
3. Give the backend team the frontend origin `https://ayinachiso.github.io` so they can allow it in ASP.NET Core CORS. CORS uses the origin only, without the `/78requests/` path.

`VITE_API_BASE_URL` is public browser configuration. Never put passwords, JWT signing keys, database credentials, or other secrets in frontend variables.

## Deploying a change

Merge a pull request into `main`. GitHub Actions will build and publish the new frontend automatically. To publish the current `main` again without code changes, use **Actions → Deploy frontend to GitHub Pages → Run workflow**.
