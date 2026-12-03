from datetime import date, datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

Status = Literal["present", "absent"]


# Shared clean up: trim spaces so "  Sales " and "Sales" are the same thing
def _strip(value):
    return value.strip() if isinstance(value, str) else value


# ---------- Employee ----------

# Data needed to create an employee. Every field is required and cannot be blank.
class EmployeeCreate(BaseModel):
    employee_id: str = Field(..., min_length=1, max_length=32)
    full_name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    department: str = Field(..., min_length=1, max_length=60)

    _clean = field_validator("employee_id", "full_name", "department", mode="before")(_strip)


# For edits every field is optional, we only change what was sent.
class EmployeeUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=1, max_length=120)
    email: Optional[EmailStr] = None
    department: Optional[str] = Field(None, min_length=1, max_length=60)

    _clean = field_validator("full_name", "department", mode="before")(_strip)


# What the API sends back for one employee
class EmployeeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_id: str
    full_name: str
    email: str
    department: str
    created_at: datetime


# ---------- Attendance ----------

# Mark one employee for one day
class AttendanceCreate(BaseModel):
    employee_id: int
    date: date
    status: Status


# Only the status can change, the date and person stay fixed
class AttendanceUpdate(BaseModel):
    status: Status


# One line inside a roll call
class RollCallEntry(BaseModel):
    employee_id: int
    status: Status


# Roll call: mark many employees for one day in a single request
class RollCall(BaseModel):
    date: date
    records: List[RollCallEntry] = Field(..., min_length=1)


class AttendanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_id: int
    date: date
    status: Status


# Same as above but also carries the employee, so the UI can show names
class AttendanceWithEmployee(AttendanceOut):
    employee: EmployeeOut


# ---------- Stats ----------

class EmployeeStats(BaseModel):
    employee_id: int
    full_name: str
    department: str
    total_present: int
    total_absent: int
    total_days: int
    rate: int  # present days as a percent, 0 to 100


class DayCount(BaseModel):
    date: date
    present: int
    absent: int


class DepartmentCount(BaseModel):
    name: str
    count: int


# Everything the dashboard needs in one response
class DashboardStats(BaseModel):
    total_employees: int
    total_attendance_records: int
    present_count_today: int
    absent_count_today: int
    unmarked_today: int
    departments: List[DepartmentCount]
    trend: List[DayCount]
    people: List[EmployeeStats]
