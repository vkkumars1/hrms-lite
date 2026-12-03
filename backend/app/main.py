from datetime import date, timedelta
from pathlib import Path
from typing import List, Optional

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import case, func
from sqlalchemy.orm import Session, joinedload

from app import models, schemas
from app.config import settings
from app.database import Base, engine, get_db

# Create tables on startup if they do not exist yet.
# For a small app this is enough, a bigger one would use Alembic migrations.
Base.metadata.create_all(bind=engine)

app = FastAPI(title="HRMS Lite API", version="2.0.0")

# Allow the React dev server (or any listed origin) to call the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
    allow_methods=["*"],
    allow_headers=["*"],
)

Present = models.AttendanceStatus.PRESENT
Absent = models.AttendanceStatus.ABSENT


# Small helper: fetch an employee or stop the request with a 404
def find_employee(db: Session, employee_pk: int) -> models.Employee:
    employee = db.get(models.Employee, employee_pk)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    return employee


# Small helper: fetch an attendance row or stop the request with a 404
def find_record(db: Session, record_id: int) -> models.Attendance:
    record = db.get(models.Attendance, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Attendance record not found")
    return record


# Counts present and absent days per employee in ONE grouped query.
# Passing employee_pk limits it to a single person.
def attendance_stats(db: Session, employee_pk: Optional[int] = None) -> List[schemas.EmployeeStats]:
    present = func.sum(case((models.Attendance.status == Present, 1), else_=0))
    absent = func.sum(case((models.Attendance.status == Absent, 1), else_=0))

    query = (
        db.query(models.Employee, present, absent)
        .outerjoin(models.Attendance)
        .group_by(models.Employee.id)
        .order_by(models.Employee.full_name)
    )
    if employee_pk is not None:
        query = query.filter(models.Employee.id == employee_pk)

    result = []
    for emp, p, a in query.all():
        p, a = int(p or 0), int(a or 0)
        total = p + a
        result.append(
            schemas.EmployeeStats(
                employee_id=emp.id,
                full_name=emp.full_name,
                department=emp.department,
                total_present=p,
                total_absent=a,
                total_days=total,
                rate=round(p * 100 / total) if total else 0,
            )
        )
    return result


# ==================== Health ====================

# Quick check used by hosting platforms and by me when debugging
@app.get("/api/health")
def health():
    return {"status": "ok"}


# ==================== Employees ====================

# List all employees, newest first
@app.get("/api/employees", response_model=List[schemas.EmployeeOut])
def list_employees(db: Session = Depends(get_db)):
    return db.query(models.Employee).order_by(models.Employee.created_at.desc(), models.Employee.id.desc()).all()


# Add a new employee. Employee ID and email must both be unique.
@app.post("/api/employees", response_model=schemas.EmployeeOut, status_code=201)
def create_employee(payload: schemas.EmployeeCreate, db: Session = Depends(get_db)):
    if db.query(models.Employee).filter(func.lower(models.Employee.employee_id) == payload.employee_id.lower()).first():
        raise HTTPException(status_code=409, detail="Employee ID already exists")
    if db.query(models.Employee).filter(func.lower(models.Employee.email) == payload.email.lower()).first():
        raise HTTPException(status_code=409, detail="Email already registered")

    employee = models.Employee(**payload.model_dump())
    employee.email = employee.email.lower()
    db.add(employee)
    db.commit()
    db.refresh(employee)
    return employee


# Get one employee by internal id
@app.get("/api/employees/{employee_pk}", response_model=schemas.EmployeeOut)
def get_employee(employee_pk: int, db: Session = Depends(get_db)):
    return find_employee(db, employee_pk)


# Edit name, email or department. Only the sent fields are changed.
@app.put("/api/employees/{employee_pk}", response_model=schemas.EmployeeOut)
def update_employee(employee_pk: int, payload: schemas.EmployeeUpdate, db: Session = Depends(get_db)):
    employee = find_employee(db, employee_pk)
    changes = payload.model_dump(exclude_unset=True, exclude_none=True)

    if "email" in changes:
        changes["email"] = changes["email"].lower()
        taken = (
            db.query(models.Employee)
            .filter(models.Employee.email == changes["email"], models.Employee.id != employee_pk)
            .first()
        )
        if taken:
            raise HTTPException(status_code=409, detail="Email already registered")

    for field, value in changes.items():
        setattr(employee, field, value)
    db.commit()
    db.refresh(employee)
    return employee


# Remove an employee. Their attendance goes with them (cascade).
@app.delete("/api/employees/{employee_pk}", status_code=204)
def delete_employee(employee_pk: int, db: Session = Depends(get_db)):
    db.delete(find_employee(db, employee_pk))
    db.commit()


# Present / absent totals for one employee
@app.get("/api/employees/{employee_pk}/stats", response_model=schemas.EmployeeStats)
def employee_stats(employee_pk: int, db: Session = Depends(get_db)):
    find_employee(db, employee_pk)
    return attendance_stats(db, employee_pk)[0]


# ==================== Attendance ====================

# List attendance with optional filters. The employee is loaded in the
# same query (joinedload) so we do not fire one query per row.
@app.get("/api/attendance", response_model=List[schemas.AttendanceWithEmployee])
def list_attendance(
    employee_id: Optional[int] = Query(None),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    status: Optional[schemas.Status] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(models.Attendance).options(joinedload(models.Attendance.employee))
    if employee_id:
        query = query.filter(models.Attendance.employee_id == employee_id)
    if start_date:
        query = query.filter(models.Attendance.date >= start_date)
    if end_date:
        query = query.filter(models.Attendance.date <= end_date)
    if status:
        query = query.filter(models.Attendance.status == models.AttendanceStatus(status))
    return query.order_by(models.Attendance.date.desc(), models.Attendance.id.desc()).all()


# Mark one employee for one day. Marking the same day twice is refused.
@app.post("/api/attendance", response_model=schemas.AttendanceWithEmployee, status_code=201)
def mark_attendance(payload: schemas.AttendanceCreate, db: Session = Depends(get_db)):
    find_employee(db, payload.employee_id)
    if payload.date > date.today():
        raise HTTPException(status_code=422, detail="Cannot mark attendance for a future date")

    exists = (
        db.query(models.Attendance)
        .filter(models.Attendance.employee_id == payload.employee_id, models.Attendance.date == payload.date)
        .first()
    )
    if exists:
        raise HTTPException(status_code=409, detail="Attendance already marked for this date")

    record = models.Attendance(
        employee_id=payload.employee_id,
        date=payload.date,
        status=models.AttendanceStatus(payload.status),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


# Roll call: save the whole team for one day at once.
# If someone is already marked that day we just update their status.
@app.post("/api/attendance/roll-call", response_model=List[schemas.AttendanceOut])
def roll_call(payload: schemas.RollCall, db: Session = Depends(get_db)):
    if payload.date > date.today():
        raise HTTPException(status_code=422, detail="Cannot mark attendance for a future date")

    ids = {r.employee_id for r in payload.records}
    known = {e.id for e in db.query(models.Employee.id).filter(models.Employee.id.in_(ids))}
    if known != ids:
        raise HTTPException(status_code=404, detail="One or more employees not found")

    existing = {
        r.employee_id: r
        for r in db.query(models.Attendance).filter(
            models.Attendance.date == payload.date, models.Attendance.employee_id.in_(ids)
        )
    }

    saved = []
    for entry in payload.records:
        record = existing.get(entry.employee_id)
        if record:
            record.status = models.AttendanceStatus(entry.status)
        else:
            record = models.Attendance(
                employee_id=entry.employee_id,
                date=payload.date,
                status=models.AttendanceStatus(entry.status),
            )
            db.add(record)
        saved.append(record)

    db.commit()
    return saved


# Flip a record between present and absent
@app.put("/api/attendance/{record_id}", response_model=schemas.AttendanceOut)
def update_attendance(record_id: int, payload: schemas.AttendanceUpdate, db: Session = Depends(get_db)):
    record = find_record(db, record_id)
    record.status = models.AttendanceStatus(payload.status)
    db.commit()
    db.refresh(record)
    return record


# Delete one attendance record
@app.delete("/api/attendance/{record_id}", status_code=204)
def delete_attendance(record_id: int, db: Session = Depends(get_db)):
    db.delete(find_record(db, record_id))
    db.commit()


# ==================== Dashboard ====================

# Everything the dashboard shows, in a single request:
# today's numbers, a 14 day trend, team size per department and per person rates.
@app.get("/api/dashboard/stats", response_model=schemas.DashboardStats)
def dashboard_stats(db: Session = Depends(get_db)):
    today = date.today()
    total_employees = db.query(func.count(models.Employee.id)).scalar() or 0
    total_records = db.query(func.count(models.Attendance.id)).scalar() or 0

    # Present / absent count per day for the last 14 days
    since = today - timedelta(days=13)
    rows = (
        db.query(models.Attendance.date, models.Attendance.status, func.count(models.Attendance.id))
        .filter(models.Attendance.date >= since)
        .group_by(models.Attendance.date, models.Attendance.status)
        .all()
    )
    by_day = {since + timedelta(days=i): {"present": 0, "absent": 0} for i in range(14)}
    for day, status, count in rows:
        by_day[day][status.value] = count

    present_today = by_day[today]["present"]
    absent_today = by_day[today]["absent"]

    departments = (
        db.query(models.Employee.department, func.count(models.Employee.id))
        .group_by(models.Employee.department)
        .order_by(func.count(models.Employee.id).desc())
        .all()
    )

    return schemas.DashboardStats(
        total_employees=total_employees,
        total_attendance_records=total_records,
        present_count_today=present_today,
        absent_count_today=absent_today,
        unmarked_today=max(total_employees - present_today - absent_today, 0),
        departments=[schemas.DepartmentCount(name=n, count=c) for n, c in departments],
        trend=[schemas.DayCount(date=d, **v) for d, v in sorted(by_day.items())],
        people=attendance_stats(db),
    )


# ==================== Frontend ====================

# In production the React build lives in frontend/dist and FastAPI serves it,
# so the whole app runs as one service on one port.
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    # Any path that is not an API call returns index.html so React Router
    # can handle routes like /employees/3 on a hard refresh.
    @app.get("/{full_path:path}", include_in_schema=False)
    def spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        file = (DIST / full_path).resolve()
        if file.is_file() and DIST in file.parents:
            return FileResponse(file)
        return FileResponse(DIST / "index.html")
