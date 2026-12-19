# PulseWatch

An API uptime and latency monitor built with MongoDB, Express, React and Node.js.

## The problem

Small teams often learn that an API is down only when a user complains. PulseWatch requests your
URLs on a schedule, records each result, and shows when a service went down, when it recovered
and how fast it usually answers.

## Features

- Create, edit, pause and delete monitors (URL, interval, expected status, timeout, failure threshold)
- Background checks, plus a "Check now" button
- An incident opens after N failures in a row and closes on the next success
- Uptime %, average and 95th percentile response time for 1 hour, 24 hours or 7 days
- Latency chart, recent checks and incident history
- Field-level validation errors, and loading, empty and error states
- Protection against server-side request forgery (SSRF)

## Screenshots

![Dashboard with one monitor down](docs/screenshots/dashboard.png)

![Monitor detail after recovery](docs/screenshots/detail.png)

<img src="docs/screenshots/mobile.png" alt="Dashboard on a narrow screen" width="300">

## Technologies

| Part | Used |
|---|---|
| Frontend | React, React Router, Vite, a hand-written SVG chart |
| Backend | Node.js, Express 5, Mongoose |
| Database | MongoDB |
| Tests | Node's built-in test runner, Supertest, mongodb-memory-server |

## Architecture

```mermaid
flowchart LR
  UI[React app] -->|REST /api| Routes --> Controllers --> Services --> Models --> DB[(MongoDB)]
  Scheduler --> Services
  Services -->|checked HTTP request| Target[Monitored URLs]
```

```
server/src/
  routes/       URL to controller mapping
  controllers/  HTTP in and out, no business rules
  validators/   input validation
  services/     checks, incidents, statistics, scheduler, URL safety
  models/       Monitor, Check, Incident
  middleware/   central error handling
server/tests/   unit and API tests
client/src/     api, components, hooks, pages
```

## Design decisions

- **SSRF protection.** Users choose which URL the server requests. Private, loopback, link-local
  and cloud metadata addresses are rejected, redirects are not followed, and the request connects
  to the exact IP address that was validated, which prevents DNS rebinding.
- **One open incident per monitor** is enforced by a partial unique index, so two checks that
  finish together cannot create duplicates.
- **The scheduler claims work atomically.** Finding a due monitor and moving its next check time
  happen in one `findOneAndUpdate`.
- **Failures are counted with `$inc`**, so concurrent checks cannot lose an update.
- **Old checks expire** after 7 days through a TTL index.
- **"No data" is `null`, not 0 %**, so a new monitor does not look broken.

## Setup

Requires Node.js 20.19 or newer.

```bash
npm run install:all
```

**Option A: no database setup** (data is lost when the server stops)

```bash
cd server
npm run dev:memory
```

The first run downloads a MongoDB binary, so it takes longer.

**Option B: your own MongoDB or MongoDB Atlas**

```bash
cd server
cp .env.example .env    # then set MONGODB_URI
npm run dev
```

**Option C: demo mode** (no database setup, with three fake APIs to monitor)

```bash
cd server
npm run demo
```

| Demo URL | Behaviour |
|---|---|
| `http://127.0.0.1:4100/orders` | Always healthy |
| `http://127.0.0.1:4100/payments` | Healthy until you open `/toggle` |
| `http://127.0.0.1:4100/reports` | Takes 4 seconds, so a 2000 ms timeout fails |

Demo mode exempts only `127.0.0.1:4100` from the private address block. It is off otherwise.

Then, in a second terminal:

```bash
cd client
npm run dev
```

Open http://localhost:5173.

| Variable | Default | Meaning |
|---|---|---|
| `MONGODB_URI` | none | MongoDB connection string |
| `PORT` | 4000 | API port (the dev proxy expects 4000) |
| `HOST` | 127.0.0.1 | Interface the API listens on |
| `SCHEDULER_TICK_MS` | 5000 | How often due monitors are picked up |
| `SCHEDULER_CONCURRENCY` | 5 | Checks running at the same time |

## API

| Method and path | Purpose |
|---|---|
| `GET /api/health` | Server and database status |
| `GET, POST /api/monitors` | List or create |
| `GET, PATCH, DELETE /api/monitors/:id` | Read, update or delete |
| `POST /api/monitors/:id/check` | Check now |
| `GET /api/monitors/:id/stats?range=1h\|24h\|7d` | Uptime and latency |
| `GET /api/monitors/:id/checks?range=1h\|24h\|7d` | Latest 200 checks |
| `GET /api/monitors/:id/incidents` | Incidents of one monitor |
| `GET /api/incidents` | Latest incidents |

Errors always have the shape `{ "error": { "message": "...", "details": { "field": "..." } } }`.

## Testing

```bash
npm test
```

The tests cover address blocking (including disguised forms of `127.0.0.1`), request results
(status mismatch, redirect, timeout), the CRUD API and its error cases, the incident life cycle,
statistics and the scheduler claim.

The running app was also checked against real public URLs: a healthy monitor, a failing monitor
that opened and then resolved an incident, and a rejected private address.

## Bugs found and fixed

| Bug | Cause | Fix |
|---|---|---|
| A malformed URL was not reported with the other field errors | It was checked only after the other fields passed | The validator checks them together |
| Uptime showed 100 % after a failure (1 in 20,160 checks) | Rounding to the nearest value | Round down |
| A slow result for an old URL was saved against an edited URL | Results were matched by monitor id only | Match id and URL |
| A number sent as the name returned "Required" | One message for two different problems | Return "Must be text" |

Each of the four fixes has a test.

## Known limitations

- There is no login. The API listens only on `127.0.0.1` by default and should not be exposed publicly.
- The chart and table show the latest 200 checks, so long ranges are not fully drawn.
  The statistics do use every check in the range.
- Uptime is the share of successful checks, not of clock time.
- Check times are accurate to about the scheduler tick (5 seconds).
- The scheduler runs inside the API process.
- Only `GET` requests are supported, and there are no email or webhook alerts.
- Changing a monitor's URL keeps the checks of the old URL in its statistics.
- DNS lookup time is not covered by the timeout.
- The frontend has no automated tests.

## AI development experience

The first version of this application, its tests and this README were generated with
Claude Code (Anthropic).

### Work done with Code0 (CodeZero)

**Task 1: understanding the SSRF guard** (`server/src/services/urlGuard.js`)

- **My prompt:** "Explain server/src/services/urlGuard.js: what it blocks, and why the request connects to the address that was already validated."
- **What CodeZero said:** It listed the blocked IPv4 and IPv6 ranges, and said the guard resolves DNS once, validates every address, and returns the address to connect to.
- **What I checked:** I compared the ranges with the file. I corrected its description of the connection: the code makes an HTTP request with a custom lookup that returns the validated address, and it does not follow redirects.
- **Outcome:** Accurate overall, with one correction. The check at save time allows hostnames that do not resolve yet, so the check at probe time is the one that matters.

**Earlier attempt:** Asking CodeZero to explain the save path first searched unrelated folders. The chat was attached to the parent folder, and the repository had no remote. A new session in the pulsewatch repository fixed this.

**Task 2: review of the recent fixes** (PR Reviewer)

- **What CodeZero said:** Eight findings: two minor logic points, one defensive concern about invalid ids, and five missing tests.
- **What I decided:** Accepted the two minor points. Rejected the invalid-id concern, since the routes reject malformed ids first. Accepted the missing tests.

**Task 3: Test Writer for the validator** (CodeZero)

- **What CodeZero did:** Added `server/tests/monitorValidator.test.js` with 86 edge-case tests. The validator code was not changed.
- **What I checked:** Ran `npm test`: 145 tests pass, 0 fail. Confirmed the validator file is unchanged.

## Demo video
[pulsewatch-demo.webm](https://github.com/user-attachments/assets/11533098-4c15-4e72-8542-b22dc7a3d3ee)
