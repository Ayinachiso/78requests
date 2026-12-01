# 78 Requests frontend and ASP.NET Core handoff

This guide tracks the frontend/backend integration boundary for 78 Requests. The dashboards load live records from the ASP.NET Core API and show empty states when the API returns no records. Do not seed demo rows in the frontend or treat frontend display state as the source of truth.

## Current frontend status

| Product area | Frontend status |
| --- | --- |
| Authentication | Login, current-user lookup, first-login password change, invitation acceptance, token refresh, and logout use the current `/api/auth/*` routes. Tokens stay in memory. The current access token remains valid after a password change; refresh tokens are revoked. |
| Users and roles | User list, profile editing, invitation creation/resend, suspend/reactivate/deactivate, role assignment/removal, role creation, and role permission updates use documented API routes. Backend authorization remains authoritative. |
| Organization and settings | Departments and positions populate selectors. Settings, invitation expiry/reminder settings, and Super Admin handover are connected in the Settings screen. |
| Audit log | The Audit Log screen loads the current paginated API response and searches/filter events locally. JSON old/new audit values are not rendered as raw payloads. |
| Requests and approvals | Employee request lists/details, request submission, approver queues, and approval decisions use `/api/requests`, `/api/procurement-requests`, `/api/general-requests`, and `/api/approvals` routes. Active request categories for staff are read from `/api/request-categories`. |
| Finance | Payment queue, payment recording, receipt checks, reconciliation, refunds, and payment breakdown call `/api/finance/*` routes. The UI reports the API result; it does not mark a payment successful locally. |
| Notifications | Updates and unread counts use `/api/notifications` routes. |
| Password reset and MFA | No password-reset or MFA endpoints exist in the current API. The UI does not simulate a successful reset or MFA flow. |
| Employee procurement | Home, request list, three-step request form, request details, receipt upload preview, and updates under `src/pages/employee/`. |
| Approval workflow | Approver home, approval queue, request review, decision confirmation, own requests, and updates under `src/pages/approver/`. |
| Finance | Finance home, payments, payout review, result, breakdown, own requests, and updates under `src/pages/finance/`; no payment is sent. |
| Notifications, accessibility controls, PWA installation/offline | Product requirements remain to be confirmed and integrated. Theme and responsive navigation are local UI preferences. |

Sidebar, theme, and accessibility preferences are local UI state. The Super Admin tour is paused. Password reset and MFA are unavailable until the backend publishes those endpoints.

## Current integration files

- `src/services/apiClient.js` reads `VITE_API_BASE_URL`, sends the in-memory bearer token, rotates access/refresh tokens using `/api/auth/refresh`, retries one expired-token request, and surfaces API error messages.
- `src/services/authApi.js` implements login, current-user lookup, password change, invitation acceptance, and logout/revocation using documented routes.
- `src/services/managementApi.js` wraps users, roles, permissions, organization lookups, settings, availability, and Super Admin handover. User, role, and settings screens call these methods.
- `src/services/auditApi.js` wraps the paginated audit log and action lookup.
- `src/services/workflowApi.js` wraps request categories, requests, attachments, approval decisions, finance actions, and notifications.
- `src/services/useApiResource.js` handles loading, errors, and empty API responses without substituting local fixtures.
- `.env.example` documents the public API origin and auth endpoint path overrides. Values prefixed with `VITE_` are included in browser code and must never contain secrets.

The integration follows the backend controllers and DTOs, camelCase JSON, bearer-token handling, and paged responses. For local development, Vite proxies `/api` to `VITE_API_BASE_URL`; production uses `VITE_API_BASE_URL` directly. The API repository now includes `GET /api/request-categories`, which returns active categories to users with `submit_request`. Its admin configuration routes remain restricted to `configure_workflow`.

## Endpoint and screen inventory to agree

The current route and DTO source of truth is the backend's `docs/frontend-guide.md` and Scalar/OpenAPI. The product areas below are connected to those documented endpoints.

| Product area | Operations the UI will need |
| --- | --- |
| Authentication and access provisioning | Admin creates a user record, assigns scope/roles, sends/resends/revokes an invite; invitee verifies identity, sets credentials/MFA, and activates; sign-in/out and current-user context. |
| User and organization management | List/search/filter people; create/update/suspend/reactivate/deactivate accounts; departments, roles, permissions, reporting lines, delegation, availability, and security settings. |
| Employee procurement | Create/save/submit a draft; list and view own requests; upload a receipt; report unused funds/refunds; track request and reconciliation status. |
| Approval workflow | Show the current user's approval queue and request history; approve, reject with required reason, or return for revision; show the route, current decision, and comments; set availability and authorized delegation. |
| Finance | List fully approved requests; filter by department; record payment status/transaction; reconcile receipts; review outstanding refunds. Any actual payment action needs a separately reviewed financial workflow and must not be simulated by a UI-only status change. |
| Notifications | List unread/read in-app notifications, mark read, and receive server-produced reminders. |
| Audit and history | List/filter audit events and request history. The server creates immutable audit records for security, access, approval, payment, reconciliation, and refund actions. |

Agree which operations can be batched, paged, sorted, filtered, and searched on the server. The UI should not be the source of truth for authorization, route selection, payment state, or audit history.

## Data contract recommendations

Field names below describe what the current or planned UI needs. They are an integration checklist, not a final C# DTO specification.

| Record | Fields to agree |
| --- | --- |
| Current user/session | Stable user ID, display name, company email, role/scope claims, permissions, MFA state, and session expiry/refresh behavior. Never infer authorization from the React route. |
| Person | Stable ID, full name, company email, department, job position, assigned role/scope, account status, availability, and timestamps. |
| Procurement request | Stable ticket ID (for example `PR-ENG-0001`), requester, category, item/specification, amount and currency, justification, attachments, current status, approver route/history, comments/rejection reason, and timestamps. |
| Approval decision | Request ID, actor, decision, reason/comment, step/order, any required verification result, and server timestamp. |
| Payment/reconciliation/refund | Request ID, authorized actor, amount/currency, transaction reference/status, receipt reference, reconciliation result/difference, refund amount/status, and timestamps. |
| Audit event | Event ID, timestamp, actor, action, target record, result, and any permitted context. Define field-level redaction for sensitive data. |
| Notification | ID, recipient, type, message/reference, read state, created time, and related request/user ID. |
| Organization configuration | Department/role IDs, permission grants, hierarchy, approved categories/thresholds, delegates, bypass/mandatory steps, and effective dates. |

Use timezone-aware ISO 8601 timestamps. Agree whether monetary values are serialized as decimal strings or JSON numbers, the currency field, and rounding rules before wiring payment data. Define pagination and a consistent JSON property casing in the OpenAPI document; map C# DTOs to the UI's camelCase names in the adapter if necessary.

## Business rules recorded in the PRD

- Access is internal and invitation-based by default. Public self-registration is disabled unless the organisation approves it.
- The backend must enforce role-based access plus department/request-level scope on every operation. A hidden button or client-side check is not an authorization boundary.
- User lifecycle: Created → Invited → Active; later states include Suspended and Deactivated. Invitation links are one-time and expire after 72 hours. Suspension signs the user out on all devices. Every access/role action is audited.
- Request states: Draft, Pending approval, Returned for revision, Rejected, Approved, Awaiting Payment, Paid, Awaiting Reconciliation, and Completed. Agree enum/wire values with the frontend before implementation; display labels can be mapped separately.
- The server derives the approver route from the approved category, hierarchy, amount threshold, and availability/delegation rules. A rejection requires a reason, stops later approval steps, notifies the requester, and is recorded in the audit history.
- A mandatory final approver cannot be skipped solely due to unavailability. Only formally authorised delegates and approved bypass rules can change the route.
- The final category list, thresholds, exact bypass rules, and some mandatory-approver details are still undecided. Treat any values in the prototype as examples only; do not seed them as production policy.
- Five-day reminder timing and device-based biometric/passkey verification for final approval are proposed PRD requirements. Confirm their precise behavior, security policy, and rollout phase with the product owners.

## Error, authentication, and security agreement

- Publish the ASP.NET Core OpenAPI specification as the source of truth for paths, verbs, request/response DTOs, and status codes.
- Keep both bearer and refresh tokens in memory only, send the bearer token in `Authorization`, and do not move production passwords or tokens into browser storage. The current API supports refresh rotation and logout/revocation.
- Return clear validation errors and agree behavior for unauthorized, forbidden, conflict, rate-limit, and server errors. ASP.NET Core `ProblemDetails` is supported by the shared helper for JSON failures.
- Keep secrets server-side. Never put database credentials, signing keys, privileged API tokens, or payment credentials in frontend environment variables.
- Re-check permissions server-side for reads and writes; avoid returning sensitive fields outside the user's scope. Make state-changing operations safe against retries/double submission where appropriate.
- Define upload limits, accepted receipt types, storage location, malware scanning, and access checks before implementing document upload.

## Integration sequence

1. Run the API locally with Docker, keep its `FRONTEND_ORIGIN` set to the exact Vite origin, and set frontend `VITE_API_BASE_URL` to the API origin. Vite proxies local `/api` calls to this target.
2. Validate sign-in, first-login password change, invitation acceptance, user management, role updates, settings, handover, and audit against seeded non-production users.
3. Confirm new or changed request, approval, finance, receipt, refund, and notification contracts in Scalar/OpenAPI, then update `workflowApi.js` and the relevant screen adapters.
4. Add MFA and password reset only when their routes and security behavior are published.
5. Verify role/scope restrictions and workflow transitions with direct API requests as well as the UI. Keep credentials and production user data out of source control.
