# AI Career Copilot

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.141-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

A full-stack AI-powered career and recruitment platform built with React, FastAPI, PostgreSQL (`pgvector`), and Groq LLMs. It helps candidates manage and analyze resumes, discover and match jobs, track applications, and chat with an AI assistant grounded in their own resume, while enabling recruiters to publish jobs and manage/rank applicants.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [How It Works](#how-it-works)
- [Database Design](#database-design)
- [Optimizations and Engineering Highlights](#optimizations-and-engineering-highlights)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Testing](#testing)
- [Current Limitations](#current-limitations)
- [Future Improvements](#future-improvements)
- [Contributing](#contributing)
- [License](#license)
- [Author](#author)

---

## Overview

Job seekers often struggle to tailor resumes, evaluate how well their experience aligns with job descriptions, and track applications across multiple stages. Meanwhile, recruiters need an efficient way to publish roles and review/rank incoming applicants.

**AI Career Copilot** addresses both sides of the hiring workflow:
- **Candidates (`candidate`)**: Upload resumes, run AI resume analysis, chat with a RAG-powered AI assistant grounded in their resume chunks, discover and save jobs, receive AI job-matching recommendations, and track applications, assessments, and interviews.
- **Recruiters (`recruiter`)**: Create, publish, and manage job postings, review received applications, and view ranked candidates.

---

## Key Features

### Candidate Features
- **Authentication & Role Selection**: Register as a `candidate` or `recruiter`, log in with JWT Bearer authentication, and access role-protected routes.
- **Resume Manager**: Upload PDF resumes (`pypdf` text extraction), manage multiple resume versions, run AI resume analysis, and view analysis history.
- **AI Career Chat (RAG)**: Persistent multi-turn conversations linked to a specific resume version, returning AI answers alongside expandable source chunks retrieved via `pgvector` similarity search.
- **Job Discovery & Saved Jobs**: Browse published jobs, filter/search opportunities, view job details, and bookmark jobs.
- **AI Job Matching & Recommendations**: Match resumes against job descriptions and refresh personalized job recommendations in the background.
- **Application Tracking**: Apply to jobs and track application statuses, assessments, and interviews.

### Recruiter Features
- **Recruiter Dashboard**: Overview of job postings and received applications.
- **Job Management**: Create, update, publish, and soft-delete job postings.
- **Applicant Management & Ranking**: Review candidate applications, assessments, interviews, and ranked applicants per job.

---

## Tech Stack

| Layer | Technologies | Role in Project |
|---|---|---|
| **Frontend** | React 19, Vite 8, React Router 7 | SPA rendering, bundling, and role-based routing (`ProtectedRoute`) |
| **State & HTTP** | Redux Toolkit (`@reduxjs/toolkit`), `react-redux`, Axios | Global state (`auth`, `resume`, `job`, `matching`) and JWT request interceptor (`apiClient`) |
| **UI & Styling** | Tailwind CSS 4, Base UI (`@base-ui/react`), shadcn/ui, Lucide Icons, Sonner, `next-themes` | Responsive components, accessible dialogs/sheets/selects, toast notifications, and light/dark/system themes |
| **Backend** | Python, FastAPI, Uvicorn, Pydantic | REST API endpoints, dependency injection, and request/response validation |
| **Database & ORM** | PostgreSQL, `pgvector`, SQLAlchemy 2.0, Alembic, `psycopg2-binary` | Relational persistence, schema migrations, and vector similarity search |
| **AI / RAG** | Groq (`groq`), `sentence-transformers`, `pypdf` | LLM inference, local text embeddings, and PDF text extraction |
| **Auth & Security** | `python-jose`, `passlib[bcrypt]` | JWT token generation/verification and bcrypt password hashing |
| **Linting** | `oxlint` | Fast frontend static analysis |

---

## System Architecture

```mermaid
flowchart LR
    User["Browser (React 19 + Vite)"] -->|Axios + JWT| API["FastAPI Backend"]
    API --> Auth["Auth / RBAC (JWT + bcrypt)"]
    API --> Services["Domain Services (Resume, Job, Matching, Applications, Conversations)"]
    Services --> Repos["SQLAlchemy Repositories"]
    Repos --> DB[("PostgreSQL + pgvector")]
    Services --> Embed["Sentence Transformers (Local Embeddings)"]
    Services --> LLM["Groq LLM API"]
```

### Request Flow
1. **Frontend**: A React component dispatches a Redux async thunk or calls a feature service using `apiClient` (`frontend/src/services/apiClient.js`), which automatically attaches `Authorization: Bearer <token>` from `localStorage`.
2. **Router**: FastAPI validates the request payload with Pydantic schemas and resolves `current_user` via JWT authentication dependencies.
3. **Service & Repository**: The service executes business logic (or AI/RAG calls) and delegates database operations to the repository layer using SQLAlchemy.
4. **AI / RAG**: For resume chat, the question is embedded with `sentence-transformers`, matched against `pgvector` resume chunks, and passed as context to the Groq LLM.

---

## Project Structure

```text
career-copilot/
├── frontend/
│   ├── package.json
│   └── src/
│       ├── app/                # Redux store configuration
│       ├── components/ui/      # Reusable Base UI / shadcn/ui components
│       ├── features/           # Feature modules (auth, resume, job, matching, application, conversations, dashboard, recruiter)
│       ├── layouts/            # DashboardLayout and navigation
│       ├── routes/             # AppRouter.jsx and ProtectedRoute.jsx
│       ├── services/           # Shared Axios apiClient.js
│       └── utils/              # Toast and helper utilities
└── backend/
    ├── alembic/                # Database migrations
    ├── alembic.ini
    ├── requirements.txt
    ├── .env.example
    └── app/
        ├── main.py             # FastAPI app entry point and router registration
        ├── auth/               # User model, JWT security, login/register/me endpoints
        ├── resume/             # Resume upload, PDF parsing, chunking, embeddings, AI analysis
        ├── job/                # Job postings, discovery, saved jobs
        ├── matching/           # Resume-to-job matching and background recommendation refresh
        ├── applications/       # Candidate applications, assessments, interviews, recruiter ranking
        ├── conversations/      # Persisted AI Career Chat conversations and messages
        ├── ai/                 # Groq LLM integration
        └── db/                 # SQLAlchemy engine, session, and Base
```

---

## How It Works

1. **Registration & Login**: Users register as `candidate` or `recruiter` (`POST /auth/register`), log in (`POST /auth/login`) to receive a JWT, and fetch their profile (`GET /auth/me`).
2. **Resume Upload & Chunking**: Candidates upload a PDF resume (`POST /resumes/upload`). The backend extracts text with `pypdf`, creates a `ResumeVersion`, splits it into chunks, and stores vector embeddings in PostgreSQL.
3. **AI Career Chat (RAG)**: Candidates create a conversation linked to a `resume_version_id` (`POST /conversations/`) and send messages (`POST /conversations/{id}/chat`). The backend retrieves top-matching resume chunks via `pgvector`, sends them with conversation history to Groq, persists both messages, and returns `user_message`, `assistant_message`, and `sources`.
4. **Job Discovery & Matching**: Candidates browse published jobs (`GET /jobs/discover`) or trigger background recommendation matching (`POST /matching/recommendations/refresh`).

---

## Database Design

Key entities in PostgreSQL:
- **Users (`users`)**: Stores `id`, `name`, `email`, `password_hash`, and `role` (`candidate` | `recruiter`).
- **Resumes & Versions (`resumes`, `resume_versions`)**: Tracks uploaded files per user and versioned extracted text.
- **Resume Chunks (`resume_chunks`)**: Stores chunked resume text, `chunk_index`, `chunk_metadata`, and `pgvector` embeddings for similarity search.
- **Resume Analyses**: Stores AI-generated resume analysis results linked to resume versions.
- **Jobs & Saved Jobs**: Stores recruiter job postings (with soft-delete support) and candidate bookmarks.
- **Job Matches**: Stores AI match scores and explanations between a user's resume and jobs.
- **Applications**: Links candidates, jobs, and resume versions, along with status, assessments, and interviews.
- **Conversations & Messages (`conversations`, `conversation_messages`)**: Stores user-owned chat sessions, linked `resume_version_id`, and persisted `user`/`assistant` messages.

---

## Optimizations and Engineering Highlights

- **Grounded RAG with `pgvector`**: Retrieves only the top-k relevant resume chunks via vector similarity search instead of sending full documents on every chat turn (`backend/app/resume/chunk_service.py`).
- **Background Job Matching**: `POST /matching/recommendations/refresh` offloads multi-job AI matching to FastAPI `BackgroundTasks` (`backend/app/matching/router.py`).
- **Eager Loading on Match History**: `JobMatchRepository` uses `joinedload(JobMatch.resume)` to avoid N+1 queries (`backend/app/matching/repository.py`).
- **Account-Scoped Redux State**: `resumeSlice` clears `currentResume` and `analysis` on `auth/logout`, `auth/login/fulfilled`, and `auth/fetchCurrentUser/rejected` to prevent stale state across account switches (`frontend/src/features/resume/resumeSlice.js`).
- **Optimistic UI Updates**: `JobDiscoveryPage.jsx` removes saved/applied jobs from Redux state immediately without refetching the full list.
- **RAG Failure Cleanup**: `ConversationService.chat()` validates the RAG response structure and deletes the saved user message if AI generation fails (`backend/app/conversations/service.py`).

---

## Installation and Setup

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- **Python** (3.11+ recommended)
- **PostgreSQL** with the **`pgvector`** extension enabled

### 1. Clone the Repository
```bash
git clone <your-repository-url>
cd career-copilot
```

### 2. Backend Setup
```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell)**:
  ```powershell
  .\.venv\Scripts\Activate.ps1
  ```
- **macOS / Linux**:
  ```bash
  source .venv/bin/activate
  ```

Install dependencies and configure environment variables:
```bash
pip install -r requirements.txt
cp .env.example .env
```
Edit `backend/.env` with your PostgreSQL URL, a random 32+ byte `JWT_SECRET_KEY`, and your `GROQ_API_KEY`.

Run database migrations:
```bash
alembic upgrade head
```

Start the backend server:
```bash
uvicorn app.main:app --reload
```
The API will be available at `http://127.0.0.1:8000`.

### 3. Frontend Setup
Open a new terminal:
```bash
cd frontend
npm install
npm run dev
```
The frontend dev server will start (typically at `http://localhost:5173`).

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Description | Example Placeholder |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://USER:PASSWORD@localhost:5432/career_copilot` |
| `JWT_SECRET_KEY` | Secret key for signing JWTs (32+ bytes; `"change-me"` is invalid) | `your-random-32-byte-secret-key` |
| `GROQ_API_KEY` | API key for Groq LLM inference | `your-groq-api-key` |

### Frontend (`frontend/.env`, optional)
| Variable | Description | Default |
|---|---|---|
| `VITE_API_BASE_URL` | Base URL for the FastAPI backend | `http://127.0.0.1:8000` |

---

## API Documentation

When the backend is running locally, interactive OpenAPI (Swagger) documentation is available at:
- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **ReDoc**: `http://127.0.0.1:8000/redoc`

Main endpoint groups:
- `/auth` — Registration, login, current user (`/me`)
- `/resumes` — Upload, list, delete, analyze, analysis history, chunking, search, and `/ask`
- `/jobs` — Recruiter job CRUD, candidate job discovery, saved jobs
- `/matching` — Resume-to-job matching, history, recommendations, background refresh
- `/applications` — Candidate applications, assessments, interviews, recruiter applicant ranking
- `/conversations` — Create/list/delete conversations, message history, RAG `/chat`

---

## Testing

### Backend
From `backend/` with `.venv` activated:
```bash
python test_register_role.py
python test_rag_sources.py
```
(Additional test scripts in `backend/` include `test_input_validation.py`, `test_job_soft_delete.py`, `test_resume_upload_security.py`, `test_password.py`, etc.)

### Frontend
From `frontend/`:
```bash
npm run lint
npm run build
```

---

## Current Limitations
- Some frontend pages (`SavedJobsPage.jsx`, `ApplicationsPage.jsx`) fetch job details per item rather than receiving embedded summaries in list endpoints.
- Some backend list endpoints return unpaginated results.
- Resume chunk embedding during `POST /resumes/upload` runs synchronously in the request handler.

---

## Future Improvements
- Add `skip`/`limit` pagination across all list endpoints and corresponding UI controls.
- Offload resume chunk embedding during upload to background tasks.
- Add SQLAlchemy eager loading (`selectinload`/`joinedload`) and database indexes on frequently filtered columns.
- Add Redis caching/rate limiting if production traffic requires it.

---

## Contributing
1. Fork the repository and create a feature branch.
2. Keep changes scoped and follow the existing feature-based structure.
3. Run `npm run lint` and `npm run build` (frontend) and relevant backend tests before opening a pull request.

---

## License
No license has been specified for this repository yet.

---

## Author
- **Name**: `<Your Name>`
- **GitHub**: `<https://github.com/your-username>`
- **LinkedIn / Email**: `<your-link-or-email>`
