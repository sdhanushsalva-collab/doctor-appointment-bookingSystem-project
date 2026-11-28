// ---------- State ----------
let doctors = [];
let selectedDoctor = null;
let selectedTime = null;

// ---------- Elements ----------
const doctorList = document.getElementById("doctorList");
const searchInput = document.getElementById("search");
const dateInput = document.getElementById("date");
const slotsBox = document.getElementById("slots");
const selectedDoctorText = document.getElementById("selectedDoctor");
const form = document.getElementById("bookingForm");
const bookBtn = document.getElementById("bookBtn");
const summary = document.getElementById("summary");
const formMessage = document.getElementById("formMessage");
const appointmentList = document.getElementById("appointmentList");
const toast = document.getElementById("toast");

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ---------- Helpers ----------
function todayString() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split("T")[0];
}

function formatDate(dateStr) {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
  });
}

function formatTime(time) {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function initials(name) {
  return name.replace("Dr. ", "").split(" ").map((w) => w[0]).join("").slice(0, 2);
}

function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2500);
}

// ---------- Doctors ----------
async function loadDoctors() {
  const res = await fetch("/api/doctors");
  doctors = await res.json();
  renderDoctors(doctors);
}

function renderDoctors(list) {
  doctorList.innerHTML = "";
  if (list.length === 0) {
    doctorList.innerHTML = `<li class="hint">No doctors match your search.</li>`;
    return;
  }
  list.forEach((doc) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <button class="doctor ${selectedDoctor && selectedDoctor.id === doc.id ? "active" : ""}">
        <div class="avatar">${initials(doc.name)}</div>
        <div class="doctor-info">
          <div class="doctor-name">${doc.name}</div>
          <div class="doctor-meta">${doc.specialty} · ${doc.experience} yrs exp</div>
          <div class="doctor-meta">Available: ${doc.days.map((d) => DAY_NAMES[d]).join(", ")}</div>
        </div>
        <div class="fee">₹${doc.fee}</div>
      </button>`;
    li.querySelector("button").addEventListener("click", () => selectDoctor(doc));
    doctorList.appendChild(li);
  });
}

searchInput.addEventListener("input", () => {
  const q = searchInput.value.toLowerCase();
  renderDoctors(
    doctors.filter((d) => d.name.toLowerCase().includes(q) || d.specialty.toLowerCase().includes(q))
  );
});

function selectDoctor(doc) {
  selectedDoctor = doc;
  selectedTime = null;
  searchInput.dispatchEvent(new Event("input")); // re-render with active state
  selectedDoctorText.innerHTML = `Booking with <strong>${doc.name}</strong> (${doc.specialty})`;
  dateInput.disabled = false;
  if (!dateInput.value) dateInput.value = todayString();
  loadSlots();
  updateSummary();
}

// ---------- Time slots ----------
dateInput.min = todayString();
dateInput.addEventListener("change", () => {
  selectedTime = null;
  loadSlots();
  updateSummary();
});

async function loadSlots() {
  if (!selectedDoctor || !dateInput.value) return;

  slotsBox.innerHTML = `<p class="hint">Loading times…</p>`;
  const res = await fetch(`/api/doctors/${selectedDoctor.id}/slots?date=${dateInput.value}`);
  const data = await res.json();

  if (!data.working) {
    slotsBox.innerHTML = `<p class="hint">${selectedDoctor.name} is not available on this day. Try another date.</p>`;
    return;
  }

  // Hide times that have already passed today
  const isToday = dateInput.value === todayString();
  const now = new Date();
  const nowTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  slotsBox.innerHTML = "";
  data.slots.forEach((slot) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slot";
    btn.textContent = formatTime(slot.time);

    const passed = isToday && slot.time <= nowTime;
    if (!slot.available || passed) {
      btn.disabled = true;
      btn.title = passed ? "Time has passed" : "Already booked";
    }

    btn.addEventListener("click", () => {
      selectedTime = slot.time;
      document.querySelectorAll(".slot").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      updateSummary();
    });
    slotsBox.appendChild(btn);
  });

  if (!slotsBox.querySelector(".slot:not(:disabled)")) {
    slotsBox.insertAdjacentHTML("beforeend", `<p class="hint">No open times left on this day.</p>`);
  }
}

// ---------- Summary ----------
function updateSummary() {
  formMessage.textContent = "";
  if (selectedDoctor && selectedTime) {
    summary.classList.remove("hidden");
    summary.innerHTML = `
      <strong>${selectedDoctor.name}</strong> · ${selectedDoctor.specialty}<br>
      ${formatDate(dateInput.value)} at ${formatTime(selectedTime)} · Fee ₹${selectedDoctor.fee}`;
    bookBtn.disabled = false;
  } else {
    summary.classList.add("hidden");
    bookBtn.disabled = true;
  }
}

// ---------- Booking ----------
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const patient = {
    name: document.getElementById("name").value.trim(),
    age: document.getElementById("age").value,
    gender: document.getElementById("gender").value,
    phone: document.getElementById("phone").value.trim(),
    email: document.getElementById("email").value.trim(),
    reason: document.getElementById("reason").value.trim(),
  };

  // Simple validation
  if (!patient.name || !patient.age || !patient.gender || !patient.phone) {
    formMessage.textContent = "Fill in name, age, gender and phone.";
    return;
  }
  if (patient.age < 0 || patient.age > 120) {
    formMessage.textContent = "Enter a valid age.";
    return;
  }
  if (!/^\d{10}$/.test(patient.phone)) {
    formMessage.textContent = "Phone number must be exactly 10 digits.";
    return;
  }
  if (patient.email && !/^\S+@\S+\.\S+$/.test(patient.email)) {
    formMessage.textContent = "Enter a valid email or leave it empty.";
    return;
  }

  bookBtn.disabled = true;
  bookBtn.textContent = "Booking…";

  const res = await fetch("/api/appointments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      doctorId: selectedDoctor.id,
      date: dateInput.value,
      time: selectedTime,
      patient,
    }),
  });
  const data = await res.json();

  bookBtn.textContent = "Book appointment";

  if (!res.ok) {
    formMessage.textContent = data.message;
    bookBtn.disabled = false;
    loadSlots();
    return;
  }

  showToast("Appointment booked");
  form.reset();
  selectedTime = null;
  updateSummary();
  loadSlots();
  loadAppointments();
});

// ---------- Appointments ----------
async function loadAppointments() {
  const res = await fetch("/api/appointments");
  const list = await res.json();

  if (list.length === 0) {
    appointmentList.innerHTML = `<p class="empty">No appointments yet. Book one above.</p>`;
    return;
  }

  appointmentList.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Patient</th><th>Doctor</th><th>Date & time</th><th>Contact</th><th></th></tr>
        </thead>
        <tbody>
          ${list.map((a) => `
            <tr>
              <td>${a.patient.name}<div class="sub">${a.patient.age} yrs, ${a.patient.gender}</div></td>
              <td>${a.doctorName}<div class="sub">${a.specialty}</div></td>
              <td>${formatDate(a.date)}<div class="sub">${formatTime(a.time)}</div></td>
              <td>${a.patient.phone}<div class="sub">${a.patient.email || "—"}</div></td>
              <td><button class="cancel-btn" data-id="${a.id}">Cancel</button></td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;

  appointmentList.querySelectorAll(".cancel-btn").forEach((btn) => {
    btn.addEventListener("click", () => cancelAppointment(btn.dataset.id));
  });
}

async function cancelAppointment(id) {
  if (!confirm("Cancel this appointment?")) return;
  await fetch(`/api/appointments/${id}`, { method: "DELETE" });
  showToast("Appointment cancelled");
  loadAppointments();
  loadSlots();
}

// ---------- Start ----------
loadDoctors();
loadAppointments();
