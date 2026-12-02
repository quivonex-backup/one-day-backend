# OneDayWork — React + TypeScript + Tailwind CSS Starter

A frontend starter for **Public Website**, **Worker Panel**, and **Contractor Panel**. **No Admin Panel** is included.

## Prerequisites
- Node.js 20.19+ or 22.12+ (Node 22 LTS recommended)
- npm

## Run on Windows (PowerShell)
```powershell
cd one-day-work
npm install
Copy-Item .env.example .env
npm run dev
```
Open the URL printed by Vite (normally http://localhost:5173).

## Production build
```powershell
npm run build
npm run preview
```

## What's included
- Vite React + TypeScript setup
- Tailwind CSS v4 via Vite plugin
- Working routes and public landing page
- Public, Worker, and Contractor layouts with sidebar navigation
- Placeholder pages for website roadmap
- Axios API client placeholder and environment example

## What's not yet implemented
- Django API integration, authentication / role protection, OTP, job search data, applications, hiring, contact unlock, payments, and wallet logic.
- Demo pages are starter UI shells, not completed application features.
- Admin / Super Admin panel is explicitly out of scope.

## Suggested implementation sequence
1. Landing navbar/footer and page designs
2. Login, registration, verification
3. Worker profiles and availability
4. Contractor profiles and job posting
5. Job listings, applications, hiring
6. Matching, contact unlock
7. Wallet, subscriptions, payments
8. Reviews, notifications, responsive QA and deployment

## Security
Frontend navigation protection is not an authorization boundary. Enforce roles and permissions in your Django REST APIs.
