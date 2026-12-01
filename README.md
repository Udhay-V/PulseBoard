# PulseBoard — Full-Stack RBAC Content & Post Analytics Platform

A senior-level, production-structured full-stack web application built with **NestJS**, **React (TypeScript + Vite + Tailwind CSS v4 + Recharts)**, and **PostgreSQL (TypeORM)** featuring **JWT authentication with rotating HttpOnly refresh cookies**, **Role-Based Access Control (RBAC)**, **multi-filter user management**, **transactional post likes & view tracking**, and an **interactive analytics dashboard**.

---

## Architecture Overview

```mermaid
flowchart LR
  subgraph Client["React + Vite + Recharts (SPA)"]
    AuthCtx["AuthContext (In-Memory Access JWT)"]
    Axios["Axios Interceptor (401 Refresh Queue)"]
    UI["Dashboard / Posts / Users / Profile"]
    UI --> AuthCtx --> Axios
  end

  subgraph API["NestJS REST API (/api/v1)"]
    Guards["ThrottlerGuard -> JwtAuthGuard -> RolesGuard"]
    AuthMod["AuthModule (Rotation & Reuse Detection)"]
    UsersMod["UsersModule (Search, Filters, RBAC)"]
    PostsMod["PostsModule (Posts, Views, Transactional Likes)"]
    AnalyticsMod["AnalyticsModule (KPIs, Trends, Categories)"]
    Guards --> AuthMod
    Guards --> UsersMod
    Guards --> PostsMod
    Guards --> AnalyticsMod
  end

  subgraph DB["PostgreSQL 17"]
    UsersTbl[("users")]
    TokensTbl[("refresh_tokens")]
    PostsTbl[("posts")]
    LikesTbl[("post_likes")]
  end

  Axios -- "Bearer Access JWT + HttpOnly Refresh Cookie" --> Guards
  AuthMod --> UsersTbl
  AuthMod --> TokensTbl
  UsersMod --> UsersTbl
  PostsMod --> PostsTbl
  PostsMod --> LikesTbl
  AnalyticsMod --> PostsTbl
  AnalyticsMod --> LikesTbl
```

---

## Security Design

1. **Zero `localStorage` / `sessionStorage` JWT Exposure**:
   - Short-lived **Access Tokens** (`15m`) are stored **exclusively in React/JS memory**, protecting against XSS token exfiltration.
   - Long-lived **Refresh Tokens** (`7d`) are stored in **`HttpOnly`, `SameSite=Lax`, path-scoped (`/api/v1/auth`) cookies**.
2. **Refresh Token Rotation & Reuse Detection**:
   - Every `/auth/refresh` call verifies the JWT, looks up its **SHA-256 hash** in PostgreSQL (`refresh_tokens`), revokes the old token, and issues a rotated pair.
   - If a previously revoked refresh token is replayed, **all active sessions for that user are automatically revoked** (`revoked = true`).
3. **Password Hashing & Validation**:
   - Passwords are hashed with `bcryptjs` (12 salt rounds) and excluded from default TypeORM queries (`select: false`).
   - Strict `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) blocks unexpected payload fields.
4. **Defense in Depth**:
   - `helmet` HTTP security headers, explicit credentialed CORS origin allowlist, and `@nestjs/throttler` global + auth-specific rate limiting.
   - Admin safety guards prevent self-deletion, self-deactivation, self-role-change, and removing/demoting the last active `ADMIN`.

---

## RBAC Permission Matrix

| Capability | `USER` | `MODERATOR` | `ADMIN` |
| --- | :---: | :---: | :---: |
| Register / Login / Logout / Refresh | Yes | Yes | Yes |
| Edit Own Profile & Revoke All Sessions | Yes | Yes | Yes |
| Create Posts & Like Published Posts | Yes | Yes | Yes |
| Edit / Delete Own Posts | Yes | Yes | Yes |
| Edit / Delete Any Post | No | Yes | Yes |
| View Analytics Dashboard (`all` & `mine`) | Yes | Yes | Yes |
| View User Directory & Filters | No | Yes | Yes |
| Create Users, Change Roles, Activate/Deactivate, Delete Users | No | No | Yes |

---

## Tech Stack

- **Backend**: NestJS 11, TypeScript, TypeORM, PostgreSQL 17 (`pg`), Passport JWT, `bcryptjs`, `helmet`, `@nestjs/throttler`, Swagger/OpenAPI
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Axios, Recharts, Lucide Icons
- **Testing**:
  - Backend Unit Tests: Jest (`*.spec.ts`)
  - Backend End-to-End Tests: Supertest + `pg-mem` in-memory PostgreSQL (`test/app.e2e-spec.ts`)
  - Frontend Component & Hook Tests: Vitest + React Testing Library

---

## Quick Start

### 1. Prerequisites
- **Node.js** `>= 20` and **npm** `>= 10`
- **PostgreSQL 17** (via Docker Compose or local PostgreSQL installation)

### 2. Start PostgreSQL
Using Docker:
```bash
docker compose up -d postgres
```
Or point `backend/.env` to your local PostgreSQL instance (default database: `pulseboard`).

### 3. Configure Environment Variables
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Update `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `backend/.env` for non-local deployments.

### 4. Install Dependencies & Seed Demo Data
```bash
npm run install:all
npm run seed
```

#### Seeded Demo Accounts (Password: `DemoPass@123`)
| Role | Name | Email | Mobile Number |
| --- | --- | --- | --- |
| `ADMIN` | Ananya Krishnan | `admin@pulseboard.dev` | `+91 98401 23456` |
| `MODERATOR` | Karthik Subramanian | `moderator@pulseboard.dev` | `+91 98802 34567` |
| `USER` | Priya Nair | `user@pulseboard.dev` | `+91 97903 45678` |
| `USER` | Rohan Deshmukh | `rohan@pulseboard.dev` | `+91 99404 56789` |

### 5. Run Backend & Frontend
In two terminals:
```bash
npm run dev:backend   # API on http://localhost:3000/api/v1 | Swagger at /api/docs
npm run dev:frontend  # React app on http://localhost:4000
```

---

## API Endpoints Summary

Base URL: `/api/v1` (Interactive Swagger UI at `/api/docs`)

- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`, `GET /auth/me`
- **Users**: `GET /users` (`search`, `name`, `email`, `role`, `isActive`, `sortBy`, `sortOrder`, `page`, `limit`), `GET /users/:id`, `POST /users`, `PATCH /users/me`, `PATCH /users/:id`, `PATCH /users/:id/role`, `DELETE /users/:id`
- **Posts**: `GET /posts` (`search`, `category`, `status`, `authorId`, `sortBy`, `sortOrder`, `page`, `limit`), `POST /posts`, `GET /posts/:id`, `PATCH /posts/:id`, `DELETE /posts/:id`, `POST /posts/:id/like`, `POST /posts/:id/view`
- **Analytics**: `GET /analytics/dashboard?days=7|30|90&scope=all|mine`
- **Health**: `GET /health`

---

## Testing & Verification

Run all test suites and production builds:

```bash
# Backend unit tests
npm run test:backend

# Backend E2E integration tests (Supertest + pg-mem PostgreSQL)
npm run test:e2e

# Frontend unit & component tests (Vitest + Testing Library)
npm run test:frontend

# Production builds (backend + frontend)
npm run build
```
