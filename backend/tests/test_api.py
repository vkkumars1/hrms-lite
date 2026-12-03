import os
from datetime import date, timedelta

# Point the app at a throwaway SQLite file BEFORE importing it
os.environ["DATABASE_URL"] = "sqlite:///./test_hrms.db"
if os.path.exists("test_hrms.db"):
    os.remove("test_hrms.db")

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

client = TestClient(app)
TODAY = date.today().isoformat()


# Helper to add an employee and return the JSON body
def add(code, email, name="Asha Rao", dept="Engineering"):
    return client.post(
        "/api/employees",
        json={"employee_id": code, "full_name": name, "email": email, "department": dept},
    )


# One end to end walk through the main flows of the app
def test_full_flow():
    assert client.get("/api/health").json() == {"status": "ok"}

    # create + duplicate checks
    r = add("EMP001", "asha@example.com")
    assert r.status_code == 201
    asha = r.json()
    assert add("emp001", "other@example.com").status_code == 409  # id is case insensitive
    assert add("EMP002", "ASHA@example.com").status_code == 409  # email is case insensitive
    assert add("EMP003", "not-an-email").status_code == 422
    assert add("  ", "blank@example.com").status_code == 422

    ben = add("EMP002", "ben@example.com", "Ben Mathew", "Design").json()

    # edit
    r = client.put(f"/api/employees/{ben['id']}", json={"department": "Product"})
    assert r.json()["department"] == "Product"
    assert client.put(f"/api/employees/{ben['id']}", json={"email": "asha@example.com"}).status_code == 409

    # single attendance + duplicate + future date
    r = client.post("/api/attendance", json={"employee_id": asha["id"], "date": TODAY, "status": "present"})
    assert r.status_code == 201
    assert r.json()["employee"]["full_name"] == "Asha Rao"
    assert client.post("/api/attendance", json={"employee_id": asha["id"], "date": TODAY, "status": "absent"}).status_code == 409
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    assert client.post("/api/attendance", json={"employee_id": asha["id"], "date": tomorrow, "status": "present"}).status_code == 422

    # roll call updates Asha and creates Ben
    r = client.post(
        "/api/attendance/roll-call",
        json={"date": TODAY, "records": [{"employee_id": asha["id"], "status": "absent"}, {"employee_id": ben["id"], "status": "present"}]},
    )
    assert r.status_code == 200 and len(r.json()) == 2
    assert client.post("/api/attendance/roll-call", json={"date": TODAY, "records": [{"employee_id": 999, "status": "present"}]}).status_code == 404

    # filters
    assert len(client.get("/api/attendance", params={"status": "present"}).json()) == 1
    assert len(client.get("/api/attendance", params={"employee_id": asha["id"]}).json()) == 1

    # stats
    s = client.get("/api/dashboard/stats").json()
    assert s["total_employees"] == 2
    assert s["present_count_today"] == 1 and s["absent_count_today"] == 1 and s["unmarked_today"] == 0
    assert len(s["trend"]) == 14
    assert {p["full_name"]: p["rate"] for p in s["people"]} == {"Asha Rao": 0, "Ben Mathew": 100}

    # deleting an employee also removes their records
    assert client.delete(f"/api/employees/{asha['id']}").status_code == 204
    assert client.get(f"/api/employees/{asha['id']}").status_code == 404
    assert len(client.get("/api/attendance").json()) == 1
