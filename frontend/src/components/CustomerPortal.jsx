import React, { useEffect, useState } from 'react';
import {
  Bus,
  Car,
  Ticket,
  ArrowLeftRight,
  Search,
  Star,
  MapPin,
  Sparkles,
  CheckCircle2,
  XCircle,
  Wallet,
  Calendar,
  Zap,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api.js';
import TicketModal from './TicketModal.jsx';

const POPULAR_ROUTES = [
  { from: 'Bengaluru', to: 'Hyderabad' },
  { from: 'Bengaluru', to: 'Chennai' },
  { from: 'Pune', to: 'Mumbai' },
  { from: 'Bengaluru', to: 'Goa' },
  { from: 'Delhi', to: 'Jaipur' },
];

export default function CustomerPortal({ user, onUserUpdate }) {
  const [activeTab, setActiveTab] = useState('buses'); // 'buses' | 'rides' | 'trips'
  const todayStr = new Date().toISOString().split('T')[0];

  // Bus Search State
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [travelDate, setTravelDate] = useState(todayStr);
  const [busTypeFilter, setBusTypeFilter] = useState('all');
  const [buses, setBuses] = useState([]);
  const [loadingBuses, setLoadingBuses] = useState(false);

  // Seat Selection & Checkout State
  const [expandedBusId, setExpandedBusId] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [boardingPoint, setBoardingPoint] = useState('');
  const [droppingPoint, setDroppingPoint] = useState('');
  const [couponCode, setCouponCode] = useState('OURBOOK10');
  const [paymentMethod, setPaymentMethod] = useState('OurBook Wallet');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Smart Ride / Rental State
  const [vehicles, setVehicles] = useState([]);
  const [vehicleCity, setVehicleCity] = useState('');
  const [vehicleCategory, setVehicleCategory] = useState('all');
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [rideMode, setRideMode] = useState('smart_ride'); // 'smart_ride' | 'self_rental'
  const [pickupLocation, setPickupLocation] = useState('Indiranagar Metro');
  const [dropLocation, setDropLocation] = useState('Kempegowda Airport');
  const [kmOrDays, setKmOrDays] = useState(18);

  // Trips & Passes
  const [myBusBookings, setMyBusBookings] = useState([]);
  const [myRides, setMyRides] = useState([]);
  const [activeTicket, setActiveTicket] = useState(null);

  async function fetchBuses(customOrigin = origin, customDest = destination) {
    setLoadingBuses(true);
    try {
      const params = new URLSearchParams();
      if (customOrigin) params.set('origin', customOrigin);
      if (customDest) params.set('destination', customDest);
      if (travelDate) params.set('date', travelDate);
      if (busTypeFilter !== 'all') params.set('busType', busTypeFilter);
      const data = await apiRequest(`/buses?${params.toString()}`);
      setBuses(data.buses || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoadingBuses(false);
    }
  }

  async function fetchVehicles() {
    try {
      const params = new URLSearchParams();
      if (vehicleCity) params.set('city', vehicleCity);
      if (vehicleCategory !== 'all') params.set('category', vehicleCategory);
      const data = await apiRequest(`/vehicles?${params.toString()}`);
      setVehicles(data.vehicles || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function fetchMyTrips() {
    try {
      const [bData, rData] = await Promise.all([
        apiRequest('/bookings/bus/my'),
        apiRequest('/bookings/ride/my'),
      ]);
      setMyBusBookings(bData.bookings || []);
      setMyRides(rData.rides || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  useEffect(() => {
    fetchBuses();
    fetchVehicles();
    fetchMyTrips();
  }, []);

  function openSeatDrawer(bus) {
    if (expandedBusId === bus.id) {
      setExpandedBusId(null);
      setSelectedSeats([]);
      return;
    }
    setExpandedBusId(bus.id);
    setSelectedSeats([]);
    const bp = bus.boarding_points?.[0];
    const dp = bus.dropping_points?.[0];
    setBoardingPoint(bp ? `${bp.name} (${bp.time})` : `${bus.origin} Central`);
    setDroppingPoint(dp ? `${dp.name} (${dp.time})` : `${bus.destination} Hub`);
    setFeedback({ type: '', text: '' });
  }

  function toggleSeat(seatId, isBooked) {
    if (isBooked) return;
    setSelectedSeats((prev) =>
      prev.includes(seatId) ? prev.filter((s) => s !== seatId) : [...prev, seatId]
    );
  }

  function computeSeatTotals(bus) {
    const map = new Map((bus.seat_layout || []).map((s) => [s.id, s]));
    const subtotal = selectedSeats.reduce((sum, id) => sum + Number(map.get(id)?.price || 0), 0);
    const code = couponCode.trim().toUpperCase();
    let discount = 0;
    if (code === 'OURBOOK10') discount = Math.round(subtotal * 0.1);
    if (code === 'FIRST20') discount = Math.min(350, Math.round(subtotal * 0.2));
    return { subtotal, discount, total: Math.max(0, subtotal - discount) };
  }

  async function handleBookBusSeats(bus) {
    if (selectedSeats.length === 0) return;
    setBookingBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const data = await apiRequest('/bookings/bus', {
        method: 'POST',
        body: JSON.stringify({
          busId: bus.id,
          travelDate,
          seats: selectedSeats,
          boardingPoint,
          droppingPoint,
          passengerName: user.name,
          passengerPhone: user.phone || '9876543210',
          passengerEmail: user.email || '',
          couponCode,
          paymentMethod,
        }),
      });
      onUserUpdate(data.user);
      setActiveTicket(data.booking);
      setSelectedSeats([]);
      setExpandedBusId(null);
      await Promise.all([fetchBuses(), fetchMyTrips()]);
      setFeedback({
        type: 'success',
        text: `Reservation confirmed! PNR ${data.booking.pnr} is ready in My Trips.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBookingBusy(false);
    }
  }

  async function handleCancelBusBooking(bookingId) {
    try {
      const data = await apiRequest(`/bookings/bus/${bookingId}/cancel`, { method: 'PATCH' });
      onUserUpdate(data.user);
      await Promise.all([fetchMyTrips(), fetchBuses()]);
      setFeedback({
        type: 'success',
        text: `Ticket cancelled. ₹${data.refunded} (90%) refunded to your OurBook Wallet.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleBookRide(e) {
    e.preventDefault();
    if (!selectedVehicle) return;
    setBookingBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const data = await apiRequest('/bookings/ride', {
        method: 'POST',
        body: JSON.stringify({
          vehicleId: selectedVehicle.id,
          mode: rideMode,
          pickupLocation,
          dropLocation,
          pickupDate: travelDate,
          kmOrDays,
        }),
      });
      setSelectedVehicle(null);
      await fetchMyTrips();
      setActiveTab('trips');
      setFeedback({
        type: 'success',
        text: `Smart Ride ${data.booking.booking_code} requested! The Renter can now accept & dispatch your vehicle.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBookingBusy(false);
    }
  }

  return (
    <div>
      {/* PORTAL MODE SWITCHER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 22 }}>
        <div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700 }}>
            Welcome aboard, {user.name.split(' ')[0]}
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 3 }}>
            Reserve express sleeper buses or book smart EV rides &amp; rentals in real time.
          </p>
        </div>

        <div className="nav-pills">
          <button
            className={`nav-pill ${activeTab === 'buses' ? 'active' : ''}`}
            onClick={() => setActiveTab('buses')}
          >
            <Bus size={16} /> Bus Tickets
          </button>
          <button
            className={`nav-pill ${activeTab === 'rides' ? 'active' : ''}`}
            onClick={() => setActiveTab('rides')}
          >
            <Car size={16} /> Smart Rides &amp; Rentals
          </button>
          <button
            className={`nav-pill ${activeTab === 'trips' ? 'active' : ''}`}
            onClick={() => setActiveTab('trips')}
          >
            <Ticket size={16} /> My Trips ({myBusBookings.length + myRides.length})
          </button>
        </div>
      </div>

      {feedback.text && (
        <div className={feedback.type === 'error' ? 'error-banner' : 'success-banner'}>
          {feedback.text}
        </div>
      )}

      {/* ================= TAB 1: BUS TICKET RESERVATION ================= */}
      {activeTab === 'buses' && (
        <>
          <form
            className="search-command-bar"
            onSubmit={(e) => {
              e.preventDefault();
              fetchBuses();
            }}
          >
            <div className="field-group" style={{ marginBottom: 0 }}>
              <div className="field-label-row">
                <span>From City</span>
              </div>
              <div className="input-box">
                <MapPin size={16} color="#ff4d5a" />
                <input
                  type="text"
                  placeholder="Any origin (e.g. Bengaluru)"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                />
              </div>
            </div>

            <button
              type="button"
              className="swap-btn"
              title="Swap Cities"
              onClick={() => {
                setOrigin(destination);
                setDestination(origin);
              }}
            >
              <ArrowLeftRight size={17} />
            </button>

            <div className="field-group" style={{ marginBottom: 0 }}>
              <div className="field-label-row">
                <span>To City</span>
              </div>
              <div className="input-box">
                <MapPin size={16} color="#06d6a0" />
                <input
                  type="text"
                  placeholder="Any destination (e.g. Hyderabad)"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group" style={{ marginBottom: 0 }}>
              <div className="field-label-row">
                <span>Journey Date</span>
              </div>
              <div className="input-box">
                <Calendar size={16} color="#94a3b8" />
                <input
                  type="date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group" style={{ marginBottom: 0 }}>
              <div className="field-label-row">
                <span>Coach Type</span>
              </div>
              <div className="input-box">
                <select value={busTypeFilter} onChange={(e) => setBusTypeFilter(e.target.value)}>
                  <option value="all">All Coaches</option>
                  <option value="sleeper">AC Sleeper</option>
                  <option value="seater">AC Seater</option>
                  <option value="electric">Electric EV</option>
                </select>
              </div>
            </div>

            <button type="submit" className="btn-primary" style={{ height: 46 }}>
              <Search size={17} /> Search
            </button>
          </form>

          {/* Quick Corridors */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
              Popular Routes:
            </span>
            <button
              className="btn-secondary"
              style={{ height: 30, fontSize: 12, padding: '0 12px' }}
              onClick={() => {
                setOrigin('');
                setDestination('');
                fetchBuses('', '');
              }}
            >
              Show All Routes
            </button>
            {POPULAR_ROUTES.map((r) => (
              <button
                key={`${r.from}-${r.to}`}
                className="btn-secondary"
                style={{ height: 30, fontSize: 12, padding: '0 12px' }}
                onClick={() => {
                  setOrigin(r.from);
                  setDestination(r.to);
                  fetchBuses(r.from, r.to);
                }}
              >
                {r.from} → {r.to}
              </button>
            ))}
          </div>

          {loadingBuses ? (
            <div className="glass-card">Loading live bus schedules...</div>
          ) : buses.length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: 40 }}>
              <Bus size={34} color="#64748b" style={{ marginBottom: 10 }} />
              <div style={{ fontSize: 17, fontWeight: 700 }}>No buses found for this filter</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, marginTop: 6 }}>
                Try clearing origin/destination or click &ldquo;Show All Routes&rdquo; above.
              </p>
            </div>
          ) : (
            buses.map((bus) => {
              const isExpanded = expandedBusId === bus.id;
              const lowerDeck = (bus.seat_layout || []).filter((s) => s.deck === 'lower');
              const upperDeck = (bus.seat_layout || []).filter((s) => s.deck === 'upper');
              const bookedSet = new Set(bus.booked_seats || []);
              const totals = computeSeatTotals(bus);

              return (
                <div key={bus.id} className="bus-card">
                  <div className="bus-card-grid">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <span style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700 }}>
                          {bus.bus_name}
                        </span>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '3px 8px',
                            borderRadius: 999,
                            background: 'rgba(6, 214, 160, 0.14)',
                            color: '#6ee7b7',
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        >
                          <Star size={12} fill="#6ee7b7" /> {bus.rating}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                        {bus.operator_name} · {bus.bus_type}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                        {(bus.amenities || []).map((a) => (
                          <span key={a} className="amenity-chip">
                            {a}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="route-arc">
                      <div>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 19, fontWeight: 700 }}>
                          {bus.departure_time}
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{bus.origin}</div>
                      </div>
                      <div className="route-line">
                        <span className="route-duration-pill">{bus.duration}</span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 19, fontWeight: 700 }}>
                          {bus.arrival_time}
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          {bus.destination}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Starts from</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 800, color: '#fff' }}>
                        ₹{bus.base_price}
                      </div>
                      <div style={{ fontSize: 12, color: '#6ee7b7', marginTop: 2 }}>
                        {bus.available_count} seats left
                      </div>
                    </div>

                    <button
                      className={isExpanded ? 'btn-secondary' : 'btn-primary'}
                      onClick={() => openSeatDrawer(bus)}
                    >
                      {isExpanded ? 'Hide Seats' : 'Select Seats'}
                    </button>
                  </div>

                  {/* EXPANDED DUAL-DECK SEAT MAP & CHECKOUT */}
                  {isExpanded && (
                    <div className="seat-drawer">
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>
                          Interactive Coach Layout ({travelDate})
                        </div>
                        <div className="decks-grid">
                          {[
                            { label: 'Lower Deck', seats: lowerDeck },
                            ...(upperDeck.length > 0 ? [{ label: 'Upper Deck', seats: upperDeck }] : []),
                          ].map((deck) => {
                            const maxCol = Math.max(3, ...deck.seats.map((s) => s.col));
                            return (
                              <div key={deck.label} className="deck-chassis">
                                <div className="deck-header">
                                  <span>{deck.label}</span>
                                  <span>{deck.label === 'Lower Deck' ? '🛞 Driver Front' : '🛏️ Upper Berths'}</span>
                                </div>
                                <div
                                  className="seat-matrix"
                                  style={{ gridTemplateColumns: `repeat(${maxCol}, minmax(0, 1fr))` }}
                                >
                                  {deck.seats.map((seat) => {
                                    const isBooked = bookedSet.has(seat.id);
                                    const isSelected = selectedSeats.includes(seat.id);
                                    return (
                                      <button
                                        key={seat.id}
                                        type="button"
                                        disabled={isBooked}
                                        onClick={() => toggleSeat(seat.id, isBooked)}
                                        className={`seat-btn ${seat.type} ${isBooked ? 'booked' : ''} ${
                                          isSelected ? 'selected' : ''
                                        } ${seat.ladiesOnly ? 'ladies' : ''} ${seat.vip ? 'vip' : ''}`}
                                        title={`${seat.id} (${seat.type}) - ₹${seat.price}${
                                          seat.ladiesOnly ? ' · Ladies Seat' : ''
                                        }`}
                                      >
                                        <span>{seat.id}</span>
                                        <span style={{ fontSize: 10, opacity: 0.85 }}>
                                          {isBooked ? 'SOLD' : `₹${seat.price}`}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="seat-legend">
                          <span>
                            <i className="legend-dot" style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.3)' }} />
                            Available
                          </span>
                          <span>
                            <i className="legend-dot" style={{ background: '#06d6a0' }} />
                            Selected
                          </span>
                          <span>
                            <i className="legend-dot" style={{ background: 'rgba(167,139,250,0.3)', border: '1px solid #a78bfa' }} />
                            Ladies
                          </span>
                          <span>
                            <i className="legend-dot" style={{ background: 'rgba(255,176,32,0.2)', border: '1px solid #ffb020' }} />
                            VIP Front
                          </span>
                          <span>
                            <i className="legend-dot" style={{ background: '#1e293b' }} />
                            Booked
                          </span>
                        </div>
                      </div>

                      {/* CHECKOUT SUMMARY */}
                      <div className="glass-card" style={{ background: 'rgba(7, 10, 18, 0.72)' }}>
                        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>
                          Boarding &amp; Ticket Checkout
                        </div>

                        <div className="field-group">
                          <div className="field-label-row">
                            <span>Boarding Point</span>
                          </div>
                          <div className="input-box">
                            <select value={boardingPoint} onChange={(e) => setBoardingPoint(e.target.value)}>
                              {(bus.boarding_points || []).map((bp) => (
                                <option key={bp.name} value={`${bp.name} (${bp.time})`}>
                                  {bp.name} — {bp.time}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="field-group">
                          <div className="field-label-row">
                            <span>Dropping Point</span>
                          </div>
                          <div className="input-box">
                            <select value={droppingPoint} onChange={(e) => setDroppingPoint(e.target.value)}>
                              {(bus.dropping_points || []).map((dp) => (
                                <option key={dp.name} value={`${dp.name} (${dp.time})`}>
                                  {dp.name} — {dp.time}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                          <div className="field-group">
                            <div className="field-label-row">
                              <span>Promo Code</span>
                            </div>
                            <div className="input-box">
                              <Sparkles size={14} color="#ffb020" />
                              <input
                                type="text"
                                placeholder="OURBOOK10 / FIRST20"
                                value={couponCode}
                                onChange={(e) => setCouponCode(e.target.value)}
                              />
                            </div>
                          </div>
                          <div className="field-group">
                            <div className="field-label-row">
                              <span>Pay Via</span>
                            </div>
                            <div className="input-box">
                              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                                <option value="OurBook Wallet">OurBook Wallet (₹{user.wallet_balance})</option>
                                <option value="UPI Instant">UPI Instant</option>
                                <option value="Card">Debit / Credit Card</option>
                              </select>
                            </div>
                          </div>
                        </div>

                        <div
                          style={{
                            padding: 14,
                            borderRadius: 14,
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid var(--border-subtle)',
                            marginBottom: 14,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Selected Seats</span>
                            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#06d6a0' }}>
                              {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None yet'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 6 }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Fare Subtotal</span>
                            <span>₹{totals.subtotal}</span>
                          </div>
                          {totals.discount > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 6, color: '#6ee7b7' }}>
                              <span>Promo Savings ({couponCode.toUpperCase()})</span>
                              <span>-₹{totals.discount}</span>
                            </div>
                          )}
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 17,
                              fontWeight: 800,
                              marginTop: 10,
                              paddingTop: 10,
                              borderTop: '1px dashed var(--border-strong)',
                            }}
                          >
                            <span>Total Payable</span>
                            <span style={{ fontFamily: 'var(--font-mono)' }}>₹{totals.total}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="btn-primary"
                          style={{ width: '100%' }}
                          disabled={selectedSeats.length === 0 || bookingBusy}
                          onClick={() => handleBookBusSeats(bus)}
                        >
                          {bookingBusy
                            ? 'Confirming Seat(s)...'
                            : `Confirm ${selectedSeats.length || ''} Ticket(s) · ₹${totals.total}`}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </>
      )}

      {/* ================= TAB 2: SMART RIDES & FLEET RENTALS ================= */}
      {activeTab === 'rides' && (
        <div>
          <div className="glass-card" style={{ marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 17, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Zap size={18} color="#06d6a0" /> Smart Rides &amp; Self-Drive Rentals
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                Live vehicles hosted by verified OurBook Renters — book a point-to-point Smart Ride or rent by the day.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <div className="input-box" style={{ height: 40, width: 170 }}>
                <MapPin size={15} color="#06d6a0" />
                <input
                  type="text"
                  placeholder="City (e.g. Bengaluru)"
                  value={vehicleCity}
                  onChange={(e) => setVehicleCity(e.target.value)}
                />
              </div>
              <div className="input-box" style={{ height: 40, width: 165 }}>
                <select value={vehicleCategory} onChange={(e) => setVehicleCategory(e.target.value)}>
                  <option value="all">All Categories</option>
                  <option value="EV Cab">EV Cab</option>
                  <option value="SUV Rental">SUV Rental</option>
                  <option value="Mini Bus">Mini Bus</option>
                  <option value="Two-Wheeler">Two-Wheeler</option>
                </select>
              </div>
              <button className="btn-primary" style={{ height: 40 }} onClick={fetchVehicles}>
                Filter Fleet
              </button>
            </div>
          </div>

          <div className="vehicles-grid">
            {vehicles.map((v) => (
              <div key={v.id} className="vehicle-card">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="amenity-chip" style={{ color: '#38bdf8', borderColor: 'rgba(56,189,248,0.35)' }}>
                      {v.category}
                    </span>
                    <span className={`status-pill status-${v.availability}`}>{v.availability.replace('_', ' ')}</span>
                  </div>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 19, marginTop: 12 }}>{v.title}</h3>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {v.owner_name} · {v.city} · {v.fuel_type} ({v.transmission})
                  </div>
                  <div style={{ display: 'flex', gap: 12, marginTop: 12, fontSize: 12.5, color: '#cbd5e1' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Users size={14} color="#ffb020" /> {v.seats_capacity} Seats
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Star size={14} color="#06d6a0" fill="#06d6a0" /> {v.rating}
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', color: '#94a3b8' }}>{v.registration_no}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
                    {(v.features || []).map((f) => (
                      <span key={f} className="amenity-chip">
                        {f}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '12px 0',
                      borderTop: '1px solid var(--border-subtle)',
                      marginBottom: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>SMART RIDE</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 16 }}>
                        ₹{v.price_per_km}/km
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>FULL DAY RENTAL</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 16, color: '#06d6a0' }}>
                        ₹{v.price_per_day}/day
                      </div>
                    </div>
                  </div>
                  <button
                    className="btn-primary"
                    style={{ width: '100%', height: 42 }}
                    disabled={v.availability !== 'available'}
                    onClick={() => setSelectedVehicle(v)}
                  >
                    {v.availability === 'available' ? 'Book Ride / Rent Vehicle' : 'Currently Unavailable'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {selectedVehicle && (
            <div className="modal-backdrop" onClick={() => setSelectedVehicle(null)}>
              <form
                className="boarding-pass"
                style={{ padding: 26 }}
                onClick={(e) => e.stopPropagation()}
                onSubmit={handleBookRide}
              >
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 21 }}>
                  Book {selectedVehicle.title}
                </h3>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 18 }}>
                  Hosted by {selectedVehicle.owner_name} · {selectedVehicle.city}
                </p>

                <div className="mode-toggle-bar">
                  <button
                    type="button"
                    className={`mode-toggle-btn ${rideMode === 'smart_ride' ? 'active' : ''}`}
                    onClick={() => {
                      setRideMode('smart_ride');
                      setKmOrDays(18);
                    }}
                  >
                    Smart Ride (₹{selectedVehicle.price_per_km}/km)
                  </button>
                  <button
                    type="button"
                    className={`mode-toggle-btn ${rideMode === 'self_rental' ? 'active' : ''}`}
                    onClick={() => {
                      setRideMode('self_rental');
                      setKmOrDays(2);
                    }}
                  >
                    Day Rental (₹{selectedVehicle.price_per_day}/day)
                  </button>
                </div>

                <div className="field-group">
                  <div className="field-label-row">
                    <span>Pickup Location</span>
                  </div>
                  <div className="input-box">
                    <MapPin size={16} color="#ff4d5a" />
                    <input
                      type="text"
                      value={pickupLocation}
                      onChange={(e) => setPickupLocation(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="field-group">
                  <div className="field-label-row">
                    <span>Drop Location / Destination</span>
                  </div>
                  <div className="input-box">
                    <MapPin size={16} color="#06d6a0" />
                    <input
                      type="text"
                      value={dropLocation}
                      onChange={(e) => setDropLocation(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="field-group">
                  <div className="field-label-row">
                    <span>{rideMode === 'smart_ride' ? 'Estimated Distance (km)' : 'Rental Duration (days)'}</span>
                  </div>
                  <div className="input-box">
                    <input
                      type="number"
                      min="1"
                      max="500"
                      value={kmOrDays}
                      onChange={(e) => setKmOrDays(Number(e.target.value))}
                      required
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 14,
                    borderRadius: 12,
                    background: 'rgba(6,214,160,0.08)',
                    border: '1px solid rgba(6,214,160,0.28)',
                    marginBottom: 16,
                  }}
                >
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>Estimated Fare</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 800, color: '#06d6a0' }}>
                    ₹
                    {rideMode === 'self_rental'
                      ? Math.max(1, kmOrDays) * selectedVehicle.price_per_day
                      : Math.max(1, kmOrDays) * selectedVehicle.price_per_km}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => setSelectedVehicle(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary" style={{ flex: 2 }} disabled={bookingBusy}>
                    {bookingBusy ? 'Sending Request...' : 'Confirm Smart Ride'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: MY TRIPS & BOARDING PASSES ================= */}
      {activeTab === 'trips' && (
        <div className="split-2">
          <div className="glass-card">
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bus size={18} color="#ff4d5a" /> Bus Reservations ({myBusBookings.length})
            </h3>
            {myBusBookings.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>No bus tickets booked yet.</p>
            ) : (
              myBusBookings.map((b) => (
                <div
                  key={b.id}
                  style={{
                    padding: 16,
                    borderRadius: 16,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-subtle)',
                    marginBottom: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#ffb020' }}>
                      {b.pnr}
                    </span>
                    <span className={`status-pill status-${b.status}`}>{b.status}</span>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700, marginTop: 8 }}>
                    {b.origin} → {b.destination}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                    {b.bus_name} · {b.travel_date} · Seats: {(b.seats || []).join(', ')}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>₹{b.total_amount}</span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn-secondary" style={{ height: 34 }} onClick={() => setActiveTicket(b)}>
                        View QR Pass
                      </button>
                      {b.status === 'confirmed' && (
                        <button
                          className="btn-secondary"
                          style={{ height: 34, color: '#fda4af', borderColor: 'rgba(255,77,90,0.4)' }}
                          onClick={() => handleCancelBusBooking(b.id)}
                        >
                          <XCircle size={14} /> Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="glass-card">
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Car size={18} color="#06d6a0" /> Smart Rides &amp; Rentals ({myRides.length})
            </h3>
            {myRides.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>No smart rides booked yet.</p>
            ) : (
              myRides.map((r) => (
                <div
                  key={r.id}
                  style={{
                    padding: 16,
                    borderRadius: 16,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-subtle)',
                    marginBottom: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#38bdf8' }}>
                      {r.booking_code}
                    </span>
                    <span className={`status-pill status-${r.status}`}>{r.status.replace('_', ' ')}</span>
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700, marginTop: 8 }}>
                    {r.vehicle_title} ({r.category})
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {r.pickup_location} → {r.drop_location} ({r.duration_or_km})
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 13 }}>
                    <span style={{ color: '#94a3b8' }}>Partner: {r.owner_name}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#06d6a0' }}>
                      ₹{r.estimated_fare}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <TicketModal booking={activeTicket} onClose={() => setActiveTicket(null)} />
    </div>
  );
}
