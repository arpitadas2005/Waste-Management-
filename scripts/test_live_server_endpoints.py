"""
Live Server Smoke Test & Endpoint Verification Script.
Starts Uvicorn on localhost, executes live HTTP requests against all major workflows,
and validates response status codes and payloads.
"""

import json
import subprocess
import sys
import time
from urllib.error import HTTPError
import urllib.request

PORT = 8000
BASE_URL = f"http://127.0.0.1:{PORT}"

def http_req(path, method="GET", data=None, headers=None):
    url = f"{BASE_URL}{path}"
    req_headers = {"User-Agent": "SmokeTestClient"}
    if headers:
        req_headers.update(headers)
    body = None
    if data is not None:
        req_headers["Content-Type"] = "application/json"
        body = json.dumps(data).encode("utf-8")
    
    req = urllib.request.Request(url, data=body, headers=req_headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            content = resp.read()
            try:
                parsed = json.loads(content.decode("utf-8"))
            except Exception:
                parsed = content.decode("utf-8")
            return resp.status, parsed
    except HTTPError as e:
        err_content = e.read().decode("utf-8")
        try:
            parsed_err = json.loads(err_content)
        except Exception:
            parsed_err = err_content
        return e.code, parsed_err

def run_smoke_test():
    print(f"=== Starting live Uvicorn test on port {PORT} ===")
    server_proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "backend.app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(PORT),
            "--log-level",
            "warning",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        # Wait up to 15s for server readiness
        server_ready = False
        for _ in range(30):
            time.sleep(0.5)
            try:
                code, resp = http_req("/health")
                if code == 200:
                    server_ready = True
                    break
            except Exception:
                continue

        if not server_ready:
            print("ERROR: Server failed to start within 15 seconds!")
            return False

        print("✓ Server online and responsive on localhost:8000\n")
        passed = 0
        total = 0

        # Test 1: Liveness probe
        total += 1
        code, resp = http_req("/health")
        assert code == 200, f"Expected 200, got {code}"
        print(f"[{passed+1}/{total}] /health -> 200 OK: {resp}")
        passed += 1

        # Test 2: Readiness probe (Database)
        total += 1
        code, resp = http_req("/health/ready")
        assert code == 200 and resp.get("status") == "ready"
        print(f"[{passed+1}/{total}] /health/ready -> 200 OK: {resp}")
        passed += 1

        # Test 3: Frontend index.html served
        total += 1
        code, resp = http_req("/")
        assert code == 200 and "html" in str(resp).lower()
        print(f"[{passed+1}/{total}] / (Frontend Single-Page App) -> 200 OK (HTML bytes served)")
        passed += 1

        # Test 4: User Login (JWT generation)
        total += 1
        code, resp = http_req(
            "/api/v1/auth/login",
            method="POST",
            data={"email": "green.grocer@example.com", "password": "Password123!"},
        )
        assert code == 200 and "access_token" in resp.get("data", {})
        token = resp["data"]["access_token"]
        auth_headers = {"Authorization": f"Bearer {token}"}
        print(f"[{passed+1}/{total}] POST /api/v1/auth/login -> 200 OK: Bearer JWT acquired")
        passed += 1

        # Test 5: User Profile verification
        total += 1
        code, resp = http_req("/api/v1/auth/me", headers=auth_headers)
        assert code == 200 and resp["data"]["user"]["email"] == "green.grocer@example.com"
        print(f"[{passed+1}/{total}] GET /api/v1/auth/me -> 200 OK: Role '{resp['data']['user']['role']}', Tenant '{resp['data']['tenant']['slug']}'")
        passed += 1

        # Test 6: User Registration live
        total += 1
        reg_email = f"test.live.{int(time.time())}@example.com"
        code, resp = http_req(
            "/api/v1/auth/register",
            method="POST",
            data={
                "email": reg_email,
                "password": "SecurePassword2026!",
                "full_name": "Test Live User",
                "role": "STORE_MANAGER",
                "tenant_name": "Live Test Supermarket",
            },
        )
        assert code == 201 and "access_token" in resp.get("data", {})
        print(f"[{passed+1}/{total}] POST /api/v1/auth/register -> 201 CREATED: User registered ({reg_email})")
        passed += 1

        # Test 7: Standard Food Categories
        total += 1
        code, resp = http_req("/api/v1/categories", headers=auth_headers)
        assert code == 200 and len(resp.get("data", [])) > 0
        print(f"[{passed+1}/{total}] GET /api/v1/categories -> 200 OK: {len(resp['data'])} categories available")
        passed += 1

        # Test 8: Active Inventory items
        total += 1
        code, resp = http_req("/api/v1/inventory?size=5", headers=auth_headers)
        assert code == 200 and "data" in resp
        print(f"[{passed+1}/{total}] GET /api/v1/inventory -> 200 OK: {len(resp['data'])} items listed")
        passed += 1

        # Test 9: ML Model Health & Readiness
        total += 1
        code, resp = http_req("/api/v1/forecasts/health", headers=auth_headers)
        assert code == 200 and resp.get("status", "").upper() in ["HEALTHY", "DEGRADED"]
        print(f"[{passed+1}/{total}] GET /api/v1/forecasts/health -> 200 OK: Status '{resp.get('status')}', Fallback: {resp.get('is_using_fallback')}")
        passed += 1

        # Test 10: Active Surplus Listings
        total += 1
        code, resp = http_req("/api/v1/surplus/listings?size=5", headers=auth_headers)
        assert code == 200 and "data" in resp
        print(f"[{passed+1}/{total}] GET /api/v1/surplus/listings -> 200 OK: {len(resp['data'])} surplus listings")
        passed += 1

        # Test 11: Business Analytics Dashboard
        total += 1
        code, resp = http_req("/api/v1/analytics/business/summary", headers=auth_headers)
        assert code == 200 and resp.get("success") is True
        print(f"[{passed+1}/{total}] GET /api/v1/analytics/business/summary -> 200 OK: Active surplus: {resp['data'].get('active_surplus_listings')}, At risk: {resp['data'].get('total_items_at_risk')}")
        passed += 1

        # Test 12: Sustainability Impact Metrics
        total += 1
        code, resp = http_req("/api/v1/analytics/sustainability", headers=auth_headers)
        assert code == 200 and resp.get("success") is True
        print(f"[{passed+1}/{total}] GET /api/v1/analytics/sustainability -> 200 OK: CO2e avoided: {resp['data'].get('co2e_avoided_kg')} kg, Meals: {resp['data'].get('total_meals_provided')}")
        passed += 1

        print("\n" + "=" * 60)
        print(f"LIVE SMOKE TEST RESULT: {passed}/{total} ENDPOINTS VERIFIED [100% PASS]")
        print("=" * 60)
        return True

    finally:
        server_proc.terminate()
        try:
            server_proc.wait(timeout=5)
        except Exception:
            server_proc.kill()

if __name__ == "__main__":
    success = run_smoke_test()
    sys.exit(0 if success else 1)
