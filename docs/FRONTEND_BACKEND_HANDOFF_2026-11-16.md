# Frontend Integration Guide — Backend Handoff (16 November 2026)

**Audience:** `apps/web` frontend team  
**Backend branch:** `feat/backend-appointments-task-access-handoff`  
**Commit:** `9ed8df5` — `feat(api): add appointments module and complete backend handoff`  
**Compare / PR:** https://github.com/Synergyfy/247gbsaffiliates/pull/new/feat/backend-appointments-task-access-handoff  
**Base URL (local):** `http://localhost:7088/api/v1`  
**Auth:** HttpOnly auth cookie or `Authorization: Bearer <jwt>`

This document describes the backend contracts that are now live on the handoff branch. It is written from the frontend integration perspective: what changed, what to call, what the payloads look like, how to handle empty/error states, and what is intentionally out of scope.

---

## 1. Summary of changes

| Area | Frontend impact |
|---|---|
| Appointments / consultant sessions | New `/appointments` API. Stop reading consultancy sessions from `/tasks?type=consultancy`. |
| Open task detail | `GET /tasks/:id` no longer 404s for open/unassigned tasks. The existing open-pool banner is now accurate. |
| Task list for pending users | `GET /tasks` returns `200` with an empty list instead of `403`. |
| Task attachments | Downloads are strictly authorized. Use authenticated `blob` requests, not unauthenticated links. |
| Profile update | Use `PATCH /users/profile`. All fields are optional. Skills are optional for non-agents. |
| Public directory | Only verified + active affiliates are returned. `mcomUserId` is available. |
| Currency | Fixed EUR for new task/wallet defaults. Legacy rows may still carry GBP/USD, so always render the `currency` field. |
| Account Manager projects | `status` filter is validated and applied by 247GBS. Invalid statuses return `400`. |
| Wallet | No withdrawal engine in 247GBS. `POST /wallet/withdraw` returns `409` directing the user to Central Hub. |
| Security | `POST /wallet/deposit` is admin-only. Affiliate evidence downloads require task authorization. |

---

## 2. Conventions

- All routes are under `/api/v1`.
- JSON payloads use `camelCase`.
- Timestamps are ISO 8601 strings in UTC. Format them for display in `Europe/London`; the backend does not infer a timezone from UK postcodes.
- Pagination shape is consistent:
  ```json
  { "items": [], "meta": { "total": 0, "page": 1, "lastPage": 0 } }
  ```
- Money:
  - Task `budget`, `businessChargePence`, `compensationPence` are **not** the same unit.
  - `budget` is a decimal amount (EUR).
  - `compensationPence` / `businessChargePence` are integer **pence** used by Central settlement.
  - Appointment conversion takes `budget` in EUR, not pence.
- Roles: `agent`, `consultant`, `account_manager`, `admin`.
- Task detail, acceptance and evidence endpoints enforce full qualification (verified + onboarded + assessed, plus skills for agents).
- Directory and profile endpoints are available to any authenticated user (the directory itself is public).
- Appointment endpoints are role-gated but do not currently re-check verification/onboarding, so the frontend should gate scheduling actions on `isQualified` from `GET /auth/profile`.

---

## 3. Appointments / Consultant Sessions

### 3.1 Why this exists

Consultant sessions are no longer tasks filtered by `type === 'consultancy'`. They have their own entity and API.

Replace frontend logic such as:

```ts
const sessions = tasks.filter((task) => task.type === 'consultancy');
```

with:

```ts
const { items: sessions, meta } = await apiClient.get('/appointments').then(r => r.data);
```

### 3.2 Types

```ts
export type AppointmentStatus =
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'RESCHEDULED';

export interface Appointment {
  id: string;
  /** Session owner. Normally a consultant, but agents/managers can also run sessions. */
  consultantId: string;
  /** Central Hub business id for the client. */
  clientBusinessId: string;
  title: string;
  notes: string | null;
  /** ISO 8601 UTC */
  scheduledAt: string;
  durationMinutes: number;
  meetingUrl: string | null;
  status: AppointmentStatus;
  /** Set after POST /appointments/:id/convert-to-task succeeds. */
  convertedTaskId: string | null;
  convertedAt: string | null;
  convertedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentList {
  items: Appointment[];
  meta: { total: number; page: number; lastPage: number };
}
```

### 3.3 Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/appointments` | List sessions for the current user. |
| `GET` | `/appointments/:id` | Session detail. |
| `POST` | `/appointments` | Schedule a session. |
| `PATCH` | `/appointments/:id` | Update notes, meeting link, schedule or status. |
| `POST` | `/appointments/:id/convert-to-task` | Convert session actions into a billable task. |

Qualification note:

- The API checks the caller's role, not their full qualification state.
- Gate create/update/convert actions in the UI with `isQualified === true` from `GET /auth/profile`. Pending users should still be able to view the empty sessions state, but not schedule new work.

---

### 3.4 `GET /appointments`

Query parameters:

| Param | Type | Notes |
|---|---|---|
| `page` | number | Default `1`. |
| `limit` | number | Default `20`, max `100`. |
| `status` | `AppointmentStatus` | Exact status filter. |
| `from` | ISO date/time | Inclusive lower bound on `scheduledAt`. |
| `to` | ISO date/time | Inclusive upper bound on `scheduledAt`. |
| `consultantId` | UUID | Account managers/admins only. |
| `clientBusinessId` | UUID | Filter by client business. |

Scoping rules:

- Agents and consultants are always scoped to their own sessions on the server.
- Passing another `consultantId` as an agent/consultant returns `403`.
- Account managers and admins can list across sessions. Pass `consultantId` / `clientBusinessId` to narrow the result.
- Results are ordered by `scheduledAt DESC`.

Example:

```http
GET /api/v1/appointments?status=SCHEDULED&from=2026-11-16T00:00:00.000Z&limit=20
```

Response:

```json
{
  "items": [
    {
      "id": "5876788f-9430-446b-a43a-f721cdb4a4ba",
      "consultantId": "6c90bc4d-8ff9-4c1e-b922-db2db4327cc0",
      "clientBusinessId": "11111111-1111-4111-8111-111111111111",
      "title": "Quarterly growth strategy review",
      "notes": "Review Q1 acquisition results.",
      "scheduledAt": "2027-03-01T10:00:00.000Z",
      "durationMinutes": 45,
      "meetingUrl": "https://meet.example.com/abc-defg-hij",
      "status": "SCHEDULED",
      "convertedTaskId": null,
      "convertedAt": null,
      "convertedByUserId": null,
      "createdAt": "2026-11-16T09:59:22.914Z",
      "updatedAt": "2026-11-16T09:59:22.914Z"
    }
  ],
  "meta": { "total": 1, "page": 1, "lastPage": 1 }
}
```

---

### 3.5 `GET /appointments/:id`

Returns the `Appointment`.

Authorization:

- The session owner (`consultantId === current user id`) can read it.
- Account managers and admins can read it.
- Everyone else receives `403`.

---

### 3.6 `POST /appointments`

Payload:

```ts
export interface CreateAppointmentPayload {
  /** Required for account managers/admins. Agents/consultants default to self. */
  consultantId?: string;
  clientBusinessId: string;
  title: string;
  notes?: string;
  scheduledAt: string;
  /** 15–480. Defaults to 60. */
  durationMinutes?: number;
  /** Must be a valid http(s) URL. */
  meetingUrl?: string;
}
```

Example:

```json
{
  "clientBusinessId": "11111111-1111-4111-8111-111111111111",
  "title": "Quarterly growth strategy review",
  "notes": "Review Q1 acquisition results and agree the next campaign brief.",
  "scheduledAt": "2027-03-01T10:00:00.000Z",
  "durationMinutes": 45,
  "meetingUrl": "https://meet.example.com/abc-defg-hij"
}
```

Behavior:

- Status starts as `SCHEDULED`.
- The server rejects overlapping active sessions for the same consultant with `409`.
- Agents/consultants cannot schedule sessions for another person.
- Account managers/admins must provide `consultantId`.
- The session owner may be an agent, consultant or account manager. The field name remains `consultantId` for compatibility.

Success: `201` with the created `Appointment`.

Conflict response:

```json
{
  "code": "APPOINTMENT_SLOT_UNAVAILABLE",
  "message": "This consultant already has a session during that time. Choose another slot.",
  "conflictingAppointmentId": "5876788f-9430-446b-a43a-f721cdb4a4ba"
}
```

Frontend guidance:

- Show the conflict inline near the date/time field.
- Do not retry the same slot automatically.
- Offer the user the next available time or let them pick another.

---

### 3.7 `PATCH /appointments/:id`

Every field is optional.

```ts
export interface UpdateAppointmentPayload {
  title?: string;
  notes?: string;
  scheduledAt?: string;
  durationMinutes?: number;
  meetingUrl?: string;
  status?: AppointmentStatus;
}
```

Behavior:

- Changing `scheduledAt` or `durationMinutes` re-runs the conflict check.
- Reactivating a `CANCELLED` session into an active status also re-runs the conflict check.
- Cancelled sessions release their slot.
- Setting `status: 'CANCELLED'` is always allowed.
- A successful reschedule does **not** automatically set `status` to `RESCHEDULED`; set it explicitly if the UI needs that state.

Known limitation:

- `meetingUrl` can be replaced with another valid URL, but cannot currently be cleared via an empty value because the DTO validates URL format. Omit the field to keep the existing link.

---

### 3.8 `POST /appointments/:id/convert-to-task`

Payload:

```ts
export interface ConvertAppointmentPayload {
  title?: string;
  description?: string;
  /** Fixed budget in EUR. Minimum 5. */
  budget: number;
  assignedAgentId?: string;
  dueDate?: string;
  requiredSkills?: string[];
  /** Optional: create the task inside a Central Hub project. */
  centralProjectId?: string;
}
```

Behavior:

- Creates a real 247GBS task assigned to `assignedAgentId` when supplied.
- Forces `currency: 'EUR'`.
- Links the task to the appointment's `clientBusinessId`.
- If `centralProjectId` is supplied, the task is created in Central Hub through the existing project bridge.
- Stores `convertedTaskId`, `convertedAt` and `convertedByUserId` on the appointment.
- If `assignedAgentId` is omitted, the task is created in the open pool.
- A cancelled appointment cannot be converted (`400`).
- Only one task can be created per appointment.

Success: `201`

```json
{
  "appointment": { "...": "...", "convertedTaskId": "e9d1311c-e12b-45f2-b225-a6593c5bb3fd" },
  "task": { "id": "e9d1311c-e12b-45f2-b225-a6593c5bb3fd", "status": "assigned", "currency": "EUR" }
}
```

Duplicate conversion: `409`

```json
{
  "code": "APPOINTMENT_ALREADY_CONVERTED",
  "message": "This appointment has already been converted into a task. Open the existing task to update it.",
  "taskId": "e9d1311c-e12b-45f2-b225-a6593c5bb3fd"
}
```

Frontend guidance after success:

- Invalidate the appointment query cache.
- Invalidate task queries.
- Navigate to the created task or show a link using `task.id`.
- Disable the convert CTA when `convertedTaskId` is non-null.

---

## 4. Tasks

### 4.1 `GET /tasks`

Response remains:

```json
{ "items": [], "meta": { "total": 0, "page": 1, "lastPage": 0 } }
```

Behavior change:

- Pending, rejected or otherwise unqualified affiliates now receive `200` with an empty list.
- Do **not** show a "failed to load tasks" error banner for this case. Show the normal empty state plus the verification/onboarding guidance already available from `GET /auth/profile`.

### 4.2 `GET /tasks/:id`

Behavior change:

- A qualified affiliate can now open an **open/unassigned** task to preview its title, description, requirements, deliverables, budget and due date.
- Previously this returned `404`.
- Assigned tasks remain visible only to the assignee, the assignee email match, the coordinating account manager, or an admin.
- Pending/rejected affiliates still receive `403` with the structured qualification payload.

Open-pool acceptance:

- Viewing an open task is supported.
- Self-claiming is not part of this release. The existing frontend message is correct: an administrator/account manager assigns it before the affiliate can accept it.
- Keep the "Accept task" action disabled while `task.status === 'open' && !task.assignedAgentId`.

### 4.3 Task attachments

Routes:

- `POST /tasks/:id/attachments` — upload.
- `GET /tasks/attachments/:filename` — download.

Authorization:

- Assigned affiliate: allowed.
- Coordinating account manager: allowed.
- Admin: allowed.
- Any other affiliate, including someone viewing an open task: `404`.

Frontend guidance:

- Do not render evidence links that rely on unauthenticated access.
- Prefer an authenticated blob download:

```ts
const response = await apiClient.get(`/tasks/attachments/${filename}`, {
  responseType: 'blob',
});
const url = URL.createObjectURL(response.data);
// trigger download, then URL.revokeObjectURL(url)
```

- If the app uses cookie auth only, a normal link can work, but the blob approach is safer and works with bearer tokens.

---

## 5. Profile and onboarding

### 5.1 `PATCH /users/profile`

This is the supported self-service profile endpoint.

Payload — all fields optional:

```ts
export interface UpdateProfilePayload {
  firstName?: string;
  lastName?: string;
  bio?: string;
  phone?: string;
  postcode?: string;
  /** Alias accepted for the verification form. */
  postalCode?: string;
  city?: string;
  region?: string;
  country?: string;
  profileImage?: string;
  portfolioUrl?: string;
  timezone?: string;
  currency?: string;
  languages?: string[];
  skills?: string[];
}
```

Key behavior:

- Omitting `skills` is valid for every role.
- `skills: []` is accepted for every role.
- Agents remain unqualified until they have at least one skill, but that is a qualification state, not a validation error.
- Consultants and account managers do not need skills to be qualified.
- Postcode is normalized to uppercase.
- Comma-containing list values are normalized because the backend stores skills/languages as a comma-separated list.
- The response is the same sanitized profile shape returned by `GET /auth/profile`, including `isQualified` and `qualification.missing`.

Important:

- Use `/users/profile`, not `/users/me`. `/users/me` is not implemented.
- `PATCH /users/skills` still exists for a skills-only update, but the profile endpoint is sufficient for normal onboarding/profile forms.

### 5.2 `GET /auth/profile`

Continue to treat this as the source of truth for:

- `isOnboarded`
- `isQualified`
- `verificationStatus`
- `isQuizPassed`
- `skills`
- `qualification.requirements[]`
- `qualification.missing[]`

Suggested UI rules:

- `verificationStatus === 'pending'` → "Awaiting administrator verification."
- `verificationStatus === 'rejected'` → show rejection reason and resubmission CTA.
- `isOnboarded === false` → show the remaining `qualification.missing` items.
- `isQualified === true` → enable work/session actions according to role.

### 5.3 Onboarding skill step

The role-based skip is confirmed backend-side:

- Agent → bio/profile + quiz + at least one skill.
- Consultant → bio/profile + quiz; no skills required.
- Account Manager → bio/profile + quiz; no skills required.

Do not send a skills step for consultants or account managers.

---

## 6. Public directory

`GET /users/directory` is public.

New behavior:

- Only `status === 'active'` and `verificationStatus === 'verified'` affiliates are returned.
- `mcomUserId` and `centralUserId` are included in each item.
- `hourlyRate` is still present for legacy display, but it is no longer part of task assignment or pricing. Do not present it as the current fixed-price model.

Existing supported filters:

- `postcode`
- `radius`
- `role` / `roles` (comma-separated)
- `search`
- `limit`

Item fields include:

- `id`, `mcomUserId`, `centralUserId`
- name/role/profile fields
- `skills`, `languages`, `timezone`
- `verificationStatus`, `isOnboarded`, `isQuizPassed`
- `assessmentScore`, `latestAssessmentBand`
- `completedTasksCount`, `activeTasksCount`
- `onTimeRate`, `averageResponseTimeHours`
- distance fields when a postcode is supplied

Frontend guidance:

- Do not show pending/unverified affiliates in Find Affiliates results.
- Use `id` for 247GBS calls; it is also safe to pass `mcomUserId` to Central-facing flows.
- The backend resolves local ids to Central ids for Account Manager delegation, so the existing `assigneeUserId` contract can keep using the directory `id`.

---

## 7. Account Manager: managed projects status filter

`GET /account-manager/managed-projects`

Accepted `status` values:

- `ACTIVE`
- `COMPLETED`
- `ON_HOLD`
- `ARCHIVED`

Behavior:

- 247GBS strips `status` before forwarding to Central Hub and filters the returned projects in memory.
- `total` / `count` and pagination metadata are updated to the filtered count.
- Invalid values return `400`:

```json
{
  "code": "INVALID_PROJECT_STATUS",
  "message": "Project status must be one of: ACTIVE, COMPLETED, ON_HOLD, ARCHIVED."
}
```

Caveat:

- Central Hub still needs its own DTO fix (`AffiliateProjectController` validating against `AffiliateProjectStatus`). Until that lands, status filtering is applied to the returned Central page rather than globally across all pages. Keep pagination expectations conservative while this interim fix is active.

Frontend guidance:

- Send only the four project statuses.
- Do not send task statuses such as `IN_PROGRESS` or `REVISION_REQUESTED` to this endpoint.
- Handle `400 INVALID_PROJECT_STATUS` as a client bug, not a server outage.

---

## 8. Wallet

### 8.1 No withdrawal engine in 247GBS

`POST /wallet/withdraw` always returns:

```json
{
  "code": "WITHDRAWALS_CENTRAL_ONLY",
  "message": "Withdrawals are managed in Central Hub. Open your MCOM wallet in Central Hub to request a payout."
}
```

Status: `409`.

Frontend guidance:

- Do not build a withdrawal form.
- Route the CTA to:
  ```
  `${NEXT_PUBLIC_CENTRAL_HUB_URL}/dashboard/wallet`
  ```

### 8.2 Deposit

`POST /wallet/deposit` is admin-only. Affiliates calling it receive `403`.

Do not expose it in affiliate UI.

### 8.3 Wallet data

- `GET /wallet/mcom` remains the read-through proxy for Central Hub balances, holds, transactions and referral earnings.
- Central Hub remains the source of truth for money.
- 247GBS does not maintain a second payout ledger.

---

## 9. Currency

- New task `currency`, `compensationCurrency`, `businessChargeCurrency` and wallet `currency` default to `EUR`.
- Existing historical rows may still contain `GBP` or `USD`. The currency default migration intentionally does not rewrite settled amounts.
- Always render the `currency` value returned by the API. Do not hardcode `€` for legacy rows until a data backfill is agreed.
- `hourlyRate` is legacy display data. It is not used for task assignment or appointment conversion.
- Appointment conversion always creates tasks in EUR.

---

## 10. Error and empty-state matrix

| HTTP | Code | Meaning | Frontend handling |
|---|---|---|---|
| `200` | — | `GET /tasks` for an unqualified affiliate | Normal empty state, not an error. |
| `400` | `INVALID_PROJECT_STATUS` | Project status filter is not one of the four project statuses. | Fix the query; show a generic filter error. |
| `403` | `VERIFICATION_PENDING` | Admin verification is still pending. | Show verification-pending copy and profile CTA. |
| `403` | `VERIFICATION_REJECTED` | Verification was rejected. | Show reason and resubmission CTA. |
| `403` | `ONBOARDING_REQUIRED` | Profile/assessment/skills incomplete. | Use `qualification.missing` from `GET /auth/profile`. |
| `403` | `AFFILIATE_QUALIFICATION_REQUIRED` | Generic qualification gate. | Same as above. |
| `403` | `AFFILIATE_ROLE_REQUIRED` | Role cannot access delegated work. | Hide/disable the feature for the role. |
| `404` | — | Task/appointment not found or not authorized. | Show a neutral "not available" state. |
| `409` | `APPOINTMENT_SLOT_UNAVAILABLE` | Consultant already booked. | Inline slot conflict message. |
| `409` | `APPOINTMENT_ALREADY_CONVERTED` | Appointment already has a task. | Deep-link to `taskId`. |
| `409` | `WITHDRAWALS_CENTRAL_ONLY` | Withdrawal attempted in 247GBS. | Redirect to Central Hub wallet. |
| `409` | `CENTRAL_TASK_ASSIGNMENT_REQUIRED` | Central-managed task reassigned locally. | Send user to the AM workspace. |
| `409` | `CENTRAL_ACCOUNT_NOT_LINKED` / `AFFILIATE_CENTRAL_ACCOUNT_NOT_LINKED` | Missing Central Hub link. | Show linking/SSO guidance. |
| `503` | `CENTRAL_UNAVAILABLE` | Central Hub is unreachable. | Retry state, not an empty list. |

---

## 11. Recommended frontend work items

1. **Consultant Sessions page**
   - Replace task filtering with `GET /appointments`.
   - Add create/edit modal using the documented payloads.
   - Handle `409 APPOINTMENT_SLOT_UNAVAILABLE` inline.
   - Add convert-to-task modal with EUR budget, optional assignee and optional CHS project.
   - Disable conversion when `convertedTaskId` is present.

2. **Agent/consultant task detail**
   - Confirm open/unassigned tasks load instead of crashing.
   - Keep "Accept task" disabled until assigned.
   - Replace unauth attachment links with authenticated blob downloads.

3. **Onboarding/profile**
   - Switch any `/users/me` call to `/users/profile`.
   - Stop sending/requiring skills for consultants and account managers.
   - Drive the completion UI from `qualification` on `GET /auth/profile`.

4. **Find Affiliates**
   - Remove unverified results assumptions.
   - Use `mcomUserId` where Central-facing identifiers are needed.
   - Stop presenting `hourlyRate` as current pricing.

5. **Account Manager projects**
   - Restrict the status control to `ACTIVE`, `COMPLETED`, `ON_HOLD`, `ARCHIVED`.
   - Handle `400 INVALID_PROJECT_STATUS` explicitly.
   - Keep pagination conservative until CHS validates project statuses.

6. **Wallet**
   - Keep the Central Hub deep link as the only withdrawal path.
   - Never expose the admin deposit endpoint in affiliate UI.

---

## 12. Deployment notes

- Apply both migrations before deploying with `DB_SYNC=false`:
  - `apps/api/migrations/202611120001_add_appointments.sql`
  - `apps/api/migrations/202611120002_standardize_currency_eur.sql`
- No new environment variables are required.
- Central Hub still needs its `AffiliateProjectController` status DTO fix in the `McomSolutions` repository. The 247GBS interim filter is already deployed in this branch.
- No new notification subsystem was added. Continue using the existing messaging inbox.
- No payout/withdrawal engine was added. Central Hub remains the money master.

---

## 13. Runtime verification already performed

The backend branch was started against local Postgres and these paths were exercised with real JWTs:

- appointment create/list/detail/update
- overlapping slot create → `409`
- reschedule into occupied slot → `409`
- convert-to-task → `201`, EUR task linked to client business
- duplicate conversion → `409`
- open task detail as qualified agent → `200`
- assigned task detail as another agent → `404`
- pending user task list → `200` empty
- pending user task detail → `403`
- profile update without skills → `200`
- directory only returns verified users with `mcomUserId`
- open-task attachment as open-pool agent → `404`; as admin → `200`
- affiliate wallet deposit → `403`
- withdrawal → `409`
- managed-project invalid status → `400`
- managed-project valid status → `200` through the CHS bridge

Build and test status:

- API build: passing
- API tests: 11 suites, 77 tests passing

---

## 14. Known limitations / follow-ups

- `meetingUrl` cannot be cleared through the current PATCH contract.
- Appointment status transitions are permissive; the frontend should guide users with sensible actions.
- Account managers/admins see all appointments when unfiltered; there is no manager-business scoping on appointments yet.
- Managed-project status filtering is page-local until CHS fixes its project status DTO.
- `PATCH /users/me` is not implemented; use `PATCH /users/profile`.
- Open tasks are viewable but not self-claimable; assignment remains an admin/AM action.
