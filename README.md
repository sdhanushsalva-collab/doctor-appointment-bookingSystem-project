# Doctor Appointment Booking System

A simple web app to view doctors, check available time slots, enter patient details and book appointments.

**Technologies:** HTML, CSS, JavaScript (frontend) and Node.js with Express (backend). Data is stored in JSON files.

## Features

- List of doctors with specialty, experience, fee and working days
- Search doctors by name or specialty
- Choose a date and see available / booked time slots
- Patient details form with validation
- Book an appointment (double booking is blocked)
- View all appointments and cancel them

## Folder structure

```
doctor-appointment-system/
├── server.js              Node.js server and API
├── package.json
├── data/
│   ├── doctors.json       Doctor list and their time slots
│   └── appointments.json  Booked appointments (saved here)
└── public/
    ├── index.html         Page layout
    ├── style.css          Styling
    └── script.js          Frontend logic
```

## How to run

1. Install Node.js (https://nodejs.org)
2. Open a terminal in this folder
3. Install packages:
   ```
   npm install
   ```
4. Start the server:
   ```
   npm start
   ```
5. Open http://localhost:3000 in your browser

## API

| Method | Route | Purpose |
|--------|-------|---------|
| GET | /api/doctors | Get all doctors |
| GET | /api/doctors/:id/slots?date=YYYY-MM-DD | Get time slots for a doctor on a date |
| GET | /api/appointments | Get all appointments |
| POST | /api/appointments | Book an appointment |
| DELETE | /api/appointments/:id | Cancel an appointment |
