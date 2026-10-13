# AGV/AMR Log Center Modernization: Test Infrastructure & Architecture Specification (TEST_INFRA)

## 1. Executive Summary & Purpose

This document establishes the test infrastructure, methodology, and execution framework for the **AGV/AMR Fleet Management System (FMS) Log Center Modernization** project.
The test suite ensures end-to-end verification of all functional, performance, security, and data hygiene requirements across both backend services and frontend contracts.

### Dual Track Test Strategy
The test architecture is structured into two complementary tracks:
- **Track 1: Automated Opaque-Box API & Requirement Verification**
  Black-box automated testing directly exercising the backend HTTP REST endpoints (`/api/logs`, `/api/logs/text`, `/api/logs/wiki`, `/api/logs/settings`, `/api/auth/login`).
  This track verifies functional behavior, parameter processing, pagination clamps, role-based authorization, SQL security guards, telemetry noise filtering, and response latency benchmarks (< 150ms).
- **Track 2: Contract-Driven Component & Scenario Verification**
  Verification of interface contracts defined between the frontend `LogBrowser.vue` / API client and the backend server.
  This includes text-mode terminal line formatting, metadata completeness for drawer timeline views, elastic column mappings, request deduplication / abort signal handling, and contextual empty state triggers.

---

## 2. Test Design Methodologies

The test suite systematically applies four rigorous software testing methodologies:

### 2.1 Category-Partition Method (CPM)
Decomposes the input domain into discrete equivalence classes and categories:
1. **Category Parameter**:
   - Equivalence Classes: `Inbound`, `Outbound`, `Api`, `UserOperation`, `Runtime`, `null/empty` (all), `invalid/unknown`.
2. **Source Parameter**:
   - Equivalence Classes: `Audit`, `AgvDispatchEngine`, `Inbound`, `Api`, `null/empty` (all).
3. **Log Level Parameter**:
   - Equivalence Classes: `Trace`, `Debug`, `Information`, `Warning`, `Error`, `Critical`, `null/empty`.
4. **Keyword Search**:
   - Equivalence Classes: Message substring, Actor name, API Path, Payload JSON attribute, TraceId, Non-matching token.
5. **Entity Correlators (`taskSerial` & `vehicleId`)**:
   - Equivalence Classes: Exact known ID, Prefix match, Non-existent ID, Whitespace/Empty.
6. **Time Interval (`from` & `to`)**:
   - Equivalence Classes: Bounded interval `[from, to]`, Open lower `[null, to]`, Open upper `[from, null]`, Unbounded `[null, null]`, Inverted `[from > to]`.
7. **Representation View**:
   - Equivalence Classes: Structured JSON items (`/api/logs`) vs. Monospace Text stream (`/api/logs/text`).

### 2.2 Boundary Value Analysis (BVA)
Targets extreme, edge, and boundary points where regressions frequently occur:
1. **Pagination Limits**:
   - `pageSize = 0`: Boundary below minimum. System clamps to `1`.
   - `pageSize = 1`: Minimum allowable page size.
   - `pageSize = 50`: Default standard page size.
   - `pageSize = 200`: Maximum allowable page size.
   - `pageSize = 201`: Boundary above maximum. System clamps to `200`.
   - `pageSize = -10`: Negative boundary. System clamps to `1`.
   - `page = 0`: Boundary below minimum page index. Clamped to `1`.
   - `page = 999999`: Out-of-bounds page index. Returns empty item list `[]` while preserving accurate `total`.
2. **Temporal Boundaries**:
   - `from == to`: Zero-duration instant boundary.
   - `from > to`: Inverted temporal order. Handled gracefully returning `total = 0, items = []`.
   - Epoch timestamp: `1970-01-01T00:00:00Z`.
   - Far future timestamp: `2099-12-31T23:59:59Z`.
3. **Keyword & String Boundaries**:
   - Empty string `""` & Whitespace-only `"   "`.
   - Extreme input size: 1000+ characters without buffer overflows.
   - Special characters & SQL injection vectors: `' OR 1=1 --`, `UNION SELECT`, `; DROP TABLE`.

### 2.3 Pairwise Combinatorial Testing
Constructs orthogonal combinations across orthogonal parameters (Category × Level × Source × Time Range × Correlators) to guarantee that cross-cutting filter interactions are validated without combinatorial state explosion.

### 2.4 Real-World Workload & Operational Testing
Simulates actual factory operational situations:
1. **Operator Investigation Workflow**: An engineer logs in, audits user operational changes, inspects detailed parameters, and reviews audit logs.
2. **Vehicle Fault Root-Cause Trace**: A maintenance technician observes an `Error` level event on vehicle `AGV-01`, retrieves the correlated `taskSerial`, and reconstructs the end-to-end timeline across inbound orders, dispatch engine actions, and vehicle telemetry.
3. **High-Concurrency Burst Querying**: Sustained concurrent requests measuring response times against the strict **< 150ms** SLA under high load.

---

## 3. Four-Tier Test Architecture (Tiers 1 - 4)

```
+-------------------------------------------------------------------------+
|                  TIER 4: REAL-WORLD APPLICATION SCENARIOS               |
|  - Operator Shift Audit Trace                                           |
|  - Vehicle Fault Root-Cause Reconstruction Timeline                      |
|  - High-Concurrency Burst Querying & Latency SLA Verification (<150ms)  |
+-------------------------------------------------------------------------+
                                    ^
+-------------------------------------------------------------------------+
|                TIER 3: CROSS-FEATURE INTERACTIONS (PAIRWISE)             |
|  - Category x Level Filters         - Source x Vehicle Combinations     |
|  - Level x Keyword Interaction      - TaskSerial x Time Window Scopes   |
+-------------------------------------------------------------------------+
                                    ^
+-------------------------------------------------------------------------+
|                   TIER 2: BOUNDARY & CORNER CASE HARDENING               |
|  - Page & PageSize Clamps (0, -1, 1, 200, 201, 999999)                  |
|  - Temporal Anomalies (from > to, Epoch, Future dates)                  |
|  - Extreme Payloads, SQL Injection Guards & Whitespace Inputs           |
+-------------------------------------------------------------------------+
                                    ^
+-------------------------------------------------------------------------+
|                    TIER 1: INVENTORIED FEATURE COVERAGE                 |
|  - F1: Terminal Text Mode           - F6: Contextual Empty States       |
|  - F2: Table View Contracts         - F7: Request Deduplication & Abort |
|  - F3: Filter Toolbar Mechanics     - F8: Database Index Latency <150ms |
|  - F4: Drawer Details & Correlation - F9: Telemetry Noise Filtering     |
|  - F5: Loading & Transition States  - F10: E2E Runner & Security Guards |
+-------------------------------------------------------------------------+
```

---

## 4. Detailed Feature-to-Test Mapping (Inventoried Features F1 - F10)

### Tier 1: Feature Coverage (>=5 Test Cases per Feature)

#### F1: Modern Terminal Text-Mode UI
- **T1_F1_01**: Verify `/api/logs/text` returns valid HTTP 200 with `{ code: "0000", data: { total, lines } }`.
- **T1_F1_02**: Verify text line formatting contains standard tokens: `[Timestamp] [Category] [Level] [Source] [Actor] [Message]`.
- **T1_F1_03**: Verify HTTP access logs formatted in text mode include Method, Path, StatusCode, and DurationMs.
- **T1_F1_04**: Verify text mode pagination respects `page` and `pageSize`, returning exact line counts matching requested limits.
- **T1_F1_05**: Verify text mode category filtering (`Inbound`, `Outbound`, `Api`, etc.) strictly filters the returned text lines.

#### F2: Table View Visual Polish & Contract
- **T1_F2_01**: Verify `/api/logs` returns structured records containing `items`, `total`, `page`, and `pageSize`.
- **T1_F2_02**: Verify every log entry contains mandatory contract fields: `id`, `timestamp`, `category`, `level`, `source`, `message`.
- **T1_F2_03**: Verify `success` boolean field accurately reflects execution state (`statusCode < 400` or business success flag).
- **T1_F2_04**: Verify standard log levels conform to recognized UI severity scales (`Information`, `Warning`, `Error`, `Debug`).
- **T1_F2_05**: Verify log stream is returned in strict descending chronological order (`item[i].timestamp >= item[i+1].timestamp`).

#### F3: Filter Toolbar Refactoring & Query Capabilities
- **T1_F3_01**: Verify filtering by `source` (`Audit`, `AgvDispatchEngine`, `Inbound`) isolates relevant logs.
- **T1_F3_02**: Verify filtering by `level` (`Warning`, `Error`, `Information`) restricts results to matching levels.
- **T1_F3_03**: Verify `keyword` search checks multiple fields simultaneously: `message`, `actor`, `path`, `payloadJson`, `traceId`.
- **T1_F3_04**: Verify ISO datetime filtering (`from` and `to`) returns only records within the specified time window.
- **T1_F3_05**: Verify empty filter query (simulating the "一键重置筛选" reset action) restores full pagination.

#### F4: Drawer Details & Authentic Timeline Correlation
- **T1_F4_01**: Verify log entries with structured payloads contain valid JSON in `payloadJson`.
- **T1_F4_02**: Verify task serial correlation logic extracts `taskSerial` from `traceId`, payload, or message.
- **T1_F4_03**: Verify vehicle ID correlation logic extracts `vehicleId` from actor, message, or payload.
- **T1_F4_04**: Verify querying with `taskSerial` returns correlated records across inbound, dispatch, and execution phases.
- **T1_F4_05**: Verify querying with `vehicleId` returns correlated telemetry and task records for that specific robot.

#### F5: Skeleton & Loading Transition Contracts
- **T1_F5_01**: Verify API responses return standard `Content-Type: application/json; charset=utf-8` and fast TCP handshake.
- **T1_F5_02**: Verify response schema allows frontend to transition immediately from loading skeleton to populated data without intermediate layout shifts.
- **T1_F5_03**: Verify query latency remains stable across varying page sizes (20, 50, 100, 200 items).
- **T1_F5_04**: Verify server gracefully handles rapid client disconnection / abort without resource leakage.
- **T1_F5_05**: Verify consecutive requests on the same connection execute with clean keep-alive pipelining.

#### F6: Contextual Empty States
- **T1_F6_01**: Verify querying with an impossible keyword returns HTTP 200 with `{ code: "0000", data: { total: 0, items: [], lines: [] } }`.
- **T1_F6_02**: Verify querying with a non-existent vehicle ID returns an empty collection cleanly.
- **T1_F6_03**: Verify querying with a non-existent task serial returns an empty collection cleanly.
- **T1_F6_04**: Verify querying with a future time window returns an empty collection cleanly.
- **T1_F6_05**: Verify empty results are clearly distinguishable from error responses (HTTP 200 with total 0 vs HTTP 4xx/5xx).

#### F7: Request Deduplication & AbortController
- **T1_F7_01**: Verify server responds identically and deterministically to duplicate concurrent requests.
- **T1_F7_02**: Verify server honors client connection drops and cancels underlying database operations via `CancellationToken`.
- **T1_F7_03**: Verify no thread pool exhaustion or connection leak occurs when requests are canceled mid-flight.
- **T1_F7_04**: Verify rapid sequential pagination queries do not produce stale cache anomalies.
- **T1_F7_05**: Verify independent filter changes in quick succession return the correct results matching the final active filter.

#### F8: Database Indexing & Query Acceleration (<150ms SLA)
- **T1_F8_01**: Benchmark standard pagination query latency: assert response time < 150ms.
- **T1_F8_02**: Benchmark indexed category query (`category=Inbound`): assert response time < 150ms.
- **T1_F8_03**: Benchmark indexed level query (`level=Error`): assert response time < 150ms.
- **T1_F8_04**: Benchmark timestamp range query (`from=...&to=...`): assert response time < 150ms.
- **T1_F8_05**: Benchmark composite filter query (`category=Inbound&level=Information`): assert response time < 150ms.

#### F9: Telemetry Noise Filtering & Data Hygiene
- **T1_F9_01**: Verify high-frequency simulation state polling (`GET /api/fms/simulation/state`) is NOT logged into `Fms_LogEvents`.
- **T1_F9_02**: Verify high-frequency fleet vehicle status polling (`GET /api/fms/simulation/fleet/vehicles`) is NOT logged into `Fms_LogEvents`.
- **T1_F9_03**: Verify log browser queries (`GET /api/logs`) are NOT recursively logged into `Fms_LogEvents`.
- **T1_F9_04**: Verify genuine business and operation APIs (e.g. login, task dispatch, safety stops) ARE recorded into `Fms_LogEvents`.
- **T1_F9_05**: Verify total log count does not inflate during repetitive background polling cycles.

#### F10: Comprehensive E2E Test Harness & Security Enforcement
- **T1_F10_01**: Verify test suite runner executes end-to-end non-interactively and outputs standard test status with exit code 0.
- **T1_F10_02**: Verify security barrier: unauthenticated requests receive HTTP 401 Unauthorized (`code: "4001"`).
- **T1_F10_03**: Verify role-based permission enforcement: unauthorized roles receive HTTP 403 Forbidden (`code: "4003"`).
- **T1_F10_04**: Verify SQL security guard rejects non-SELECT or destructive statements (`DELETE`, `DROP`, `UPDATE`).
- **T1_F10_05**: Verify Wiki documentation and Settings endpoints operate correctly for authorized users.

---

### Tier 2: Boundary & Corner Cases (BVA)

- **T2_BVA_01**: `pageSize = 0`: Clamped to minimum value `1`.
- **T2_BVA_02**: `pageSize = 1`: Returns at most 1 item.
- **T2_BVA_03**: `pageSize = 200`: Maximum allowed page size, returns at most 200 items.
- **T2_BVA_04**: `pageSize = 500`: Exceeds maximum allowed page size, clamped to `200`.
- **T2_BVA_05**: `pageSize = -5`: Negative page size, clamped to `1`.
- **T2_BVA_06**: `page = 0`: Zero page index, clamped to `1`.
- **T2_BVA_07**: `page = -10`: Negative page index, clamped to `1`.
- **T2_BVA_08**: `page = 999999`: Far out-of-range page index, returns `items: []` with correct total count.
- **T2_BVA_09**: Inverted date window (`from > to`): Safely returns `total: 0, items: []` without throwing 500.
- **T2_BVA_10**: Zero-duration timestamp window (`from == to`): Handles identical boundaries gracefully.
- **T2_BVA_11**: Unix Epoch boundary (`from = 1970-01-01T00:00:00Z`): Handles safely without overflow.
- **T2_BVA_12**: Far future boundary (`to = 2099-12-31T23:59:59Z`): Handles safely.
- **T2_BVA_13**: Empty keyword parameter (`keyword = ""`): Treated as no keyword filter.
- **T2_BVA_14**: Whitespace-only keyword (`keyword = "   "`): Trimmed and treated as no filter.
- **T2_BVA_15**: 1000-character long keyword: Executed safely without server errors or memory exhaustion.
- **T2_BVA_16**: Special Unicode / Emoji characters (`keyword = "🚨 AGV 异常"`): Executed without charset encoding errors.
- **T2_BVA_17**: Non-existent task serial (`taskSerial = "NON-EXISTENT-TASK-99999"`): Returns 0 items safely.
- **T2_BVA_18**: Non-existent vehicle ID (`vehicleId = "GHOST-AGV-999"`): Returns 0 items safely.

---

### Tier 3: Cross-Feature Interactions (Pairwise Combinations)

- **T3_PAIR_01**: `category = Inbound` + `level = Information`
- **T3_PAIR_02**: `category = Outbound` + `level = Error`
- **T3_PAIR_03**: `category = UserOperation` + `source = Audit`
- **T3_PAIR_04**: `category = Api` + `keyword = /api/logs`
- **T3_PAIR_05**: `level = Error` + `vehicleId = AGV-01`
- **T3_PAIR_06**: `taskSerial = TSK-20261012-001` + `level = Information`
- **T3_PAIR_07**: `category = Inbound` + `timeWindow = [1h ago, now]`
- **T3_PAIR_08**: `source = Audit` + `keyword = admin` + `page = 1`
- **T3_PAIR_09**: `level = Warning` + `taskSerial = wfinstance` + `pageSize = 20`
- **T3_PAIR_10**: `category = Runtime` + `level = Debug` + `textMode = true`
- **T3_PAIR_11**: `category = Api` + `level = Error` + `from/to window`
- **T3_PAIR_12**: Multi-parameter filter: `category` + `level` + `source` + `keyword` + `taskSerial`

---

### Tier 4: Real-World Application Scenarios & Workloads

- **T4_SCENARIO_01: Operator Investigation Workflow**
  Simulates a shop-floor operator auditing recent dispatch actions:
  1. Authenticates as user `operator` via `POST /api/auth/login`.
  2. Queries user operation logs (`category=UserOperation`).
  3. Obtains top action records and validates actor identity and timestamps.
  4. Inspects related audit details and verifies audit trail completeness.

- **T4_SCENARIO_02: Vehicle Fault Root-Cause Reconstruction Timeline**
  Simulates an automated diagnostic agent investigating a vehicle disruption:
  1. Filters by `vehicleId=AGV-01` and `level=Error` to locate the fault trigger event.
  2. Extracts the associated `taskSerial` from the fault log entry.
  3. Queries all logs correlating to that `taskSerial` across Inbound, Dispatch, and Execution categories.
  4. Reconstructs a sequential chronological timeline of events leading up to the failure.

- **T4_SCENARIO_03: High-Concurrency Burst Querying & Latency SLA Verification**
  Simulates real-world industrial fleet monitoring with concurrent operator queries and dashboard refreshes:
  1. Dispatches 50 concurrent requests across varied filter configurations.
  2. Validates 100% success rate (HTTP 200 with code "0000").
  3. Measures latency distribution:
     - 50th percentile (p50) < 50ms
     - 95th percentile (p95) < 120ms
     - 99th percentile (p99) < 150ms
  4. Asserts that the system strictly satisfies the `< 150ms` latency requirement.

---

## 5. Test Suite Implementation & Execution Framework

### Test Suite Location & Structure
The automated test runner is housed under `tests/e2e/`:
```
tests/e2e/
+-- log_center_e2e_suite.mjs   # Node.js high-performance non-interactive test runner
+-- run_tests.sh               # Shell entrypoint returning exit code 0 on success
```

### Execution Command
```bash
node tests/e2e/log_center_e2e_suite.mjs
```
Or via shell script:
```bash
./tests/e2e/run_tests.sh
```

### Verification Criteria & Exit Protocol
1. Every test case outputs structured PASS/FAIL indicators.
2. Latency metrics are recorded and summarized.
3. Any assertion failure causes the runner to exit with non-zero code.
4. When all tests pass, the runner exits with code `0`.
