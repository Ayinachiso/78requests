# 78 Requests frontend and ASP.NET Core handoff

This guide tracks the frontend/backend integration boundary for 78 Requests. The frontend has working API integration for the backend operations listed below, with other product areas remaining prototypes until their endpoints are available. Do not treat sample records or prototype actions as live system data.

## Current frontend status

| Product area | Frontend status |
| --- | --- |
| Super Admin user list and invitations | `GET /api/users`, `POST /api/users`, `POST /api/users/{id}/resend-invitation`, and `GET /api/departments` are used by the Users page and invite form. Other user actions remain prototypes. |
| Authentication | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password`, and `POST /api/auth/accept-invitation` are integrated in `src/services/authApi.js`. Bearer access tokens stay in memory. |
| Super Admin overview, roles/workflow, audit log, and requests | Overview and remaining pages still use sample records and placeholder actions. Role, position, and invitation-setting endpoints are available but not yet connected to page controls. |
| Password reset, logout/revocation, MFA | Not implemented in the current backend API. The frontend reports these as unavailable and does not call assumed routes. |
| Employee procurement | Home, request list, three-step request form, request details, receipt upload preview, and updates under `src/pages/employee/`. |
| Approval workflow | Approver home, approval queue, request review, decision confirmation, own requests, and updates under `src/pages/approver/`. |
| Finance | Finance home, payments, payout review, result, breakdown, own requests, and updates under `src/pages/finance/`; no payment is sent. |
| Notifications, accessibility controls, PWA installation/offline | Product requirements remain to be confirmed and integrated. Theme and responsive navigation are local UI preferences. |

The UI identifies screens that still use sample data. Approval, upload, payout, audit, and most configuration actions do not call the backend; the payout preview does not transfer funds. Sidebar and theme preferences are stored in this browser only. The Super Admin tour is paused.

## Current integration files

- `src/services/apiClient.js` reads `VITE_API_BASE_URL`, sends the in-memory bearer token when present, and surfaces API error messages.
- `src/services/authApi.js` implements login, current-user lookup, first-login password change, and invitation acceptance using the routes and DTOs in `docs/frontend-guide.md`.
- `src/services/managementApi.js` wraps documented user, role, lookup, and invitation-setting endpoints. The Users page currently uses list/create/resend and the department lookup; other methods are ready for upcoming UI work.
- `src/services/superAdminDashboardApi.js` and `src/services/procurementWorkflowApi.js` are unconnected scaffolds for endpoints not yet present.
- `src/data/superAdminDemoData.js` contains prototype fixtures for screens that are not API-backed.
- `.env.example` documents the public API origin and auth endpoint path overrides. Values prefixed with `VITE_` are included in browser code and must never contain secrets.

The integration currently matches the backend guide's paths, camelCase DTOs, bearer-token handling, and paged user response. The backend does not currently implement the full procurement workflow or MFA. Do not treat prototype URLs or sample thresholds as production policy.

## Endpoint and screen inventory to agree

These are product operations for the teams to map to actual ASP.NET Core routes in Swagger/OpenAPI. They are not proposed route paths.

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
- Keep the short-lived bearer token in memory only, send it in the `Authorization` header, and do not move production passwords or tokens into browser storage. Agree refresh and logout/revocation behavior when those endpoints are added.
- Return clear validation errors and agree behavior for unauthorized, forbidden, conflict, rate-limit, and server errors. ASP.NET Core `ProblemDetails` is supported by the shared helper for JSON failures.
- Keep secrets server-side. Never put database credentials, signing keys, privileged API tokens, or payment credentials in frontend environment variables.
- Re-check permissions server-side for reads and writes; avoid returning sensitive fields outside the user's scope. Make state-changing operations safe against retries/double submission where appropriate.
- Define upload limits, accepted receipt types, storage location, malware scanning, and access checks before implementing document upload.

## Integration sequence

1. Run the API locally with Docker, set its `FRONTEND_ORIGIN` to the exact Vite origin, and set frontend `VITE_API_BASE_URL` to the API origin.
2. Validate sign-in, first-login password change, invitation acceptance, and user management against seeded non-production users.
3. Backend publishes endpoints and examples for procurement requests, approvals, finance, notifications, and audit; then wire those pages using server-authoritative states.
4. Connect roles, departments, positions, and invitation settings to their existing endpoints with loading, empty, error/retry, and success states.
5. Implement MFA, logout/revocation, and password reset only when their routes and security behavior are published.
6. Verify role/scope restrictions and workflow transitions with direct API requests as well as the UI. Keep credentials, real financial transactions, and production user data out of mock fixtures.
