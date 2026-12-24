
# Grantora
### Digital Subsidy & Grant Administration Platform

<p align="center">
  A centralized platform for simplifying government grant discovery, eligibility assessment, application management, verification and approval workflows.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Java-17-orange?style=for-the-badge&logo=openjdk" alt="Java 17"/>
  <img src="https://img.shields.io/badge/Spring%20Boot-4.1.2-brightgreen?style=for-the-badge&logo=springboot" alt="Spring Boot"/>
  <img src="https://img.shields.io/badge/React-18.3.1-blue?style=for-the-badge&logo=react" alt="React"/>
  <img src="https://img.shields.io/badge/Vite-6-purple?style=for-the-badge&logo=vite" alt="Vite"/>
  <img src="https://img.shields.io/badge/MySQL-8-blue?style=for-the-badge&logo=mysql" alt="MySQL"/>
</p>

---

## Overview

Grantora is a web-based Digital Subsidy and Grant Administration Platform designed to simplify the management of government grant schemes and beneficiary applications.

Traditional grant administration can involve fragmented scheme information, complicated eligibility requirements, document verification, multiple approval stages and limited application visibility.

Grantora brings these processes together through a centralized platform that connects beneficiaries, administrators and government officers.

The platform supports scheme configuration, eligibility assessment, application submission, document management, jurisdiction-based verification, workflow tracking and an approved-application disbursement queue.

**Our objective:** Make grant administration more accessible, transparent, organized and efficient.

> Grantora currently supports the identification and management of approved applications for downstream disbursement processing. Actual bank transfers and payment execution are not integrated.

---

## Table of Contents

- [Project Overview](#overview)
- [Key Features](#key-features)
- [Application Screens](#application-screens)
- [User Roles](#user-roles)
- [Application Workflow](#application-workflow)
- [Eligibility Assessment Engine](#eligibility-assessment-engine)
- [Verification and Approval](#verification-and-approval)
- [Workflow Automation](#workflow-automation)
- [Grant Disbursement](#grant-disbursement)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Database Design](#database-design)
- [API Overview](#api-overview)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Running the Application](#running-the-application)
- [Testing](#testing)
- [Security](#security)
- [Development Status](#development-status)
- [Future Enhancements](#future-enhancements)
- [Contributing](#contributing)
- [License](#license)

---

## Key Features

### 1. Scheme Management
- Create and manage government grant schemes.
- Configure scheme-specific eligibility criteria.
- Define age, income and beneficiary category requirements.
- Configure custom eligibility questions and scoring.
- Manage scheme information and availability.

### 2. Smart Eligibility Assessment
- Evaluate mandatory eligibility conditions.
- Support scheme-specific custom questions.
- Calculate eligibility scores out of 100.
- Identify incomplete applications.
- Prevent submission when eligibility requirements are not satisfied.

### 3. Beneficiary Management
- User registration and authentication.
- Beneficiary profile management.
- Scheme discovery.
- Application creation and submission.
- Supporting document uploads.
- Application status tracking.

### 4. Multi-Level Verification
- Field-level verification.
- District-level review.
- Conditional State-level approval.
- Officer assignment based on jurisdiction.
- Decision remarks and verification history.

### 5. Workflow Management
- Configurable verification deadlines.
- Overdue application detection.
- Escalation record creation.
- Admin notifications.
- Application status history.

### 6. Disbursement Management
- Admin access to approved applications.
- Paginated disbursement eligibility queue.
- Support for downstream disbursement planning workflows.

### 7. Role-Based Dashboards
Separate application experiences for:
- Administrators
- Beneficiaries
- Field Officers
- District Officers
- State Officers

### 8. Modern Frontend
- Responsive React interface.
- Blue-and-white visual design.
- Interactive cards and dashboard components.
- Role-based navigation.
- Application status indicators.
- Form validation and user feedback.

---

## Application Screens

The application provides a public landing page and authenticated dashboards.

### Public Landing Page

The landing page introduces Grantora and guides visitors toward discovering schemes and accessing platform services.

Key sections:
- Hero section
- Platform features
- How Grantora Works
- About Grantora
- Why Choose Grantora
- Frequently Asked Questions
- Call to Action
- Footer

### Admin Dashboard
Centralized administration of users, schemes, applications, workflow configuration and approved application queues.

### Beneficiary Dashboard
A single place to manage profiles, explore schemes, check eligibility, submit applications and track progress.

### Officer Dashboard
Dedicated verification interfaces for Field, District and State officers.

> Add actual application screenshots to `docs/screenshots/` and embed them here when available. Do not use mockups as evidence of implemented functionality.

---

## User Roles

Grantora uses three application roles:

| Role | Responsibilities |
|---|---|
| ADMIN | Manage users, schemes, routing rules, assignments and approved application queues. |
| BENEFICIARY | Manage profiles, discover schemes, assess eligibility, submit applications and track progress. |
| OFFICER | Review and verify assigned applications according to officer level. |

The `OFFICER` role has three officer levels:

| Officer Level | Responsibilities |
|---|---|
| FIELD | Verify beneficiary identity, address, documents and application details. |
| DISTRICT | Review Field verification and make District-stage decisions. |
| STATE | Complete final review when State approval is required. |

Officer level and application role are separate concepts in the current implementation.

---

## Application Workflow

Grantora follows a structured application lifecycle.

```mermaid
flowchart TD
    A[Beneficiary Registration] --> B[Complete Profile]
    B --> C[Discover Grant Scheme]
    C --> D[Check Eligibility]
    D --> E{Eligibility Result}

    E -->|Incomplete| F[Provide Missing Information]
    F --> D

    E -->|Ineligible| G[Cannot Submit]
    E -->|Eligible| H[Submit Application]

    H --> I[Field Verification]
    I --> J{Field Decision}

    J -->|Correction| K[Beneficiary Corrects Application]
    K --> I
    J -->|Reject| L[Rejected]
    J -->|Verify| M[District Review]

    M --> N{District Decision}
    N -->|Correction| O[Correction and Resubmission]
    O --> M
    N -->|Reject| L
    N -->|Approve, State Required| P[State Review]
    N -->|Approve, No State Required| Q[Approved]

    P --> R{State Decision}
    R -->|Reject| L
    R -->|Approve| Q

    Q --> S[Admin Disbursement Queue]
    S --> T[Downstream Payment Processing]
```

The workflow requires Field and District review. State review is conditional on the configured routing rule.

An eligibility result does not guarantee grant approval or payment.

---

## Eligibility Assessment Engine

Grantora evaluates applications using mandatory conditions and scheme-specific questions.

### Mandatory Conditions

1. Beneficiary age must satisfy the scheme's minimum and maximum age.
2. Annual income must not exceed the scheme's maximum income.
3. Beneficiary category must match the scheme's eligible categories.

### Custom Questions

Each scheme supports exactly five configured custom eligibility questions.

Answer options contain:
- Option text
- Configured points
- Eligibility condition flag

### Scoring Formula

```text
Eligibility Score =
(Points Earned / Maximum Available Points) × 100
```

The result is rounded to two decimal places.

### Eligibility Outcomes

| Outcome | Description |
|---|---|
| ELIGIBLE | Mandatory conditions and configured score threshold are satisfied. |
| INELIGIBLE | Mandatory criteria fail or the score is below the required threshold. |
| NEEDS_MORE_INFORMATION | Required profile information, answers or scheme configuration is incomplete. |

Only eligible applications can be submitted.

Supporting document verification is performed during the Field Officer review stage and is not part of the automatic eligibility score.

---

## Verification and Approval

### Field Verification

The Field Officer reviews:
- Beneficiary identity
- Address information
- Supporting documents
- Application details

A verified decision requires all four checklist confirmations and at least one uploaded supporting document.

### District Verification

The District Officer reviews the Field-stage result and may:
- Approve
- Reject with remarks
- Return for correction

### State Verification

When required by the routing configuration, the application moves to the State stage for final review.

### Application History

The system maintains:
- Verification history
- Assignment history
- Application status history
- Decision remarks

Correction requests and rejections require remarks. Corrected applications return to the same workflow stage.

---

## Workflow Automation

Grantora includes partial workflow deadline and escalation automation.

Implemented capabilities:
- Configurable Field, District and State deadlines.
- Task assignment and due-date tracking.
- Scheduled overdue application scanning.
- Escalation record creation.
- Deduplicated Admin in-app notifications.
- Escalation resolution support.

The default scheduler scan delay is 60 seconds and can be configured through:

```properties
grantora.workflow.scan-ms=60000
```

### Current Limitations

- Escalations do not automatically advance workflow stages.
- Overdue tasks are not automatically reassigned.
- Applications without assigned officers are not included in overdue detection.
- Automatic notification event coverage is currently partial.
- The stored scan interval does not dynamically change the scheduler cadence.

---

## Grant Disbursement

Grantora provides an Admin endpoint:

```http
GET /api/applications/disbursement/eligible
```

It returns a paginated list of approved applications.

The endpoint supports downstream disbursement processing.

**Current scope:**
- Approved application identification.
- Paginated eligibility queue.
- Admin access.

**Not currently implemented:**
- Bank integration.
- Actual fund transfers.
- Payment execution.
- Bank transaction references.
- Beneficiary payment status tracking.

---

## System Architecture

Grantora follows a layered client-server architecture.

```mermaid
flowchart TB
    subgraph Frontend
        A[React Application]
        B[Role-Based Dashboards]
        C[Axios API Client]
        A --> B
        B --> C
    end

    subgraph Backend
        D[Spring Boot REST API]
        E[Spring Security and JWT]
        F[Controllers]
        G[Service Layer]
        H[Spring Data JPA]
        D --> E
        E --> F
        F --> G
        G --> H
    end

    subgraph Database
        I[(MySQL Database)]
    end

    C -->|HTTP / JSON| D
    H --> I
```

### Architecture Layers

| Layer | Responsibility |
|---|---|
| Presentation | React pages, dashboards and reusable components. |
| API | REST endpoints and request handling. |
| Security | JWT authentication and role-based authorization. |
| Service | Eligibility, application and workflow business logic. |
| Persistence | Spring Data JPA and Hibernate. |
| Database | MySQL relational storage. |

---

## Technology Stack

| Category | Technology |
|---|---|
| Programming Language | Java 17 |
| Backend Framework | Spring Boot 4.1.2 |
| API Development | Spring MVC |
| Authentication | Spring Security, JWT |
| JWT Library | JJWT 0.12.6 |
| ORM | Hibernate |
| Data Access | Spring Data JPA |
| Database | MySQL |
| Frontend Library | React 18.3.1 |
| Build Tool | Vite 6 |
| Routing | React Router 6.28.1 |
| HTTP Client | Axios |
| Icons | Lucide React |
| Styling | CSS |
| Backend Build | Maven |
| Version Control | Git and GitHub |

---

## Project Structure

```text
Grantora/
│
├── backend/
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/grantora/
│       │   │   ├── controller/
│       │   │   ├── dto/
│       │   │   ├── entity/
│       │   │   ├── repository/
│       │   │   ├── security/
│       │   │   └── service/
│       │   │
│       │   └── resources/
│       │       └── application.properties
│       │
│       └── test/
│           └── java/com/grantora/
│
├── frontend/
│   ├── package.json
│   ├── public/
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── services/
│       └── styles/
│
├── README.md
└── .gitignore
```

---

## Database Design

Grantora uses MySQL with JPA entities and Hibernate ORM.

### Core Entities

| Entity | Purpose |
|---|---|
| User | User authentication, roles and account information. |
| Beneficiary | Beneficiary profile information. |
| Scheme | Grant scheme configuration and eligibility rules. |
| SchemeEligibilityQuestion | Scheme-specific questions and answer options. |
| GrantApplication | Application details, answers, evaluation and workflow status. |
| ApplicationDocument | Supporting documents uploaded for applications. |
| ApplicationVerification | Verification actions and decision history. |
| GrantApplicationStatusHistory | Application status changes. |
| VerificationRoutingRule | Application routing configuration. |
| WorkflowDeadlineConfig | Stage deadline settings. |
| WorkflowEscalation | Overdue escalation records. |
| InAppNotification | User-specific notification records. |

Hibernate schema configuration:

```properties
spring.jpa.hibernate.ddl-auto=update
```

Back up an existing database before applying schema changes.

---

## API Overview

All backend endpoints use the `/api` base path.

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a user. |
| POST | `/api/auth/login` | Authenticate and obtain JWT. |

### Beneficiaries

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/beneficiaries` | List beneficiaries (Admin). |
| GET | `/api/beneficiaries/me` | View current profile. |
| POST | `/api/beneficiaries` | Create beneficiary profile. |
| PUT | `/api/beneficiaries/me` | Update current profile. |

### Schemes

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/schemes` | List schemes. |
| GET | `/api/schemes/{id}` | View scheme. |
| POST | `/api/schemes` | Create scheme (Admin). |
| PUT | `/api/schemes/{id}` | Update scheme (Admin). |
| DELETE | `/api/schemes/{id}` | Delete scheme (Admin). |

### Applications

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/applications` | List applications. |
| GET | `/api/applications/admin` | Admin application list. |
| GET | `/api/applications/me` | Beneficiary applications. |
| POST | `/api/applications` | Create application draft. |
| GET | `/api/applications/{id}` | View application. |
| PUT | `/api/applications/{id}` | Update application. |
| POST | `/api/applications/{id}/submit` | Submit application. |
| POST | `/api/applications/{id}/withdraw` | Withdraw application. |
| POST | `/api/applications/{id}/decision` | Record verification decision. |
| POST | `/api/applications/{id}/assignment` | Assign application (Admin). |
| POST | `/api/applications/{id}/documents` | Upload supporting document. |
| GET | `/api/applications/disbursement/eligible` | Approved application queue (Admin). |

### Workflow and Notifications

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/verification/routing-rules` | List routing rules. |
| POST | `/api/verification/routing-rules` | Create routing rule. |
| GET | `/api/workflow/deadlines` | Read deadline configuration. |
| PUT | `/api/workflow/deadlines` | Update deadlines (Admin). |
| GET | `/api/workflow/escalations` | List permitted escalation records. |
| POST | `/api/workflow/escalations/{id}/resolve` | Resolve escalation (Admin). |
| GET | `/api/workflow/notifications` | Retrieve notifications. |
| POST | `/api/workflow/notifications/{id}/read` | Mark notification as read. |

For complete authorization rules, request and response formats, refer to the backend controller implementations.

---

## Getting Started

### Prerequisites

Install the following:

- Git
- Java Development Kit 17
- MySQL 8.0
- Node.js LTS
- npm

### 1. Clone the Repository

```bash
git clone https://github.com/ApoorvaPoojary8/Grantora.git
cd Grantora
```

### 2. Configure MySQL

Start your MySQL server and create the database:

```sql
CREATE DATABASE grantora_db;
```

### 3. Configure Backend Environment

Set your local database credentials and JWT secret.

Do not commit credentials or signing secrets to GitHub.

See [Environment Configuration](#environment-configuration).

### 4. Start the Backend

```bash
cd backend
./mvnw spring-boot:run
```

On Windows:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

If the Maven wrapper is not present, install Maven and use:

```bash
mvn spring-boot:run
```

Backend:

```text
http://localhost:8080
```

### 5. Start the Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend:

```text
http://localhost:5173
```

---

## Environment Configuration

The backend uses Spring Boot configuration and environment variables.

Example for Windows PowerShell:

```powershell
$env:SPRING_DATASOURCE_URL="jdbc:mysql://127.0.0.1:3306/grantora_db"
$env:SPRING_DATASOURCE_USERNAME="your_mysql_user"
$env:SPRING_DATASOURCE_PASSWORD="your_local_password"
$env:JWT_SECRET="your_base64_encoded_secret"
```

Generate a secure Base64 secret using OpenSSL:

```bash
openssl rand -base64 64
```

Use the generated value for `JWT_SECRET`.

Keep the secret consistent across backend restarts. Do not publish it or commit it to the repository.

---

## Testing

### Backend Tests

From the backend directory:

```bash
./mvnw test
```

Windows:

```powershell
.\mvnw.cmd test
```

Existing tests cover:
- Eligibility scoring.
- Beneficiary service behavior.
- Application submission eligibility.
- Verification workflow.
- Application controller behavior.

### Frontend Build

From the frontend directory:

```bash
npm run build
```

The project currently uses the production build as its frontend build check. A frontend automated test script is not configured.

---

## Security

Grantora uses:

- JWT-based authentication.
- Spring Security.
- Role-based endpoint access.
- Application ownership and authorization checks.
- Officer-level and jurisdiction-aware assignment.
- Protected document access.

Never commit:
- Database passwords.
- JWT signing keys.
- Private credentials.
- Production environment files.
- Sensitive beneficiary documents.

For production deployment, configure HTTPS, secure secret management, database backups and production-grade monitoring.

---

## Development Status

| Module | Current Status |
|---|---|
| User Authentication | Implemented |
| Role-Based Authorization | Implemented |
| Beneficiary Management | Implemented |
| Scheme Management | Implemented |
| Eligibility Assessment | Implemented |
| Application Submission | Implemented |
| Document Upload and Access | Implemented |
| Field Verification | Implemented |
| District Verification | Implemented |
| Conditional State Verification | Implemented |
| Workflow Deadline Configuration | Implemented |
| Overdue Escalations | Partially Implemented |
| In-App Notifications | Partially Implemented |
| Approved Application Queue | Implemented |
| Actual Bank Payment Integration | Not Implemented |

---

## Future Enhancements

Potential improvements include:

- Complete automated notification coverage.
- Advanced workflow and escalation management.
- Dedicated unassigned-application recovery queue.
- Full disbursement record management.
- Secure payment provider integration.
- Beneficiary payment tracking.
- Advanced administrative analytics and reporting.
- Multilingual user experience.
- Accessibility improvements.
- Expanded automated testing.
- Production deployment and monitoring.

These are roadmap items and should not be interpreted as completed functionality.

---

## Contributing

Contributions, suggestions and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.

```bash
git checkout -b feature/your-feature-name
```

3. Implement and test your changes.
4. Commit your work.

```bash
git commit -m "feat: describe your changes"
```

5. Push your branch.

```bash
git push origin feature/your-feature-name
```

6. Open a Pull Request with a clear description of the changes.

---

## License

Grantora is an educational and academic project.

No separate standard open-source license is currently included in the repository. Contact the project owner for usage and redistribution permissions.

---

<p align="center">
  <strong>Grantora</strong><br/>
  Making Grant Administration More Accessible and Transparent.
</p>
