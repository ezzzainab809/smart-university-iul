"""In-process end-to-end smoke test.

Exercises every router group against the live (seeded) DB via ASGITransport,
logging in as each role. Reports PASS/FAIL per endpoint. Does NOT hit paid
OpenAI endpoints unless --with-ai is passed.
"""
import asyncio
import sys

from httpx import ASGITransport, AsyncClient

from app.main import app

WITH_AI = "--with-ai" in sys.argv
SEM = "Spring 2026"

PASS, FAIL = [], []


def record(name, ok, info=""):
    (PASS if ok else FAIL).append(name)
    mark = "PASS" if ok else "FAIL"
    print(f"  [{mark}] {name}" + (f"  -> {info}" if info else ""))


async def login(ac, email, password, role=None):
    r = await ac.post("/api/auth/login", data={"username": email, "password": password})
    if r.status_code != 200:
        return None, f"login {r.status_code} {r.text[:80]}"
    body = r.json()
    if "access_token" in body:
        return body["access_token"], body.get("role")
    chosen = role or body["available_roles"][0]
    r2 = await ac.post("/api/auth/select-role", json={
        "user_id": body["user_id"], "password": password, "role": chosen})
    if r2.status_code != 200:
        return None, f"select-role {r2.status_code}"
    return r2.json()["access_token"], r2.json()["role"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}


async def get(ac, path, token=None, expect=200):
    h = auth(token) if token else {}
    r = await ac.get(path, headers=h)
    ok = r.status_code == expect
    return ok, f"{r.status_code}" + ("" if ok else f" {r.text[:120]}")


async def main():
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test",
                           follow_redirects=True) as ac:

        print("\n== AUTH ==")
        stoken, srole = await login(ac, "mostafa.hussein@students.university.edu", "student123")
        record("login student", stoken is not None, srole)
        ptoken, prole = await login(ac, "ahmad.khalil@university.edu", "prof123")
        record("login professor", ptoken is not None, prole)
        htoken, hrole = await login(ac, "mahmoud.dean@university.edu", "head123", role="department_head")
        record("login dept_head", htoken is not None, hrole)
        dtoken, drole = await login(ac, "farid.dean@university.edu", "dean123", role="dean")
        record("login dean", dtoken is not None, drole)
        atoken, arole = await login(ac, "admin@university.edu", "admin123")
        record("login admin", atoken is not None, arole)
        for label, tok in [("me student", stoken), ("me admin", atoken)]:
            ok, info = await get(ac, "/api/auth/me", tok)
            record(label, ok, info)

        print("\n== PUBLIC & SHARED (as student) ==")
        for path in ["/health", "/api/courses/", "/api/courses/1",
                     "/api/departments/", "/api/faqs/", "/api/campus-locations/",
                     "/api/announcements/", "/api/exams/", "/api/schedules/",
                     "/api/financial/tuition"]:
            ok, info = await get(ac, path, stoken)
            record(f"GET {path}", ok, info)

        print("\n== STUDENT ==")
        for path in ["/api/students/me/profile", "/api/students/me/courses",
                     "/api/students/me/gpa", "/api/students/me/degree-progress",
                     "/api/students/me/schedule?term=Spring&year=2026",
                     "/api/students/me/exams", "/api/students/me/financial",
                     "/api/students/me/transcript"]:
            ok, info = await get(ac, path, stoken)
            record(f"GET {path}", ok, info)

        print("\n== PROFESSOR ==")
        for path in ["/api/professors/me/profile", "/api/professors/me/courses",
                     "/api/professors/me/schedule?term=Spring&year=2026"]:
            ok, info = await get(ac, path, ptoken)
            record(f"GET {path}", ok, info)

        print("\n== DEPARTMENT HEAD ==")
        for path in ["/api/department-heads/me/profile",
                     "/api/department-heads/department/courses",
                     "/api/department-heads/department/professors",
                     "/api/department-heads/department/students",
                     "/api/department-heads/department/statistics"]:
            ok, info = await get(ac, path, htoken)
            record(f"GET {path}", ok, info)

        print("\n== DEAN ==")
        for path in ["/api/deans/me/profile", "/api/deans/faculty/departments",
                     "/api/deans/faculty/department-heads",
                     "/api/deans/faculty/statistics"]:
            ok, info = await get(ac, path, dtoken)
            record(f"GET {path}", ok, info)

        print("\n== ADMIN ==")
        for path in ["/api/admin/users", "/api/admin/students", "/api/admin/stats",
                     "/api/admin/professors", "/api/admin/deans", "/api/admin/faculties"]:
            ok, info = await get(ac, path, atoken)
            record(f"GET {path}", ok, info)

        print("\n== RAG ==")
        ok, info = await get(ac, "/api/rag/documents", atoken)
        record("GET /api/rag/documents", ok, info)

        print("\n== WRITE PATHS (create -> delete, reversible) ==")
        # Campus location CRUD (admin)
        r = await ac.post("/api/campus-locations/", headers=auth(atoken), json={
            "name": "SMOKE TEST Location", "location_type": "office",
            "building": "Z", "description": "temp"})
        ok = r.status_code in (200, 201)
        loc_id = r.json().get("id") if ok else None
        record("POST /api/campus-locations/", ok, f"{r.status_code}" if ok else r.text[:120])
        if loc_id:
            r = await ac.put(f"/api/campus-locations/{loc_id}", headers=auth(atoken),
                             json={"description": "updated"})
            record(f"PUT /api/campus-locations/{loc_id}", r.status_code == 200, str(r.status_code))
            r = await ac.delete(f"/api/campus-locations/{loc_id}", headers=auth(atoken))
            record(f"DELETE /api/campus-locations/{loc_id}", r.status_code in (200, 204), str(r.status_code))

        # Announcement create -> delete (dean, faculty-scoped)
        r = await ac.post("/api/deans/faculty/announcements", headers=auth(dtoken), json={
            "title": "SMOKE TEST", "content": "temp announcement", "priority": "normal"})
        ok = r.status_code in (200, 201)
        ann_id = r.json().get("id") if ok else None
        record("POST /api/deans/faculty/announcements", ok, f"{r.status_code}" if ok else r.text[:120])
        if ann_id:
            r = await ac.delete(f"/api/announcements/{ann_id}", headers=auth(atoken))
            record(f"DELETE /api/announcements/{ann_id}", r.status_code in (200, 204), str(r.status_code))

        print("\n== CHAT (AI) ==")
        if WITH_AI:
            r = await ac.post("/api/chat/", headers=auth(stoken),
                              json={"message": "What is my GPA?", "session_id": None})
            record("POST /api/chat/ (student)", r.status_code == 200,
                   f"{r.status_code} {r.text[:160]}")
            r = await ac.post("/api/admin/chat", headers=auth(atoken),
                              json={"message": "How many students are enrolled?", "session_id": None})
            record("POST /api/admin/chat", r.status_code == 200,
                   f"{r.status_code} {r.text[:160]}")
        else:
            print("  [SKIP] AI chat endpoints (pass --with-ai to test, costs tokens)")

    print("\n" + "=" * 50)
    print(f"PASSED: {len(PASS)}   FAILED: {len(FAIL)}")
    if FAIL:
        print("FAILURES:")
        for f in FAIL:
            print("  -", f)
    print("=" * 50)


if __name__ == "__main__":
    asyncio.run(main())
