# Control Horario – Employee Time Tracking App

Web app for companies to track when employees clock in and out, manage vacation
and absence requests, and export reports to Excel and PDF.

**Live demo:** https://control-horario-carles4.vercel.app/login?lang=en

The app is **bilingual (English / Spanish)**. It picks the language from your
browser and you can switch at any time with the **ES / EN** button in the
bottom-right corner.

## Features

**For employees**
- Clock in / clock out with one click
- See hours worked today, this month and in total
- View their own time history
- Request vacation and other absences

**For admins and managers**
- Dashboard with all employees, total company hours and open shifts
- Employee ranking by hours worked
- Detailed history per employee, with date filters and monthly summary
- Edit time entries (every change is saved in an audit log)
- Approve or reject absence requests
- Create new employees and assign roles (employee, manager, admin)
- Export reports to **Excel** and **PDF**

**Bilingual interface**
- English and Spanish, including Excel/PDF exports, dates and error messages
- Language is detected from the browser, can be forced with `?lang=en`, and the user's choice is remembered
- All texts live in one file (`lib/translations.js`), so adding a language is easy

**Security and privacy**
- Login and password reset
- Role-based access: employees only see their own data
- Database rules (Row Level Security) in Supabase protect the data on the server
- Users cannot change their own role
- Privacy notice page
- Designed around the Spanish legal requirement for a reliable work-time record (Real Decreto-ley 8/2019)

## Tech stack
- **Frontend:** Next.js, React, Tailwind CSS
- **Backend / database:** Supabase (PostgreSQL, Auth, Row Level Security)
- **Reports:** SheetJS (xlsx), jsPDF + jsPDF-AutoTable
- **Hosting:** Vercel

## Run it locally

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Create a Supabase project and run `supabase/rls_policies.sql` in the SQL editor.
3. Copy `.env.example` to `.env.local` and fill in your Supabase URL and keys.
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open http://localhost:3000
