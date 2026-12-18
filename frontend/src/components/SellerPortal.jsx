import React, { useEffect, useState } from 'react';
import {
  Bus,
  PlusCircle,
  TrendingUp,
  Ticket,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Search,
} from 'lucide-react';
import { apiRequest } from '../api.js';

export default function SellerPortal({ user }) {
  const [buses, setBuses] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [pnrLookup, setPnrLookup] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // New Bus Form
  const [busName, setBusName] = useState('');
  const [busNumber, setBusNumber] = useState('');
  const [origin, setOrigin] = useState('Bengaluru');
  const [destination, setDestination] = useState('Kochi');
  const [departureTime, setDepartureTime] = useState('21:00');
  const [arrivalTime, setArrivalTime] = useState('06:30');
  const [duration, setDuration] = useState('9h 30m');
  const [basePrice, setBasePrice] = useState(1150);
  const [layoutKind, setLayoutKind] = useState('sleeper');
  const [submitting, setSubmitting] = useState(false);

  async function loadSellerData() {
    try {
      const [bData, tData] = await Promise.all([
        apiRequest('/seller/buses'),
        apiRequest('/seller/bookings'),
      ]);
      setBuses(bData.buses || []);
      setBookings(tData.bookings || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  useEffect(() => {
    loadSellerData();
  }, []);

  async function handlePublishBus(e) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      await apiRequest('/buses', {
        method: 'POST',
        body: JSON.stringify({
          bus_name: busName,
          bus_number: busNumber,
          origin,
          destination,
          departure_time: departureTime,
          arrival_time: arrivalTime,
          duration,
          base_price: Number(basePrice),
          layout_kind: layoutKind,
        }),
      });
      setBusName('');
      setBusNumber('');
      await loadSellerData();
      setFeedback({
        type: 'success',
        text: `Published "${busName}" (${origin} → ${destination}). Customers can now book seats immediately!`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleBusStatus(bus) {
    const next = bus.status === 'active' ? 'paused' : 'active';
    try {
      await apiRequest(`/buses/${bus.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      await loadSellerData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function verifyPnr(pnr) {
    try {
      await apiRequest(`/seller/bookings/${pnr}/verify`, { method: 'PATCH' });
      await loadSellerData();
      setFeedback({ type: 'success', text: `PNR ${pnr} verified & marked as BOARDED.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  const totalRevenue = buses.reduce((sum, b) => sum + Number(b.revenue || 0), 0);
  const totalTickets = bookings.filter((b) => b.status !== 'cancelled').length;
  const activeCount = buses.filter((b) => b.status === 'active').length;

  const filteredBookings = bookings.filter((b) =>
    pnrLookup ? b.pnr.toLowerCase().includes(pnrLookup.toLowerCase()) : true
  );

  return (
    <div>
      <div style={{ marginBottom: 22 }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700 }}>
          {user.company_name || `${user.name} Travels`} · Seller Hub
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 3 }}>
          Manage bus schedules, monitor live seat occupancy, and verify passenger PNRs at boarding.
        </p>
      </div>

      {feedback.text && (
        <div className={feedback.type === 'error' ? 'error-banner' : 'success-banner'}>
          {feedback.text}
        </div>
      )}

      {/* STATS */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-card-label">
            <span>Gross Ticket Sales</span>
            <TrendingUp size={16} color="#ffb020" />
          </div>
          <div className="stat-card-value" style={{ color: '#ffb020' }}>
            ₹{totalRevenue.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">
            <span>Active Bus Routes</span>
            <Bus size={16} color="#06d6a0" />
          </div>
          <div className="stat-card-value">{activeCount} / {buses.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">
            <span>Confirmed Tickets</span>
            <Ticket size={16} color="#38bdf8" />
          </div>
          <div className="stat-card-value">{totalTickets}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">
            <span>Operator Payout Wallet</span>
            <CheckCircle2 size={16} color="#06d6a0" />
          </div>
          <div className="stat-card-value" style={{ color: '#06d6a0' }}>
            ₹{Number(user.wallet_balance || 0).toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      <div className="split-2" style={{ marginBottom: 24 }}>
        {/* PUBLISH NEW BUS SCHEDULE */}
        <form className="glass-card" onSubmit={handlePublishBus}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <PlusCircle size={18} color="#ffb020" /> Publish New Bus Route
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.7fr', gap: 12 }}>
            <div className="field-group">
              <div className="field-label-row">
                <span>Coach / Bus Name</span>
              </div>
              <div className="input-box">
                <input
                  type="text"
                  placeholder="e.g. OurBook Royal Sleeper"
                  value={busName}
                  onChange={(e) => setBusName(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="field-group">
              <div className="field-label-row">
                <span>Bus Reg No.</span>
              </div>
              <div className="input-box">
                <input
                  type="text"
                  placeholder="KA-01-OB-1122"
                  value={busNumber}
                  onChange={(e) => setBusNumber(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field-group">
              <div className="field-label-row">
                <span>Origin City</span>
              </div>
              <div className="input-box">
                <input type="text" value={origin} onChange={(e) => setOrigin(e.target.value)} required />
              </div>
            </div>
            <div className="field-group">
              <div className="field-label-row">
                <span>Destination City</span>
              </div>
              <div className="input-box">
                <input type="text" value={destination} onChange={(e) => setDestination(e.target.value)} required />
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div className="field-group">
              <div className="field-label-row">
                <span>Departure</span>
              </div>
              <div className="input-box">
                <input type="time" value={departureTime} onChange={(e) => setDepartureTime(e.target.value)} required />
              </div>
            </div>
            <div className="field-group">
              <div className="field-label-row">
                <span>Arrival</span>
              </div>
              <div className="input-box">
                <input type="time" value={arrivalTime} onChange={(e) => setArrivalTime(e.target.value)} required />
              </div>
            </div>
            <div className="field-group">
              <div className="field-label-row">
                <span>Duration</span>
              </div>
              <div className="input-box">
                <input type="text" value={duration} onChange={(e) => setDuration(e.target.value)} required />
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field-group">
              <div className="field-label-row">
                <span>Base Seat Price (₹)</span>
              </div>
              <div className="input-box">
                <input type="number" min="150" value={basePrice} onChange={(e) => setBasePrice(e.target.value)} required />
              </div>
            </div>
            <div className="field-group">
              <div className="field-label-row">
                <span>Coach Layout</span>
              </div>
              <div className="input-box">
                <select value={layoutKind} onChange={(e) => setLayoutKind(e.target.value)}>
                  <option value="sleeper">Dual-Deck Sleeper (2+1)</option>
                  <option value="seater">Express AC Seater (2+2)</option>
                </select>
              </div>
            </div>
          </div>

          <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Publishing...' : 'Launch Bus Route Live'}
          </button>
        </form>

        {/* SELLER FLEET LIST */}
        <div className="glass-card">
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, marginBottom: 16 }}>
            Your Published Bus Schedules ({buses.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 430, overflowY: 'auto' }}>
            {buses.map((b) => (
              <div
                key={b.id}
                style={{
                  padding: 15,
                  borderRadius: 15,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{b.bus_name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                      {b.bus_number} · {b.origin} → {b.destination} ({b.departure_time})
                    </div>
                  </div>
                  <button className="btn-secondary" style={{ height: 32 }} onClick={() => toggleBusStatus(b)}>
                    {b.status === 'active' ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                    {b.status === 'active' ? 'Pause' : 'Activate'}
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 12.5 }}>
                  <span className={`status-pill status-${b.status}`}>{b.status}</span>
                  <span>
                    Today: <strong>{b.booked_today}</strong> / {b.total_seats} seats booked ·{' '}
                    <strong style={{ color: '#ffb020' }}>₹{b.revenue}</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* PASSENGER MANIFEST & PNR GATE CHECK */}
      <div className="glass-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>
            Live Passenger Manifest &amp; PNR Boarding Gate
          </h3>
          <div className="input-box" style={{ height: 38, width: 250 }}>
            <Search size={15} color="#94a3b8" />
            <input
              type="text"
              placeholder="Search PNR (e.g. OB-960412)"
              value={pnrLookup}
              onChange={(e) => setPnrLookup(e.target.value)}
            />
          </div>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>PNR</th>
                <th>Passenger</th>
                <th>Bus &amp; Route</th>
                <th>Seats</th>
                <th>Fare</th>
                <th>Status</th>
                <th>Gate Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No matching reservations yet.
                  </td>
                </tr>
              ) : (
                filteredBookings.map((bk) => (
                  <tr key={bk.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#ffb020' }}>
                      {bk.pnr}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{bk.passenger_name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{bk.passenger_phone}</div>
                    </td>
                    <td>
                      <div>{bk.bus_name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {bk.origin} → {bk.destination} ({bk.travel_date})
                      </div>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: '#06d6a0' }}>
                      {(bk.seats || []).join(', ')}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>₹{bk.total_amount}</td>
                    <td>
                      <span className={`status-pill status-${bk.status}`}>{bk.status}</span>
                    </td>
                    <td>
                      {bk.status === 'confirmed' ? (
                        <button
                          className="btn-secondary"
                          style={{ height: 32, fontSize: 12 }}
                          onClick={() => verifyPnr(bk.pnr)}
                        >
                          <CheckCircle2 size={14} color="#06d6a0" /> Verify &amp; Board
                        </button>
                      ) : (
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
