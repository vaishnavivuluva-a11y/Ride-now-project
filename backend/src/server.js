import express from 'express';
import cors from 'cors';
import {
  db,
  initDatabase,
  hashPassword,
  verifyPassword,
  generateSeatLayout,
} from './db.js';
import { signToken, requireAuth, requireRole } from './auth.js';

initDatabase();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

function normalizePhone(input) {
  if (!input) return null;
  const digits = String(input).replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits || null;
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    company_name: row.company_name,
    city: row.city,
    wallet_balance: row.wallet_balance,
    created_at: row.created_at,
  };
}

function parseJsonSafe(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function getBookedSeatsForBus(busId, travelDate) {
  const rows = db
    .prepare(
      `SELECT seats FROM bus_bookings WHERE bus_id = ? AND travel_date = ? AND status != 'cancelled'`
    )
    .all(busId, travelDate);
  const booked = new Set();
  for (const row of rows) {
    for (const s of parseJsonSafe(row.seats, [])) {
      booked.add(s);
    }
  }
  return Array.from(booked);
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'OurBook RideNow API', timestamp: new Date().toISOString() });
});

// ================= AUTHENTICATION =================
app.post('/api/auth/register', (req, res) => {
  const { name, email, phone, password, role, company_name, city } = req.body || {};

  if (!name || !password || !role) {
    return res.status(400).json({ error: 'Name, password, and role are required.' });
  }
  if (!['customer', 'seller', 'renter'].includes(role)) {
    return res.status(400).json({ error: 'Role must be customer, seller, or renter.' });
  }

  const cleanEmail = email ? String(email).trim().toLowerCase() : null;
  const cleanPhone = normalizePhone(phone);

  if (!cleanEmail && !cleanPhone) {
    return res.status(400).json({ error: 'Provide either an email address or a phone number.' });
  }
  if (cleanPhone && cleanPhone.length < 10) {
    return res.status(400).json({ error: 'Enter a valid 10-digit phone number.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  if (cleanEmail) {
    const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existingEmail) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
  }
  if (cleanPhone) {
    const existingPhone = db.prepare('SELECT id FROM users WHERE phone = ?').get(cleanPhone);
    if (existingPhone) {
      return res.status(409).json({ error: 'An account with this phone number already exists.' });
    }
  }

  const passwordHash = hashPassword(String(password));
  const result = db
    .prepare(
      `INSERT INTO users (name, email, phone, password_hash, role, company_name, city, wallet_balance)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(name).trim(),
      cleanEmail,
      cleanPhone,
      passwordHash,
      role,
      company_name ? String(company_name).trim() : null,
      city ? String(city).trim() : 'Bengaluru',
      role === 'customer' ? 5000 : 10000
    );

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  const token = signToken(user);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, password, role } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Email or phone number and password are required.' });
  }

  const raw = String(identifier).trim();
  const isEmail = raw.includes('@');
  const user = isEmail
    ? db.prepare('SELECT * FROM users WHERE email = ?').get(raw.toLowerCase())
    : db.prepare('SELECT * FROM users WHERE phone = ?').get(normalizePhone(raw));

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials. Check your email/phone and password.' });
  }

  if (role && user.role !== role) {
    return res.status(403).json({
      error: `This account is registered as a "${user.role.toUpperCase()}". Switch to the ${user.role} tab to sign in.`,
    });
  }

  const token = signToken(user);
  res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/wallet/topup', requireAuth, (req, res) => {
  const amount = Number(req.body?.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 50000) {
    return res.status(400).json({ error: 'Enter a valid top-up amount between ₹1 and ₹50,000.' });
  }
  db.prepare('UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?').run(
    amount,
    req.user.id
  );
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: sanitizeUser(user) });
});

// ================= BUS SEARCH & RESERVATION =================
app.get('/api/buses', (req, res) => {
  const { origin, destination, date, busType } = req.query;
  const travelDate = date || new Date().toISOString().split('T')[0];

  const rows = db.prepare(`SELECT * FROM buses WHERE status = 'active' ORDER BY departure_time ASC`).all();
  const filtered = rows.filter((b) => {
    const matchOrigin = origin
      ? b.origin.toLowerCase().includes(String(origin).trim().toLowerCase())
      : true;
    const matchDest = destination
      ? b.destination.toLowerCase().includes(String(destination).trim().toLowerCase())
      : true;
    const matchType =
      busType && busType !== 'all'
        ? b.bus_type.toLowerCase().includes(String(busType).toLowerCase())
        : true;
    return matchOrigin && matchDest && matchType;
  });

  const enriched = filtered.map((b) => {
    const layout = parseJsonSafe(b.seat_layout, []);
    const bookedSeats = getBookedSeatsForBus(b.id, travelDate);
    return {
      ...b,
      amenities: parseJsonSafe(b.amenities, []),
      boarding_points: parseJsonSafe(b.boarding_points, []),
      dropping_points: parseJsonSafe(b.dropping_points, []),
      seat_layout: layout,
      booked_seats: bookedSeats,
      available_count: Math.max(0, layout.length - bookedSeats.length),
      search_date: travelDate,
    };
  });

  res.json({ buses: enriched, travelDate });
});

app.get('/api/buses/:id/seats', (req, res) => {
  const travelDate = req.query.date || new Date().toISOString().split('T')[0];
  const bus = db.prepare('SELECT * FROM buses WHERE id = ?').get(req.params.id);
  if (!bus) return res.status(404).json({ error: 'Bus not found.' });

  const layout = parseJsonSafe(bus.seat_layout, []);
  const bookedSeats = getBookedSeatsForBus(bus.id, travelDate);
  res.json({
    busId: bus.id,
    travelDate,
    seat_layout: layout,
    booked_seats: bookedSeats,
  });
});

app.post('/api/bookings/bus', requireAuth, requireRole('customer'), (req, res) => {
  const {
    busId,
    travelDate,
    seats,
    boardingPoint,
    droppingPoint,
    passengerName,
    passengerPhone,
    passengerEmail,
    couponCode,
    paymentMethod,
  } = req.body || {};

  if (!busId || !Array.isArray(seats) || seats.length === 0) {
    return res.status(400).json({ error: 'Select at least one seat to book.' });
  }

  const bus = db.prepare('SELECT * FROM buses WHERE id = ? AND status = ?').get(busId, 'active');
  if (!bus) {
    return res.status(404).json({ error: 'Selected bus is not available.' });
  }

  const dateStr = travelDate || new Date().toISOString().split('T')[0];
  const alreadyBooked = new Set(getBookedSeatsForBus(bus.id, dateStr));
  for (const s of seats) {
    if (alreadyBooked.has(s)) {
      return res.status(409).json({ error: `Seat ${s} was just booked by another passenger.` });
    }
  }

  const layout = parseJsonSafe(bus.seat_layout, []);
  const seatMap = new Map(layout.map((s) => [s.id, s]));
  let subtotal = 0;
  for (const s of seats) {
    const seatObj = seatMap.get(s);
    if (!seatObj) {
      return res.status(400).json({ error: `Invalid seat ID: ${s}` });
    }
    subtotal += Number(seatObj.price);
  }

  const normalizedCoupon = couponCode ? String(couponCode).trim().toUpperCase() : '';
  let discount = 0;
  if (normalizedCoupon === 'OURBOOK10') {
    discount = Math.round(subtotal * 0.1);
  } else if (normalizedCoupon === 'FIRST20') {
    discount = Math.min(350, Math.round(subtotal * 0.2));
  }

  const totalAmount = Math.max(0, subtotal - discount);
  const method = paymentMethod || 'OurBook Wallet';

  const customer = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (method === 'OurBook Wallet' && customer.wallet_balance < totalAmount) {
    return res.status(400).json({
      error: `Insufficient wallet balance (₹${customer.wallet_balance}). Top up wallet or select UPI / Card.`,
    });
  }

  const pnr = `OB-${Math.floor(100000 + Math.random() * 900000)}`;

  db.exec('BEGIN');
  try {
    if (method === 'OurBook Wallet') {
      db.prepare('UPDATE users SET wallet_balance = wallet_balance - ? WHERE id = ?').run(
        totalAmount,
        req.user.id
      );
    }

    const insertRes = db
      .prepare(
        `INSERT INTO bus_bookings (
          pnr, bus_id, customer_id, passenger_name, passenger_phone, passenger_email,
          travel_date, seats, boarding_point, dropping_point, coupon_code,
          discount_amount, total_amount, payment_method, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        pnr,
        bus.id,
        req.user.id,
        passengerName || customer.name,
        passengerPhone || customer.phone || '9999999999',
        passengerEmail || customer.email || '',
        dateStr,
        JSON.stringify(seats),
        boardingPoint || 'Central Terminal',
        droppingPoint || 'City Drop Hub',
        normalizedCoupon || null,
        discount,
        totalAmount,
        method,
        'confirmed'
      );

    // Credit seller wallet (92% net payout after platform fee)
    const sellerCredit = Math.round(totalAmount * 0.92);
    db.prepare('UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?').run(
      sellerCredit,
      bus.seller_id
    );

    db.exec('COMMIT');

    const booking = db.prepare('SELECT * FROM bus_bookings WHERE id = ?').get(insertRes.lastInsertRowid);
    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.status(201).json({
      booking: {
        ...booking,
        seats: parseJsonSafe(booking.seats, []),
        bus_name: bus.bus_name,
        operator_name: bus.operator_name,
        origin: bus.origin,
        destination: bus.destination,
        departure_time: bus.departure_time,
        arrival_time: bus.arrival_time,
        bus_number: bus.bus_number,
      },
      user: sanitizeUser(updatedUser),
    });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Booking failed: ' + err.message });
  }
});

app.get('/api/bookings/bus/my', requireAuth, requireRole('customer'), (req, res) => {
  const rows = db
    .prepare(
      `SELECT bb.*, b.bus_name, b.operator_name, b.bus_number, b.bus_type,
              b.origin, b.destination, b.departure_time, b.arrival_time, b.duration
       FROM bus_bookings bb
       JOIN buses b ON bb.bus_id = b.id
       WHERE bb.customer_id = ?
       ORDER BY bb.created_at DESC`
    )
    .all(req.user.id);

  res.json({
    bookings: rows.map((r) => ({ ...r, seats: parseJsonSafe(r.seats, []) })),
  });
});

app.patch('/api/bookings/bus/:id/cancel', requireAuth, requireRole('customer'), (req, res) => {
  const booking = db
    .prepare('SELECT * FROM bus_bookings WHERE id = ? AND customer_id = ?')
    .get(req.params.id, req.user.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  if (booking.status === 'cancelled') {
    return res.status(400).json({ error: 'Booking is already cancelled.' });
  }
  if (booking.status === 'boarded') {
    return res.status(400).json({ error: 'Cannot cancel a ticket after boarding.' });
  }

  const refund = Math.round(booking.total_amount * 0.9);
  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE bus_bookings SET status = 'cancelled' WHERE id = ?`).run(booking.id);
    db.prepare('UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?').run(
      refund,
      req.user.id
    );
    db.exec('COMMIT');
    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({ refunded: refund, user: sanitizeUser(updatedUser) });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

// ================= SELLER ROUTES (BUS OPERATOR) =================
app.get('/api/seller/buses', requireAuth, requireRole('seller'), (req, res) => {
  const buses = db
    .prepare('SELECT * FROM buses WHERE seller_id = ? ORDER BY created_at DESC')
    .all(req.user.id);
  const today = new Date().toISOString().split('T')[0];

  const enriched = buses.map((b) => {
    const layout = parseJsonSafe(b.seat_layout, []);
    const bookedSeats = getBookedSeatsForBus(b.id, today);
    const stats = db
      .prepare(
        `SELECT COUNT(*) AS booking_count, COALESCE(SUM(total_amount), 0) AS revenue
         FROM bus_bookings WHERE bus_id = ? AND status != 'cancelled'`
      )
      .get(b.id);
    return {
      ...b,
      amenities: parseJsonSafe(b.amenities, []),
      boarding_points: parseJsonSafe(b.boarding_points, []),
      dropping_points: parseJsonSafe(b.dropping_points, []),
      total_seats: layout.length,
      booked_today: bookedSeats.length,
      booked_seats: bookedSeats,
      seat_layout: layout,
      booking_count: stats.booking_count,
      revenue: stats.revenue,
    };
  });

  res.json({ buses: enriched });
});

app.post('/api/buses', requireAuth, requireRole('seller'), (req, res) => {
  const {
    bus_name,
    bus_number,
    bus_type,
    origin,
    destination,
    departure_time,
    arrival_time,
    duration,
    base_price,
    layout_kind,
    amenities,
    boarding_point,
    dropping_point,
  } = req.body || {};

  if (!bus_name || !bus_number || !origin || !destination || !departure_time || !arrival_time || !base_price) {
    return res.status(400).json({ error: 'All bus schedule fields are required.' });
  }

  const seller = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  const operatorName = seller.company_name || `${seller.name} Travels`;
  const price = Number(base_price);
  const layout = generateSeatLayout(price, layout_kind === 'seater' ? 'seater' : 'sleeper');
  const today = new Date().toISOString().split('T')[0];

  const boardingList = [
    { name: boarding_point || `${origin} Central Terminal`, time: departure_time },
    { name: `${origin} Bypass Hub`, time: departure_time },
  ];
  const droppingList = [
    { name: dropping_point || `${destination} Main Bus Stand`, time: arrival_time },
  ];
  const amenitiesList =
    Array.isArray(amenities) && amenities.length > 0
      ? amenities
      : ['Live GPS', 'USB-C Charging', 'WiFi', 'AC Cabin'];

  const result = db
    .prepare(
      `INSERT INTO buses (
        seller_id, operator_name, bus_name, bus_number, bus_type,
        origin, destination, departure_time, arrival_time, duration,
        travel_date, base_price, rating, amenities, boarding_points,
        dropping_points, seat_layout, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      operatorName,
      bus_name,
      bus_number.toUpperCase(),
      bus_type || (layout_kind === 'seater' ? 'AC Semi-Sleeper (2+2)' : 'Volvo AC Sleeper (2+1)'),
      origin,
      destination,
      departure_time,
      arrival_time,
      duration || '7h 30m',
      today,
      price,
      4.8,
      JSON.stringify(amenitiesList),
      JSON.stringify(boardingList),
      JSON.stringify(droppingList),
      JSON.stringify(layout),
      'active'
    );

  const created = db.prepare('SELECT * FROM buses WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ bus: created });
});

app.patch('/api/buses/:id/status', requireAuth, requireRole('seller'), (req, res) => {
  const { status } = req.body || {};
  if (!['active', 'paused'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  const bus = db.prepare('SELECT * FROM buses WHERE id = ? AND seller_id = ?').get(req.params.id, req.user.id);
  if (!bus) return res.status(404).json({ error: 'Bus not found.' });
  db.prepare('UPDATE buses SET status = ? WHERE id = ?').run(status, bus.id);
  res.json({ id: bus.id, status });
});

app.get('/api/seller/bookings', requireAuth, requireRole('seller'), (req, res) => {
  const rows = db
    .prepare(
      `SELECT bb.*, b.bus_name, b.bus_number, b.origin, b.destination, b.departure_time
       FROM bus_bookings bb
       JOIN buses b ON bb.bus_id = b.id
       WHERE b.seller_id = ?
       ORDER BY bb.created_at DESC`
    )
    .all(req.user.id);

  res.json({
    bookings: rows.map((r) => ({ ...r, seats: parseJsonSafe(r.seats, []) })),
  });
});

app.patch('/api/seller/bookings/:pnr/verify', requireAuth, requireRole('seller'), (req, res) => {
  const booking = db
    .prepare(
      `SELECT bb.* FROM bus_bookings bb
       JOIN buses b ON bb.bus_id = b.id
       WHERE bb.pnr = ? AND b.seller_id = ?`
    )
    .get(req.params.pnr.toUpperCase(), req.user.id);

  if (!booking) return res.status(404).json({ error: 'PNR not found in your fleet.' });
  if (booking.status === 'cancelled') {
    return res.status(400).json({ error: 'Ticket was cancelled by passenger.' });
  }
  db.prepare(`UPDATE bus_bookings SET status = 'boarded' WHERE id = ?`).run(booking.id);
  res.json({ pnr: booking.pnr, status: 'boarded' });
});

// ================= SMART RIDES & RENTER FLEET =================
app.get('/api/vehicles', (req, res) => {
  const { city, category } = req.query;
  const rows = db.prepare(`SELECT * FROM vehicles ORDER BY rating DESC, created_at DESC`).all();

  const filtered = rows.filter((v) => {
    const matchCity = city
      ? v.city.toLowerCase().includes(String(city).trim().toLowerCase())
      : true;
    const matchCat =
      category && category !== 'all'
        ? v.category.toLowerCase() === String(category).toLowerCase()
        : true;
    return matchCity && matchCat;
  });

  res.json({
    vehicles: filtered.map((v) => ({
      ...v,
      features: parseJsonSafe(v.features, []),
    })),
  });
});

app.post('/api/bookings/ride', requireAuth, requireRole('customer'), (req, res) => {
  const { vehicleId, mode, pickupLocation, dropLocation, pickupDate, kmOrDays } = req.body || {};
  if (!vehicleId || !pickupLocation || !dropLocation) {
    return res.status(400).json({ error: 'Vehicle, pickup, and drop locations are required.' });
  }

  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicleId);
  if (!vehicle) return res.status(404).json({ error: 'Vehicle not found.' });
  if (vehicle.availability !== 'available') {
    return res.status(400).json({ error: 'Vehicle is currently unavailable.' });
  }

  const units = Math.max(1, Number(kmOrDays) || (mode === 'self_rental' ? 1 : 12));
  const estimatedFare =
    mode === 'self_rental'
      ? Math.round(units * vehicle.price_per_day)
      : Math.round(units * vehicle.price_per_km);

  const label = mode === 'self_rental' ? `${units} day(s)` : `${units} km`;
  const bookingCode = `RN-${Math.floor(100000 + Math.random() * 900000)}`;
  const dateStr = pickupDate || new Date().toISOString().split('T')[0];

  const insertRes = db
    .prepare(
      `INSERT INTO ride_bookings (
        booking_code, vehicle_id, customer_id, mode, pickup_location,
        drop_location, pickup_date, duration_or_km, estimated_fare, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      bookingCode,
      vehicle.id,
      req.user.id,
      mode || 'smart_ride',
      pickupLocation,
      dropLocation,
      dateStr,
      label,
      estimatedFare,
      'requested'
    );

  const created = db.prepare('SELECT * FROM ride_bookings WHERE id = ?').get(insertRes.lastInsertRowid);
  res.status(201).json({ booking: created });
});

app.get('/api/bookings/ride/my', requireAuth, requireRole('customer'), (req, res) => {
  const rows = db
    .prepare(
      `SELECT rb.*, v.title AS vehicle_title, v.category, v.registration_no, v.owner_name, v.fuel_type
       FROM ride_bookings rb
       JOIN vehicles v ON rb.vehicle_id = v.id
       WHERE rb.customer_id = ?
       ORDER BY rb.created_at DESC`
    )
    .all(req.user.id);
  res.json({ rides: rows });
});

app.get('/api/renter/fleet', requireAuth, requireRole('renter'), (req, res) => {
  const vehicles = db
    .prepare('SELECT * FROM vehicles WHERE renter_id = ? ORDER BY created_at DESC')
    .all(req.user.id);

  const requests = db
    .prepare(
      `SELECT rb.*, v.title AS vehicle_title, v.registration_no, v.category,
              u.name AS customer_name, u.phone AS customer_phone
       FROM ride_bookings rb
       JOIN vehicles v ON rb.vehicle_id = v.id
       JOIN users u ON rb.customer_id = u.id
       WHERE v.renter_id = ?
       ORDER BY rb.created_at DESC`
    )
    .all(req.user.id);

  const earnings = requests
    .filter((r) => r.status === 'completed' || r.status === 'accepted' || r.status === 'in_progress')
    .reduce((sum, r) => sum + Number(r.estimated_fare), 0);

  res.json({
    vehicles: vehicles.map((v) => ({ ...v, features: parseJsonSafe(v.features, []) })),
    requests,
    earnings,
  });
});

app.post('/api/vehicles', requireAuth, requireRole('renter'), (req, res) => {
  const {
    title,
    category,
    city,
    registration_no,
    seats_capacity,
    fuel_type,
    transmission,
    price_per_km,
    price_per_day,
    features,
  } = req.body || {};

  if (!title || !category || !city || !registration_no || !price_per_km || !price_per_day) {
    return res.status(400).json({ error: 'Please complete all required vehicle details.' });
  }

  const renter = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  const ownerName = renter.company_name || `${renter.name} Fleet`;
  const featList =
    Array.isArray(features) && features.length > 0
      ? features
      : ['GPS Tracker', 'Sanitized Cabin', '24x7 Roadside Assist'];

  const result = db
    .prepare(
      `INSERT INTO vehicles (
        renter_id, owner_name, title, category, city, registration_no,
        seats_capacity, fuel_type, transmission, price_per_km, price_per_day,
        rating, features, availability
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      ownerName,
      title,
      category,
      city,
      registration_no.toUpperCase(),
      Number(seats_capacity) || 4,
      fuel_type || 'Electric',
      transmission || 'Automatic',
      Number(price_per_km),
      Number(price_per_day),
      4.9,
      JSON.stringify(featList),
      'available'
    );

  const created = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({
    vehicle: { ...created, features: parseJsonSafe(created.features, []) },
  });
});

app.patch('/api/vehicles/:id/availability', requireAuth, requireRole('renter'), (req, res) => {
  const { availability } = req.body || {};
  if (!['available', 'on_trip', 'maintenance'].includes(availability)) {
    return res.status(400).json({ error: 'Invalid availability status.' });
  }
  const vehicle = db
    .prepare('SELECT * FROM vehicles WHERE id = ? AND renter_id = ?')
    .get(req.params.id, req.user.id);
  if (!vehicle) return res.status(404).json({ error: 'Vehicle not found.' });

  db.prepare('UPDATE vehicles SET availability = ? WHERE id = ?').run(availability, vehicle.id);
  res.json({ id: vehicle.id, availability });
});

app.patch('/api/renter/rides/:id/status', requireAuth, requireRole('renter'), (req, res) => {
  const { status } = req.body || {};
  if (!['accepted', 'in_progress', 'completed', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid ride status.' });
  }

  const ride = db
    .prepare(
      `SELECT rb.*, v.renter_id FROM ride_bookings rb
       JOIN vehicles v ON rb.vehicle_id = v.id
       WHERE rb.id = ? AND v.renter_id = ?`
    )
    .get(req.params.id, req.user.id);

  if (!ride) return res.status(404).json({ error: 'Ride request not found.' });

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE ride_bookings SET status = ? WHERE id = ?').run(status, ride.id);
    if (status === 'in_progress') {
      db.prepare(`UPDATE vehicles SET availability = 'on_trip' WHERE id = ?`).run(ride.vehicle_id);
    } else if (status === 'completed' || status === 'cancelled') {
      db.prepare(`UPDATE vehicles SET availability = 'available' WHERE id = ?`).run(ride.vehicle_id);
      if (status === 'completed' && ride.status !== 'completed') {
        db.prepare('UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?').run(
          ride.estimated_fare,
          req.user.id
        );
      }
    }
    db.exec('COMMIT');
    res.json({ id: ride.id, status });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`OurBook RideNow API running at http://localhost:${PORT}`);
});
