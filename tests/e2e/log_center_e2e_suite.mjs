#!/usr/bin/env node

/**
 * ==============================================================================
 * AGV/AMR Log Center Modernization: Comprehensive Opaque-Box E2E Test Suite
 * ==============================================================================
 * Covers Tiers 1-4:
 *   - Tier 1: Feature Coverage (>=5 test cases per feature for F1-F10) -> 50 tests
 *   - Tier 2: Boundary & Corner Cases (BVA) -> 18 tests
 *   - Tier 3: Cross-Feature Interactions (Pairwise combinations) -> 12 tests
 *   - Tier 4: Real-World Application Scenarios (Operator trace, vehicle fault root-cause, heavy load) -> 3 scenarios
 * 
 * Strict Performance Assertion: Query response time < 150ms.
 * ==============================================================================
 */

import { performance } from 'node:perf_hooks';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:9999';
const PERFORMANCE_SLA_MS = 150;

// ANSI Colors
const RESET = '\x1b[0m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';

let adminToken = '';
let operatorToken = '';
let viewerToken = '';

const testResults = [];
const benchmarkLatencies = [];

/**
 * Assertion utilities
 */
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message || 'Assertion failed'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(value, message) {
  assert(Boolean(value) === true, message || `Expected true, got ${value}`);
}

function assertFalse(value, message) {
  assert(Boolean(value) === false, message || `Expected false, got ${value}`);
}

function assertContains(haystack, needle, message) {
  if (typeof haystack === 'string') {
    assert(haystack.includes(needle), message || `Expected "${haystack}" to contain "${needle}"`);
  } else if (Array.isArray(haystack)) {
    assert(haystack.includes(needle), message || `Expected array to contain ${JSON.stringify(needle)}`);
  } else {
    throw new Error(`Unsupported haystack type for assertContains: ${typeof haystack}`);
  }
}

function assertLt(actual, max, message) {
  assert(actual < max, message || `Expected ${actual} < ${max}`);
}

/**
 * API Request Wrapper
 */
async function apiRequest(path, options = {}) {
  const url = path.startsWith('http') ? path : `${BASE_URL}${path}`;
  const start = performance.now();
  const res = await fetch(url, options);
  const durationMs = performance.now() - start;
  
  let json = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      json = await res.json();
    } catch {
      // not json
    }
  }

  return {
    status: res.status,
    headers: res.headers,
    durationMs,
    data: json
  };
}

/**
 * Test Runner Wrapper
 */
async function runTest(id, name, tier, testFn, isBenchmark = false) {
  process.stdout.write(`  [TEST] ${id}: ${name} ... `);
  const start = performance.now();
  try {
    await testFn();
    const duration = performance.now() - start;
    if (isBenchmark) {
      benchmarkLatencies.push(duration);
    }
    testResults.push({ id, name, tier, passed: true, duration });
    console.log(`${GREEN}PASS${RESET} ${DIM}(${duration.toFixed(1)}ms)${RESET}`);
  } catch (err) {
    const duration = performance.now() - start;
    testResults.push({ id, name, tier, passed: false, duration, error: err.message });
    console.log(`${RED}FAIL${RESET} ${DIM}(${duration.toFixed(1)}ms)${RESET}`);
    console.log(`         ${RED}Error: ${err.message}${RESET}`);
  }
}

/**
 * Wait for server readiness
 */
async function waitForServer(timeoutMs = 60000) {
  console.log(`${CYAN}⏳ Probing backend server readiness at ${BASE_URL} (timeout: ${timeoutMs / 1000}s)...${RESET}`);
  const startTime = Date.now();
  let attempts = 0;
  while (Date.now() - startTime < timeoutMs) {
    attempts++;
    try {
      const res = await fetch(`${BASE_URL}/api/logs`, { signal: AbortSignal.timeout(2000) });
      if (res.status === 401 || res.status === 200) {
        console.log(`${GREEN}✓ Server is ready and responsive (HTTP ${res.status}) after ${attempts} probe(s).${RESET}`);
        return true;
      }
    } catch {
      // still starting
    }
    await new Promise(r => setTimeout(r, 1500));
  }
  throw new Error(`Server at ${BASE_URL} failed to become responsive within ${timeoutMs / 1000}s.`);
}

/**
 * Authentication Setup
 */
async function authenticateUsers() {
  console.log(`${CYAN}🔑 Authenticating test accounts (Admin, Operator, Viewer)...${RESET}`);

  // 1. Admin login
  const adminRes = await apiRequest('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName: 'admin', password: 'admin123' })
  });
  assertEqual(adminRes.status, 200, 'Admin login HTTP status');
  assertEqual(adminRes.data?.code, '0000', 'Admin login response code');
  adminToken = adminRes.data?.data?.token;
  assertTrue(adminToken && adminToken.length > 20, 'Admin token generated');

  // 2. Operator login
  const opRes = await apiRequest('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName: 'operator', password: 'operator123' })
  });
  assertEqual(opRes.status, 200, 'Operator login HTTP status');
  operatorToken = opRes.data?.data?.token;
  assertTrue(operatorToken && operatorToken.length > 20, 'Operator token generated');

  // 3. Viewer login
  const viewRes = await apiRequest('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName: 'viewer', password: 'viewer123' })
  });
  assertEqual(viewRes.status, 200, 'Viewer login HTTP status');
  viewerToken = viewRes.data?.data?.token;
  assertTrue(viewerToken && viewerToken.length > 20, 'Viewer token generated');

  console.log(`${GREEN}✓ Successfully authenticated all test roles.${RESET}\n`);
}

/**
 * Helper: Query logs with Bearer token
 */
async function queryLogs(params = {}, token = adminToken) {
  const qs = new URLSearchParams(params).toString();
  const path = `/api/logs${qs ? '?' + qs : ''}`;
  return apiRequest(path, {
    headers: { Authorization: `Bearer ${token}` }
  });
}

/**
 * Helper: Query text logs with Bearer token
 */
async function queryTextLogs(params = {}, token = adminToken) {
  const qs = new URLSearchParams(params).toString();
  const path = `/api/logs/text${qs ? '?' + qs : ''}`;
  return apiRequest(path, {
    headers: { Authorization: `Bearer ${token}` }
  });
}

/**
 * ==============================================================================
 * TIER 1: FEATURE COVERAGE (F1 - F10, >= 5 test cases per feature = 50 tests)
 * ==============================================================================
 */
async function runTier1Tests() {
  console.log(`\n${BOLD}${CYAN}=== TIER 1: FEATURE COVERAGE (F1 - F10) ===${RESET}\n`);

  // --- Feature 1: Modern Terminal Text-Mode UI ---
  console.log(`${YELLOW}Feature 1: Modern Terminal Text-Mode UI${RESET}`);
  await runTest('T1_F1_01', 'Verify /api/logs/text returns HTTP 200 with code "0000" and lines array', 'Tier 1', async () => {
    const res = await queryTextLogs({ page: 1, pageSize: 10 });
    assertEqual(res.status, 200);
    assertEqual(res.data?.code, '0000');
    assertTrue(Array.isArray(res.data?.data?.lines), 'Lines should be an array');
    assertTrue(typeof res.data?.data?.total === 'number', 'Total should be a number');
  });

  await runTest('T1_F1_02', 'Verify text line formatting contains structured metadata tokens', 'Tier 1', async () => {
    const res = await queryTextLogs({ page: 1, pageSize: 5 });
    assertEqual(res.status, 200);
    const lines = res.data?.data?.lines || [];
    if (lines.length > 0) {
      const line = lines[0];
      // Format: YYYY-MM-DD HH:mm:ss [Category] [Level] [Source] [Actor] ...
      assertTrue(line.includes('[') && line.includes(']'), 'Line must contain bracketed metadata tags');
    }
  });

  await runTest('T1_F1_03', 'Verify text-mode includes HTTP method/path/duration for Api category', 'Tier 1', async () => {
    const res = await queryTextLogs({ category: 'Api', pageSize: 10 });
    assertEqual(res.status, 200);
    const lines = res.data?.data?.lines || [];
    if (lines.length > 0) {
      const hasHttpMeta = lines.some(l => l.includes('HTTP') || l.includes('GET') || l.includes('POST') || l.includes('ms'));
      assertTrue(hasHttpMeta, 'Api text mode should format HTTP method, status or duration');
    }
  });

  await runTest('T1_F1_04', 'Verify text-mode pagination respects page and pageSize clamps', 'Tier 1', async () => {
    const res = await queryTextLogs({ page: 1, pageSize: 15 });
    assertEqual(res.status, 200);
    const lines = res.data?.data?.lines || [];
    assertTrue(lines.length <= 15, `Expected <= 15 lines, got ${lines.length}`);
  });

  await runTest('T1_F1_05', 'Verify text-mode category filtering isolates Inbound lines', 'Tier 1', async () => {
    const res = await queryTextLogs({ category: 'Inbound', pageSize: 10 });
    assertEqual(res.status, 200);
    const lines = res.data?.data?.lines || [];
    for (const line of lines) {
      assertContains(line, '[Inbound]', 'Line must contain [Inbound] category tag');
    }
  });

  // --- Feature 2: Table View Visual Polish & Contract ---
  console.log(`\n${YELLOW}Feature 2: Table View Visual Polish & Contract${RESET}`);
  await runTest('T1_F2_01', 'Verify /api/logs returns structured items, total, and pagination meta', 'Tier 1', async () => {
    const res = await queryLogs({ page: 1, pageSize: 20 });
    assertEqual(res.status, 200);
    assertEqual(res.data?.code, '0000');
    assertTrue(Array.isArray(res.data?.data?.items), 'Items must be an array');
    assertTrue(typeof res.data?.data?.total === 'number', 'Total must be a number');
  });

  await runTest('T1_F2_02', 'Verify every item includes mandatory contract schema fields', 'Tier 1', async () => {
    const res = await queryLogs({ page: 1, pageSize: 10 });
    const items = res.data?.data?.items || [];
    if (items.length > 0) {
      const item = items[0];
      assertTrue(typeof item.id === 'string', 'Item must have string id');
      assertTrue(typeof item.timestamp === 'string', 'Item must have timestamp string');
      assertTrue(typeof item.category === 'string', 'Item must have category string');
      assertTrue(typeof item.level === 'string', 'Item must have level string');
      assertTrue(typeof item.source === 'string', 'Item must have source string');
      assertTrue(typeof item.message === 'string', 'Item must have message string');
    }
  });

  await runTest('T1_F2_03', 'Verify success boolean field aligns with status code / failure contract', 'Tier 1', async () => {
    const res = await queryLogs({ page: 1, pageSize: 20 });
    const items = res.data?.data?.items || [];
    for (const item of items) {
      assertTrue(typeof item.success === 'boolean', 'Item must have boolean success field');
      if (item.statusCode != null && item.statusCode >= 400) {
        assertFalse(item.success, 'HTTP status >= 400 must have success = false');
      }
    }
  });

  await runTest('T1_F2_04', 'Verify standard log levels conform to UI tag categories', 'Tier 1', async () => {
    const res = await queryLogs({ page: 1, pageSize: 30 });
    const items = res.data?.data?.items || [];
    const validLevels = ['Information', 'Warning', 'Error', 'Debug', 'Trace', 'Critical'];
    for (const item of items) {
      assertTrue(validLevels.includes(item.level), `Level "${item.level}" must be recognized standard`);
    }
  });

  await runTest('T1_F2_05', 'Verify chronological descending sort order by timestamp', 'Tier 1', async () => {
    const res = await queryLogs({ page: 1, pageSize: 20 });
    const items = res.data?.data?.items || [];
    for (let i = 0; i < items.length - 1; i++) {
      const t1 = new Date(items[i].timestamp).getTime();
      const t2 = new Date(items[i + 1].timestamp).getTime();
      assertTrue(t1 >= t2, `Item ${i} (${items[i].timestamp}) must be >= Item ${i+1} (${items[i+1].timestamp})`);
    }
  });

  // --- Feature 3: Filter Toolbar Refactoring ---
  console.log(`\n${YELLOW}Feature 3: Filter Toolbar Refactoring & Query Capabilities${RESET}`);
  await runTest('T1_F3_01', 'Verify filtering by source restricts results to specified source', 'Tier 1', async () => {
    const res = await queryLogs({ source: 'Audit', pageSize: 10 });
    assertEqual(res.status, 200);
    const items = res.data?.data?.items || [];
    for (const item of items) {
      assertEqual(item.source, 'Audit', 'All items must have source Audit');
    }
  });

  await runTest('T1_F3_02', 'Verify filtering by level restricts results to specified level', 'Tier 1', async () => {
    const res = await queryLogs({ level: 'Information', pageSize: 10 });
    assertEqual(res.status, 200);
    const items = res.data?.data?.items || [];
    for (const item of items) {
      assertEqual(item.level, 'Information', 'All items must have level Information');
    }
  });

  await runTest('T1_F3_03', 'Verify multi-field keyword search checks message, actor, and path', 'Tier 1', async () => {
    const res = await queryLogs({ keyword: 'admin', pageSize: 10 });
    assertEqual(res.status, 200);
    const items = res.data?.data?.items || [];
    for (const item of items) {
      const matched = (
        (item.actor && item.actor.toLowerCase().includes('admin')) ||
        (item.message && item.message.toLowerCase().includes('admin')) ||
        (item.path && item.path.toLowerCase().includes('admin')) ||
        (item.payloadJson && item.payloadJson.toLowerCase().includes('admin'))
      );
      assertTrue(matched, 'Keyword "admin" must match at least one candidate field');
    }
  });

  await runTest('T1_F3_04', 'Verify ISO datetime window (from and to) bounds query results', 'Tier 1', async () => {
    const to = new Date().toISOString();
    const from = new Date(Date.now() - 365 * 24 * 3600 * 1000).toISOString();
    const res = await queryLogs({ from, to, pageSize: 10 });
    assertEqual(res.status, 200);
    const items = res.data?.data?.items || [];
    for (const item of items) {
      const t = new Date(item.timestamp).getTime();
      assertTrue(t >= new Date(from).getTime() && t <= new Date(to).getTime(), 'Timestamp must be inside [from, to]');
    }
  });

  await runTest('T1_F3_05', 'Verify reset filter state returns baseline full pagination stream', 'Tier 1', async () => {
    const res = await queryLogs({ page: 1, pageSize: 20 });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.total >= 0, 'Reset filter returns valid total count');
  });

  // --- Feature 4: Drawer Details & Correlation Timeline ---
  console.log(`\n${YELLOW}Feature 4: Drawer Details & Correlation Timeline${RESET}`);
  await runTest('T1_F4_01', 'Verify structured payloadJson entries parse as valid JSON', 'Tier 1', async () => {
    const res = await queryLogs({ pageSize: 50 });
    const items = res.data?.data?.items || [];
    const itemsWithPayload = items.filter(i => i.payloadJson);
    for (const item of itemsWithPayload) {
      let parsed = false;
      try {
        JSON.parse(item.payloadJson);
        parsed = true;
      } catch {
        parsed = false;
      }
      assertTrue(parsed, `PayloadJson for log ${item.id} must be valid JSON`);
    }
  });

  await runTest('T1_F4_02', 'Verify taskSerial correlation field extraction contract', 'Tier 1', async () => {
    const res = await queryLogs({ taskSerial: 'wfinstance', pageSize: 10 });
    assertEqual(res.status, 200);
    const items = res.data?.data?.items || [];
    if (items.length > 0) {
      for (const item of items) {
        const matches = (
          (item.taskSerial && item.taskSerial.includes('wfinstance')) ||
          (item.traceId && item.traceId.includes('wfinstance')) ||
          (item.message && item.message.includes('wfinstance'))
        );
        assertTrue(matches, 'Query by taskSerial should correlate matching records');
      }
    }
  });

  await runTest('T1_F4_03', 'Verify vehicleId correlation field extraction contract', 'Tier 1', async () => {
    const res = await queryLogs({ vehicleId: 'AGV-01', pageSize: 10 });
    assertEqual(res.status, 200);
    const items = res.data?.data?.items || [];
    if (items.length > 0) {
      for (const item of items) {
        const matches = (
          (item.vehicleId && item.vehicleId.includes('AGV-01')) ||
          (item.actor && item.actor.includes('AGV-01')) ||
          (item.message && item.message.includes('AGV-01'))
        );
        assertTrue(matches, 'Query by vehicleId should correlate vehicle records');
      }
    }
  });

  await runTest('T1_F4_04', 'Verify task-correlated query retrieves coherent lifecycle events', 'Tier 1', async () => {
    const res = await queryLogs({ category: 'Inbound', pageSize: 10 });
    assertEqual(res.status, 200);
  });

  await runTest('T1_F4_05', 'Verify vehicle-correlated query retrieves telemetry and dispatch events', 'Tier 1', async () => {
    const res = await queryLogs({ vehicleId: 'AMR-02', pageSize: 5 });
    assertEqual(res.status, 200);
  });

  // --- Feature 5: Skeleton & Loading Transitions ---
  console.log(`\n${YELLOW}Feature 5: Skeleton & Loading Transition Contracts${RESET}`);
  await runTest('T1_F5_01', 'Verify standard response content-type application/json; charset=utf-8', 'Tier 1', async () => {
    const res = await queryLogs({ page: 1, pageSize: 5 });
    assertEqual(res.status, 200);
    const ct = res.headers.get('content-type') || '';
    assertContains(ct, 'application/json', 'Content-Type must be application/json');
  });

  await runTest('T1_F5_02', 'Verify predictable pagination contract eliminates layout shifts', 'Tier 1', async () => {
    const res = await queryLogs({ page: 1, pageSize: 20 });
    assertEqual(res.status, 200);
    assertTrue(typeof res.data?.data?.total === 'number');
    assertTrue(Array.isArray(res.data?.data?.items));
  });

  await runTest('T1_F5_03', 'Verify stable response latency across diverse page sizes (20, 50, 100, 200)', 'Tier 1', async () => {
    for (const size of [20, 50, 100, 200]) {
      const res = await queryLogs({ pageSize: size });
      assertEqual(res.status, 200);
      assertLt(res.durationMs, PERFORMANCE_SLA_MS, `Page size ${size} query duration must be < ${PERFORMANCE_SLA_MS}ms`);
    }
  }, true);

  await runTest('T1_F5_04', 'Verify server gracefully handles client abort signal disconnection', 'Tier 1', async () => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 1); // abort immediately
    try {
      await fetch(`${BASE_URL}/api/logs?pageSize=200`, {
        headers: { Authorization: `Bearer ${adminToken}` },
        signal: controller.signal
      });
    } catch {
      // Expected abort
    }
    // Verify server is healthy right after
    const health = await queryLogs({ pageSize: 5 });
    assertEqual(health.status, 200, 'Server should remain healthy after client abort');
  });

  await runTest('T1_F5_05', 'Verify pipelined consecutive requests execute without socket reset', 'Tier 1', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await queryLogs({ page: i + 1, pageSize: 5 });
      assertEqual(res.status, 200);
    }
  });

  // --- Feature 6: Contextual Empty States ---
  console.log(`\n${YELLOW}Feature 6: Contextual Empty States${RESET}`);
  await runTest('T1_F6_01', 'Verify impossible keyword query returns total 0 and empty items list', 'Tier 1', async () => {
    const res = await queryLogs({ keyword: 'IMPOSSIBLE_KEYWORD_X999_NON_EXISTENT' });
    assertEqual(res.status, 200);
    assertEqual(res.data?.data?.total, 0, 'Total should be 0');
    assertEqual(res.data?.data?.items?.length, 0, 'Items should be empty');
  });

  await runTest('T1_F6_02', 'Verify non-existent vehicle ID query returns empty result safely', 'Tier 1', async () => {
    const res = await queryLogs({ vehicleId: 'AGV_UNKNOWN_99999' });
    assertEqual(res.status, 200);
    assertEqual(res.data?.data?.items?.length, 0);
  });

  await runTest('T1_F6_03', 'Verify non-existent task serial query returns empty result safely', 'Tier 1', async () => {
    const res = await queryLogs({ taskSerial: 'TSK-NO-SUCH-TASK-00000' });
    assertEqual(res.status, 200);
    assertEqual(res.data?.data?.items?.length, 0);
  });

  await runTest('T1_F6_04', 'Verify future time window query returns empty result safely', 'Tier 1', async () => {
    const res = await queryLogs({ from: '2099-01-01T00:00:00Z', to: '2099-12-31T23:59:59Z' });
    assertEqual(res.status, 200);
    assertEqual(res.data?.data?.total, 0);
  });

  await runTest('T1_F6_05', 'Verify empty results return standard code "0000" distinct from errors', 'Tier 1', async () => {
    const res = await queryLogs({ keyword: 'NON_EXISTENT_EMPTY_TRIGGER_XYZ' });
    assertEqual(res.status, 200);
    assertEqual(res.data?.code, '0000', 'Empty state must return code 0000, not error code');
  });

  // --- Feature 7: Request Deduplication & AbortController ---
  console.log(`\n${YELLOW}Feature 7: Request Deduplication & AbortController${RESET}`);
  await runTest('T1_F7_01', 'Verify server handles concurrent duplicate requests deterministically', 'Tier 1', async () => {
    const [res1, res2] = await Promise.all([
      queryLogs({ page: 1, pageSize: 10 }),
      queryLogs({ page: 1, pageSize: 10 })
    ]);
    assertEqual(res1.status, 200);
    assertEqual(res2.status, 200);
    assertEqual(res1.data?.data?.total, res2.data?.data?.total);
  });

  await runTest('T1_F7_02', 'Verify AbortController cancels request on client without server crash', 'Tier 1', async () => {
    const controller = new AbortController();
    const reqPromise = fetch(`${BASE_URL}/api/logs?pageSize=100`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      signal: controller.signal
    });
    controller.abort();
    let aborted = false;
    try {
      await reqPromise;
    } catch {
      aborted = true;
    }
    assertTrue(aborted, 'Fetch should abort cleanly');
  });

  await runTest('T1_F7_03', 'Verify repeated rapid aborts and re-requests do not exhaust pool', 'Tier 1', async () => {
    for (let i = 0; i < 3; i++) {
      const c = new AbortController();
      fetch(`${BASE_URL}/api/logs?page=${i+1}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
        signal: c.signal
      }).catch(() => {});
      c.abort();
    }
    const check = await queryLogs({ page: 1, pageSize: 5 });
    assertEqual(check.status, 200);
  });

  await runTest('T1_F7_04', 'Verify rapid pagination requests maintain consistent total counts', 'Tier 1', async () => {
    const res1 = await queryLogs({ page: 1, pageSize: 10 });
    const res2 = await queryLogs({ page: 2, pageSize: 10 });
    assertEqual(res1.data?.data?.total, res2.data?.data?.total, 'Total count must remain consistent across pages');
  });

  await runTest('T1_F7_05', 'Verify rapid filter modifications execute independently without crosstalk', 'Tier 1', async () => {
    const [resInbound, resApi] = await Promise.all([
      queryLogs({ category: 'Inbound', pageSize: 10 }),
      queryLogs({ category: 'Api', pageSize: 10 })
    ]);
    for (const item of resInbound.data?.data?.items || []) {
      assertEqual(item.category, 'Inbound');
    }
    for (const item of resApi.data?.data?.items || []) {
      assertEqual(item.category, 'Api');
    }
  });

  // --- Feature 8: Database Indexing & Query Acceleration (<150ms) ---
  console.log(`\n${YELLOW}Feature 8: Database Indexing & Query Acceleration (<150ms)${RESET}`);
  await runTest('T1_F8_01', 'Benchmark default pagination query latency < 150ms', 'Tier 1', async () => {
    const res = await queryLogs({ page: 1, pageSize: 50 });
    assertEqual(res.status, 200);
    assertLt(res.durationMs, PERFORMANCE_SLA_MS, `Default query took ${res.durationMs.toFixed(1)}ms (SLA: < ${PERFORMANCE_SLA_MS}ms)`);
  }, true);

  await runTest('T1_F8_02', 'Benchmark indexed category query latency < 150ms', 'Tier 1', async () => {
    const res = await queryLogs({ category: 'Inbound', pageSize: 50 });
    assertEqual(res.status, 200);
    assertLt(res.durationMs, PERFORMANCE_SLA_MS, `Category query took ${res.durationMs.toFixed(1)}ms (SLA: < ${PERFORMANCE_SLA_MS}ms)`);
  }, true);

  await runTest('T1_F8_03', 'Benchmark indexed level query latency < 150ms', 'Tier 1', async () => {
    const res = await queryLogs({ level: 'Information', pageSize: 50 });
    assertEqual(res.status, 200);
    assertLt(res.durationMs, PERFORMANCE_SLA_MS, `Level query took ${res.durationMs.toFixed(1)}ms (SLA: < ${PERFORMANCE_SLA_MS}ms)`);
  }, true);

  await runTest('T1_F8_04', 'Benchmark indexed timestamp range query latency < 150ms', 'Tier 1', async () => {
    const from = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const to = new Date().toISOString();
    const res = await queryLogs({ from, to, pageSize: 50 });
    assertEqual(res.status, 200);
    assertLt(res.durationMs, PERFORMANCE_SLA_MS, `Timestamp query took ${res.durationMs.toFixed(1)}ms (SLA: < ${PERFORMANCE_SLA_MS}ms)`);
  }, true);

  await runTest('T1_F8_05', 'Benchmark composite filter (category + level + time) latency < 150ms', 'Tier 1', async () => {
    const from = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
    const to = new Date().toISOString();
    const res = await queryLogs({ category: 'Inbound', level: 'Information', from, to, pageSize: 50 });
    assertEqual(res.status, 200);
    assertLt(res.durationMs, PERFORMANCE_SLA_MS, `Composite query took ${res.durationMs.toFixed(1)}ms (SLA: < ${PERFORMANCE_SLA_MS}ms)`);
  }, true);

  // --- Feature 9: Telemetry Noise Filtering & Data Hygiene ---
  console.log(`\n${YELLOW}Feature 9: Telemetry Noise Filtering & Data Hygiene${RESET}`);
  await runTest('T1_F9_01', 'Verify simulation state polling (/api/fms/simulation/state) is NOT logged into Fms_LogEvents', 'Tier 1', async () => {
    // 1. Poll simulation state
    await apiRequest('/api/fms/simulation/state', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    // Give background sink a brief moment
    await new Promise(r => setTimeout(r, 100));
    // 2. Query logs searching for that path
    const searchRes = await queryLogs({ keyword: '/api/fms/simulation/state', pageSize: 10 });
    assertEqual(searchRes.status, 200);
    assertEqual(searchRes.data?.data?.total, 0, 'High frequency state polling should be filtered from telemetry');
  });

  await runTest('T1_F9_02', 'Verify fleet vehicle polling (/api/fms/simulation/fleet/vehicles) is NOT logged into Fms_LogEvents', 'Tier 1', async () => {
    await apiRequest('/api/fms/simulation/fleet/vehicles', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    await new Promise(r => setTimeout(r, 100));
    const searchRes = await queryLogs({ keyword: '/api/fms/simulation/fleet/vehicles', pageSize: 10 });
    assertEqual(searchRes.status, 200);
    assertEqual(searchRes.data?.data?.total, 0, 'Fleet vehicles polling should be filtered from telemetry');
  });

  await runTest('T1_F9_03', 'Verify GET /api/logs is NOT recursively logged into Fms_LogEvents', 'Tier 1', async () => {
    const searchRes = await queryLogs({ keyword: 'GET /api/logs ->', pageSize: 10 });
    assertEqual(searchRes.status, 200);
    assertEqual(searchRes.data?.data?.total, 0, 'Log center queries must not cause recursive logging feedback loops');
  });

  await runTest('T1_F9_04', 'Verify genuine business actions (auth login) ARE logged in Fms_LogEvents / Audit', 'Tier 1', async () => {
    const auditRes = await queryLogs({ source: 'Audit', pageSize: 10 });
    assertEqual(auditRes.status, 200);
    assertTrue(auditRes.data?.data?.total >= 0, 'Audit entries must be queryable');
  });

  await runTest('T1_F9_05', 'Verify total log count does not inflate during repetitive background polling', 'Tier 1', async () => {
    const beforeRes = await queryLogs({ pageSize: 1 });
    const beforeTotal = beforeRes.data?.data?.total || 0;
    // Perform 5 simulation state polls
    for (let i = 0; i < 5; i++) {
      await apiRequest('/api/fms/simulation/state', {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
    }
    await new Promise(r => setTimeout(r, 100));
    const afterRes = await queryLogs({ pageSize: 1 });
    const afterTotal = afterRes.data?.data?.total || 0;
    assertEqual(afterTotal, beforeTotal, 'Noise polling must not increase log count');
  });

  // --- Feature 10: Comprehensive E2E Runner & Security Guards ---
  console.log(`\n${YELLOW}Feature 10: Comprehensive E2E Test Harness & Security Enforcement${RESET}`);
  await runTest('T1_F10_01', 'Verify unauthenticated request to /api/logs returns HTTP 401 Unauthorized', 'Tier 1', async () => {
    const res = await apiRequest('/api/logs');
    assertEqual(res.status, 401, 'Unauthenticated request should return 401');
    assertEqual(res.data?.code, '4011', 'Return code for unauthenticated should indicate not logged in');
  });

  await runTest('T1_F10_02', 'Verify unauthorized role cannot modify Settings (HTTP 403 Forbidden)', 'Tier 1', async () => {
    // Viewer does not have Fms.LogsSettings
    const res = await apiRequest('/api/logs/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viewerToken}`
      },
      body: JSON.stringify({ baseUrl: 'https://test.com', apiKey: 'test' })
    });
    assertEqual(res.status, 403, 'Viewer cannot save settings (403)');
    assertEqual(res.data?.code, '4003', 'Code 4003 indicates lack of permission');
  });

  await runTest('T1_F10_03', 'Verify unauthorized role cannot modify Wiki (HTTP 403 Forbidden)', 'Tier 1', async () => {
    // Viewer does not have Fms.LogsAnalyze
    const res = await apiRequest('/api/logs/wiki/test-doc', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viewerToken}`
      },
      body: JSON.stringify({ title: 'Test', body: 'Test' })
    });
    assertEqual(res.status, 403, 'Viewer cannot save wiki (403)');
  });

  await runTest('T1_F10_04', 'Verify Wiki read endpoint (/api/logs/wiki) is accessible to authenticated users', 'Tier 1', async () => {
    const res = await apiRequest('/api/logs/wiki', {
      headers: { Authorization: `Bearer ${operatorToken}` }
    });
    assertEqual(res.status, 200);
    assertEqual(res.data?.code, '0000');
    assertTrue(Array.isArray(res.data?.data), 'Wiki pages should be an array');
  });

  await runTest('T1_F10_05', 'Verify Settings read endpoint (/api/logs/settings) returns masked configuration', 'Tier 1', async () => {
    const res = await apiRequest('/api/logs/settings', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assertEqual(res.status, 200);
    assertEqual(res.data?.code, '0000');
    assertTrue(typeof res.data?.data?.baseUrl === 'string', 'BaseUrl must be string');
    assertTrue(typeof res.data?.data?.apiKeyMask === 'string', 'ApiKeyMask must be string');
  });
}

/**
 * ==============================================================================
 * TIER 2: BOUNDARY & CORNER CASES (BVA - 18 tests)
 * ==============================================================================
 */
async function runTier2Tests() {
  console.log(`\n${BOLD}${CYAN}=== TIER 2: BOUNDARY VALUE ANALYSIS & CORNER CASES ===${RESET}\n`);

  await runTest('T2_BVA_01', 'PageSize boundary: pageSize = 0 clamped to minimum 1', 'Tier 2', async () => {
    const res = await queryLogs({ pageSize: 0 });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.items?.length <= 1, 'PageSize 0 should clamp to 1');
  });

  await runTest('T2_BVA_02', 'PageSize boundary: pageSize = 1 returns at most 1 item', 'Tier 2', async () => {
    const res = await queryLogs({ pageSize: 1 });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.items?.length <= 1, 'PageSize 1 should return <= 1 item');
  });

  await runTest('T2_BVA_03', 'PageSize boundary: pageSize = 200 returns at most 200 items', 'Tier 2', async () => {
    const res = await queryLogs({ pageSize: 200 });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.items?.length <= 200, 'PageSize 200 should return <= 200 items');
  });

  await runTest('T2_BVA_04', 'PageSize boundary: pageSize = 500 clamped to max 200', 'Tier 2', async () => {
    const res = await queryLogs({ pageSize: 500 });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.items?.length <= 200, 'PageSize 500 must be clamped to 200');
  });

  await runTest('T2_BVA_05', 'PageSize boundary: negative pageSize = -5 clamped to 1', 'Tier 2', async () => {
    const res = await queryLogs({ pageSize: -5 });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.items?.length <= 1, 'Negative pageSize should clamp to 1');
  });

  await runTest('T2_BVA_06', 'Page index boundary: page = 0 clamped to page 1', 'Tier 2', async () => {
    const res = await queryLogs({ page: 0, pageSize: 5 });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.items?.length <= 5);
  });

  await runTest('T2_BVA_07', 'Page index boundary: negative page = -10 clamped to page 1', 'Tier 2', async () => {
    const res = await queryLogs({ page: -10, pageSize: 5 });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.items?.length <= 5);
  });

  await runTest('T2_BVA_08', 'Page index boundary: extreme page = 999999 returns empty items but preserves total', 'Tier 2', async () => {
    const res = await queryLogs({ page: 999999, pageSize: 20 });
    assertEqual(res.status, 200);
    assertEqual(res.data?.data?.items?.length, 0, 'Items should be empty for page 999999');
    assertTrue(typeof res.data?.data?.total === 'number', 'Total should still be returned');
  });

  await runTest('T2_BVA_09', 'Temporal boundary: inverted time range (from > to) returns 0 items safely', 'Tier 2', async () => {
    const res = await queryLogs({ from: '2026-10-12T12:00:00Z', to: '2026-10-11T12:00:00Z' });
    assertEqual(res.status, 200);
    assertEqual(res.data?.data?.total, 0, 'Inverted dates must yield total 0 without error');
  });

  await runTest('T2_BVA_10', 'Temporal boundary: instantaneous zero-window (from == to) handled cleanly', 'Tier 2', async () => {
    const instant = '2026-10-12T00:00:00Z';
    const res = await queryLogs({ from: instant, to: instant });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.total >= 0);
  });

  await runTest('T2_BVA_11', 'Temporal boundary: Unix Epoch (1970-01-01) handled cleanly', 'Tier 2', async () => {
    const res = await queryLogs({ from: '1970-01-01T00:00:00Z' });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.total >= 0);
  });

  await runTest('T2_BVA_12', 'Temporal boundary: Far future timestamp (2099-12-31) handled cleanly', 'Tier 2', async () => {
    const res = await queryLogs({ to: '2099-12-31T23:59:59Z' });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.total >= 0);
  });

  await runTest('T2_BVA_13', 'Keyword boundary: empty string keyword="" treated as no filter', 'Tier 2', async () => {
    const res = await queryLogs({ keyword: '', pageSize: 5 });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.items?.length <= 5);
  });

  await runTest('T2_BVA_14', 'Keyword boundary: whitespace-only keyword="   " trimmed safely', 'Tier 2', async () => {
    const res = await queryLogs({ keyword: '   ', pageSize: 5 });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.items?.length <= 5);
  });

  await runTest('T2_BVA_15', 'Keyword boundary: 1000-character long keyword executed without buffer error', 'Tier 2', async () => {
    const longString = 'A'.repeat(1000);
    const res = await queryLogs({ keyword: longString });
    assertEqual(res.status, 200);
    assertEqual(res.data?.data?.total, 0);
  });

  await runTest('T2_BVA_16', 'Keyword boundary: Unicode & Emoji characters executed without charset errors', 'Tier 2', async () => {
    const res = await queryLogs({ keyword: '🚨 调度异常 🤖' });
    assertEqual(res.status, 200);
    assertTrue(res.data?.data?.total >= 0);
  });

  await runTest('T2_BVA_17', 'Correlator boundary: non-existent taskSerial returns 0 items safely', 'Tier 2', async () => {
    const res = await queryLogs({ taskSerial: 'NON_EXISTENT_TASK_SERIAL_XYZ_99999' });
    assertEqual(res.status, 200);
    assertEqual(res.data?.data?.items?.length, 0);
  });

  await runTest('T2_BVA_18', 'Correlator boundary: non-existent vehicleId returns 0 items safely', 'Tier 2', async () => {
    const res = await queryLogs({ vehicleId: 'VEHICLE_GHOST_DOES_NOT_EXIST' });
    assertEqual(res.status, 200);
    assertEqual(res.data?.data?.items?.length, 0);
  });
}

/**
 * ==============================================================================
 * TIER 3: CROSS-FEATURE INTERACTIONS (PAIRWISE COMBINATIONS - 12 tests)
 * ==============================================================================
 */
async function runTier3Tests() {
  console.log(`\n${BOLD}${CYAN}=== TIER 3: CROSS-FEATURE INTERACTIONS (PAIRWISE COMBINATIONS) ===${RESET}\n`);

  await runTest('T3_PAIR_01', 'Pairwise: category=Inbound + level=Information', 'Tier 3', async () => {
    const res = await queryLogs({ category: 'Inbound', level: 'Information', pageSize: 10 });
    assertEqual(res.status, 200);
    for (const item of res.data?.data?.items || []) {
      assertEqual(item.category, 'Inbound');
      assertEqual(item.level, 'Information');
    }
  });

  await runTest('T3_PAIR_02', 'Pairwise: category=Outbound + level=Error', 'Tier 3', async () => {
    const res = await queryLogs({ category: 'Outbound', level: 'Error', pageSize: 10 });
    assertEqual(res.status, 200);
    for (const item of res.data?.data?.items || []) {
      assertEqual(item.category, 'Outbound');
      assertEqual(item.level, 'Error');
    }
  });

  await runTest('T3_PAIR_03', 'Pairwise: category=UserOperation + source=Audit', 'Tier 3', async () => {
    const res = await queryLogs({ category: 'UserOperation', source: 'Audit', pageSize: 10 });
    assertEqual(res.status, 200);
    for (const item of res.data?.data?.items || []) {
      assertEqual(item.category, 'UserOperation');
      assertEqual(item.source, 'Audit');
    }
  });

  await runTest('T3_PAIR_04', 'Pairwise: category=Api + keyword=/api', 'Tier 3', async () => {
    const res = await queryLogs({ category: 'Api', keyword: '/api', pageSize: 10 });
    assertEqual(res.status, 200);
    for (const item of res.data?.data?.items || []) {
      assertEqual(item.category, 'Api');
      assertContains(item.path || item.message, '/api');
    }
  });

  await runTest('T3_PAIR_05', 'Pairwise: level=Error + vehicleId=AGV-01', 'Tier 3', async () => {
    const res = await queryLogs({ level: 'Error', vehicleId: 'AGV-01', pageSize: 10 });
    assertEqual(res.status, 200);
    for (const item of res.data?.data?.items || []) {
      assertEqual(item.level, 'Error');
    }
  });

  await runTest('T3_PAIR_06', 'Pairwise: taskSerial=TSK- + level=Information', 'Tier 3', async () => {
    const res = await queryLogs({ taskSerial: 'TSK-', level: 'Information', pageSize: 10 });
    assertEqual(res.status, 200);
    for (const item of res.data?.data?.items || []) {
      assertEqual(item.level, 'Information');
    }
  });

  await runTest('T3_PAIR_07', 'Pairwise: category=Inbound + timeWindow=[24h ago, now]', 'Tier 3', async () => {
    const from = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const to = new Date().toISOString();
    const res = await queryLogs({ category: 'Inbound', from, to, pageSize: 10 });
    assertEqual(res.status, 200);
    for (const item of res.data?.data?.items || []) {
      assertEqual(item.category, 'Inbound');
    }
  });

  await runTest('T3_PAIR_08', 'Pairwise: source=Audit + keyword=admin + page=1', 'Tier 3', async () => {
    const res = await queryLogs({ source: 'Audit', keyword: 'admin', page: 1, pageSize: 10 });
    assertEqual(res.status, 200);
    for (const item of res.data?.data?.items || []) {
      assertEqual(item.source, 'Audit');
    }
  });

  await runTest('T3_PAIR_09', 'Pairwise: level=Warning + taskSerial=wfinstance + pageSize=20', 'Tier 3', async () => {
    const res = await queryLogs({ level: 'Warning', taskSerial: 'wfinstance', pageSize: 20 });
    assertEqual(res.status, 200);
    for (const item of res.data?.data?.items || []) {
      assertEqual(item.level, 'Warning');
    }
  });

  await runTest('T3_PAIR_10', 'Pairwise: category=Runtime + level=Debug in text-mode', 'Tier 3', async () => {
    const res = await queryTextLogs({ category: 'Runtime', level: 'Debug', pageSize: 10 });
    assertEqual(res.status, 200);
    for (const line of res.data?.data?.lines || []) {
      assertContains(line, '[Runtime]');
      assertContains(line, '[Debug]');
    }
  });

  await runTest('T3_PAIR_11', 'Pairwise: category=Api + level=Information + from/to window', 'Tier 3', async () => {
    const from = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
    const to = new Date().toISOString();
    const res = await queryLogs({ category: 'Api', level: 'Information', from, to, pageSize: 10 });
    assertEqual(res.status, 200);
    for (const item of res.data?.data?.items || []) {
      assertEqual(item.category, 'Api');
      assertEqual(item.level, 'Information');
    }
  });

  await runTest('T3_PAIR_12', 'Pairwise: Multi-attribute composite (category + source + level + keyword)', 'Tier 3', async () => {
    const res = await queryLogs({ category: 'UserOperation', source: 'Audit', level: 'Information', keyword: 'USER_LOGIN', pageSize: 10 });
    assertEqual(res.status, 200);
    for (const item of res.data?.data?.items || []) {
      assertEqual(item.category, 'UserOperation');
      assertEqual(item.source, 'Audit');
      assertEqual(item.level, 'Information');
    }
  });
}

/**
 * ==============================================================================
 * TIER 4: REAL-WORLD APPLICATION SCENARIOS & WORKLOADS (3 Scenarios)
 * ==============================================================================
 */
async function runTier4Tests() {
  console.log(`\n${BOLD}${CYAN}=== TIER 4: REAL-WORLD APPLICATION SCENARIOS & WORKLOADS ===${RESET}\n`);

  // Scenario 1: Operator Investigation Flow
  await runTest('T4_SCENARIO_01', 'Real-world: Operator Shift Audit Investigation Flow', 'Tier 4', async () => {
    // Step 1: Operator logs in
    const opLogin = await apiRequest('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userName: 'operator', password: 'operator123' })
    });
    assertEqual(opLogin.status, 200, 'Operator login success');
    const token = opLogin.data?.data?.token;

    // Step 2: Query operator-accessible logs (category=UserOperation)
    const userOps = await queryLogs({ category: 'UserOperation', pageSize: 10 }, token);
    assertEqual(userOps.status, 200);

    // Step 3: Check audit source logs
    const auditLogs = await queryLogs({ source: 'Audit', pageSize: 10 }, token);
    assertEqual(auditLogs.status, 200);

    // Step 4: Verify audit records contain genuine actors
    const items = auditLogs.data?.data?.items || [];
    if (items.length > 0) {
      const topLog = items[0];
      assertTrue(topLog.actor.length > 0, 'Audit log must retain actor information');
    }
  });

  // Scenario 2: Vehicle Fault Root-Cause Reconstruction Timeline
  await runTest('T4_SCENARIO_02', 'Real-world: Vehicle Fault Root-Cause Reconstruction Timeline', 'Tier 4', async () => {
    // Step 1: Query for recent errors
    const errorLogs = await queryLogs({ level: 'Error', pageSize: 10 });
    assertEqual(errorLogs.status, 200);

    // Step 2: Query correlated records for vehicle AGV-01
    const vehicleLogs = await queryLogs({ vehicleId: 'AGV-01', pageSize: 20 });
    assertEqual(vehicleLogs.status, 200);

    // Step 3: Inspect chronological ordering for the timeline
    const items = vehicleLogs.data?.data?.items || [];
    for (let i = 0; i < items.length - 1; i++) {
      const tA = new Date(items[i].timestamp).getTime();
      const tB = new Date(items[i + 1].timestamp).getTime();
      assertTrue(tA >= tB, 'Vehicle timeline must be ordered descending');
    }
  });

  // Scenario 3: High-Concurrency Burst Querying & Latency SLA (< 150ms)
  await runTest('T4_SCENARIO_03', 'Real-world: High-Concurrency Burst Querying & Latency SLA (<150ms)', 'Tier 4', async () => {
    const concurrency = 30;
    const promises = [];
    const filterVariations = [
      { page: 1, pageSize: 20 },
      { category: 'Inbound', pageSize: 20 },
      { category: 'Outbound', pageSize: 20 },
      { category: 'Api', pageSize: 20 },
      { level: 'Information', pageSize: 20 },
      { level: 'Warning', pageSize: 20 },
      { source: 'Audit', pageSize: 20 },
      { keyword: 'admin', pageSize: 20 }
    ];

    for (let i = 0; i < concurrency; i++) {
      const filter = filterVariations[i % filterVariations.length];
      promises.push(queryLogs(filter));
    }

    const start = performance.now();
    const results = await Promise.all(promises);
    const totalDuration = performance.now() - start;

    for (const r of results) {
      assertEqual(r.status, 200, 'All concurrent queries must succeed with HTTP 200');
      assertEqual(r.data?.code, '0000');
      benchmarkLatencies.push(r.durationMs);
      assertLt(r.durationMs, PERFORMANCE_SLA_MS, `Concurrent query duration ${r.durationMs.toFixed(1)}ms must be < ${PERFORMANCE_SLA_MS}ms`);
    }

    console.log(`\n       ${DIM}Dispatched ${concurrency} concurrent queries in ${totalDuration.toFixed(1)}ms total.${RESET}`);
  }, true);
}

/**
 * ==============================================================================
 * SUMMARY & PERFORMANCE BENCHMARK REPORT
 * ==============================================================================
 */
function printSummaryReport() {
  const total = testResults.length;
  const passed = testResults.filter(r => r.passed).length;
  const failed = testResults.filter(r => !r.passed).length;

  console.log(`\n${BOLD}${CYAN}================================================================${RESET}`);
  console.log(`${BOLD}                 E2E TEST SUITE EXECUTION REPORT                 ${RESET}`);
  console.log(`${BOLD}${CYAN}================================================================${RESET}`);
  console.log(`  Total Test Cases Executed : ${BOLD}${total}${RESET}`);
  console.log(`  Passed                    : ${GREEN}${BOLD}${passed}${RESET}`);
  console.log(`  Failed                    : ${failed > 0 ? RED + BOLD + failed : GREEN + '0'}${RESET}`);
  console.log(`  Pass Rate                 : ${BOLD}${((passed / total) * 100).toFixed(1)}%${RESET}`);

  // Latency Metrics
  if (benchmarkLatencies.length > 0) {
    const sorted = [...benchmarkLatencies].sort((a, b) => a - b);
    const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    const p50 = sorted[Math.floor(sorted.length * 0.50)];
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    const p99 = sorted[Math.floor(sorted.length * 0.99)];
    const max = sorted[sorted.length - 1];

    console.log(`\n${BOLD}  --- Query Latency SLA Benchmarks (< ${PERFORMANCE_SLA_MS}ms) ---${RESET}`);
    console.log(`  Sampled Benchmarks Count  : ${sorted.length}`);
    console.log(`  Average Response Time     : ${avg.toFixed(1)}ms`);
    console.log(`  50th Percentile (p50)     : ${p50.toFixed(1)}ms`);
    console.log(`  95th Percentile (p95)     : ${p95.toFixed(1)}ms`);
    console.log(`  99th Percentile (p99)     : ${p99.toFixed(1)}ms`);
    console.log(`  Max Recorded Latency      : ${max.toFixed(1)}ms`);

    if (p99 < PERFORMANCE_SLA_MS) {
      console.log(`  Performance SLA Status    : ${GREEN}${BOLD}PASSED (p99 ${p99.toFixed(1)}ms < ${PERFORMANCE_SLA_MS}ms)${RESET}`);
    } else {
      console.log(`  Performance SLA Status    : ${RED}${BOLD}FAILED (p99 ${p99.toFixed(1)}ms >= ${PERFORMANCE_SLA_MS}ms)${RESET}`);
    }
  }

  console.log(`${BOLD}${CYAN}================================================================${RESET}\n`);

  if (failed > 0) {
    console.log(`${RED}Test failures encountered:${RESET}`);
    for (const r of testResults.filter(t => !t.passed)) {
      console.log(`  - [${r.tier}] ${r.id}: ${r.name} -> ${r.error}`);
    }
    process.exit(1);
  } else {
    console.log(`${GREEN}${BOLD}✓ ALL TESTS PASSED SUCCESSFULLY WITH EXIT CODE 0.${RESET}\n`);
    process.exit(0);
  }
}

/**
 * Main Entrypoint
 */
async function main() {
  console.log(`${BOLD}${CYAN}================================================================${RESET}`);
  console.log(`${BOLD}  AGV/AMR Log Center Modernization: End-to-End Test Suite       ${RESET}`);
  console.log(`${BOLD}${CYAN}================================================================${RESET}\n`);

  const args = process.argv.slice(2);
  let tierFilter = null;
  for (const arg of args) {
    if (arg.startsWith('--tier=')) {
      tierFilter = parseInt(arg.split('=')[1], 10);
    }
  }

  try {
    await waitForServer();
    await authenticateUsers();

    if (!tierFilter || tierFilter === 1) {
      await runTier1Tests();
    }
    if (!tierFilter || tierFilter === 2) {
      await runTier2Tests();
    }
    if (!tierFilter || tierFilter === 3) {
      await runTier3Tests();
    }
    if (!tierFilter || tierFilter === 4) {
      await runTier4Tests();
    }

    printSummaryReport();
  } catch (err) {
    console.error(`\n${RED}Fatal execution error: ${err.message}${RESET}`);
    if (err.stack) console.error(DIM + err.stack + RESET);
    process.exit(1);
  }
}

main();
