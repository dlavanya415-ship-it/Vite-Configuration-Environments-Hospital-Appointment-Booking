# Meridian General — Clinical Appointment Portal

Production-hardened hospital outpatient appointment scheduling frontend built with **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Vite 8**. Designed with environment-specific compile profiles, `@/` absolute imports, build-time secret guards, strict input sanitization, structured domain errors, execution timing instrumentation, least-privilege container packaging, and automated CI verification.

---

## One-Command Launch

### Option A — Containerized Production Server (Docker Compose)

Builds the production bundle in a multi-stage `node:22-alpine` stage, verifies TypeScript + tests, and serves the static output via an unprivileged non-root Nginx container (`UID 101`) bound strictly to loopback `127.0.0.1:8080`:

```bash
docker compose up --build
```

Open `http://127.0.0.1:8080`.

### Option B — Local Build & Preview

```bash
npm run build && npm run preview
```

Open `http://127.0.0.1:4173`.

### Development Mode

```bash
npm run dev:local   # Loopback-bound (127.0.0.1:3000)
```

---

## Externalized Settings

All environment configuration lives outside source code in `.env.example`, `.env.development`, `.env.staging`, and `.env.production` (with `.env.local` / `.env.*.local` gitignored):

| Variable | Purpose | Local Dev | Staging / Production |
| :--- | :--- | :--- | :--- |
| `VITE_APP_ENV` | Active environment label | `development` | `staging` / `production` |
| `VITE_HOSPITAL_NAME` | Displayed hospital name | `Meridian General Hospital` | `Meridian General Hospital` |
| `VITE_FACILITY_CAMPUS` | Campus subtitle | `Central Clinical Pavilion · Boston` | Campus / Staging label |
| `VITE_CLINIC_TIMEZONE` | Clinic operating timezone | `America/New_York` | `America/New_York` |
| `VITE_API_BASE_URL` | Intake API base URL | `http://127.0.0.1:3000/api/v1` | `https://...` (HTTPS enforced) |
| `VITE_MIN_REASON_LENGTH` | Minimum clinical note chars | `10` | `10` |
| `VITE_MAX_REASON_LENGTH` | Maximum clinical note chars | `300` | `300` |
| `VITE_ENABLE_TIMING_METRICS` | Display `performance.now()` metrics | `true` | `true` |

---

## Environment-Specific Build Matrix

Configured in `vite.config.ts` and `tsconfig.json` (`@/*` mapped to `./src/*`):

| Mode | Command | Minify | Source Maps | Asset Inline Limit | Chunk Splitting & Hashing |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Development** | `npm run build:dev` | Disabled | Inline (`true`) | `0` bytes (SVG emitted separately) | `vendor-react`, `vendor-icons`, `[name]-[hash]` |
| **Staging** | `npm run build:staging` | `oxc` | `hidden` | `4096` bytes (`meridian-mark.svg` inlined) | `vendor-react`, `vendor-icons`, `[name]-[hash]` |
| **Production** | `npm run build:prod` | `oxc` | Disabled (`false`) | `4096` bytes (`meridian-mark.svg` inlined) | `vendor-react`, `vendor-icons`, `[name]-[hash]` |

---

## Security Architecture

1. **Zero Client Secrets & Build-Time Guard (`src/lib/securityConfig.ts`, `vite.config.ts`)**
   - `securityGuardPlugin` inspects both `.env*` files and `process.env` at `configResolved` and `buildStart`.
   - Any `VITE_*` variable matching secret-like fragments (`SECRET`, `TOKEN`, `PASSWORD`, `PASSCODE`, `PRIVATE_KEY`, `API_KEY`, `AUTH_KEY`, `CREDENTIAL`, `SIGNING_KEY`, `DATABASE_URL`, `DB_URL`) or credential prefixes (`AIza...`, `sk-...`, `ghp_...`, `glpat-...`, `-----BEGIN`) fails the build immediately.
2. **Input Sanitization & Domain Validation (`src/lib/sanitization.ts`, `src/lib/bookingEngine.ts`)**
   - Strips ASCII control characters (`\u0000–\u001F`, `\u007F`) and normalizes whitespace.
   - Rejects HTML angle brackets (`<` and `>`) with `BookingErrorCode.UNSAFE_INPUT` (HTTP `422`).
   - Enforces strict formats for `patientId` (`^PAT-[0-9]{4,8}$`), `doctorId` (`^DOC-[A-Z0-9]{4,10}$`), real calendar dates, Mon–Sat clinic hours (`08:00–17:30`), configurable clinical reason bounds, and duplicate physician/patient slot protection (`BookingErrorCode.DUPLICATE_SLOT`, HTTP `409`).
3. **HTTPS Environment URL Enforcement (`src/lib/sanitization.ts`)**
   - Rejects `javascript:`, `data:`, `vbscript:`, `file:`, and credential-embedded URLs in all modes.
   - Enforces `https://` in `staging` and `production`; `http://` is permitted strictly for `127.0.0.1` / `localhost` in `development` and `test` modes.
4. **Least-Privilege Runtime & CI**
   - **Container (`Dockerfile`, `compose.yaml`, `docker/nginx.conf`)**: Non-root `nginx-unprivileged` (`USER 101`), `read_only: true` root filesystem, `cap_drop: [ALL]`, `no-new-privileges:true`, loopback-only port mapping `127.0.0.1:8080:8080`.
   - **Headers & CSP**: `Content-Security-Policy` (`script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`.
   - **CI (`.github/workflows/ci.yml`)**: Top-level `permissions: { contents: read }`, running typecheck, unit/edge-case tests, all three mode builds, and post-build secret scanning on every push and pull request.

---

## Measured Execution Times & Bundle Metrics

All measurements below were captured directly on Node.js `v22.23.5` and Vite `v8.4.2`:

### Build, Typecheck & Test Timings

| Step | Command | Vite Transform/Bundle Time | Total Wall-Clock Time |
| :--- | :--- | :--- | :--- |
| TypeScript strict check | `npm run lint` | — | **1,125.7 ms** |
| Automated test suite (17 tests) | `npm test` | 753 ms (Vitest internal) | **1,709.3 ms** |
| Development build (`--mode development`) | `npm run build:dev` | 664 ms | **1,535.2 ms** |
| Staging build (`--mode staging`) | `npm run build:staging` | 647 ms | **1,523.7 ms** |
| Production build (`--mode production`) | `npm run build:prod` | 656 ms | **1,599.2 ms** |

### Production Output Artifacts (`dist/`)

| Artifact | Uncompressed Size | Gzip Size | Notes |
| :--- | :--- | :--- | :--- |
| `dist/assets/js/vendor-react-*.js` | 404.35 kB | 122.99 kB | Split React + ReactDOM vendor chunk |
| `dist/assets/js/index-*.js` | 62.38 kB | 13.58 kB | Application logic & UI components |
| `dist/assets/js/vendor-icons-*.js` | 23.00 kB | 8.48 kB | Tree-shaken `lucide-react` icons |
| `dist/assets/css/index-*.css` | 25.54 kB | 5.87 kB | Minified Tailwind CSS v4 bundle |
| `dist/index.html` | 1.81 kB | 0.76 kB | Entry document |

### Booking Validation & Registration Micro-Benchmark (`performance.now()`, 100 iterations)

| Operation | Average Duration | Max (Cold/First-Run) Duration |
| :--- | :--- | :--- |
| `booking_validation` | **0.0300 ms** | **1.0940 ms** |
| `booking_registration` | **0.0065 ms** | **0.2030 ms** |

---

## Design Notes

- **Domain Error Architecture**: All validation, security, and slot-conflict failures throw typed `BookingDomainError` instances (`src/lib/errors.ts`) carrying machine-readable `code`, `field`, `httpStatus`, and `timestamp` fields rendered cleanly in accessible inline alerts (`role="alert"`).
- **Pure Domain Separation**: Clinical catalogs (`src/data/hospitalCatalog.ts`), validation (`src/lib/bookingEngine.ts`), and security rules (`src/lib/securityConfig.ts`) contain zero binary asset imports so they execute identically across browser builds, Vitest, and Node tooling, while `src/data/physicianMedia.ts` handles static image asset bundling.
- **Clinical Interface Discipline**: Uses `Plus Jakarta Sans`, `DM Sans`, and `JetBrains Mono` (`tabular-nums`) over a high-contrast `#F8FAFC` / `#FFFFFF` / `#0F172A` surface hierarchy with surgical teal (`#0F766E`) reserved strictly for primary actions and active scheduling states.

---

## Running Tests

```bash
npm test
```

Covers normal booking flows, control-character stripping, doctor/patient duplicate-slot protection, slot release on cancellation, malformed patient/physician IDs, past/impossible/Sunday/out-of-hours dates, reason length bounds, HTML angle-bracket injection, secret `VITE_*` rejection, and HTTPS environment URL enforcement.
