# LoanForge

**A full-stack personal loan agreement and repayment management platform.**

LoanForge helps two individuals document a personal loan, calculate its repayment schedule, confirm the agreement through a two-party OTP workflow, and track reported repayments in one place. It is a software demonstration of a lending documentation workflow, not a lender or payment processor.

[![React](https://img.shields.io/badge/React-TypeScript-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-REST_API-222222?logo=express)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma)](https://www.prisma.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**[Live demo](https://loanforge-demo.vercel.app/)** Â· **[Swagger API documentation](https://loanforge-demo-api.onrender.com/api/docs)** Â· **[API health check](https://loanforge-demo-api.onrender.com/api/v1/health)**

> **Demo notice:** Use fictional accounts and loan details only. The hosted backend may take time to respond after inactivity. Demo eligibility submissions and administrator review are enabled, but real identity-document uploads and real email delivery are not enabled for public use; signing emails are routed to a private Mailtrap testing sandbox. To exercise both sides of the signing workflow yourself, use the local setup below.

## Overview

Informal personal loans often rely on messages or verbal commitments, making repayment terms and transaction history difficult to track. LoanForge brings the agreement, installment schedule, participant confirmations and repayment records into a shared application.

The project demonstrates full-stack application development, relational data modelling, REST API design, authentication, document generation, integrity checking and cloud deployment. It originated as a team hackathon project and is being developed further as a portfolio project.

## Features

| Feature | Implementation |
| --- | --- |
| Authentication | Account registration, login, JWT access/refresh tokens and bcrypt password hashing |
| Agreement management | Create loans with principal, interest rate, tenure, purpose and repayment terms; view agreements as lender or borrower |
| EMI scheduling | Automatically calculate installments and principal/interest allocations |
| Two-party confirmation | Both participants confirm using expiring one-time codes before an agreement becomes active |
| PDF generation | Download a formatted agreement containing a reference number, loan details, schedule and QR code |
| Public verification | Scan the QR code to open a mobile-friendly page that checks selected stored agreement fields against their SHA-256 hash |
| Repayment tracking | Borrower reports partial or full repayments; lender acknowledges or rejects before balances change |
| Demo onboarding | Synthetic eligibility requests and administrator approval/rejection, without collecting identity files |
| Dashboard | View borrowing/lending activity, agreement statuses and upcoming installments |
| Access controls | Authenticated endpoints, participant checks, role-based authorization and KYC eligibility checks |
| API documentation | Static OpenAPI specification served through Swagger UI |

## Agreement lifecycle

```mermaid
flowchart TD
    A[Create loan agreement] --> B[Draft]
    B --> C[Submit for participant confirmation]
    C --> D[Pending signatures]
    D --> E[Lender and borrower confirm with OTP]
    E --> F[Active agreement]
    F --> G[Download PDF and verify stored fields via QR]
    F --> H[Record reported repayments]
    H --> J[Pending lender review]
    J -->|Acknowledged| I[Update installment status and outstanding balance]
    J -->|Rejected| K[Balance unchanged]
```

Loan creation requires eligible accounts. The local development seed provides fictional, pre-verified lender and borrower accounts so the full workflow can be explored without real identity documents.

## Application showcase

Screenshots demonstrating the LoanForge application and its core workflows.

<img src="docs/screenshots/Screenshot%202026-12-07%20144239.png" width="100%" alt="LoanForge application screenshot">

<img src="docs/screenshots/Screenshot%202026-12-07%20144304.png" width="100%" alt="LoanForge application screenshot">

<img src="docs/screenshots/Screenshot%202026-12-07%20144331.png" width="100%" alt="LoanForge application screenshot">

<img src="docs/screenshots/Screenshot%202026-12-07%20144344.png" width="100%" alt="LoanForge application screenshot">

<img src="docs/screenshots/Screenshot%202026-12-07%20144355.png" width="100%" alt="LoanForge application screenshot">

<img src="docs/screenshots/Screenshot%202026-12-07%20144405.png" width="100%" alt="LoanForge application screenshot">

<img src="docs/screenshots/Screenshot%202026-12-07%20192905.png" width="100%" alt="LoanForge application screenshot">

<img src="docs/screenshots/Screenshot%202026-12-07%20193028.png" width="100%" alt="LoanForge application screenshot">

## Architecture

```mermaid
flowchart LR
    U[Browser] --> W[React and TypeScript frontend]
    W -->|HTTPS / REST / JWT| A[Node.js and Express API]
    A --> M[Middleware and feature modules]
    M --> S[Services and business logic]
    S --> P[Prisma ORM]
    P --> D[(PostgreSQL)]
    S -. optional cache .-> R[(Redis)]
    S --> F[PDFKit and QR code]
    S --> E[Nodemailer / Mailtrap sandbox]
    A --> O[Static OpenAPI / Swagger UI]
```

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, Lucide |
| Backend | Node.js, Express, modular REST API |
| Database | PostgreSQL, Prisma ORM |
| Authentication | JWT, bcrypt |
| Caching | Redis, ioredis (optional) |
| Documents | PDFKit, QRCode, Node.js crypto |
| Email testing | Nodemailer, Mailtrap sandbox |
| Validation and middleware | Joi, Helmet, CORS, express-rate-limit |
| Logging | Winston, Morgan, request IDs and audit records |
| Development | Docker Compose, Jest, Supertest, ESLint |
| Deployment | Vercel (frontend), Render (API), Neon (PostgreSQL) |

## Run locally

### Prerequisites

- Node.js 22.22.3 or a compatible version supported by the frontend dependencies
- npm, Git and Docker Desktop / Docker Engine with Compose
- Free ports 3000 (API), 5173 (frontend), 5432 (PostgreSQL) and 6379 (Redis)

### 1. Clone and configure the backend

```bash
git clone https://github.com/aditya-dave09/Loan-Lending-Platform.git
cd Loan-Lending-Platform
npm ci
```

Copy `.env.example` to `.env`:

```bash
# Linux / macOS / Git Bash
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

Use the following settings for a disposable local development environment:

```dotenv
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://loanforge:loanforge_secret@127.0.0.1:5432/loanforge_db
REDIS_URL=redis://127.0.0.1:6379
APP_URL=http://localhost:3000
FRONTEND_URL=http://localhost:5173
```

Set distinct JWT access and refresh secrets in `.env`. Leave `SMTP_USER` and `SMTP_PASS` empty for local mock email mode, or configure your own Mailtrap sandbox. Never commit `.env`, database credentials or SMTP credentials. The sample database password above is for the local Docker instance only.

### 2. Start the database and initialize the schema

With Docker running, execute from the repository root:

```bash
docker compose up -d postgres redis
docker compose ps
npx prisma generate
npx prisma migrate deploy
npm run db:seed
```

**Run the seed only against a local, disposable database.** It creates an administrator and two pre-verified fictional user accounts with development passwords; see [`prisma/seed.js`](prisma/seed.js) for the local-only credentials. Never seed a public or production database with these accounts.

### 3. Start the API

In the first terminal, from the repository root:

```bash
npm start
```

### 4. Start the frontend

In a second terminal, from the repository root:

```bash
cd web
npm ci
```

Create `web/.env.local` with:

```dotenv
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

Then run:

```bash
npm run dev
```

Keep both servers and Docker running. Open the application in your browser.

| Local service | Address |
| --- | --- |
| Web application | <http://localhost:5173/> |
| API base URL | <http://localhost:3000/api/v1> |
| API health | <http://localhost:3000/api/v1/health> |
| Swagger UI | <http://localhost:3000/api/docs> |

### Try the demo workflow

1. Log in locally with the seeded lender account.
2. Create a fictional loan for the seeded borrower and submit it for confirmation.
3. Request and enter the development OTP displayed by the app or local server.
4. Log in as the borrower and complete the second confirmation. The agreement should become active.
5. Download a new PDF and open its QR verification URL on the same computer.
6. Report a fictional partial repayment as the borrower; check that the balance remains unchanged while pending.
7. Log in as the lender, acknowledge the report and confirm the balance decreases. Rejected reports do not affect balances.

Development signing deliberately uses local OTPs instead of sending emails. Do not enable development mode on a public server. A QR code generated with a localhost URL is intended for verification on the local computer; the deployed demo uses its public frontend URL.

## API reference

All paths below are relative to `/api/v1`. Protected routes require a bearer access token. See the [interactive API documentation](https://loanforge-demo-api.onrender.com/api/docs) for request details and additional routes.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Register account |
| POST | `/auth/login` | Authenticate |
| POST | `/auth/refresh` | Refresh session tokens |
| POST | `/auth/logout` | Revoke refresh token |
| GET | `/users/me` | Retrieve profile |
| GET | `/kyc/status` | Check eligibility status |
| POST | `/kyc/demo/submit` | Submit a synthetic eligibility request |
| GET | `/kyc/pending` | Admin: review pending requests |
| PATCH | `/kyc/:id/verify` | Admin: approve or reject |
| POST | `/loans` | Create agreement |
| GET | `/loans` | List user's agreements |
| GET | `/loans/:id` | Retrieve agreement details |
| PATCH | `/loans/:id/status` | Update agreement status |
| POST | `/loans/:id/sign/request-otp` | Request confirmation code |
| POST | `/loans/:id/sign/verify` | Confirm agreement with OTP |
| GET | `/loans/:id/pdf` | Download agreement PDF |
| GET | `/loans/:id/verify` | Public stored-field integrity check |
| GET | `/loans/:id/repayments` | View repayment schedule |
| POST | `/repayments/:scheduleId/pay` | Report repayment for review |
| PATCH | `/repayments/:transactionId/review` | Lender: acknowledge or reject repayment |
| GET | `/dashboard/stats` | Retrieve dashboard statistics |

The public verification endpoint returns a limited response (agreement number, integrity result and agreement status), rather than the participants' personal details or financial terms.

After modifying route documentation, regenerate and commit the static specification:

```bash
npm run docs:generate
```

## Repository structure

```text
Loan-Lending-Platform/
â”œâ”€â”€ web/                         # React + TypeScript frontend
â”‚   â””â”€â”€ src/                     # Pages, API client, session and UI components
â”œâ”€â”€ src/
â”‚   â”œâ”€â”€ config/                  # Environment, database, cache and OpenAPI
â”‚   â”œâ”€â”€ middleware/              # Auth, authorization, validation, request limits
â”‚   â”œâ”€â”€ modules/                 # Auth, loans, signatures, repayments, KYC, etc.
â”‚   â”œâ”€â”€ services/                # PDF, email, audit and cache services
â”‚   â”œâ”€â”€ utils/                   # EMI calculations, hashing, response helpers
â”‚   â”œâ”€â”€ app.js                   # Express application
â”‚   â””â”€â”€ server.js                # HTTP server entry point
â”œâ”€â”€ prisma/                      # Schema, migrations and local seed
â”œâ”€â”€ scripts/                     # OpenAPI generation script
â”œâ”€â”€ tests/                       # Test setup
â”œâ”€â”€ docker-compose.yml           # Local PostgreSQL and Redis
â”œâ”€â”€ .env.example                 # Environment template
â””â”€â”€ package.json                 # Backend dependencies and scripts
```

## Engineering and testing

- Modular API design separates routes, controllers, validation and services.
- PostgreSQL models represent users, loan participants, signatures, installments, payment records and audit events.
- The confirmation workflow uses a database transaction and row lock to coordinate agreement activation when both parties have confirmed. Signing codes use keyed SHA-256 (HMAC), a 60-second resend cooldown and five incorrect attempts per code; explicit consent is required by the API.
- Repayment review uses database transactions, row locking and decimal arithmetic to update balances only after lender acknowledgment. Existing repayments are labeled as legacy records.
- Targeted dependency upgrades, removal of unused Bull queues and static OpenAPI generation reduced the reported production dependency audit count from **23 to 4 (82.6%)**, with no critical findings remaining in the December 2026 security review. This is a point-in-time audit result, not a security certification.
- Manual regression tests covered clean installation, Prisma validation, existing-account authentication, agreement creation, local OTP confirmation, PDF/QR verification, repayment tracking and sandbox SMTP delivery.

Useful checks:

```bash
npx prisma validate
npm audit --omit=dev
npm audit
```

Frontend production build:

```bash
cd web
npm run build
```

## Current limitations and roadmap

LoanForge is a portfolio/demo application. It does not transfer funds, provide regulated lending or verify that a real payment was received. Repayments are borrower-reported and lender-acknowledged records, not independently verified bank transactions. Historical records created before the acknowledgment feature remain labeled as legacy records. The hash check covers selected stored agreement fields; it does not authenticate the PDF itself, establish a person's identity or guarantee legal enforceability. Audit events are not an independently immutable ledger.

Planned improvements:

- [x] Demo KYC submission and administrator review interface
- [ ] Secure identity-document handling, access control and storage before real document collection
- [x] Lender acknowledgment of borrower-reported repayments and transactional payment updates
- [ ] Email ownership verification, real transactional delivery and further OTP abuse prevention (including distributed/account-wide rate limiting)
- [ ] Remediation of remaining Prisma and development dependency findings
- [ ] Expanded automated regression tests and mobile accessibility improvements

## License

Released under the [MIT License](LICENSE).

