# OurBook — RideNow (Smart Ride Booking & Bus Ticket Reservation Platform)

A full-stack mobility platform built with **React + Vite** on the frontend and **Node.js + Express + SQLite (`node:sqlite`)** on the backend.

## Unique Brand & Architecture
- **Brand**: **OurBook** (*RideNow · Smart Ride Booking & Bus Ticket Reservation*) with a custom SVG brand mark combining an open book / boarding pass with an express highway ribbon.
- **3-Role Starting Login Gateway**: Supports **Email OR Phone Number** authentication + Registration for:
  1. **Customer** — Search intercity buses, pick seats on a Dual-Deck (Lower & Upper) Sleeper/Seater map, apply promo codes (`OURBOOK10`, `FIRST20`), view QR boarding passes, cancel with 90% wallet refund, and book **Smart Rides & Rentals**.
  2. **Seller** (*Bus Operator*) — Publish new bus routes & coach layouts, toggle active/paused status, monitor live ticket sales, and verify passenger PNRs at boarding.
  3. **Renter** (*Fleet & Ride Partner*) — List EV cabs, SUVs, mini-buses, and two-wheelers for per-km smart rides or daily rentals, toggle availability, and accept/complete customer ride requests.

## Demo Accounts (Password for all: `password123`)
| Role | Email | Phone |
| --- | --- | --- |
| **Customer** | `customer@ourbook.in` | `9876543210` |
| **Seller** | `seller@ourbook.in` | `9876543211` |
| **Renter** | `renter@ourbook.in` | `9876543212` |

## Run Locally
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`
