# CartNova — MERN E-Commerce Platform

## Project Overview

**CartNova** is a full-stack MERN e-commerce web application featuring passwordless Email OTP authentication for both customers and admins, colour-wise and size-wise variant inventory, real-time stock validation across cart and checkout, wishlist persistence, simulated payment workflows (Success & Failed), automated shipment-to-delivery transitions, PDF tax invoice generation, and a dedicated Admin Dashboard with sales reporting and configurable system settings.

---

## Technology Used

- **Frontend**: React 19, Vite 6, Tailwind CSS v4, React Router v7, Axios
- **Backend**: Node.js, Express.js 4, Mongoose 8
- **Database**: MongoDB
- **Authentication & Security**: JSON Web Tokens (`jsonwebtoken`) with `jti` revocation, SHA-256 hashed OTPs, `express-rate-limit`, CORS
- **Email & Documents**: Nodemailer (SMTP), PDFKit (server-side PDF invoices)

---

## Dependencies

### Backend (`server/package.json`)
- `express`, `mongoose`, `dotenv`, `cors`
- `jsonwebtoken`, `nodemailer`, `express-rate-limit`, `pdfkit`
- Dev: `nodemon`

### Frontend (`client/package.json`)
- `react`, `react-dom`, `react-router-dom`, `axios`
- Dev: `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`

---

## Installation Instructions

### Prerequisites
- **Node.js** v18 or higher
- **MongoDB** running locally (`mongodb://localhost:27017/ecommerce`) or a MongoDB Atlas URI
- **SMTP credentials** (e.g., Mailtrap Sandbox or Gmail App Password)

### 1. Clone the Repository
```bash
git clone https://github.com/chaaru-16/CartNova.git
cd CartNova
```

### 2. Install Backend Dependencies & Configure Environment
```bash
cd server
npm install
```
Create `server/.env` (using `server/.env.example` as a template):
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/ecommerce
NODE_ENV=development
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRES_IN=7d
SMTP_HOST=sandbox.smtp.mailtrap.io
SMTP_PORT=2525
SMTP_SECURE=false
SMTP_USER=your_smtp_user
SMTP_PASS=your_smtp_pass
SMTP_FROM="CartNova <no-reply@cartnova.test>"
```

### 3. Install Frontend Dependencies
```bash
cd ../client
npm install
```

### 4. Create an Admin Account in MongoDB
Admin registration is disabled by design. Insert an active admin in the `admins` collection:
```js
db.admins.insertOne({
  name: "Store Admin",
  email: "admin@example.com",
  passwordHash: "otp-only",
  role: "admin",
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date()
});
```

---

## Development Command

Run backend and frontend in separate terminals:

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd client
npm run dev
```

*(On Windows PowerShell, use `npm.cmd run dev` if script execution policy restricts `npm.ps1`.)*

---

## Build Command

```bash
cd client
npm run build
```
Outputs the production bundle to `client/dist/`.

---

## Deployment Instructions

### 1. Database (MongoDB Atlas)
1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas) and copy your connection string (`MONGODB_URI`).
2. Seed at least one active admin document in the `admins` collection.

### 2. Backend Deployment (Render / Railway / Fly.io)
1. Deploy the `server/` directory as a Node.js web service.
2. Set build command: `npm install` and start command: `npm start`.
3. Add environment variables: `PORT`, `MONGODB_URI`, `NODE_ENV=production`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.

### 3. Frontend Deployment (Vercel)
1. Import `https://github.com/chaaru-16/CartNova` in [Vercel](https://vercel.com).
2. Set **Root Directory** to `client`.
3. Framework Preset: **Vite** (Build Command: `npm run build`, Output Directory: `dist`).
4. Add Environment Variable:
   - `VITE_API_URL=https://<your-deployed-backend-url>/api`
5. `client/vercel.json` is included for React Router SPA rewrites.

---

## Assumptions

- **Payment Simulation**: No live payment gateway is integrated; checkout provides **Payment Success** and **Payment Failed** simulation buttons as specified.
- **Admin Seeding**: At least one active admin account is seeded directly in MongoDB before using `/admin/login`.
- **Single-Region Currency & Tax**: Pricing defaults to INR (`₹`) with 18% GST and free shipping for orders `≥ ₹999` (₹79 otherwise).

---

## Known Limitations

- **Serverless Hosting for Backend**: Because the backend runs a persistent `setInterval` scheduler for automatic `Shipped` → `Delivered` transitions, it should be hosted on a persistent Node.js host (Render, Railway, VPS) rather than stateless serverless functions.
- **Email Rate Limits**: Free sandbox SMTP providers (such as Mailtrap) enforce per-second email rate limits; order placement handles SMTP errors gracefully without failing or duplicating orders.
- **Product Images**: Default seeded products use local SVG assets; custom products added via Admin accept image URLs or asset paths.
