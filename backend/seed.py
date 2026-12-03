"""Fill the database with demo employees and 30 days of attendance.

Run it from the backend folder:  python seed.py
It is safe to run again, it skips people that already exist.
"""
import random
from datetime import date, timedelta

from app.database import Base, SessionLocal, engine
from app.models import Attendance, AttendanceStatus, Employee

PEOPLE = [
    ("EMP001", "Aarav Sharma", "Engineering"),
    ("EMP002", "Diya Patel", "Design"),
    ("EMP003", "Kabir Mehta", "Engineering"),
    ("EMP004", "Ananya Iyer", "Product"),
    ("EMP005", "Rohan Gupta", "Sales"),
    ("EMP006", "Meera Nair", "People Ops"),
    ("EMP007", "Vikram Singh", "Engineering"),
    ("EMP008", "Ishita Reddy", "Marketing"),
    ("EMP009", "Arjun Das", "Finance"),
    ("EMP010", "Sara Khan", "Design"),
    ("EMP011", "Nikhil Joshi", "Sales"),
    ("EMP012", "Priya Menon", "Engineering"),
]


# Adds each person once, then gives them a random but realistic history
# (most people show up most days, weekends are skipped).
def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    random.seed(7)
    today = date.today()

    for code, name, dept in PEOPLE:
        if db.query(Employee).filter_by(employee_id=code).first():
            continue
        first = name.split()[0].lower()
        emp = Employee(employee_id=code, full_name=name, email=f"{first}@company.dev", department=dept)
        db.add(emp)
        db.flush()

        show_up = random.uniform(0.72, 0.97)
        for back in range(1, 31):
            day = today - timedelta(days=back)
            if day.weekday() >= 5:
                continue
            status = AttendanceStatus.PRESENT if random.random() < show_up else AttendanceStatus.ABSENT
            db.add(Attendance(employee_id=emp.id, date=day, status=status))

    db.commit()
    db.close()
    print("Seeded demo data")


if __name__ == "__main__":
    seed()
