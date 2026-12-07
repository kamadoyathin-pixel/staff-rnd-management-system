# Staff R&D Management System

A full-stack web application for managing faculty profiles, research & development (R&D) publications, proof documents, and institutional reports.

## Key Features

### Authentication & Account
- **Secure Login:** Sign in using Faculty ID or Email and password (`JWT` + `bcryptjs`).
- **Self-Service Password Reset:** Reset forgotten passwords directly from the login page by verifying Faculty ID and registered Email.
- **Role-Based Access:** Supports `staff` and `admin` roles with protected backend routes and role-aware navigation.

### Faculty Dashboard & Profile
- **Interactive Dashboard (`home.html`):** Displays the faculty member's profile (including profile photo) alongside semi-circle gauge charts summarizing `Submitted`, `Accepted`, and `Published` counts across all 5 research categories.
- **Profile Management (`profile.html`):** Staff and admins can upload/update their own profile photo (JPG, PNG, WebP up to 5 MB), edit `designation`, `qualification`, and `experience`, and log out.

### Research Lifecycle Management
- **5 Research Categories:** Journal, Conference, Book Publication, Book Chapter, and Patent.
- **Insertion Pages (`R&D_Insertion/`):** Create new research records as `Submitted` (`In Progress`) or `Accepted`.
- **Overall Edit Page (`overall_edit_page.html`):** View, filter, edit, or remove `Submitted` and `Accepted` records:
  - Editing a `Submitted` record opens its insertion form in read-only mode to mark it as `Accepted`.
  - Editing an `Accepted` record opens its publication form (`publication_edit_pages/`) to fill in publication metadata, upload proof (JPG, PNG, WebP, or PDF stored in MongoDB GridFS), and mark it as `Published`.

### Reports & Admin Management
- **My Research Reports (`reports.html`):** Staff and admins can filter their own research records by category, academic year, status, and title, view uploaded proofs, **Print / Save as PDF**, and **Download CSV**.
- **All Research Reports (`all_research_reports.html` — Admin only):** Filter all faculty research records by category, department, academic year, status, and faculty/title search, view proofs, **Print / Save as PDF**, and **Download CSV**.
- **Staff Management (`staff_management.html` — Admin only):** View, search, add, edit, and activate/disable staff accounts.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript, Chart.js |
| Backend | Node.js, Express.js |
| Database & Storage | MongoDB, Mongoose, MongoDB GridFS (proofs & profile photos) |
| Auth & Uploads | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `multer` |

---

## Project Structure

```text
staff-rnd-management-system/
├── backend/
│   ├── config/
│   │   └── database.js              # MongoDB connection & GridFS buckets
│   ├── controllers/
│   │   ├── authController.js        # Login & self-service forgot password
│   │   └── staffController.js       # Staff, profile, research, proof & reports logic
│   ├── middleware/
│   │   ├── authMiddleware.js        # JWT & admin role verification
│   │   ├── profilePhotoUpload.js    # Multer + magic-byte validation for avatars
│   │   └── researchProofUpload.js   # Multer + magic-byte validation for proofs
│   ├── models/
│   │   ├── User.js
│   │   ├── Staff.js
│   │   └── ResearchRecord.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── staffRoutes.js
│   ├── createAdmin.js               # Seed initial admin user & staff profile
│   ├── package.json
│   └── server.js
└── frontend/
    ├── assets/                      # Logo & static assets
    ├── Login/                       # Login page & forgot-password modal
    ├── homepage/                    # Dashboard, overall edit, profile, reports & admin pages
    ├── R&D_Insertion/               # Category submission & Submitted->Accepted forms
    └── publication_edit_pages/      # Accepted->Published detail & proof upload forms
```

---

## Setup & Running Locally

### 1. Install Backend Dependencies
```bash
cd staff-rnd-management-system/backend
npm install
```

### 2. Configure Environment Variables
Create a `.env` file inside `staff-rnd-management-system/backend/` with:
```env
MONGO_URI=your_mongodb_connection_string
PORT=3000
JWT_SECRET=your_long_random_secret_key

ADMIN_FACULTY_ID=ADMIN001
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD="your_admin_password"
ADMIN_FULL_NAME="Admin Name"
ADMIN_DESIGNATION="Professor"
ADMIN_DEPARTMENT="CSE"
ADMIN_QUALIFICATION="Ph.D."
ADMIN_EXPERIENCE=10
```

### 3. Create the Initial Admin Account
```bash
node createAdmin.js
```

### 4. Start the Backend Server
```bash
npm run dev
```
The API runs on `http://localhost:3000`.

### 5. Serve the Frontend
Serve the workspace root on port `3001` (matching the CORS origin in `backend/server.js`, e.g. with VS Code Live Server or `npx serve` on port `3001`) and open:
```text
http://localhost:3001/staff-rnd-management-system/frontend/Login/R&D_Login_page.html
```

---

## API Endpoints Overview

### Auth (`/api/auth`)
- `POST /api/auth/login` — Authenticate with Faculty ID/Email and password
- `POST /api/auth/forgot-password` — Reset password using Faculty ID and registered Email

### Staff & Research (`/api/staff`)
- `GET /api/staff/profile` — Get logged-in user's profile
- `PUT /api/staff/profile` — Update `designation`, `qualification`, `experience`
- `POST /api/staff/profile/photo` — Upload/replace profile photo
- `GET /api/staff/profile/photo` — Retrieve profile photo
- `POST /api/staff/research` — Create a research record
- `GET /api/staff/research` — Get logged-in user's research records
- `PATCH /api/staff/research/:id/status` — Advance status (`Submitted` → `Accepted` → `Published`)
- `PUT /api/staff/research/:id/details` — Update category details for an `Accepted` record
- `POST /api/staff/research/:id/proof` — Upload proof file for an `Accepted` record
- `GET /api/staff/research/:id/proof` — Retrieve proof file
- `DELETE /api/staff/research/:id` — Delete own research record

### Admin Only (`/api/staff`)
- `POST /api/staff` — Create a staff account
- `GET /api/staff` — List all staff accounts
- `GET /api/staff/:id` — Get a staff profile by ID
- `PUT /api/staff/:id` — Update a staff account
- `PATCH /api/staff/:id/status` — Activate or disable a staff account
- `GET /api/staff/research/all` — List/filter all staff research records
- `GET /api/staff/research/admin/:id` — Get a single research record by ID
- `GET /api/staff/reports/individual/:staffId` — Individual staff report
- `GET /api/staff/reports/department` — Department-wise report
- `GET /api/staff/reports/annual` — Annual report
