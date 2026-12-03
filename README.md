# HRMS Lite

A small HR tool to keep track of people and their daily attendance.

**Live demo:** https://hrms-lite-omega-ten.vercel.app

You can add employees, take a roll call for the whole team in one go, look at each person's history on a calendar, and see how the team is doing on a live dashboard.

![Dashboard](docs/dashboard.jpg)

| People | Profile | Phone |
| --- | --- | --- |
| ![People](docs/people.jpg) | ![Profile](docs/profile.jpg) | ![Phone](docs/mobile.jpg) |

I built the backend with **FastAPI** and the frontend with **React**. The UI is designed from scratch with its own look: warm paper colors, big type, and smooth motion on every page.

---

## What it can do

**People**
- Add, edit and remove employees
- Employee ID and email must be unique (checked on the form and again on the server)
- Search by name, ID, email or department
- Filter by department and sort by name, ID or newest
- Each person has a profile page with their totals, a calendar heatmap of the last 18 weeks and their full history

**Attendance**
- **Roll call:** pick a day, tap Present or Absent for each person, and save everyone in one request
- "All present" and "All absent" buttons for quick marking
- People already marked for that day show up with their saved status, so you can fix mistakes
- Future dates are blocked
- **Records:** filter the history by person, date range and status
- Flip a record between present and absent, or delete it
- Export the filtered records to a CSV file

**Dashboard**
- Team size, present today, absent today and not marked yet
- A ring chart for today and a bar chart for the last 14 days
- Headcount per department
- Attendance rate for every person, ranked

**Little extras**
- Press `Ctrl + K` (or `Cmd + K` on Mac) anywhere to search people and jump to pages
- Toast messages after every action
- Loading skeletons, empty states and friendly error messages with a retry button
- Works on phones, tablets and desktops
- Animations turn off if your system is set to reduce motion

---

## Tech stack

| Part | What I used | Why |
| --- | --- | --- |
| Backend | FastAPI, SQLAlchemy, Pydantic | Fast to build, automatic API docs, strong validation |
| Database | SQLite by default, PostgreSQL in production | Zero setup locally, one env variable to switch |
| Frontend | React 18, React Router, Vite | Simple and quick dev server |
| Styling | Tailwind CSS | Design tokens in one config file |
| Motion | Framer Motion, Lenis | Page transitions, reveals and smooth scrolling |
| Tests | Pytest | One end to end test that walks through every main flow |

I kept the dependencies small on purpose. There is no UI component library. Every button, sheet, chart and effect is written by hand in this repo.

---

## Project structure

```
hrms-lite/
  backend/
    app/
      main.py         all API routes, plus serving the built frontend
      models.py       database tables (Employee, Attendance)
      schemas.py      request and response shapes with validation
      database.py     database connection and session
      config.py       settings read from environment variables
    tests/
      test_api.py     end to end API test
    seed.py           fills the database with demo data
    requirements.txt

  frontend/
    src/
      pages/          Dashboard, Employees, EmployeeDetail, Attendance, NotFound
      components/
        Shell.jsx       sidebar, mobile menu and page transitions
        fx.jsx          my motion helpers (SplitText, CountUp, Spotlight, Magnetic, Reveal)
        ui.jsx          Button, Sheet, Confirm, Field, Avatar and other small pieces
        CommandMenu.jsx the Ctrl + K quick search
        Intro.jsx       the opening counter screen
        Toast.jsx       popup messages
        EmployeeForm.jsx
        PageHeader.jsx
      lib/
        api.js        every API call in one place, plus a small useApi hook
        scroll.jsx    smooth scroll setup
        utils.js      date helpers, initials, CSV export

  Dockerfile          builds the frontend and runs everything as one service
```

---

## Run it on your computer

You need **Python 3.9+** and **Node 18+**.

### Quick way (from the project root)

```bash
npm install
npm run setup     # creates the Python env, installs everything, adds demo data
npm run dev       # starts the API on :8000 and the website on :5173
```

Open http://localhost:5173

### Step by step

**1. Backend**

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate          # on Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
python seed.py                     # optional, adds 12 demo employees
uvicorn app.main:app --reload --port 8000
```

API docs are now at http://localhost:8000/docs

**2. Frontend** (in a second terminal)

```bash
cd frontend
npm install
npm run dev
```

Vite forwards every `/api` call to port 8000, so nothing else needs to be set.

### Run the tests

```bash
cd backend
python -m pytest -q
```

---

## Settings

Copy `backend/.env.example` to `backend/.env` if you want to change anything.

| Variable | Default | What it does |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./hrms.db` | Where data is stored. Use a `postgresql://` url in production |
| `CORS_ORIGINS` | `*` | Which websites may call the API, comma separated |

---

## API

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/employees` | List all employees |
| POST | `/api/employees` | Add an employee |
| GET | `/api/employees/{id}` | Get one employee |
| PUT | `/api/employees/{id}` | Edit an employee |
| DELETE | `/api/employees/{id}` | Remove an employee and their records |
| GET | `/api/employees/{id}/stats` | Present, absent and rate for one person |
| GET | `/api/attendance` | List records. Filters: `employee_id`, `start_date`, `end_date`, `status` |
| POST | `/api/attendance` | Mark one person for one day |
| POST | `/api/attendance/roll-call` | Mark many people for one day at once |
| PUT | `/api/attendance/{id}` | Change a record's status |
| DELETE | `/api/attendance/{id}` | Delete a record |
| GET | `/api/dashboard/stats` | Everything the dashboard needs in one call |

Errors use normal HTTP codes: `404` when something is not found, `409` for duplicates, `422` for bad input.

---

## Deploy

**Live:** https://hrms-lite-omega-ten.vercel.app

It runs on Vercel with a Neon Postgres database. `vercel.json` sets up two parts in one project:

- `web`: the React app from `frontend/`
- `api`: the FastAPI app from `backend/`

Every `/api/...` request goes to FastAPI, everything else goes to React. Vercel sets `DATABASE_URL` for you when you add Neon to the project.

```bash
vercel link
vercel integration add neon
vercel deploy --prod
```

You can also run it anywhere that supports Docker, using the `Dockerfile`:

```bash
docker build -t hrms-lite .
docker run -p 8000:8000 -e DATABASE_URL=postgresql://user:pass@host:5432/hrms hrms-lite
```

---

## Decisions I made

- **One dashboard request.** The first version called the stats API once per employee. Now the server counts everything with grouped SQL queries and sends it in one response.
- **Roll call instead of one by one.** Marking a team of 20 people should not take 20 forms. The roll call endpoint creates or updates all marks in a single save.
- **Unique rule in the database.** An employee can only have one record per day. This is enforced by a database constraint, not just by code, so it holds even if two requests arrive at the same time.
- **Case insensitive checks.** `EMP001` and `emp001` count as the same ID, and emails are stored in lowercase.
- **Dates in local time.** "Today" is worked out from the user's own clock, so it does not jump a day early in timezones ahead of UTC.
- **No login.** The task describes a single admin, so I left auth out to keep the scope focused.

## What I would add next

- Login with roles (admin, manager)
- Leave requests and holidays
- Database migrations with Alembic
- Pagination on the API side for very large teams
