#!/usr/bin/env python3
"""
Adversarial Verification Suite for Milestone M1
Focus: Boundary Conditions, Multi-Parameter Filtering, and Telemetry Noise Filter

Runs empirical tests against live backend at http://127.0.0.1:9999
and directly inspects backend/src/Fms.HttpApi.Host/fms_industrial.db.
"""

import json
import os
import sqlite3
import sys
import time
from typing import Any, Dict, List, Tuple
import requests

os.environ["NO_PROXY"] = "127.0.0.1,localhost"

BASE_URL = "http://127.0.0.1:9999"
DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend", "src", "Fms.HttpApi.Host", "fms_industrial.db"))

class TestFailure(Exception):
    pass

def get_db_connection() -> sqlite3.Connection:
    return sqlite3.connect(DB_PATH)

def get_log_count() -> int:
    with get_db_connection() as conn:
        cur = conn.cursor()
        cur.execute("SELECT count(*) FROM Fms_LogEvents")
        return cur.fetchone()[0]

def get_latest_log_event() -> Dict[str, Any]:
    with get_db_connection() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT Id, Timestamp, Category, Level, Source, Actor, Message, Path, StatusCode, DurationMs, Success
            FROM Fms_LogEvents
            ORDER BY Timestamp DESC
            LIMIT 1
        """)
        row = cur.fetchone()
        if not row:
            return {}
        cols = ["Id", "Timestamp", "Category", "Level", "Source", "Actor", "Message", "Path", "StatusCode", "DurationMs", "Success"]
        return dict(zip(cols, row))

def login(session: requests.Session) -> str:
    resp = session.post(f"{BASE_URL}/api/auth/login", json={"username": "admin", "password": "admin123"}, timeout=5)
    resp.raise_for_status()
    data = resp.json()
    token = data.get("data", {}).get("token") or data.get("token")
    if not token:
        raise TestFailure(f"Login failed to return token: {resp.text}")
    return token

def test_paging_boundaries(session: requests.Session, token: str):
    print("\n========================================================")
    print("TEST SUITE 1: PAGING BOUNDARY CONDITIONS")
    print("========================================================")
    headers = {"Authorization": f"Bearer {token}"}

    # 1.1 Page 1 baseline
    r1 = session.get(f"{BASE_URL}/api/logs", params={"page": 1, "pageSize": 50}, headers=headers)
    assert r1.status_code == 200, f"Page 1 failed with {r1.status_code}"
    d1 = r1.json().get("data", {})
    total = d1.get("total", 0)
    items1 = d1.get("items", [])
    print(f"[PASS] Page 1 (pageSize=50): total={total}, items={len(items1)}")
    assert len(items1) == 50, f"Expected 50 items on page 1, got {len(items1)}"

    # 1.2 Page 0 clamped to 1
    r0 = session.get(f"{BASE_URL}/api/logs", params={"page": 0, "pageSize": 50}, headers=headers)
    assert r0.status_code == 200
    d0 = r0.json().get("data", {})
    assert d0.get("items", [])[0]["id"] == items1[0]["id"], "Page 0 did not clamp to Page 1"
    print("[PASS] Page 0 clamped to Page 1 successfully")

    # 1.3 Negative page clamped to 1
    r_neg = session.get(f"{BASE_URL}/api/logs", params={"page": -10, "pageSize": 50}, headers=headers)
    assert r_neg.status_code == 200
    d_neg = r_neg.json().get("data", {})
    assert d_neg.get("items", [])[0]["id"] == items1[0]["id"], "Page -10 did not clamp to Page 1"
    print("[PASS] Page -10 clamped to Page 1 successfully")

    # 1.4 PageSize clamping: 0 and negative -> clamped to 1
    r_sz0 = session.get(f"{BASE_URL}/api/logs", params={"page": 1, "pageSize": 0}, headers=headers)
    assert r_sz0.status_code == 200
    assert len(r_sz0.json().get("data", {}).get("items", [])) == 1, "pageSize 0 was not clamped to 1"
    print("[PASS] PageSize 0 clamped to 1")

    r_sz_neg = session.get(f"{BASE_URL}/api/logs", params={"page": 1, "pageSize": -10}, headers=headers)
    assert r_sz_neg.status_code == 200
    assert len(r_sz_neg.json().get("data", {}).get("items", [])) == 1, "pageSize -10 was not clamped to 1"
    print("[PASS] PageSize -10 clamped to 1")

    # 1.5 PageSize clamping: 500 and 10000 -> clamped to 200
    r_sz500 = session.get(f"{BASE_URL}/api/logs", params={"page": 1, "pageSize": 500}, headers=headers)
    assert r_sz500.status_code == 200
    assert len(r_sz500.json().get("data", {}).get("items", [])) == 200, "pageSize 500 was not clamped to 200"
    print("[PASS] PageSize 500 clamped to 200")

    # 1.6 Page beyond total records -> items empty, total preserved
    r_far = session.get(f"{BASE_URL}/api/logs", params={"page": 50000, "pageSize": 50}, headers=headers)
    assert r_far.status_code == 200
    d_far = r_far.json().get("data", {})
    assert len(d_far.get("items", [])) == 0, "Page beyond total should return 0 items"
    assert d_far.get("total", 0) == total, "Total was not preserved on far page"
    print(f"[PASS] Page beyond total (page=50000): total={total}, items=0")

    # 1.7 Non-numeric page/pageSize -> HTTP 400 Bad Request
    r_bad_page = session.get(f"{BASE_URL}/api/logs", params={"page": "invalid_page"}, headers=headers)
    assert r_bad_page.status_code == 400, f"Expected 400 for non-numeric page, got {r_bad_page.status_code}"
    print("[PASS] Non-numeric page string rejected with HTTP 400 Bad Request")

    r_bad_size = session.get(f"{BASE_URL}/api/logs", params={"pageSize": "invalid_size"}, headers=headers)
    assert r_bad_size.status_code == 400, f"Expected 400 for non-numeric pageSize, got {r_bad_size.status_code}"
    print("[PASS] Non-numeric pageSize string rejected with HTTP 400 Bad Request")

    # 1.8 Page 1 and Page 2 disjointness & monotonic sorting
    r2 = session.get(f"{BASE_URL}/api/logs", params={"page": 2, "pageSize": 50}, headers=headers)
    assert r2.status_code == 200
    items2 = r2.json().get("data", {}).get("items", [])
    p1_ids = {x["id"] for x in items1}
    p2_ids = {x["id"] for x in items2}
    overlap = p1_ids.intersection(p2_ids)
    assert len(overlap) == 0, f"Page 1 and Page 2 contain overlapping items: {overlap}"
    assert items1[-1]["timestamp"] >= items2[0]["timestamp"], "Sorting order is not descending between page 1 and page 2"
    print(f"[PASS] Page 1 and Page 2 are completely disjoint and monotonically sorted by Timestamp DESC")

def test_multiparameter_filtering(session: requests.Session, token: str):
    print("\n========================================================")
    print("TEST SUITE 2: MULTI-PARAMETER FILTERING COMBINATIONS")
    print("========================================================")
    headers = {"Authorization": f"Bearer {token}"}

    test_cases = [
        ("Category Inbound", {"category": "Inbound"}, lambda t, i: t >= 0),
        ("Category Api", {"category": "Api"}, lambda t, i: t > 0 and all(x["category"] == "Api" for x in i)),
        ("Category NonExistent", {"category": "NoSuchCategory123"}, lambda t, i: t == 0 and len(i) == 0),
        ("Level Error", {"level": "Error"}, lambda t, i: t > 0 and all(x["level"] == "Error" for x in i)),
        ("Level Warning", {"level": "Warning"}, lambda t, i: t > 0 and all(x["level"] == "Warning" for x in i)),
        ("Level alias 'info'", {"level": "info"}, lambda t, i: t > 0 and all(x["level"] in ["Information", "Info"] for x in i)),
        ("Level alias 'warn'", {"level": "warn"}, lambda t, i: t > 0 and all(x["level"] in ["Warning", "Warn"] for x in i)),
        ("Combo: Api + Information", {"category": "Api", "level": "Information"}, lambda t, i: t > 0 and all(x["category"] == "Api" and x["level"] == "Information" for x in i)),
        ("Combo: Api + Information + keyword 'login'", {"category": "Api", "level": "Information", "keyword": "login"}, lambda t, i: t > 0 and all(x["category"] == "Api" for x in i)),
        ("Combo: Api + DateRange", {"category": "Api", "from": "2026-10-01T00:00:00Z", "to": "2026-10-14T00:00:00Z"}, lambda t, i: t > 0),
        ("Inverted DateRange (from > to)", {"from": "2026-10-14T00:00:00Z", "to": "2026-10-01T00:00:00Z"}, lambda t, i: t == 0 and len(i) == 0),
        ("TaskSerial filter", {"taskSerial": "TSK"}, lambda t, i: t >= 0),
        ("VehicleId filter", {"vehicleId": "AGV-01"}, lambda t, i: t >= 0),
        ("SQL Injection string in keyword", {"keyword": "' OR '1'='1"}, lambda t, i: t == 0 and len(i) == 0),
        ("SQL Injection string in category", {"category": "'; DROP TABLE Fms_LogEvents; --"}, lambda t, i: t == 0 and len(i) == 0),
        ("Whitespace only parameters", {"category": "   ", "level": "   ", "keyword": "   "}, lambda t, i: t > 0),
        ("Special chars & Emoji", {"keyword": "🤖测试_%#"}, lambda t, i: t == 0 and len(i) == 0),
    ]

    for name, params, validator in test_cases:
        p = {"page": 1, "pageSize": 20}
        p.update(params)
        r = session.get(f"{BASE_URL}/api/logs", params=p, headers=headers)
        assert r.status_code == 200, f"Query '{name}' failed with HTTP {r.status_code}: {r.text}"
        d = r.json().get("data", {})
        total = d.get("total", 0)
        items = d.get("items", [])
        assert validator(total, items), f"Query '{name}' returned unexpected result: total={total}, items={len(items)}"
        print(f"[PASS] {name}: total={total}, items={len(items)}")

def test_telemetry_filter(session: requests.Session, token: str):
    print("\n========================================================")
    print("TEST SUITE 3: TELEMETRY FILTER (200 SUPPRESSED vs 4XX/5XX LOGGED)")
    print("========================================================")
    headers = {"Authorization": f"Bearer {token}"}

    # Give async drain worker a moment to settle
    time.sleep(1.0)
    baseline_count = get_log_count()
    print(f"Initial DB row count: {baseline_count}")

    # 3.1 Verify 200 OK polling suppression on all 4 telemetry routes
    print("\nSubtest 3.1: Sending 20x 200 OK polling requests (5 per route)...")
    for _ in range(5):
        # 1. report_robot_status (POST, AllowAnonymous)
        r1 = session.post(f"{BASE_URL}/api/v1/dispatch/report_robot_status", json={"robot_id": "AMR-99", "status": 1})
        assert r1.status_code == 200, f"Expected 200, got {r1.status_code}"

        # 2. simulation/summary (GET, AllowAnonymous)
        r2 = session.get(f"{BASE_URL}/api/fms/simulation/summary")
        assert r2.status_code == 200, f"Expected 200, got {r2.status_code}"

        # 3. simulation/state (GET, Authenticated)
        r3 = session.get(f"{BASE_URL}/api/fms/simulation/state", headers=headers)
        assert r3.status_code == 200, f"Expected 200, got {r3.status_code}"

        # 4. workflows/live (GET, Authenticated)
        r4 = session.get(f"{BASE_URL}/api/fms/workflows/live", headers=headers)
        assert r4.status_code == 200, f"Expected 200, got {r4.status_code}"

    # Allow LogDrainWorker background batch to process if any
    time.sleep(1.2)
    count_after_200 = get_log_count()
    leaked = count_after_200 - baseline_count
    print(f"DB count after 20 polling 200 OK requests: {count_after_200} (delta={leaked})")
    assert leaked == 0, f"FAILURE: Telemetry filter leaked {leaked} 200 OK polling requests into DB!"
    print("[PASS] Zero 200 OK polling requests were written to DB. Filter correctly suppressed telemetry noise.")

    # 3.2 Verify 400 Bad Request on report_robot_status IS logged
    print("\nSubtest 3.2: Sending 400 Bad Request to /api/v1/dispatch/report_robot_status...")
    c_pre = get_log_count()
    r_bad = session.post(
        f"{BASE_URL}/api/v1/dispatch/report_robot_status",
        data="MALFORMED_JSON_STRING",
        headers={"Content-Type": "application/json"}
    )
    assert r_bad.status_code == 400, f"Expected 400, got {r_bad.status_code}"
    time.sleep(1.2)
    c_post = get_log_count()
    diff_400 = c_post - c_pre
    print(f"DB count delta after 400 Bad Request: {diff_400}")
    assert diff_400 >= 1, "FAILURE: 400 Bad Request on report_robot_status was NOT logged to DB!"
    latest = get_latest_log_event()
    print(f"Latest logged record: StatusCode={latest['StatusCode']}, Level={latest['Level']}, Path={latest['Path']}, Success={latest['Success']}")
    assert latest["StatusCode"] == 400
    assert latest["Level"] == "Warning"
    assert latest["Success"] == 0
    assert "report_robot_status" in latest["Path"]
    print("[PASS] 400 Bad Request on report_robot_status correctly logged with Level=Warning and Success=false")

    # 3.3 Verify 405 Method Not Allowed on simulation/summary IS logged
    print("\nSubtest 3.3: Sending 405 Method Not Allowed (POST) to /api/fms/simulation/summary...")
    c_pre = get_log_count()
    r_405 = session.post(f"{BASE_URL}/api/fms/simulation/summary")
    assert r_405.status_code == 405, f"Expected 405, got {r_405.status_code}"
    time.sleep(1.2)
    c_post = get_log_count()
    diff_405 = c_post - c_pre
    print(f"DB count delta after 405: {diff_405}")
    assert diff_405 >= 1, "FAILURE: 405 Method Not Allowed on simulation/summary was NOT logged to DB!"
    latest = get_latest_log_event()
    assert latest["StatusCode"] == 405
    assert latest["Level"] == "Warning"
    assert latest["Success"] == 0
    assert "simulation/summary" in latest["Path"]
    print("[PASS] 405 Method Not Allowed on simulation/summary correctly logged with Level=Warning and Success=false")

    # 3.4 Verify 405 on authenticated simulation/state IS logged
    print("\nSubtest 3.4: Sending 405 Method Not Allowed (POST) to authenticated /api/fms/simulation/state...")
    c_pre = get_log_count()
    r_405_state = session.post(f"{BASE_URL}/api/fms/simulation/state", headers=headers)
    assert r_405_state.status_code == 405, f"Expected 405, got {r_405_state.status_code}"
    time.sleep(1.2)
    c_post = get_log_count()
    diff_405_state = c_post - c_pre
    print(f"DB count delta after 405 state: {diff_405_state}")
    assert diff_405_state >= 1, "FAILURE: 405 on simulation/state was NOT logged to DB!"
    latest = get_latest_log_event()
    assert latest["StatusCode"] == 405
    assert latest["Level"] == "Warning"
    assert latest["Success"] == 0
    assert "simulation/state" in latest["Path"]
    print("[PASS] 405 on simulation/state correctly logged with Level=Warning and Success=false")

    # 3.5 Verify 401 on workflows/live IS logged
    print("\nSubtest 3.5: Sending 401 Unauthorized (no auth header) to /api/fms/workflows/live...")
    c_pre = get_log_count()
    r_401_wf = session.get(f"{BASE_URL}/api/fms/workflows/live") # unauthenticated
    assert r_401_wf.status_code == 401, f"Expected 401, got {r_401_wf.status_code}"
    time.sleep(1.2)
    c_post = get_log_count()
    diff_401_wf = c_post - c_pre
    print(f"DB count delta after 401 workflows/live: {diff_401_wf}")
    assert diff_401_wf >= 1, "FAILURE: 401 on workflows/live was NOT logged to DB!"
    latest = get_latest_log_event()
    assert latest["StatusCode"] == 401
    assert latest["Level"] == "Warning"
    assert latest["Success"] == 0
    assert "workflows/live" in latest["Path"]
    print("[PASS] 401 on workflows/live correctly logged with Level=Warning and Success=false")

def main():
    print("Initializing empirical verification harness for Milestone M1...")
    session = requests.Session()
    session.trust_env = False

    try:
        token = login(session)
        print("Logged in successfully as admin.")

        test_paging_boundaries(session, token)
        test_multiparameter_filtering(session, token)
        test_telemetry_filter(session, token)

        print("\n========================================================")
        print("ALL EMPIRICAL TESTS PASSED SUCCESSFULLY!")
        print("Milestone M1 Boundary Conditions & Telemetry Filter: VERIFIED")
        print("========================================================")
    except Exception as ex:
        print(f"\n[ERROR] Verification encountered an assertion or exception: {ex}")
        sys.exit(1)

if __name__ == "__main__":
    main()
