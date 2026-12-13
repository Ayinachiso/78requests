# 78 Requests PWA hosting handoff

## Frontend setup

The frontend now includes a web app manifest, 192 px and 512 px install icons (including a maskable icon), an iPhone/iPad touch icon, and a service worker. The service worker provides an offline app shell and caches same-origin static files. It deliberately does not cache `/api` responses, including authentication, requests, or payments.

1. Build the Vite app for production and deploy the contents of `dist/` to a stable public URL over HTTPS.
2. Set `VITE_API_BASE_URL` in the frontend build environment to the public API **origin**, for example `https://api.example.com` (no `/api` suffix or path). Vite embeds this value during the build, so rebuild after changing it.
3. Configure the static host to serve `index.html` for frontend routes, keep the service worker on the same origin and within the app's path scope, and serve `service-worker.js` as JavaScript. Allow the browser to revalidate `index.html`, `manifest.webmanifest`, icons, and `service-worker.js`; hashed files under `assets/` may use long-lived immutable caching. If the service worker's caching logic changes, increment `CACHE_NAME` in `public/service-worker.js`.
4. Deploy the API at a public HTTPS address too. The frontend and API can be on different hosts; they do not need to share one server. An HTTPS frontend cannot call an HTTP API in normal browsers.

## Backend / cross-origin setup

No backend endpoint is required just to install the PWA. Because the app calls the API from the browser, configure API CORS to allow the exact production frontend origin, the methods the app uses, and the `Authorization`, `Content-Type`, and `DPoP` headers. The frontend sends credentials for refresh and sign-out, so the API must allow credentials for that explicit origin. If the refresh cookie is cross-site, set it as `Secure; HttpOnly; SameSite=None` and confirm its domain and path match the refresh endpoint. Do not use wildcard origins together with credentialed requests.

Push notifications are separate work: only if wanted, the backend needs VAPID Web Push support and authenticated endpoints to register, update, and remove each user's push subscription.

## Go-live checks

- Open `/manifest.webmanifest` and each icon URL on the hosted domain; confirm they return successfully.
- In browser developer tools, confirm the service worker is active at the app's URL scope and the install prompt/menu is available.
- Try Chrome or Edge on desktop and Android. On iPhone/iPad, open the HTTPS site in Safari, choose **Share → Add to Home Screen**; iOS uses this manual flow.
- Open the installed app, sign in, refresh the session, and exercise a normal request against the hosted API. Confirm CORS and refresh-cookie behavior from the real hosted origins.
- Test an offline launch if desired. The static app shell can load offline, but live account data and all API actions still require the backend and a network connection.

The frontend was verified locally from a production build. A public HTTPS deployment and real-device installation still need to be checked after hosting.
