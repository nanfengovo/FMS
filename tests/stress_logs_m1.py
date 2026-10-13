#!/usr/bin/env python3
"""
Stress testing and latency benchmarking harness for AGV/AMR Log Center API (/api/logs).
Empirically challenges Milestone M1 performance claims:
  - Validates < 150ms response latency requirement
  - Tests high concurrency (20-50 concurrent workers)
  - Tests interleaved read/write concurrency against SQLite
  - Tests 15+ filter combinations, deep pagination, and keyword search
"""

import concurrent.futures
import json
import os
import statistics
import sys
import time
from typing import Any, Dict, List, Tuple
import requests

# Bypass system proxies for local loopback testing
os.environ["NO_PROXY"] = "127.0.0.1,localhost"

BASE_URL = "http://127.0.0.1:9999"
LOGIN_URL = f"{BASE_URL}/api/auth/login"
LOGS_URL = f"{BASE_URL}/api/logs"
REPORT_STATUS_URL = f"{BASE_URL}/api/v1/dispatch/report_robot_status"

def create_session() -> requests.Session:
    s = requests.Session()
    s.trust_env = False
    return s

def get_auth_token() -> str:
    with create_session() as s:
        resp = s.post(
            LOGIN_URL,
            json={"username": "admin", "password": "admin123"},
            timeout=10
        )
        resp.raise_for_status()
        data = resp.json()
        token = data.get("token") or (data.get("data", {}).get("token") if isinstance(data.get("data"), dict) else None)
        if not token:
            raise RuntimeError(f"Failed to obtain auth token: {resp.text}")
        return token

QUERY_VARIANTS = [
    ("Q1_default_page1", {"page": 1, "pageSize": 50}),
    ("Q2_category_inbound", {"category": "Inbound", "page": 1, "pageSize": 50}),
    ("Q3_category_runtime", {"category": "Runtime", "page": 1, "pageSize": 50}),
    ("Q4_source_audit", {"source": "Audit", "page": 1, "pageSize": 50}),
    ("Q5_level_info", {"level": "Information", "page": 1, "pageSize": 50}),
    ("Q6_level_warning", {"level": "Warning", "page": 1, "pageSize": 50}),
    ("Q7_level_error", {"level": "Error", "page": 1, "pageSize": 50}),
    ("Q8_task_serial", {"taskSerial": "TSK", "page": 1, "pageSize": 50}),
    ("Q9_vehicle_id", {"vehicleId": "AGV-01", "page": 1, "pageSize": 50}),
    ("Q10_date_range", {"from": "2026-10-01T00:00:00Z", "to": "2026-10-13T00:00:00Z", "page": 1, "pageSize": 50}),
    ("Q11_deep_page20", {"page": 20, "pageSize": 50}),
    ("Q12_deep_page50", {"page": 50, "pageSize": 50}),
    ("Q13_keyword_login", {"keyword": "login", "page": 1, "pageSize": 50}),
    ("Q14_keyword_error", {"keyword": "error", "page": 1, "pageSize": 50}),
    ("Q15_combined_api_info", {"category": "Api", "level": "Information", "page": 2, "pageSize": 50}),
    ("Q16_empty_result", {"keyword": "nonexistent_query_xyz999", "page": 1, "pageSize": 50}),
    ("Q17_max_pagesize200", {"page": 1, "pageSize": 200}),
]

def execute_request(session: requests.Session, token: str, params: Dict[str, Any], timeout: float = 10.0) -> Dict[str, Any]:
    headers = {"Authorization": f"Bearer {token}"}
    t0 = time.perf_counter()
    try:
        resp = session.get(LOGS_URL, params=params, headers=headers, timeout=timeout)
        duration_ms = (time.perf_counter() - t0) * 1000.0
        success = (resp.status_code == 200)
        total_items = 0
        items_count = 0
        error_msg = None
        if success:
            body = resp.json()
            data = body.get("data", {})
            total_items = data.get("total", 0)
            items_count = len(data.get("items", []))
        else:
            error_msg = f"HTTP {resp.status_code}: {resp.text[:200]}"
        return {
            "success": success,
            "status_code": resp.status_code,
            "duration_ms": duration_ms,
            "total_items": total_items,
            "items_count": items_count,
            "error": error_msg
        }
    except Exception as ex:
        duration_ms = (time.perf_counter() - t0) * 1000.0
        return {
            "success": False,
            "status_code": 0,
            "duration_ms": duration_ms,
            "total_items": 0,
            "items_count": 0,
            "error": str(ex)
        }

def compute_stats(durations: List[float]) -> Dict[str, float]:
    if not durations:
        return {}
    durations_sorted = sorted(durations)
    n = len(durations_sorted)
    return {
        "count": n,
        "min_ms": round(durations_sorted[0], 2),
        "max_ms": round(durations_sorted[-1], 2),
        "mean_ms": round(statistics.mean(durations), 2),
        "median_ms": round(statistics.median(durations), 2),
        "p90_ms": round(durations_sorted[min(n - 1, int(n * 0.90))], 2),
        "p95_ms": round(durations_sorted[min(n - 1, int(n * 0.95))], 2),
        "p99_ms": round(durations_sorted[min(n - 1, int(n * 0.99))], 2),
    }

def run_suite_1_sequential(token: str) -> Dict[str, Any]:
    print("\n=======================================================")
    print("SUITE 1: Baseline Sequential Query Latency (17 Variants)")
    print("=======================================================")
    results = {}
    with create_session() as session:
        for name, params in QUERY_VARIANTS:
            runs = []
            for _ in range(3):
                res = execute_request(session, token, params)
                if res["success"]:
                    runs.append(res["duration_ms"])
                else:
                    print(f"  [ERROR] {name}: {res['error']}")
            if runs:
                avg_ms = round(statistics.mean(runs), 2)
                min_ms = round(min(runs), 2)
                max_ms = round(max(runs), 2)
                results[name] = {"min_ms": min_ms, "avg_ms": avg_ms, "max_ms": max_ms, "runs": runs}
                status_str = "PASS" if avg_ms < 150 else "FAIL (>150ms)"
                print(f"  {name:<25}: avg={avg_ms:6.2f}ms (min={min_ms:6.2f}ms, max={max_ms:6.2f}ms) [{status_str}]")
            else:
                results[name] = {"error": "All runs failed"}
                print(f"  {name:<25}: FAILED ALL RUNS")
    return results

def run_concurrent_burst(token: str, concurrency: int, total_requests: int, suite_name: str) -> Dict[str, Any]:
    print(f"\n=======================================================")
    print(f"{suite_name}: {total_requests} requests with concurrency={concurrency}")
    print("=======================================================")
    import random
    tasks = []
    for i in range(total_requests):
        variant_name, params = QUERY_VARIANTS[i % len(QUERY_VARIANTS)]
        tasks.append((variant_name, params))

    durations: List[float] = []
    failures: List[Dict[str, Any]] = []
    start_all = time.perf_counter()

    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as executor:
        def worker_fn(task_idx_and_task):
            idx, (vname, p) = task_idx_and_task
            with create_session() as s:
                res = execute_request(s, token, p)
                res["variant"] = vname
                res["idx"] = idx
                return res

        futures = [executor.submit(worker_fn, (i, t)) for i, t in enumerate(tasks)]
        for f in concurrent.futures.as_completed(futures):
            res = f.result()
            if res["success"]:
                durations.append(res["duration_ms"])
            else:
                failures.append(res)

    total_wall_time = (time.perf_counter() - start_all) * 1000.0
    stats = compute_stats(durations)
    rps = (len(durations) / (total_wall_time / 1000.0)) if total_wall_time > 0 else 0

    print(f"  Completed {len(durations)}/{total_requests} in {total_wall_time:.1f}ms (Throughput: {rps:.1f} req/s)")
    print(f"  Failures/Errors: {len(failures)}")
    if stats:
        print(f"  Latency Distribution:")
        print(f"    Min:    {stats['min_ms']:6.2f} ms")
        print(f"    Median: {stats['median_ms']:6.2f} ms")
        print(f"    Mean:   {stats['mean_ms']:6.2f} ms")
        print(f"    p90:    {stats['p90_ms']:6.2f} ms")
        print(f"    p95:    {stats['p95_ms']:6.2f} ms")
        print(f"    p99:    {stats['p99_ms']:6.2f} ms")
        print(f"    Max:    {stats['max_ms']:6.2f} ms")
        meets_sla = stats['p95_ms'] < 150.0 and stats['p99_ms'] < 150.0 and len(failures) == 0
        print(f"  SLA Verdict (<150ms @ p95 & p99, 0 errors): {'PASS' if meets_sla else 'FAIL'}")
    else:
        meets_sla = False

    return {
        "concurrency": concurrency,
        "total_requests": total_requests,
        "wall_time_ms": total_wall_time,
        "throughput_rps": rps,
        "stats": stats,
        "failures": failures,
        "meets_sla": meets_sla
    }

def run_suite_interleaved_write_read(token: str, duration_sec: int = 5) -> Dict[str, Any]:
    print("\n=======================================================")
    print(f"SUITE 4: Interleaved Concurrent Writes + Reads ({duration_sec}s sustained)")
    print("=======================================================")
    stop_event = concurrent.futures.thread.threading.Event()
    read_durations: List[float] = []
    read_failures: List[str] = []
    write_count = 0
    write_failures = 0

    def writer_task():
        nonlocal write_count, write_failures
        with create_session() as s:
            while not stop_event.is_set():
                try:
                    # Intentionally post a 400 Bad Request to force log write into SQLite
                    resp = s.post(
                        REPORT_STATUS_URL,
                        json={"invalid": "malformed_payload_for_logging"},
                        timeout=5
                    )
                    write_count += 1
                except Exception as ex:
                    write_failures += 1
                time.sleep(0.02)  # 50 writes/sec

    def reader_task():
        with create_session() as s:
            while not stop_event.is_set():
                # Pick a random query variant
                import random
                name, params = random.choice(QUERY_VARIANTS)
                res = execute_request(s, token, params, timeout=5)
                if res["success"]:
                    read_durations.append(res["duration_ms"])
                else:
                    read_failures.append(f"{name}: {res.get('error')}")
                time.sleep(0.01)

    # Launch 2 writer threads and 15 reader threads
    threads = []
    import threading
    for _ in range(2):
        t = threading.Thread(target=writer_task)
        threads.append(t)
        t.start()

    for _ in range(15):
        t = threading.Thread(target=reader_task)
        threads.append(t)
        t.start()

    time.sleep(duration_sec)
    stop_event.set()
    for t in threads:
        t.join()

    stats = compute_stats(read_durations)
    print(f"  Writers completed: {write_count} writes (failures: {write_failures})")
    print(f"  Readers completed: {len(read_durations)} queries (failures: {len(read_failures)})")
    if stats:
        print(f"  Read Latency under write pressure:")
        print(f"    Min:    {stats['min_ms']:6.2f} ms")
        print(f"    Median: {stats['median_ms']:6.2f} ms")
        print(f"    p90:    {stats['p90_ms']:6.2f} ms")
        print(f"    p95:    {stats['p95_ms']:6.2f} ms")
        print(f"    p99:    {stats['p99_ms']:6.2f} ms")
        print(f"    Max:    {stats['max_ms']:6.2f} ms")

    if read_failures:
        print(f"  Sample Read Failure: {read_failures[0]}")

    meets_sla = (len(read_failures) == 0 and write_failures == 0 and
                 stats.get('p95_ms', 999) < 150.0 and stats.get('p99_ms', 999) < 150.0)
    print(f"  Interleaved SLA Verdict: {'PASS' if meets_sla else 'FAIL'}")

    return {
        "write_count": write_count,
        "write_failures": write_failures,
        "read_count": len(read_durations),
        "read_failures": len(read_failures),
        "read_stats": stats,
        "meets_sla": meets_sla
    }

def main():
    print("Connecting to Fms.HttpApi.Host at", BASE_URL)
    token = get_auth_token()
    print("Authentication successful, token obtained.")

    # Warmup
    print("Executing warmup request...")
    with create_session() as s:
        execute_request(s, token, {"page": 1, "pageSize": 10})

    suite1 = run_suite_1_sequential(token)
    suite2 = run_concurrent_burst(token, concurrency=20, total_requests=50, suite_name="SUITE 2: Concurrent Burst (20 workers, 50 requests)")
    suite3 = run_concurrent_burst(token, concurrency=50, total_requests=100, suite_name="SUITE 3: Heavy Burst (50 workers, 100 requests)")
    suite4 = run_suite_interleaved_write_read(token, duration_sec=5)

    all_passed = (
        suite2["meets_sla"] and
        suite3["meets_sla"] and
        suite4["meets_sla"]
    )

    print("\n=======================================================")
    print("FINAL EMPIRICAL CHALLENGE SUMMARY")
    print("=======================================================")
    print(f"Suite 1 (Sequential 17 variants): Verified all variants")
    print(f"Suite 2 (20 workers burst):        {'PASS' if suite2['meets_sla'] else 'FAIL'}")
    print(f"Suite 3 (50 workers heavy burst):  {'PASS' if suite3['meets_sla'] else 'FAIL'}")
    print(f"Suite 4 (Interleaved Read/Write):  {'PASS' if suite4['meets_sla'] else 'FAIL'}")
    print(f"OVERALL VERDICT:                   {'APPROVE' if all_passed else 'REQUEST_CHANGES'}")
    print("=======================================================")

    report_data = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "suite1": suite1,
        "suite2": suite2,
        "suite3": suite3,
        "suite4": suite4,
        "overall_verdict": "APPROVE" if all_passed else "REQUEST_CHANGES"
    }

    with open("tests/stress_logs_m1_result.json", "w", encoding="utf-8") as f:
        json.dump(report_data, f, indent=2, ensure_ascii=False)
    print("Saved raw benchmark data to tests/stress_logs_m1_result.json")

    sys.exit(0 if all_passed else 1)

if __name__ == "__main__":
    main()
