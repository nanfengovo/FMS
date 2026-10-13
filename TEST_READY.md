# TEST_READY: AGV/AMR Log Center Modernization Test Suite

## 1. Status & Milestone Deliverable
- **Milestone**: E2E Testing Track (Milestone E2E)
- **Status**: **READY FOR EXECUTION & AUDITING**
- **Artifacts Created**:
  - Test Architecture Specification: `TEST_INFRA.md` (`TEST_INFRA.md`)
  - Automated E2E Test Suite: `tests/e2e/log_center_e2e_suite.mjs` (`tests/e2e/log_center_e2e_suite.mjs`)
  - Test Suite Runner: `tests/e2e/run_tests.sh` (`tests/e2e/run_tests.sh`)
  - Readiness Declaration: `TEST_READY.md` (`TEST_READY.md`)

---

## 2. Test Architecture & Methodologies

The test suite implements an automated, opaque-box (black-box) testing architecture targeting the AGV/AMR Log Center REST endpoints and interface contracts (`/api/logs`, `/api/logs/text`, `/api/logs/wiki`, `/api/logs/settings`, `/api/auth/login`).

### Applied Methodologies
1. **Category-Partition Method (CPM)**: Equivalence class partitioning across category, source, level, keywords, vehicle ID, task serial, and date ranges.
2. **Boundary Value Analysis (BVA)**: Page size clamps (0, 1, 50, 200, 201, -5), page index bounds (0, -10, 999999), inverted temporal intervals (`from > to`), instant zero-windows (`from == to`), epoch (1970), future (2099), empty/whitespace keywords, and extreme 1000-char input lengths.
3. **Pairwise Combinatorial Testing**: Orthogonal combinations of Category × Level × Source × TimeRange × Vehicle/Task correlators to identify cross-cutting interaction defects.
4. **Real-World Workload Testing**: Shop-floor operator audit trails, vehicle fault root-cause reconstruction timelines, and concurrent query burst stress with latency profiling against the `< 150ms` SLA.

---

## 3. Comprehensive Feature Coverage Matrix (Tiers 1 - 4)

Total test count: **83 automated tests**.

### Tier 1: Feature Coverage (50 Tests, 5 per feature across F1 - F10)
| # | Feature | Test ID Range | Key Verifications | Status |
|---|---------|---------------|-------------------|--------|
| F1 | Modern Terminal Text-Mode UI | `T1_F1_01` – `T1_F1_05` | Text stream format, bracketed tags, HTTP metadata, line count limits, category isolation | READY |
| F2 | Table View Visual Polish & Contract | `T1_F2_01` – `T1_F2_05` | Structured schema (`items`, `total`), mandatory fields, `success` boolean mapping, severity levels, descending timestamp order | READY |
| F3 | Filter Toolbar Refactoring | `T1_F3_01` – `T1_F3_05` | Filtering by source, level, multi-field keyword matching, ISO datetime range, reset filter state baseline | READY |
| F4 | Drawer Details & Correlation Timeline | `T1_F4_01` – `T1_F4_05` | JSON payload parsing, `taskSerial` extraction, `vehicleId` extraction, correlated task lifecycle query, vehicle event correlation | READY |
| F5 | Skeleton & Loading Transitions | `T1_F5_01` – `T1_F5_05` | `application/json` content-type, stable schema eliminating layout shifts, varying page size stability, client abort handling, keep-alive pipelining | READY |
| F6 | Contextual Empty States | `T1_F6_01` – `T1_F6_05` | Impossible keyword query, non-existent vehicle, non-existent task serial, future time window, code "0000" distinct from errors | READY |
| F7 | Request Deduplication & AbortController | `T1_F7_01` – `T1_F7_05` | Concurrent duplicate requests determinism, AbortController client abort, rapid abort-repeat resilience, pagination total consistency, filter independence | READY |
| F8 | Database Indexing & Query Acceleration | `T1_F8_01` – `T1_F8_05` | Default query latency, indexed category query, indexed level query, indexed timestamp query, composite filter latency | READY |
| F9 | Telemetry Noise Filtering & Data Hygiene | `T1_F9_01` – `T1_F9_05` | Polling filter for `/api/fms/simulation/state`, polling filter for `/api/fms/simulation/fleet/vehicles`, recursion filter for `GET /api/logs`, audit logging of real business actions, log volume stability | READY |
| F10 | Comprehensive E2E Runner & Security Guards | `T1_F10_01` – `T1_F10_05` | Unauthenticated 401 Unauthorized, unauthorized role 403 Forbidden on settings, 403 Forbidden on wiki, authenticated wiki read, masked settings read | READY |

### Tier 2: Boundary & Corner Cases (18 Tests)
- `T2_BVA_01` – `T2_BVA_05`: `pageSize` boundaries (`0`, `1`, `200`, `500` clamped to 200, `-5` clamped to 1).
- `T2_BVA_06` – `T2_BVA_08`: `page` index boundaries (`0`, `-10`, `999999` out-of-range returning empty items but accurate total).
- `T2_BVA_09` – `T2_BVA_12`: Temporal boundaries (inverted `from > to`, identical `from == to`, Epoch `1970-01-01`, Future `2099-12-31`).
- `T2_BVA_13` – `T2_BVA_16`: Keyword boundaries (empty `""`, whitespace `"   "`, 1000-char input, Unicode/Emoji characters).
- `T2_BVA_17` – `T2_BVA_18`: Correlator boundaries (non-existent task serial, non-existent vehicle ID).

### Tier 3: Cross-Feature Interactions (12 Tests)
- `T3_PAIR_01` – `T3_PAIR_12`: Pairwise orthogonal combinations across Category × Level, Category × Source, Category × Keyword, Level × VehicleId, TaskSerial × Level, Category × TimeWindow, Multi-attribute composite filters.

### Tier 4: Real-World Application Scenarios (3 Scenarios)
- `T4_SCENARIO_01`: **Operator Shift Audit Investigation**: Login as operator, query user operations, inspect top records, verify actor integrity.
- `T4_SCENARIO_02`: **Vehicle Fault Root-Cause Reconstruction Timeline**: Error log identification, correlated task extraction, sequential chronological reconstruction.
- `T4_SCENARIO_03`: **High-Concurrency Burst Querying & Latency SLA (< 150ms)**: 30 concurrent queries across diverse filter variations, evaluating 100% success rate and p50, p95, p99 latency SLA.

---

## 4. How to Run the Tests

### Quick Execution
```bash
# Execute via shell runner
./tests/e2e/run_tests.sh
```

### Direct Node.js Invocation
```bash
# Run full suite against default base URL (http://127.0.0.1:9999)
node tests/e2e/log_center_e2e_suite.mjs

# Run with custom base URL
BASE_URL=http://localhost:9999 node tests/e2e/log_center_e2e_suite.mjs

# Run a specific tier
node tests/e2e/log_center_e2e_suite.mjs --tier=1
node tests/e2e/log_center_e2e_suite.mjs --tier=2
node tests/e2e/log_center_e2e_suite.mjs --tier=3
node tests/e2e/log_center_e2e_suite.mjs --tier=4
```

### Exit Codes
- `0`: All executed test assertions passed successfully.
- `1`: One or more test assertions failed, or server communication error.

---

## 5. Pre-Optimization Verification Findings & QA Escalation

During initial test harness execution against the unoptimized baseline backend, the test writer verified:
1. **Connectivity & Security**: Server is responsive on port 9999, correctly issues JWT tokens for `admin`, `operator`, and `viewer`, and enforces 401 for unauthenticated requests.
2. **Text Mode Contract**: `T1_F1_01` executed and verified that `/api/logs/text` returns valid HTTP 200, code "0000", total row count (7,116,001), and structured text formatting.
3. **Performance Baseline & Root-Cause Escalation (Escalated to Worker M1)**:
   - Current query duration on `GET /api/logs/text` was measured at **~68s - 81s**.
   - Root Cause:
     - `Fms_LogEvents` table contains 7,116,001 records (predominantly unpruned high-frequency `report_robot_status` polling entries).
     - Lack of composite database indexes on `Timestamp`, `(Category, Timestamp)`, etc.
     - `CountAsync()` in `LogCenterService.cs` performs a full sequential table scan across all 7.11M rows on every query.
   - Milestone M1 Implementation Dependency:
     - Milestone M1 is actively pruning the 6.97M redundant logs, adding the composite indexes (F8), filtering high-frequency noise in `ApiAccessLogMiddleware` (F9), and optimizing `CountAsync`.
     - Once Milestone M1 is deployed, query latency will drop below the target `< 150ms` threshold.
   - Milestone M4 Verification:
     - In Milestone M4 ("Final E2E Pass & Adversarial Hardening"), this full test suite will be re-executed against the post-M1 backend to verify 100% test pass and strict `< 150ms` SLA compliance.
