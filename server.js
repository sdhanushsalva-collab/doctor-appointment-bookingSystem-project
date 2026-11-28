// Doctor Appointment Booking System - Node.js server
const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;

const DOCTORS_FILE = path.join(__dirname, "data", "doctors.json");
const APPOINTMENTS_FILE = path.join(__dirname, "data", "appointments.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ---------- Helper functions ----------
function readJSON(file) {
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function getDayNumber(dateString) {
  // 0 = Sunday, 1 = Monday ... 6 = Saturday
  return new Date(dateString + "T00:00:00").getDay();
}

// ---------- API routes ----------

// 1. Get all doctors
app.get("/api/doctors", (req, res) => {
  res.json(readJSON(DOCTORS_FILE));
});

// 2. Get available time slots for a doctor on a date
app.get("/api/doctors/:id/slots", (req, res) => {
  const doctorId = Number(req.params.id);
  const date = req.query.date;

  const doctor = readJSON(DOCTORS_FILE).find((d) => d.id === doctorId);
  if (!doctor) return res.status(404).json({ message: "Doctor not found" });
  if (!date) return res.status(400).json({ message: "Please choose a date" });

  // Doctor does not work on this day
  if (!doctor.days.includes(getDayNumber(date))) {
    return res.json({ working: false, slots: [] });
  }

  const booked = readJSON(APPOINTMENTS_FILE)
    .filter((a) => a.doctorId === doctorId && a.date === date)
    .map((a) => a.time);

  const slots = doctor.slots.map((time) => ({
    time,
    available: !booked.includes(time),
  }));

  res.json({ working: true, slots });
});

// 3. Get all appointments
app.get("/api/appointments", (req, res) => {
  const appointments = readJSON(APPOINTMENTS_FILE);
  appointments.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  res.json(appointments);
});

// 4. Book an appointment
app.post("/api/appointments", (req, res) => {
  const { doctorId, date, time, patient } = req.body;

  if (!doctorId || !date || !time || !patient) {
    return res.status(400).json({ message: "Missing booking details" });
  }
  if (!patient.name || !patient.age || !patient.gender || !patient.phone) {
    return res.status(400).json({ message: "Please fill all required patient details" });
  }
  if (!/^\d{10}$/.test(patient.phone)) {
    return res.status(400).json({ message: "Phone number must be 10 digits" });
  }

  const doctor = readJSON(DOCTORS_FILE).find((d) => d.id === Number(doctorId));
  if (!doctor) return res.status(404).json({ message: "Doctor not found" });
  if (!doctor.slots.includes(time)) {
    return res.status(400).json({ message: "Invalid time slot" });
  }

  const appointments = readJSON(APPOINTMENTS_FILE);
  const alreadyBooked = appointments.some(
    (a) => a.doctorId === doctor.id && a.date === date && a.time === time
  );
  if (alreadyBooked) {
    return res.status(409).json({ message: "This slot was just booked. Please choose another time." });
  }

  const appointment = {
    id: Date.now(),
    doctorId: doctor.id,
    doctorName: doctor.name,
    specialty: doctor.specialty,
    date,
    time,
    patient: {
      name: patient.name.trim(),
      age: Number(patient.age),
      gender: patient.gender,
      phone: patient.phone,
      email: (patient.email || "").trim(),
      reason: (patient.reason || "").trim(),
    },
    createdAt: new Date().toISOString(),
  };

  appointments.push(appointment);
  writeJSON(APPOINTMENTS_FILE, appointments);

  res.status(201).json({ message: "Appointment booked", appointment });
});

// 5. Cancel an appointment
app.delete("/api/appointments/:id", (req, res) => {
  const id = Number(req.params.id);
  const appointments = readJSON(APPOINTMENTS_FILE);
  const remaining = appointments.filter((a) => a.id !== id);

  if (remaining.length === appointments.length) {
    return res.status(404).json({ message: "Appointment not found" });
  }

  writeJSON(APPOINTMENTS_FILE, remaining);
  res.json({ message: "Appointment cancelled" });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
