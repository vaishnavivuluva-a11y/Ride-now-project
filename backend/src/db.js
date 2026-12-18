import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.resolve(__dirname, '../ourbook.db');

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateSeatLayout(basePrice, kind = 'sleeper') {
  const seats = [];
  if (kind === 'seater') {
    // 2+2 Seater layout (32 seats on lower deck)
    const rows = 8;
    const cols = ['A', 'B', 'C', 'D'];
    for (let r = 1; r <= rows; r++) {
      for (let cIdx = 0; cIdx < cols.length; cIdx++) {
        const id = `${r}${cols[cIdx]}`;
        const isVip = r <= 2;
        const isLadies = r === 3 && (cIdx === 0 || cIdx === 1);
        seats.push({
          id,
          deck: 'lower',
          row: r,
          col: cIdx + 1,
          type: 'seater',
          price: isVip ? Math.round(basePrice * 1.15) : basePrice,
          ladiesOnly: isLadies,
          vip: isVip,
        });
      }
    }
    return seats;
  }

  // Dual-deck 2+1 Sleeper + Seater hybrid (15 Lower + 15 Upper = 30 berths/seats)
  for (const deck of ['lower', 'upper']) {
    const prefix = deck === 'lower' ? 'L' : 'U';
    let counter = 1;
    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 3; c++) {
        const id = `${prefix}${counter++}`;
        const isVip = deck === 'lower' && r === 1;
        const isLadies = deck === 'lower' && r === 2 && c === 1;
        const seatType = deck === 'lower' && r <= 2 && c > 1 ? 'seater' : 'sleeper';
        const priceMultiplier =
          seatType === 'seater' ? 0.85 : deck === 'lower' ? 1.1 : 1.0;
        seats.push({
          id,
          deck,
          row: r,
          col: c,
          type: seatType,
          price: Math.round((basePrice * priceMultiplier) / 10) * 10,
          ladiesOnly: isLadies,
          vip: isVip,
        });
      }
    }
  }
  return seats;
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      phone TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('customer', 'seller', 'renter')),
      company_name TEXT,
      city TEXT DEFAULT 'Bengaluru',
      wallet_balance REAL DEFAULT 5000,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS buses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL,
      operator_name TEXT NOT NULL,
      bus_name TEXT NOT NULL,
      bus_number TEXT NOT NULL,
      bus_type TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      departure_time TEXT NOT NULL,
      arrival_time TEXT NOT NULL,
      duration TEXT NOT NULL,
      travel_date TEXT NOT NULL,
      base_price REAL NOT NULL,
      rating REAL DEFAULT 4.7,
      amenities TEXT NOT NULL,
      boarding_points TEXT NOT NULL,
      dropping_points TEXT NOT NULL,
      seat_layout TEXT NOT NULL,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (seller_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS bus_bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pnr TEXT UNIQUE NOT NULL,
      bus_id INTEGER NOT NULL,
      customer_id INTEGER NOT NULL,
      passenger_name TEXT NOT NULL,
      passenger_phone TEXT NOT NULL,
      passenger_email TEXT,
      travel_date TEXT NOT NULL,
      seats TEXT NOT NULL,
      boarding_point TEXT NOT NULL,
      dropping_point TEXT NOT NULL,
      coupon_code TEXT,
      discount_amount REAL DEFAULT 0,
      total_amount REAL NOT NULL,
      payment_method TEXT DEFAULT 'OurBook Wallet',
      status TEXT DEFAULT 'confirmed',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (bus_id) REFERENCES buses(id),
      FOREIGN KEY (customer_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      renter_id INTEGER NOT NULL,
      owner_name TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      city TEXT NOT NULL,
      registration_no TEXT NOT NULL,
      seats_capacity INTEGER NOT NULL,
      fuel_type TEXT NOT NULL,
      transmission TEXT NOT NULL,
      price_per_km REAL NOT NULL,
      price_per_day REAL NOT NULL,
      rating REAL DEFAULT 4.8,
      features TEXT NOT NULL,
      availability TEXT DEFAULT 'available',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (renter_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS ride_bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_code TEXT UNIQUE NOT NULL,
      vehicle_id INTEGER NOT NULL,
      customer_id INTEGER NOT NULL,
      mode TEXT NOT NULL,
      pickup_location TEXT NOT NULL,
      drop_location TEXT NOT NULL,
      pickup_date TEXT NOT NULL,
      duration_or_km TEXT NOT NULL,
      estimated_fare REAL NOT NULL,
      status TEXT DEFAULT 'requested',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
      FOREIGN KEY (customer_id) REFERENCES users(id)
    );
  `);

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    seedInitialData();
  }
}

function seedInitialData() {
  const today = new Date().toISOString().split('T')[0];

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, phone, password_hash, role, company_name, city, wallet_balance)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const demoPasswordHash = hashPassword('password123');

  const customerRes = insertUser.run(
    'Aarav Sharma',
    'customer@ourbook.in',
    '9876543210',
    demoPasswordHash,
    'customer',
    null,
    'Bengaluru',
    8500
  );
  const sellerRes = insertUser.run(
    'Kavya Verma',
    'seller@ourbook.in',
    '9876543211',
    demoPasswordHash,
    'seller',
    'Zenith Horizon Travels',
    'Bengaluru',
    24500
  );
  const renterRes = insertUser.run(
    'Rohan Mehta',
    'renter@ourbook.in',
    '9876543212',
    demoPasswordHash,
    'renter',
    'VoltFleet Smart Mobility',
    'Bengaluru',
    18200
  );

  const customerId = Number(customerRes.lastInsertRowid);
  const sellerId = Number(sellerRes.lastInsertRowid);
  const renterId = Number(renterRes.lastInsertRowid);

  const insertBus = db.prepare(`
    INSERT INTO buses (
      seller_id, operator_name, bus_name, bus_number, bus_type,
      origin, destination, departure_time, arrival_time, duration,
      travel_date, base_price, rating, amenities, boarding_points,
      dropping_points, seat_layout, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleBuses = [
    {
      operator_name: 'Zenith Horizon Travels',
      bus_name: 'OurBook Apex Volvo 9600',
      bus_number: 'KA-01-OB-9600',
      bus_type: 'Volvo AC Sleeper (2+1)',
      origin: 'Bengaluru',
      destination: 'Hyderabad',
      departure_time: '21:30',
      arrival_time: '06:15',
      duration: '8h 45m',
      base_price: 1290,
      rating: 4.9,
      amenities: ['WiFi 5G', 'Live GPS', 'USB-C PD', 'Fresh Linen', 'SOS Button'],
      boarding_points: [
        { name: 'Majestic Central Hub', time: '21:30' },
        { name: 'Indiranagar 100ft Rd', time: '22:00' },
        { name: 'Hebbal Flyover Bay', time: '22:30' },
      ],
      dropping_points: [
        { name: 'Shamshabad Airport Gate', time: '05:25' },
        { name: 'Lakdikapul Metro', time: '05:55' },
        { name: 'Miyapur X Roads', time: '06:15' },
      ],
      kind: 'sleeper',
    },
    {
      operator_name: 'NeoPulse EV Express',
      bus_name: 'ElectraCoach Zero-Emission',
      bus_number: 'KA-03-EV-4421',
      bus_type: 'Electric AC Sleeper (2+1)',
      origin: 'Bengaluru',
      destination: 'Chennai',
      departure_time: '22:45',
      arrival_time: '05:30',
      duration: '6h 45m',
      base_price: 990,
      rating: 4.8,
      amenities: ['Zero Emission EV', 'WiFi 5G', 'Personal Screen', 'Bottle & Snack'],
      boarding_points: [
        { name: 'Silk Board Lounge', time: '22:45' },
        { name: 'Electronic City Phase 1', time: '23:10' },
      ],
      dropping_points: [
        { name: 'Sriperumbudur Toll', time: '04:40' },
        { name: 'Koyambedu CMBT', time: '05:30' },
      ],
      kind: 'sleeper',
    },
    {
      operator_name: 'Zenith Horizon Travels',
      bus_name: 'Deccan Glider Multi-Axle',
      bus_number: 'MH-12-OB-7710',
      bus_type: 'Scania AC Semi-Sleeper (2+2)',
      origin: 'Pune',
      destination: 'Mumbai',
      departure_time: '07:15',
      arrival_time: '10:45',
      duration: '3h 30m',
      base_price: 540,
      rating: 4.6,
      amenities: ['Expressway Non-Stop', 'Charging Port', 'Live GPS', 'AC Recliner'],
      boarding_points: [
        { name: 'Wakad Highway Lounge', time: '07:15' },
        { name: 'Hinjewadi Phase 2', time: '07:35' },
      ],
      dropping_points: [
        { name: 'Vashi Plaza', time: '10:05' },
        { name: 'Dadar TT Circle', time: '10:45' },
      ],
      kind: 'seater',
    },
    {
      operator_name: 'Coastal Crown Coaches',
      bus_name: 'Malabar Night Cruiser',
      bus_number: 'KA-19-OB-3020',
      bus_type: 'BharatBenz AC Sleeper (2+1)',
      origin: 'Bengaluru',
      destination: 'Goa',
      departure_time: '20:15',
      arrival_time: '07:45',
      duration: '11h 30m',
      base_price: 1450,
      rating: 4.8,
      amenities: ['Reading Lamp', 'Privacy Curtain', 'Blanket', 'Live GPS'],
      boarding_points: [
        { name: 'Anand Rao Circle', time: '20:15' },
        { name: 'Yeshwanthpur Metro', time: '20:45' },
      ],
      dropping_points: [
        { name: 'Margao KTC Stand', time: '07:00' },
        { name: 'Panjim Patto Hub', time: '07:45' },
      ],
      kind: 'sleeper',
    },
    {
      operator_name: 'Capital Glide Express',
      bus_name: 'Aravalli Executive Shuttle',
      bus_number: 'DL-01-OB-8899',
      bus_type: 'Volvo AC Seater (2+2)',
      origin: 'Delhi',
      destination: 'Jaipur',
      departure_time: '06:30',
      arrival_time: '11:45',
      duration: '5h 15m',
      base_price: 720,
      rating: 4.7,
      amenities: ['WiFi', 'Water Bottle', 'Live GPS', 'Cushioned Headrest'],
      boarding_points: [
        { name: 'Kashmere Gate ISBT', time: '06:30' },
        { name: 'Dhaula Kuan Metro', time: '07:05' },
      ],
      dropping_points: [
        { name: 'Sindhi Camp Terminal', time: '11:25' },
        { name: 'MI Road Central', time: '11:45' },
      ],
      kind: 'seater',
    },
  ];

  const busIds = [];
  for (const b of sampleBuses) {
    const layout = generateSeatLayout(b.base_price, b.kind);
    const res = insertBus.run(
      sellerId,
      b.operator_name,
      b.bus_name,
      b.bus_number,
      b.bus_type,
      b.origin,
      b.destination,
      b.departure_time,
      b.arrival_time,
      b.duration,
      today,
      b.base_price,
      b.rating,
      JSON.stringify(b.amenities),
      JSON.stringify(b.boarding_points),
      JSON.stringify(b.dropping_points),
      JSON.stringify(layout),
      'active'
    );
    busIds.push(Number(res.lastInsertRowid));
  }

  // Seed a sample confirmed booking so Seller & Customer dashboards look lively right away
  db.prepare(`
    INSERT INTO bus_bookings (
      pnr, bus_id, customer_id, passenger_name, passenger_phone, passenger_email,
      travel_date, seats, boarding_point, dropping_point, coupon_code,
      discount_amount, total_amount, payment_method, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'OB-960412',
    busIds[0],
    customerId,
    'Aarav Sharma',
    '9876543210',
    'customer@ourbook.in',
    today,
    JSON.stringify(['L4', 'L5']),
    'Majestic Central Hub (21:30)',
    'Miyapur X Roads (06:15)',
    'OURBOOK10',
    219,
    1971,
    'OurBook Wallet',
    'confirmed'
  );

  // Seed Vehicles for Renter
  const insertVehicle = db.prepare(`
    INSERT INTO vehicles (
      renter_id, owner_name, title, category, city, registration_no,
      seats_capacity, fuel_type, transmission, price_per_km, price_per_day,
      rating, features, availability
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleVehicles = [
    {
      title: 'Tata Nexon EV Max Dark',
      category: 'EV Cab',
      city: 'Bengaluru',
      registration_no: 'KA-01-EV-2026',
      seats_capacity: 4,
      fuel_type: 'Electric',
      transmission: 'Automatic',
      price_per_km: 16,
      price_per_day: 2400,
      rating: 4.9,
      features: ['350km Range', 'Fast Charge', 'Air Purifier', 'Smart Dashcam'],
      availability: 'available',
    },
    {
      title: 'Toyota Innova Hycross ZX',
      category: 'SUV Rental',
      city: 'Bengaluru',
      registration_no: 'KA-05-OB-5511',
      seats_capacity: 7,
      fuel_type: 'Hybrid',
      transmission: 'Automatic',
      price_per_km: 22,
      price_per_day: 3800,
      rating: 4.8,
      features: ['Ottoman Captain Seats', 'Panoramic Sunroof', 'Luggage Rack'],
      availability: 'available',
    },
    {
      title: 'Force Urbania Luxury Van',
      category: 'Mini Bus',
      city: 'Hyderabad',
      registration_no: 'TS-09-OB-1400',
      seats_capacity: 14,
      fuel_type: 'Diesel',
      transmission: 'Manual',
      price_per_km: 34,
      price_per_day: 6500,
      rating: 4.7,
      features: ['Individual AC Vents', 'Reclining Chairs', 'Group WiFi'],
      availability: 'available',
    },
    {
      title: 'Ather 450 Apex Smart Scooter',
      category: 'Two-Wheeler',
      city: 'Pune',
      registration_no: 'MH-12-EV-9090',
      seats_capacity: 2,
      fuel_type: 'Electric',
      transmission: 'Automatic',
      price_per_km: 7,
      price_per_day: 650,
      rating: 4.9,
      features: ['Helmet Included', 'Google Maps Cluster', 'Keyless Unlock'],
      availability: 'available',
    },
  ];

  const vehicleIds = [];
  for (const v of sampleVehicles) {
    const res = insertVehicle.run(
      renterId,
      'VoltFleet Smart Mobility',
      v.title,
      v.category,
      v.city,
      v.registration_no,
      v.seats_capacity,
      v.fuel_type,
      v.transmission,
      v.price_per_km,
      v.price_per_day,
      v.rating,
      JSON.stringify(v.features),
      v.availability
    );
    vehicleIds.push(Number(res.lastInsertRowid));
  }

  db.prepare(`
    INSERT INTO ride_bookings (
      booking_code, vehicle_id, customer_id, mode, pickup_location,
      drop_location, pickup_date, duration_or_km, estimated_fare, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'RN-774120',
    vehicleIds[0],
    customerId,
    'smart_ride',
    'Indiranagar Metro Station',
    'Kempegowda Int. Airport (BLR)',
    today,
    '34 km',
    544,
    'accepted'
  );
}
