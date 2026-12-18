import React, { useEffect, useState } from 'react';
import {
  Car,
  PlusCircle,
  Gauge,
  TrendingUp,
  CheckCircle2,
  Play,
  Flag,
  XCircle,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api.js';

export default function RenterPortal({ user, onUserUpdate }) {
  const [vehicles, setVehicles] = useState([]);
  const [requests, setRequests] = useState([]);
  const [earnings, setEarnings] = useState(0);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Add Vehicle Form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('EV Cab');
  const [city, setCity] = useState(user.city || 'Bengaluru');
  const [registrationNo, setRegistrationNo] = useState('');
  const [seatsCapacity, setSeatsCapacity] = useState(4);
  const [fuelType, setFuelType] = useState('Electric');
  const [transmission, setTransmission] = useState('Automatic');
  const [pricePerKm, setPricePerKm] = useState(18);
  const [pricePerDay, setPricePerDay] = useState(2600);
  const [submitting, setSubmitting] = useState(false);

  async function loadRenterData() {
    try {
      const data = await apiRequest('/renter/fleet');
      setVehicles(data.vehicles || []);
      setRequests(data.requests || []);
      setEarnings(data.earnings || 0);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  useEffect(() => {
    loadRenterData();
  }, []);

  async function handleAddVehicle(e) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      await apiRequest('/vehicles', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          city,
          registration_no: registrationNo,
          seats_capacity: Number(seatsCapacity),
          fuel_type: fuelType,
          transmission,
          price_per_km: Number(pricePerKm),
          price_per_day: Number(pricePerDay),
        }),
      });
      setTitle('');
      setRegistrationNo('');
      await loadRenterData();
      setFeedback({
        type: 'success',
        text: `Vehicle "${title}" added to OurBook RideNow! Customers can book it now.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function changeAvailability(vehicleId, availability) {
    try {
      await apiRequest(`/vehicles/${vehicleId}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ availability }),
      });
      await loadRenterData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function updateRideStatus(rideId, status) {
    try {
      await apiRequest(`/renter/rides/${rideId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const meData = await apiRequest('/auth/me');
      onUserUpdate(meData.user);
      await loadRenterData();
      setFeedback({
        type: 'success',
        text: `Ride request updated to "${status.replace('_', ' ')}".`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  const availableCount = vehicles.filter((v) => v.availability === 'available').length;
  const pendingCount = requests.filter((r) => r.status === 'requested').length;

  return (
    <div>
      <div style={{ marginBottom: 22 }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700 }}>
          {user.company_name || `${user.name} Fleet`} · Renter Hub
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 3 }}>
          List EV cabs, SUVs, mini-buses, and two-wheelers for smart rides and rentals, and dispatch customer trips.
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
            <span>Fleet Vehicles</span>
            <Car size={16} color="#06d6a0" />
          </div>
          <div className="stat-card-value">{vehicles.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">
            <span>Ready for Dispatch</span>
            <Gauge size={16} color="#38bdf8" />
          </div>
          <div className="stat-card-value" style={{ color: '#06d6a0' }}>
            {availableCount}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">
            <span>Pending Ride Requests</span>
            <Users size={16} color="#ffb020" />
          </div>
          <div className="stat-card-value" style={{ color: '#ffb020' }}>
            {pendingCount}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">
            <span>Projected Fleet Earnings</span>
            <TrendingUp size={16} color="#06d6a0" />
          </div>
          <div className="stat-card-value" style={{ color: '#06d6a0' }}>
            ₹{earnings.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      <div className="split-2" style={{ marginBottom: 24 }}>
        {/* ADD VEHICLE */}
        <form className="glass-card" onSubmit={handleAddVehicle}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <PlusCircle size={18} color="#06d6a0" /> List New Smart Ride / Rental Vehicle
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.7fr', gap: 12 }}>
            <div className="field-group">
              <div className="field-label-row">
                <span>Vehicle Model Title</span>
              </div>
              <div className="input-box">
                <input
                  type="text"
                  placeholder="e.g. MG ZS EV Exclusive"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="field-group">
              <div className="field-label-row">
                <span>Reg. Plate</span>
              </div>
              <div className="input-box">
                <input
                  type="text"
                  placeholder="KA-02-EV-7788"
                  value={registrationNo}
                  onChange={(e) => setRegistrationNo(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div className="field-group">
              <div className="field-label-row">
                <span>Category</span>
              </div>
              <div className="input-box">
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="EV Cab">EV Cab</option>
                  <option value="SUV Rental">SUV Rental</option>
                  <option value="Mini Bus">Mini Bus</option>
                  <option value="Smart Shuttle">Smart Shuttle</option>
                  <option value="Two-Wheeler">Two-Wheeler</option>
                </select>
              </div>
            </div>
            <div className="field-group">
              <div className="field-label-row">
                <span>City</span>
              </div>
              <div className="input-box">
                <input type="text" value={city} onChange={(e) => setCity(e.target.value)} required />
              </div>
            </div>
            <div className="field-group">
              <div className="field-label-row">
                <span>Seats</span>
              </div>
              <div className="input-box">
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={seatsCapacity}
                  onChange={(e) => setSeatsCapacity(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field-group">
              <div className="field-label-row">
                <span>Fuel Type</span>
              </div>
              <div className="input-box">
                <select value={fuelType} onChange={(e) => setFuelType(e.target.value)}>
                  <option value="Electric">Electric (EV)</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Diesel">Diesel</option>
                  <option value="Petrol">Petrol</option>
                </select>
              </div>
            </div>
            <div className="field-group">
              <div className="field-label-row">
                <span>Transmission</span>
              </div>
              <div className="input-box">
                <select value={transmission} onChange={(e) => setTransmission(e.target.value)}>
                  <option value="Automatic">Automatic</option>
                  <option value="Manual">Manual</option>
                </select>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field-group">
              <div className="field-label-row">
                <span>Smart Ride Rate (₹/km)</span>
              </div>
              <div className="input-box">
                <input type="number" min="5" value={pricePerKm} onChange={(e) => setPricePerKm(e.target.value)} required />
              </div>
            </div>
            <div className="field-group">
              <div className="field-label-row">
                <span>Rental Rate (₹/day)</span>
              </div>
              <div className="input-box">
                <input type="number" min="200" value={pricePerDay} onChange={(e) => setPricePerDay(e.target.value)} required />
              </div>
            </div>
          </div>

          <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Adding Vehicle...' : 'Publish Vehicle to OurBook'}
          </button>
        </form>

        {/* FLEET INVENTORY */}
        <div className="glass-card">
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, marginBottom: 16 }}>
            Your Fleet Availability ({vehicles.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 430, overflowY: 'auto' }}>
            {vehicles.map((v) => (
              <div
                key={v.id}
                style={{
                  padding: 15,
                  borderRadius: 15,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{v.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                      {v.registration_no} · {v.city} · ₹{v.price_per_km}/km · ₹{v.price_per_day}/day
                    </div>
                  </div>
                  <span className={`status-pill status-${v.availability}`}>
                    {v.availability.replace('_', ' ')}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  {['available', 'on_trip', 'maintenance'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      className="btn-secondary"
                      style={{
                        height: 30,
                        fontSize: 11.5,
                        padding: '0 10px',
                        borderColor: v.availability === st ? '#06d6a0' : undefined,
                        color: v.availability === st ? '#06d6a0' : undefined,
                      }}
                      onClick={() => changeAvailability(v.id, st)}
                    >
                      Set {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* INCOMING RIDE & RENTAL REQUESTS */}
      <div className="glass-card">
        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, marginBottom: 16 }}>
          Incoming Smart Ride &amp; Rental Dispatch Queue ({requests.length})
        </h3>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Customer</th>
                <th>Vehicle</th>
                <th>Route &amp; Mode</th>
                <th>Est. Fare</th>
                <th>Status</th>
                <th>Dispatch Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No ride requests yet. Customers can book your vehicles under Smart Rides &amp; Rentals.
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#38bdf8' }}>
                      {r.booking_code}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.customer_name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{r.customer_phone}</div>
                    </td>
                    <td>
                      <div>{r.vehicle_title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                        {r.registration_no}
                      </div>
                    </td>
                    <td>
                      <div>{r.pickup_location} → {r.drop_location}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {r.mode === 'self_rental' ? 'Day Rental' : 'Smart Ride'} · {r.duration_or_km}
                      </div>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#06d6a0' }}>
                      ₹{r.estimated_fare}
                    </td>
                    <td>
                      <span className={`status-pill status-${r.status}`}>{r.status.replace('_', ' ')}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {r.status === 'requested' && (
                          <>
                            <button
                              className="btn-secondary"
                              style={{ height: 30, fontSize: 12, padding: '0 10px' }}
                              onClick={() => updateRideStatus(r.id, 'accepted')}
                            >
                              <CheckCircle2 size={13} color="#06d6a0" /> Accept
                            </button>
                            <button
                              className="btn-secondary"
                              style={{ height: 30, fontSize: 12, padding: '0 10px' }}
                              onClick={() => updateRideStatus(r.id, 'cancelled')}
                            >
                              <XCircle size={13} color="#ff4d5a" /> Decline
                            </button>
                          </>
                        )}
                        {r.status === 'accepted' && (
                          <button
                            className="btn-secondary"
                            style={{ height: 30, fontSize: 12, padding: '0 10px' }}
                            onClick={() => updateRideStatus(r.id, 'in_progress')}
                          >
                            <Play size={13} color="#ffb020" /> Start Trip
                          </button>
                        )}
                        {r.status === 'in_progress' && (
                          <button
                            className="btn-secondary"
                            style={{ height: 30, fontSize: 12, padding: '0 10px' }}
                            onClick={() => updateRideStatus(r.id, 'completed')}
                          >
                            <Flag size={13} color="#06d6a0" /> Complete &amp; Collect
                          </button>
                        )}
                        {(r.status === 'completed' || r.status === 'cancelled') && (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Closed</span>
                        )}
                      </div>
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
