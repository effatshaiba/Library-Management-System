# Library Management System (LMS) — Technical Documentation

**Manuscript Library** is a full-stack library management platform with separate **Admin/Librarian** and **Member** portals. This document explains architecture, data flows, APIs, and operational procedures for developers, administrators, stakeholders, and end-users.

---

## Table of Contents

1. [Audience Guide](#1-audience-guide)
2. [System Architecture Overview](#2-system-architecture-overview)
3. [Complete Flowcharts](#3-complete-flowcharts)
4. [Data Flow Diagrams (DFD)](#4-data-flow-diagrams-dfd)
5. [Module-wise Flows](#5-module-wise-flows)
6. [API Documentation](#6-api-documentation)
7. [Database Schema](#7-database-schema)
8. [Frontend Component Structure](#8-frontend-component-structure)
9. [Backend Component Structure](#9-backend-component-structure)
10. [Sequence Diagrams](#10-sequence-diagrams)
11. [Deployment Flow](#11-deployment-flow)
12. [Error Handling Flow](#12-error-handling-flow)
13. [Security Flow](#13-security-flow)
14. [Session & Token Management](#14-session--token-management)
15. [Troubleshooting Guide](#15-troubleshooting-guide)
16. [Screenshot Placeholders](#16-screenshot-placeholders)

---

## 1. Audience Guide

| Audience | Start Here | Focus Areas |
|----------|-----------|-------------|
| **New Developers** | §2 Architecture, §8 Frontend, §9 Backend, §6 API | Code layout, auth, CRUD patterns |
| **System Administrators** | §11 Deployment, §13 Security, §15 Troubleshooting | Env vars, roles, logs |
| **End-Users (Members)** | §3.1 Auth Flow, §5 Borrow/Reservation/Fines | How to borrow, reserve, pay fines |
| **Stakeholders** | §2.1 High-Level Diagram, §4 DFD Level 0 | Business capabilities, integrations |

---

## 2. System Architecture Overview

### 2.1 High-Level Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        Login["index.html<br/>Login / Register"]
        AdminUI["Admin Panel<br/>HTML + Bootstrap 5"]
        MemberUI["Member Portal<br/>HTML + Bootstrap 5"]
    end

    subgraph Frontend["Frontend (Static)"]
        AuthJS["auth.js<br/>JWT + apiRequest"]
        ConfigJS["config.js<br/>API endpoints"]
        AdminJS["admin/*.js<br/>Page controllers"]
        MemberJS["member/*.js<br/>Page controllers"]
    end

    subgraph Backend["Backend (Node.js / Express)"]
        App["app.js<br/>Middleware + Routes"]
        Routes["Route Handlers"]
        Controllers["Controllers"]
        Utils["Utils / Services"]
        Middleware["Auth · Roles · Validation"]
    end

    subgraph Data["Data Layer"]
        MongoDB[(MongoDB)]
        Uploads["/uploads<br/>Images"]
    end

    Login --> AuthJS
    AdminUI --> AdminJS
    MemberUI --> MemberJS
    AdminJS --> AuthJS
    MemberJS --> AuthJS
    AuthJS -->|REST + Bearer JWT| App
    App --> Routes --> Controllers --> Utils
    Controllers --> MongoDB
    Controllers --> Uploads
```

### 2.2 Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend UI** | HTML5, Bootstrap 5.3, Font Awesome 6, Inter font | Responsive admin & member interfaces |
| **Frontend Logic** | Vanilla JavaScript (ES6+) | No build step; page-level scripts |
| **Backend Runtime** | Node.js + Express 4 | REST API server |
| **Database** | MongoDB + Mongoose 7 | Document storage & schema validation |
| **Authentication** | JWT (jsonwebtoken) | Stateless bearer-token auth |
| **Security** | Helmet, CORS, bcryptjs, express-validator | Headers, password hashing, input validation |
| **File Uploads** | Multer | Book covers, profile pictures |
| **Reporting** | ExcelJS, PDFKit | Export reports |
| **Email** | Nodemailer | Welcome emails, password reset (optional) |
| **Scheduling** | setInterval (hourly) | Auto-expire reservations |

### 2.3 RESTful API Communication

```
Frontend  ──HTTP/JSON──►  http://localhost:5000/api/*
                          Authorization: Bearer <JWT>
```

- **Base URL (dev):** `http://localhost:5000/api`
- **Configured in:** `frontend/public/js/config.js` → `API_BASE_URL`
- **Request format:** JSON body (`Content-Type: application/json`) or `multipart/form-data` for file uploads
- **Response envelope:**

```json
{
  "success": true,
  "message": "Optional human-readable message",
  "data": { },
  "pagination": { "page": 1, "limit": 10, "total": 100, "pages": 10 }
}
```

### 2.4 Authentication Model (JWT — Not Session-Based)

The system uses **stateless JWT authentication**, not server-side sessions.

| Step | Action |
|------|--------|
| 1 | User submits credentials to `POST /api/auth/login` |
| 2 | Server validates email/password, checks `status === active` |
| 3 | Server returns `{ token, user }` |
| 4 | Frontend stores token in `localStorage` (`lms_token`) and user in `lms_user` |
| 5 | All protected requests include `Authorization: Bearer <token>` |
| 6 | `protect` middleware verifies JWT, loads user, attaches `req.user` |
| 7 | On 401 (except login), frontend calls `logout()` and redirects to login |

> **Note:** There is no server-side session store. Token expiry is controlled by `JWT_EXPIRE` (default: 7 days).

### 2.5 Role-Based Access Control (RBAC)

| Role | Portal | Capabilities |
|------|--------|-------------|
| `admin` | `/admin/*` | Full system: settings, user management, disable members, waive fines |
| `librarian` | `/admin/*` | Circulation + catalog; no settings or member disable |
| `member` | `/member/*` | Own borrows, reservations, fines, profile |

Permissions matrix: `backend/src/config/roles.js`

---

## 3. Complete Flowcharts

### 3.1 User Authentication Flow (Login / Register)

```mermaid
flowchart TD
    Start([User opens index.html]) --> HasToken{Token in localStorage?}
    HasToken -->|Yes| CheckRole{Valid role?}
    CheckRole -->|Admin/Librarian| AdminDash["/admin/dashboard.html"]
    CheckRole -->|Member| MemberDash["/member/dashboard.html"]
    CheckRole -->|Invalid| LoginForm

    HasToken -->|No| LoginForm[Show Login / Register tabs]
    LoginForm --> Action{Login or Register?}

    Action -->|Register| RegSubmit[POST /api/auth/register]
    RegSubmit --> RegValid{Validation OK?}
    RegValid -->|No| RegErr["🔴 Show error message"]
    RegErr --> LoginForm
    RegValid -->|Yes| RegSuccess["🟢 Store token + user"]
    RegSuccess --> Redirect

    Action -->|Login| LoginSubmit[POST /api/auth/login]
    LoginSubmit --> LoginValid{Credentials valid?}
    LoginValid -->|No| LoginErr["🔴 Invalid email/password"]
    LoginErr --> LoginForm
    LoginValid -->|Disabled| DisabledErr["🔴 Account disabled"]
    DisabledErr --> LoginForm
    LoginValid -->|Yes| StoreToken["🟢 setToken + setUser"]
    StoreToken --> Redirect[redirectByRole]
    Redirect --> AdminDash
    Redirect --> MemberDash
```

### 3.2 Admin Dashboard Navigation Flow

```mermaid
flowchart LR
    Login --> Sidebar{Sidebar Section}

    Sidebar --> Main["Main Menu<br/>Dashboard · Books · Categories<br/>Authors · Publishers"]
    Sidebar --> Circ["Circulation<br/>Members · Issue · Return<br/>Reservations · Fines · History"]
    Sidebar --> Admin["Administration<br/>Reports · Users · Settings"]

    Main --> PageLoad["renderAdminSidebar + renderTopBar"]
    Circ --> PageLoad
    Admin --> PageLoad
    PageLoad --> InitPage["initAdminPage → load data"]
    InitPage --> RenderUI[Render tables / forms / modals]
```

### 3.3 CRUD Operations Flow (Generic Pattern)

```mermaid
flowchart TD
    PageLoad[Page loads] --> Auth{requireAuth role?}
    Auth -->|Fail| RedirectLogin["🔴 Redirect /index.html"]
    Auth -->|Pass| Init[initAdminPage / DOMContentLoaded]
    Init --> Fetch["apiRequest GET list"]
    Fetch --> Render[Render table/cards]
    Render --> UserAction{User action?}

    UserAction -->|Create| OpenAddModal[Show Add Modal]
    OpenAddModal --> SubmitCreate[Form submit]
    SubmitCreate --> POST["POST /api/resource"]
    POST --> CreateOK{success?}
    CreateOK -->|Yes| ToastGreen["🟢 Toast + reload list"]
    CreateOK -->|No| ToastRed["🔴 Show error"]

    UserAction -->|Edit| OpenEditModal[Fill form + show modal]
    OpenEditModal --> PUT["PUT /api/resource/:id"]
    PUT --> EditOK{success?}
    EditOK -->|Yes| ToastGreen
    EditOK -->|No| ToastRed

    UserAction -->|Delete| Confirm[confirm dialog]
    Confirm --> DELETE["DELETE /api/resource/:id"]
    DELETE --> DelOK{success?}
    DelOK -->|Yes| ToastGreen
    DelOK -->|No| ToastRed

    UserAction -->|Search| Filter["Client filter OR query param"]
    Filter --> Render
```

### 3.4 Book Borrowing / Returning Flow

```mermaid
flowchart TD
    subgraph Issue["Issue Book (Admin/Librarian)"]
        I1[Select member + book] --> I2{Member eligible?}
        I2 -->|Overdue/Unpaid/Disabled| IErr["🔴 Reject issue"]
        I2 -->|OK| I3{Book available > 0?}
        I3 -->|No| IErr2["🔴 Book unavailable"]
        I3 -->|Yes| I4["POST /api/borrows/issue"]
        I4 --> I5["Create Borrow (issued)<br/>book.available -= 1"]
        I5 --> I6["🟢 Notification sent"]
    end

    subgraph Return["Return Book"]
        R1[Admin: Return Book page] --> R2["PUT /api/borrows/return/:id"]
        R2 --> R3{Overdue?}
        R3 -->|Yes| R4["Calculate fine<br/>days × finePerDay"]
        R4 --> R5["Create Fine record"]
        R3 -->|No| R6[No fine]
        R5 --> R7["borrow.status = returned<br/>book.available += 1"]
        R6 --> R7
        R7 --> R8["Notify next reservation in queue"]
        R8 --> R9["🟢 Return complete"]
    end

    subgraph MemberReturn["Member Return Request"]
        M1["POST /api/borrows/request-return/:id"] --> M2["returnRequest.status = pending"]
        M2 --> M3[Staff approves at library]
    end
```

### 3.5 Fine Calculation & Payment Flow

```mermaid
flowchart TD
    Trigger{Fine origin?}
    Trigger -->|Auto on return| Calc["calculateFine(dueDate, returnDate, finePerDay)"]
    Trigger -->|Manual admin| Manual["POST /api/fines"]

    Calc --> Formula["amount = daysOverdue × finePerDay<br/>Currency: BDT"]
    Formula --> CreateFine["Fine record<br/>paidStatus: false"]
    Manual --> CreateFine

    CreateFine --> PayPath{Payment path?}
    PayPath -->|Member online| MemberPay["PUT /api/fines/:id/pay<br/>Simulated gateway in UI"]
    PayPath -->|Staff cash| Collect["PUT /api/fines/:id/collect"]
    PayPath -->|Admin waive| Waive["PUT /api/fines/:id/waive"]

    MemberPay --> Paid["paidStatus = true<br/>paidDate set"]
    Collect --> Paid
    Waive --> Waived["waiveStatus = true"]

    Paid --> Green["🟢 Fine resolved"]
    Waived --> Green
```

### 3.6 Reservation Flow

```mermaid
flowchart TD
    Start{Who creates?}
    Start -->|Member| MCheck{Book available?}
    MCheck -->|Yes| MReject["🔴 Must borrow directly"]
    MCheck -->|No| MCreate["POST /api/reservations { bookId }"]

    Start -->|Admin| ACreate["POST /api/reservations<br/>{ bookId, memberId }"]

    MCreate --> Active["Status: active<br/>Queue position assigned"]
    ACreate --> Active

    Active --> Wait{Book returned?}
    Wait -->|Yes| Notify["Notify first in queue"]
    Notify --> Confirm{Staff confirms?}
    Confirm -->|Yes| Fulfill["PUT /api/reservations/:id/confirm<br/>→ Issue book + fulfilled"]
    Confirm -->|No| Active

    Active --> ExpireCheck{Past expiryDate?}
    ExpireCheck -->|Yes| Expired["Status: expired<br/>(hourly scheduler)"]
    ExpireCheck -->|No| Active

    Active --> Cancel["DELETE /api/reservations/:id"]
    Cancel --> Cancelled["Status: cancelled"]
```

---

## 4. Data Flow Diagrams (DFD)

### 4.1 Level 0 — System Context

```mermaid
flowchart LR
    Member((Member))
    Librarian((Librarian))
    Admin((Admin))

    LMS["Library Management System"]

    Member -->|"Browse · Reserve · Pay fines"| LMS
    Librarian -->|"Issue · Return · Manage catalog"| LMS
    Admin -->|"Configure · Reports · Users"| LMS

    LMS -->|"Notifications · Emails"| Member
    LMS -->|"Reports · Dashboard stats"| Admin
    LMS --> MongoDB[(MongoDB Database)]
    LMS --> Files[("File Storage<br/>/uploads")]
```

### 4.2 Level 1 — Main Processes

```mermaid
flowchart TD
    subgraph External
        Users[Users]
        DB[(MongoDB)]
    end

    P1["1.0 Authentication<br/>& Authorization"]
    P2["2.0 Catalog<br/>Management"]
    P3["3.0 Circulation<br/>Issue / Return"]
    P4["4.0 Reservations<br/>& Queue"]
    P5["5.0 Fines<br/>& Payments"]
    P6["6.0 Reporting<br/>& Dashboard"]

    Users -->|credentials| P1
    P1 -->|JWT| Users

    Users -->|CRUD requests| P2
    P2 -->|books, categories, authors| DB

    Users -->|issue/return| P3
    P3 -->|borrows| DB
    P3 -->|availability updates| P2

    Users -->|reserve/cancel| P4
    P4 -->|reservations| DB
    P4 -->|fulfill triggers| P3

    P3 -->|overdue| P5
    Users -->|pay/collect| P5
    P5 -->|fines| DB

    P6 -->|aggregates| DB
    P6 -->|reports| Users
```

### 4.3 Level 2 — Circulation Process Detail

```mermaid
flowchart TD
    Input["Issue Request<br/>(memberId, bookId, dueDate)"]
    Input --> ValidateMember["Check member status<br/>borrow limit · overdue · unpaid fines"]
    ValidateMember -->|Fail| Err1["🔴 400 Error"]
    ValidateMember -->|Pass| ValidateBook["Check book.available >= 1"]
    ValidateBook -->|Fail| Err2["🔴 400 Unavailable"]
    ValidateBook -->|Pass| CreateBorrow["Insert Borrow document"]
    CreateBorrow --> Decrement["book.available -= 1"]
    Decrement --> UpdateMember["member.borrowedCount += 1"]
    UpdateMember --> Notify["Send notification"]
    Notify --> Output["🟢 201 Borrow created"]
```

---

## 5. Module-wise Flows

### 5.1 Members Module

**Admin pages:** `admin/members.html` · **Script:** `js/admin/members.js` · **API:** `/api/members`

```mermaid
flowchart LR
    A[Add Member] --> POST["POST /api/members"]
    E[Edit Member] --> PUT["PUT /api/members/:id"]
    D[Delete Member] --> DEL["DELETE /api/members/:id<br/>(soft-disable)"]
    V[View Details] --> GET1["GET /api/members/:id<br/>+ borrows + fines"]
    S[Search] --> GETL["GET /api/members?search=&page="]
```

| Step | UI Action | API | Data Transform |
|------|-----------|-----|----------------|
| Add | Fill modal → Submit | `POST` | `{ name, email, phone?, password? }` → User doc |
| Edit | Edit modal → Submit | `PUT` | Updates name, email, phone, status; optional password reset |
| Delete | Confirm dialog | `DELETE` | Sets `status: disabled` (blocked if active borrows) |
| View | Eye icon | `GET /:id` | Returns member + borrowHistory + fines |
| Search | Input keystroke | `GET ?search=` | Regex match on name/email |

### 5.2 Books Module

**Admin pages:** `admin/books.html` · **Script:** `js/admin/books.js` · **API:** `/api/books`

| Operation | Method | Notes |
|-----------|--------|-------|
| List / Search | `GET /` | Query: `search`, `category`, `availability`, pagination |
| Advanced Search | `GET /search` | Multi-field filters |
| View | `GET /:id` | Populated author, category, publisher |
| Create | `POST /` | Multipart if cover image; sets `available = quantity` |
| Update | `PUT /:id` | Validates available ≤ quantity |
| Delete | `DELETE /:id` | Admin only |

### 5.3 Categories / Authors / Publishers Modules

Identical CRUD pattern:

| Module | API Base | Delete Role |
|--------|----------|-------------|
| Categories | `/api/categories` | Admin |
| Authors | `/api/authors` | Admin |
| Publishers | `/api/publishers` | Admin |

### 5.4 Borrow / Return Module

| Action | Page | API |
|--------|------|-----|
| Issue | `issue-book.html` | `POST /api/borrows/issue` |
| List active | `return-book.html` | `GET /api/borrows?limit=` |
| Return | `return-book.html` | `PUT /api/borrows/return/:borrowId` |
| Renew | `return-book.html` | `PUT /api/borrows/renew/:borrowId` |
| Member borrows | `member/my-borrows.html` | `GET /api/borrows/my-borrows` |
| Return request | `member/my-borrows.html` | `POST /api/borrows/request-return/:borrowId` |

**Due date default:** `maxBorrowDays` from settings (default 14 days from issue date).

### 5.5 Reservations Module

| Action | API | Result |
|--------|-----|--------|
| Create (member) | `POST /api/reservations` `{ bookId }` | Queue position assigned |
| Create (admin) | `POST /api/reservations` `{ bookId, memberId }` | Same |
| List (admin) | `GET /api/reservations` | All statuses |
| List (member) | `GET /api/reservations/my` | Own reservations |
| Confirm/Fulfill | `PUT /api/reservations/:id/confirm` | Issues book, status → fulfilled |
| Cancel | `DELETE /api/reservations/:id` | status → cancelled |

### 5.6 Fines Module

| Action | API | Access |
|--------|-----|--------|
| List all | `GET /api/fines` | Staff; members scoped to self |
| List mine | `GET /api/fines/my` | Member |
| Create | `POST /api/fines` | Staff |
| Update | `PUT /api/fines/:id` | Staff (unpaid only) |
| Delete | `DELETE /api/fines/:id` | Staff (unpaid only) |
| Pay (member) | `PUT /api/fines/:id/pay` | Owner or staff |
| Collect (cash) | `PUT /api/fines/:id/collect` | Staff |
| Waive | `PUT /api/fines/:id/waive` | Admin/Librarian |

---

## 6. API Documentation

### 6.1 Authentication Headers

```http
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

For file uploads:
```http
Authorization: Bearer <JWT_TOKEN>
Content-Type: multipart/form-data
```

### 6.2 Standard Error Responses

| HTTP Code | Meaning | Example Message |
|-----------|---------|-----------------|
| `400` | Validation / business rule | `"Member has overdue books..."` |
| `401` | Missing/invalid/expired token | `"Not authorized, no token provided"` |
| `403` | Insufficient role/permission | `"Access denied: insufficient permissions"` |
| `404` | Resource not found | `"Book not found"` |
| `500` | Server error | `"Internal Server Error"` |

Validation errors (400) may include:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [{ "field": "email", "msg": "Please provide a valid email address" }]
}
```

### 6.3 Complete Endpoint Reference

#### Auth — `/api/auth`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/register` | Public | Register member |
| POST | `/admin/register` | Admin | Register staff user |
| POST | `/login` | Public | Login, returns JWT |
| POST | `/logout` | Protected | Logout acknowledgment |
| GET | `/me` | Protected | Current user profile |
| PUT | `/change-password` | Protected | Change password |
| POST | `/forgot-password` | Public | Request reset token |
| POST | `/reset-password` | Public | Reset with token |

#### Books — `/api/books`

| Method | Path | Permission |
|--------|------|------------|
| GET | `/search` | books.view |
| GET | `/` | books.view |
| GET | `/:id` | books.view |
| POST | `/` | books.create |
| PUT | `/:id` | books.update |
| DELETE | `/:id` | books.delete |

#### Categories — `/api/categories` · Authors — `/api/authors` · Publishers — `/api/publishers`

| Method | Path | Permission |
|--------|------|------------|
| GET | `/` | *.view |
| GET | `/:id` | *.view |
| POST | `/` | *.create |
| PUT | `/:id` | *.update |
| DELETE | `/:id` | *.delete |

#### Members — `/api/members`

| Method | Path | Permission |
|--------|------|------------|
| GET | `/profile/me` | member role |
| PUT | `/profile/me` | member role |
| GET | `/` | members.view |
| GET | `/:id` | members.view |
| POST | `/` | members.create |
| PUT | `/:id` | members.update |
| PATCH | `/:id/disable` | members.disable |
| DELETE | `/:id` | members.disable |

#### Borrows — `/api/borrows` (also `/api/borrow`)

| Method | Path | Permission |
|--------|------|------------|
| POST | `/issue` | borrow.issue |
| GET | `/` | borrow.issue |
| GET | `/overdue` | borrow.issue |
| GET | `/my-borrows` | member |
| GET | `/member/:memberId` | borrow.issue |
| POST | `/request-return/:borrowId` | member |
| GET | `/pending-returns` | borrow.return |
| PUT | `/return/:borrowId` | borrow.return |
| PUT | `/renew/:borrowId` | borrow.issue |

#### Reservations — `/api/reservations`

| Method | Path | Permission |
|--------|------|------------|
| GET | `/my` | member |
| GET | `/` | reservations.manage |
| POST | `/` | authenticated |
| PUT | `/:id/confirm` | reservations.manage |
| PUT | `/:id/fulfill` | reservations.manage |
| DELETE | `/:id` | owner or staff |

#### Fines — `/api/fines`

| Method | Path | Permission |
|--------|------|------------|
| GET | `/my` | member |
| GET | `/` | authenticated (scoped) |
| POST | `/` | staff |
| GET | `/:id` | authenticated |
| PUT | `/:id` | staff |
| DELETE | `/:id` | staff |
| PUT | `/:id/pay` | owner or staff |
| PUT | `/:id/collect` | staff |
| PUT | `/:id/waive` | staff |

#### Dashboard — `/api/dashboard`

| Method | Path | Role |
|--------|------|------|
| GET | `/admin` | admin, librarian |
| GET | `/member` | member |

#### Reports — `/api/reports`

| Method | Path | Role |
|--------|------|------|
| GET | `/summary` | admin, librarian |
| GET | `/books` | admin, librarian |
| GET | `/members` | admin, librarian |
| GET | `/borrows` | admin, librarian |
| GET | `/export/books` | admin, librarian (Excel file) |

#### Other

| Prefix | Key Endpoints |
|--------|--------------|
| `/api/settings` | GET, PUT (admin) |
| `/api/users` | Staff user CRUD (admin) |
| `/api/notifications` | GET, mark read, create |
| `/api/history` | Borrow history |
| `/api/health` | Health check (no auth) |

### 6.4 Sample Requests (cURL)

**Login:**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"member@example.com","password":"your_password"}'
```

**Response:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "665a1b2c3d4e5f6a7b8c9d0e",
    "name": "Jane Doe",
    "email": "member@example.com",
    "role": "member",
    "status": "active"
  }
}
```

**Issue Book:**
```bash
curl -X POST http://localhost:5000/api/borrows/issue \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"memberId":"MEMBER_ID","bookId":"BOOK_ID","dueDate":"2026-07-12"}'
```

**Search Books:**
```bash
curl "http://localhost:5000/api/books?search=javascript&limit=10" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Pay Fine:**
```bash
curl -X PUT http://localhost:5000/api/fines/FINE_ID/pay \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"paymentMethod":"card","paymentReference":"PAY-123456"}'
```

### 6.5 Postman Collection Tips

1. Create environment variable `baseUrl` = `http://localhost:5000/api`
2. Create `token` variable; set from login response via test script
3. Set collection auth: Bearer Token `{{token}}`
4. Group folders: Auth, Catalog, Circulation, Fines, Reports

---

## 7. Database Schema

### 7.1 Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Borrow : "borrows"
    User ||--o{ Fine : "has"
    User ||--o{ Reservation : "reserves"
    User ||--o{ Notification : "receives"

    Book ||--o{ Borrow : "loaned in"
    Book ||--o{ Reservation : "reserved"
    Book }o--|| Category : "belongs to"
    Book }o--|| Author : "written by"
    Book }o--|| Publisher : "published by"

    Borrow ||--o| Fine : "may generate"

    User {
        ObjectId _id PK
        string name
        string email UK
        string password
        enum role
        enum status
        string phone
        number borrowedCount
        number totalFines
        date createdAt
    }

    Book {
        ObjectId _id PK
        string title
        string isbn UK
        ObjectId category FK
        ObjectId author FK
        ObjectId publisher FK
        number quantity
        number available
        string location
        string coverImage
    }

    Borrow {
        ObjectId _id PK
        ObjectId user FK
        ObjectId book FK
        date issueDate
        date dueDate
        date returnDate
        enum status
        number fineAmount
        object returnRequest
    }

    Fine {
        ObjectId _id PK
        ObjectId user FK
        ObjectId borrow FK
        number amount
        string reason
        boolean paidStatus
        boolean waiveStatus
        date paidDate
    }

    Reservation {
        ObjectId _id PK
        ObjectId user FK
        ObjectId book FK
        date reserveDate
        date expiryDate
        enum status
        boolean notified
    }
```

### 7.2 Collections Summary

| Collection | Model File | Key Indexes |
|------------|-----------|-------------|
| `users` | `User.js` | email, role+status |
| `books` | `Book.js` | isbn (unique), title (text), category, author |
| `categories` | `Category.js` | name (unique), status |
| `authors` | `Author.js` | name |
| `publishers` | `Publisher.js` | name |
| `borrows` | `Borrow.js` | user+status, book+status, dueDate+status |
| `fines` | `Fine.js` | user+paidStatus, borrow |
| `reservations` | `Reservation.js` | user+status, book+status, expiryDate |
| `notifications` | `Notification.js` | user+readStatus |
| `settings` | `Setting.js` | Single-document config |

### 7.3 Sample Document Structures (Non-Sensitive)

**User (Member):**
```json
{
  "_id": "665a1b2c3d4e5f6a7b8c9d0e",
  "name": "Jane Doe",
  "email": "member@example.com",
  "role": "member",
  "status": "active",
  "phone": "+8801700000000",
  "borrowedCount": 2,
  "totalFines": 0,
  "createdAt": "2026-01-15T08:00:00.000Z"
}
```

**Book:**
```json
{
  "_id": "665a1b2c3d4e5f6a7b8c9d0f",
  "title": "Clean Code",
  "isbn": "9780132350884",
  "category": "665a...categoryId",
  "author": "665a...authorId",
  "publisher": "665a...publisherId",
  "quantity": 5,
  "available": 3,
  "location": "Shelf A-12",
  "availabilityStatus": "available"
}
```

**Borrow:**
```json
{
  "_id": "665a...",
  "user": "665a...userId",
  "book": "665a...bookId",
  "issueDate": "2026-06-01T10:00:00.000Z",
  "dueDate": "2026-06-15T10:00:00.000Z",
  "status": "issued",
  "returnRequest": { "status": "none" }
}
```

### 7.4 Relationships & Constraints

- **Book availability** is decremented on issue, incremented on return — never below 0
- **Borrow dueDate** must be after issueDate (schema pre-save)
- **Fine** cannot be both paid and waived
- **Reservation** only allowed when `book.available === 0`
- **Member disable/delete** blocked if active borrows exist
- **Issue blocked** if member has overdue books or unpaid fines

---

## 8. Frontend Component Structure

### 8.1 Page Hierarchy

```
frontend/public/
├── index.html                 # Login / Register
├── css/
│   ├── admin-style.css        # Admin design tokens + layout
│   └── member-style.css       # Member portal styling
├── admin/                     # Admin/Librarian portal (14 pages)
│   ├── dashboard.html
│   ├── books.html · categories.html · authors.html · publishers.html
│   ├── members.html · issue-book.html · return-book.html
│   ├── reservations.html · fines.html · history.html
│   ├── reports.html · settings.html · user-management.html
└── member/                    # Member portal (6 pages)
    ├── dashboard.html · books.html · profile.html
    ├── my-borrows.html · my-reservations.html · my-fines.html
```

### 8.2 JavaScript File Roles

| File | Role |
|------|------|
| `js/config.js` | `API_BASE_URL`, all endpoint constants |
| `js/auth.js` | Token storage, `apiRequest()`, `requireAuth()`, `logout()` |
| `js/admin/layout.js` | Sidebar, top bar, toasts, `initAdminPage()` |
| `js/admin/*.js` | Page-specific: load data, render tables, modals, events |
| `js/member/layout.js` | Member navbar, user chip, toasts |
| `js/member/*.js` | Member page controllers |

### 8.3 Initialization Pattern (Critical)

Admin pages **must** render layout before page scripts:

```html
<script src="../js/admin/layout.js"></script>
<script>renderAdminSidebar('page-id'); renderTopBar('Title', 'fa-icon');</script>
<script src="../js/admin/page.js"></script>
```

Page scripts use:
```javascript
initAdminPage(function init() {
  // DOM ready + event listeners + data load
});
```

### 8.4 Modal Structures

| Page | Modals |
|------|--------|
| Members | Add, Edit, View (with borrow/fine tabs) |
| Books | Add/Edit (with cover upload) |
| Fines | Add/Edit, Pay/Collect confirmation |
| Reservations | Create reservation (member + book selects) |
| Return | Fine applied notification |
| Member Fines | Payment gateway (simulated) |

### 8.5 Form Validation Flow

```mermaid
flowchart TD
    Submit[Form submit] --> Prevent[preventDefault]
    Prevent --> ClientCheck{Client checks<br/>required fields?}
    ClientCheck -->|Fail| ShowErr["🔴 Toast / alert"]
    ClientCheck -->|Pass| API["apiRequest POST/PUT"]
    API --> ServerValid{express-validator}
    ServerValid -->|Fail| ValErr["🔴 400 + errors array"]
    ServerValid -->|Pass| Mongoose{Mongoose schema}
    Mongoose -->|Fail| SchemaErr["🔴 400/500"]
    Mongoose -->|Pass| Success["🟢 success response"]
    Success --> Reload[Reload list / close modal]
```

### 8.6 Event Handling Flow

1. `initAdminPage()` waits for DOM ready
2. Bootstrap modal instances created once
3. Click handlers attached to buttons (not inline where possible)
4. Table action buttons use `onclick` with record IDs (dynamic rows)
5. Search inputs use `input` event → debounced client filter or API reload
6. Form `submit` → `handleSubmit()` → API → toast → refresh

---

## 9. Backend Component Structure

### 9.1 Directory Layout

```
backend/
├── server.js              # Entry: DB connect, scheduler, listen
├── src/
│   ├── app.js             # Express app, middleware, route mounting
│   ├── config/
│   │   ├── db.js          # MongoDB connection
│   │   └── roles.js       # RBAC permissions matrix
│   ├── routes/            # HTTP route definitions (16 files)
│   ├── controllers/       # Request handlers / business logic
│   ├── models/            # Mongoose schemas (10 models)
│   ├── middleware/
│   │   ├── auth.js        # JWT protect
│   │   ├── roleCheck.js   # allowRoles, hasPermission
│   │   ├── validation.js  # express-validator rules
│   │   └── upload.js      # Multer file handling
│   └── utils/
│       ├── fineCalculator.js
│       ├── librarySettings.js
│       ├── reservationService.js
│       ├── reservationScheduler.js
│       ├── notificationHelper.js
│       ├── emailService.js
│       └── superAdminCreate.js
└── uploads/               # Static file storage
```

### 9.2 Request Pipeline

```mermaid
flowchart LR
    Request --> CORS --> Helmet --> Morgan --> BodyParser
    BodyParser --> Route["Route Matcher"]
    Route --> Protect{protect?}
    Protect -->|Yes| JWT["Verify JWT → req.user"]
    Protect -->|No| RoleCheck
    JWT --> RoleCheck{Role / Permission?}
    RoleCheck --> Validation["express-validator"]
    Validation --> Controller["Controller"]
    Controller --> Model["Mongoose Model"]
    Model --> Response["JSON Response"]
```

### 9.3 Service Layer (Utils)

There is no separate `services/` folder. Business logic lives in:

| Utility | Responsibility |
|---------|---------------|
| `fineCalculator.js` | Overdue days & fine amount (BDT) |
| `librarySettings.js` | Load settings, sync overdue status, due date calc |
| `reservationService.js` | Queue positions, expire, fulfill, notify next |
| `reservationScheduler.js` | Hourly expiry job |
| `notificationHelper.js` | Create in-app notifications |
| `emailService.js` | Welcome & password emails |
| `memberEligibility.js` | Borrow eligibility checks |

### 9.4 Middleware Functions

| Middleware | File | Purpose |
|------------|------|---------|
| `protect` | auth.js | JWT verification, active user check |
| `allowRoles([...])` | roleCheck.js | Exact role match |
| `authorize(...)` | roleCheck.js | Alias for allowRoles |
| `hasPermission(resource, action)` | roleCheck.js | Permission matrix lookup |
| `validate` | validation.js | express-validator result handler |
| `uploadBookCover` / `uploadProfilePic` | upload.js | Multer configs |

---

## 10. Sequence Diagrams

### 10.1 User Login Sequence

```mermaid
sequenceDiagram
    actor User
    participant UI as index.html
    participant Auth as auth.js
    participant API as POST /auth/login
    participant DB as MongoDB

    User->>UI: Enter email + password
    UI->>Auth: apiRequest(/auth/login)
    Auth->>API: POST { email, password }
    API->>DB: find user by email
    DB-->>API: user document
    API->>API: bcrypt.compare password
    alt Invalid credentials
        API-->>Auth: 401 { success: false }
        Auth-->>UI: Show error
    else Valid + active
        API->>API: jwt.sign({ id })
        API-->>Auth: 200 { token, user }
        Auth->>Auth: setToken, setUser
        Auth->>UI: redirectByRole()
    end
```

### 10.2 Book Creation Sequence

```mermaid
sequenceDiagram
    actor Librarian
    participant UI as books.html
    participant API as POST /books
    participant Val as validation.js
    participant DB as MongoDB

    Librarian->>UI: Fill form + optional cover
    UI->>API: POST multipart/form-data
    API->>Val: bookCreateRules
    Val-->>API: validated
    API->>DB: validate category, author, publisher refs
    API->>DB: Book.create({ available: quantity })
    DB-->>API: new book
    API-->>UI: 201 { success, data }
    UI->>UI: Reload book list
```

### 10.3 Book Borrowing Sequence

```mermaid
sequenceDiagram
    actor Staff
    participant UI as issue-book.html
    participant API as POST /borrows/issue
    participant BC as borrowController
    participant DB as MongoDB

    Staff->>UI: Select member + book + due date
    UI->>API: POST { memberId, bookId, dueDate }
    API->>BC: issueBook()
    BC->>DB: Check member eligibility
    BC->>DB: Check book.available >= 1
    BC->>DB: Create Borrow (issued)
    BC->>DB: book.available -= 1
    BC->>DB: Send notification
    BC-->>UI: 201 { borrow record }
    UI->>UI: Refresh dropdowns + recent issues
```

### 10.4 Fine Payment Sequence

```mermaid
sequenceDiagram
    actor Member
    participant UI as my-fines.html
    participant Gateway as Simulated LibPay
    participant API as PUT /fines/:id/pay
    participant DB as MongoDB

    Member->>UI: Click Pay Now
    UI->>UI: Show payment modal
    Member->>Gateway: Enter card details
    Gateway-->>UI: Payment approved (simulated)
    UI->>API: PUT { paymentMethod, paymentReference }
    API->>DB: fine.paidStatus = true
    API->>DB: Update member.totalFines
    API-->>UI: 200 { success }
    UI->>UI: Reload fines table
```

### 10.5 Member Management Sequence

```mermaid
sequenceDiagram
    actor Admin
    participant UI as members.html
    participant API as /api/members
    participant DB as MongoDB

    Admin->>UI: Click Add Member
    UI->>UI: showAddModal()
    Admin->>UI: Submit form
    UI->>API: POST { name, email, phone }
    API->>DB: User.create (role: member)
    API->>API: sendWelcomeEmail (optional)
    API-->>UI: 201 success
    UI->>API: GET /members?page=1
    API-->>UI: Updated member list
```

---

## 11. Deployment Flow

### 11.1 Development Environment Setup

```mermaid
flowchart TD
    A[Clone repository] --> B[Install MongoDB locally or use Atlas]
    B --> C["cd backend && npm install"]
    C --> D[Create backend/.env]
    D --> E["npm start (port 5000)"]
    E --> F["Serve frontend/public<br/>e.g. npx serve -p 5500"]
    F --> G[Open http://localhost:5500/index.html]
```

**Prerequisites:**
- Node.js 18+
- MongoDB 6+
- npm

**Backend start:**
```bash
cd backend
npm install
npm start        # production
npm run dev      # nodemon (development)
```

**Frontend serve:**
```bash
cd frontend/public
npx serve -p 5500
# OR open with VS Code Live Server
```

### 11.2 Environment Variables

Create `backend/.env` (never commit to version control):

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | Server port (default: 5000) |
| `MONGODB_URI` | **Yes** | MongoDB connection string |
| `JWT_SECRET` | **Yes** | Secret for signing JWTs |
| `JWT_EXPIRE` | No | Token expiry (default: 7d) |
| `NODE_ENV` | No | development / production |
| `EMAIL_USER` | No | SMTP email for notifications |
| `EMAIL_PASS` | No | SMTP password |
| `FRONTEND_URL` | No | Used in email links |

> Super admin is auto-seeded on first startup via `superAdminCreate.js`.

### 11.3 Production Deployment Steps

```mermaid
flowchart TD
    P1[Set NODE_ENV=production] --> P2[Use strong JWT_SECRET]
    P2 --> P3[MongoDB Atlas or managed DB]
    P3 --> P4[Deploy backend<br/>PM2 / Docker / Railway]
    P4 --> P5[Serve frontend static files<br/>Nginx / CDN]
    P5 --> P6[Update API_BASE_URL in config.js]
    P6 --> P7[Configure CORS origins in app.js]
    P7 --> P8[Enable HTTPS]
    P8 --> P9[Set up MongoDB backups]
```

### 11.4 Database Migration

MongoDB is schemaless at the database level. Schema changes are enforced by Mongoose:

- **New fields:** Deploy updated models; existing documents receive defaults on next save
- **Index changes:** Run `Model.syncIndexes()` or create indexes manually in MongoDB shell
- **No formal migration tool** is included; for production, use manual scripts or `migrate-mongo` if needed
- **Seed data:** Super admin auto-created; catalog data added via admin UI or seed scripts

### 11.5 Cache Handling

The system currently has **no application-level cache** (no Redis/in-memory cache).

| Layer | Behavior |
|-------|----------|
| API responses | Always fresh from MongoDB |
| Frontend | No service worker; browser may cache static assets |
| Settings | Loaded from DB per request via `getLibrarySettings()` |
| JWT | Stored client-side only |

**Future recommendation:** Cache library settings and catalog lists with TTL (5–15 min).

### 11.6 Timeout & Retry

| Component | Current Behavior |
|-----------|---------------|
| Frontend `fetch` | No timeout; no automatic retry |
| MongoDB | Driver default connection timeout |
| Reservation scheduler | Retries on next hourly interval after failure |
| Email sending | Failure logged; operation continues |

**Future recommendation:** Add fetch timeout (30s) and retry with exponential backoff for idempotent GETs.

---

## 12. Error Handling Flow

### 12.1 Frontend Error Handling

```mermaid
flowchart TD
    API["apiRequest()"] --> Fetch[fetch URL]
    Fetch --> NetErr{Network error?}
    NetErr -->|Yes| ThrowNet["🔴 throw Error<br/>(browser message)"]
    NetErr -->|No| Parse[response.json]
    Parse --> OK{response.ok?}
    OK -->|Yes| Return["🟢 return data"]
    OK -->|No| Status{status code?}
    Status -->|401| Logout["logout() → /index.html"]
    Status -->|4xx/5xx| ThrowMsg["🔴 throw Error(data.message)"]
    ThrowMsg --> Catch["Page catch → toast/alert"]
```

### 12.2 Backend Error Handling

```mermaid
flowchart TD
    Req[Incoming Request] --> Route[Route Handler]
    Route --> Try{try/catch in controller}
    Try -->|Validation fail| E400["400 Validation failed"]
    Try -->|Not found| E404["404 Not found"]
    Try -->|Business rule| E400B["400 Business message"]
    Try -->|Auth fail| E401["401 Not authorized"]
    Try -->|Permission| E403["403 Access denied"]
    Try -->|Unhandled| E500["500 Internal Server Error"]
    E500 --> GlobalHandler["app.js error middleware"]
    GlobalHandler --> JSON["{ success: false, message }"]
```

### 12.3 Error Categories

| Category | Source | User Experience |
|----------|--------|-----------------|
| **Validation** | express-validator | Field-level messages in 400 response |
| **Business rules** | Controller logic | Descriptive message (e.g., borrow limit) |
| **Network** | fetch failure | Browser error; check server running |
| **Database** | Mongoose | 500 with message; check logs |
| **Auth** | JWT expired/invalid | Auto logout + redirect to login |

---

## 13. Security Flow

### 13.1 Authentication Middleware Chain

```mermaid
flowchart TD
    Req[Request with Authorization header] --> Extract["Extract Bearer token"]
    Extract --> Missing{Token present?}
    Missing -->|No| R401["🔴 401"]
    Missing -->|Yes| Verify["jwt.verify(JWT_SECRET)"]
    Verify --> Expired{Valid?}
    Expired -->|No| R401B["🔴 401 Token expired/invalid"]
    Expired -->|Yes| LoadUser["User.findById"]
    LoadUser --> Active{status active?}
    Active -->|No| R401C["🔴 401 Account disabled"]
    Active -->|Yes| Attach["req.user = user"]
    Attach --> RoleCheck["Role / Permission middleware"]
    RoleCheck --> Handler["Controller"]
```

### 13.2 Input Validation

- **express-validator** on route level (email format, MongoId, pagination bounds)
- **Mongoose schema** validators (min/max, enums, regex for ISBN)
- **Controller-level** business validation (eligibility, availability)

### 13.3 XSS Protection

| Measure | Implementation |
|---------|---------------|
| Helmet | Security headers via `helmet()` in app.js |
| Output encoding | Frontend uses `textContent` for dynamic data where possible |
| innerHTML | Used for table rendering — ensure API data is trusted |
| CSP | Can be tightened in Helmet config for production |

### 13.4 CSRF Protection

The API uses **Bearer JWT in Authorization header** (not cookie-based auth). CSRF risk is **low** because browsers don't automatically attach Authorization headers on cross-origin requests.

For cookie-based auth in future, implement CSRF tokens.

### 13.5 Injection Prevention (MongoDB)

| Threat | Mitigation |
|--------|-----------|
| NoSQL injection | Mongoose typed queries; ObjectId validation on params |
| Query operator injection | express-validator sanitizes inputs |
| Password storage | bcrypt (12 rounds) via User pre-save hook |
| File uploads | Multer type/size restrictions in upload middleware |

### 13.6 CORS

Configured in `app.js` with allowlist:
- `localhost:3000`, `5500`, `5000` (dev)
- Production: add your frontend domain to `allowedOrigins`

---

## 14. Session & Token Management

```mermaid
stateDiagram-v2
    [*] --> LoggedOut
    LoggedOut --> LoggedIn : login success
    LoggedIn --> LoggedIn : apiRequest (valid token)
    LoggedIn --> LoggedOut : logout()
    LoggedIn --> LoggedOut : 401 response
    LoggedIn --> LoggedOut : token expired
    LoggedOut --> [*]
```

| Storage Key | Content | Location |
|-------------|---------|----------|
| `lms_token` | JWT string | localStorage |
| `lms_user` | `{ id, name, email, role, status }` | localStorage |

> **Security note:** localStorage is accessible to JavaScript. Mitigate with HTTPS, short token expiry, and XSS prevention.

---

## 15. Troubleshooting Guide

### 15.1 Common Issues

| Issue | Likely Cause | Fix |
|-------|-------------|-----|
| Buttons/modals not working on admin pages | Page JS runs before `renderTopBar()` | Ensure layout scripts run first (see §8.3) |
| `401` on all API calls | Missing/expired token | Re-login; check `lms_token` in DevTools |
| CORS error in browser | Frontend origin not allowed | Add origin to `corsOptions` in app.js |
| `Cannot connect to MongoDB` | Wrong `MONGODB_URI` | Verify .env and MongoDB is running |
| Book issue rejected | Member has fines/overdue/limit | Check member eligibility messages |
| Reservation fails | Book is available | Reservations only for unavailable books |
| API returns HTML instead of JSON | Wrong URL or server not running | Verify `API_BASE_URL` in config.js |
| Upload fails | File too large / wrong type | Check multer limits in upload.js |
| Fines not calculating | Settings not loaded | Verify settings document exists in DB |

### 15.2 Debugging Steps

1. **Browser DevTools → Network tab:** Inspect request URL, headers, response body
2. **Browser DevTools → Application → Local Storage:** Verify `lms_token` exists
3. **Backend console:** Morgan logs every request (`📌 METHOD /url`)
4. **Test API directly:** Use cURL or Postman with Bearer token
5. **Check role:** Ensure logged-in user role matches page requirements
6. **MongoDB Compass:** Inspect documents in relevant collection

### 15.3 Logging Points

| Location | What's Logged |
|----------|--------------|
| `app.js` middleware | Method, URL, Origin |
| `morgan('dev')` | HTTP request details |
| Controllers | Error messages via `console.error` |
| `reservationScheduler.js` | Expired reservation count |
| `db.js` | Connection events |
| `auth.js` (frontend) | API request traces (remove in production) |

### 15.4 Performance Bottlenecks

| Area | Risk | Mitigation |
|------|------|-----------|
| `GET /borrows?limit=1000` | Large payload on return page | Server-side status filter |
| Unindexed queries | Slow searches | Ensure indexes exist (see §7.2) |
| N+1 populate | Multiple DB round trips | Use `.populate()` efficiently |
| No pagination on frontend filter | Client-side filter of large arrays | Paginate API responses |
| Hourly scheduler | Full collection scan | Indexed `expiryDate+status` |

---

## 16. Screenshot Placeholders

Add screenshots to `docs/screenshots/` and reference them here:

| Filename | Description |
|----------|-------------|
| `docs/screenshots/01-login.png` | Login / Register page |
| `docs/screenshots/02-admin-dashboard.png` | Admin dashboard with stats |
| `docs/screenshots/03-books-crud.png` | Books management table + modal |
| `docs/screenshots/04-issue-book.png` | Issue book form with member info panel |
| `docs/screenshots/05-return-book.png` | Return book with overdue fine estimate |
| `docs/screenshots/06-member-dashboard.png` | Member portal dashboard |
| `docs/screenshots/07-member-borrows.png` | Member borrow history |
| `docs/screenshots/08-fines-payment.png` | Member fine payment modal |
| `docs/screenshots/09-reservations-admin.png` | Admin reservations queue |
| `docs/screenshots/10-reports.png` | Reports page |

---

## Appendix A — End-User Quick Guide (Members)

1. **Register** at the login page or receive credentials from the library
2. **Browse books** in the member portal — search by title or ISBN
3. **Borrow books** at the library desk (staff issues via admin panel)
4. **Reserve** unavailable books — you join a queue; notified when ready
5. **Return** books at the desk, or submit a **return request** online
6. **Pay fines** online via the My Fines page if overdue charges apply
7. **Update profile** and change password in the Profile section

---

## Appendix B — Stakeholder Summary

Manuscript Library digitizes core library operations:

- **Catalog management** — books, authors, categories, publishers
- **Circulation** — issue, return, renew with automatic availability tracking
- **Reservations** — fair queue-based booking for popular titles
- **Fines** — automated overdue calculation and payment collection
- **Reporting** — inventory, member activity, and borrow analytics
- **Multi-role access** — admins, librarians, and members each see appropriate tools

The architecture is intentionally simple (static frontend + REST API) for easy deployment, maintenance, and onboarding of new developers.

---

*Documentation version: 1.0 · Generated for Manuscript Library LMS · Last updated: June 2026*
