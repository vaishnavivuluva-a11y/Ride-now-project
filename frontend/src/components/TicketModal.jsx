import React from 'react';
import { X, Printer, CheckCircle2, MapPin, Calendar, Armchair } from 'lucide-react';
import OurBookLogo from './OurBookLogo.jsx';

function DeterministicQrSvg({ value }) {
  const size = 9;
  const cells = [];
  let seed = 0;
  for (let i = 0; i < value.length; i++) {
    seed = (seed * 31 + value.charCodeAt(i)) % 999983;
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      const pseudo = ((seed + r * 17 + c * 29 + r * c * 7) % 11) > 4;
      if (isCorner || pseudo) {
        cells.push(
          <rect
            key={`${r}-${c}`}
            x={c * 10 + 5}
            y={r * 10 + 5}
            width="8"
            height="8"
            rx="1.5"
            fill="#f8fafc"
          />
        );
      }
    }
  }

  return (
    <svg
      width="96"
      height="96"
      viewBox="0 0 100 100"
      style={{
        background: '#070a12',
        borderRadius: 12,
        border: '1px solid rgba(255,255,255,0.16)',
        padding: 4,
      }}
      aria-label={`QR Code for ${value}`}
    >
      {cells}
    </svg>
  );
}

export default function TicketModal({ booking, onClose }) {
  if (!booking) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="boarding-pass" onClick={(e) => e.stopPropagation()}>
        <div className="boarding-pass-top">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <OurBookLogo size={34} showTagline={false} compact />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className={`status-pill status-${booking.status}`}>
                <CheckCircle2 size={12} /> {booking.status}
              </span>
              <button
                onClick={onClose}
                className="btn-secondary"
                style={{ width: 34, height: 34, padding: 0, borderRadius: 10 }}
                aria-label="Close ticket"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              marginTop: 18,
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: '#94a3b8', letterSpacing: '0.08em' }}>
                BOARDING PASS · PNR
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 24,
                  fontWeight: 700,
                  color: '#ffb020',
                }}
              >
                {booking.pnr}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{booking.bus_name}</div>
              <div style={{ fontSize: 12, color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                {booking.operator_name} · {booking.bus_number}
              </div>
            </div>
          </div>
        </div>

        <div className="boarding-pass-body">
          <div className="route-arc" style={{ marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--font-display)' }}>
                {booking.origin}
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                {booking.departure_time}
              </div>
            </div>
            <div className="route-line">
              <span className="route-duration-pill">{booking.travel_date}</span>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--font-display)' }}>
                {booking.destination}
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                {booking.arrival_time}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto',
              gap: 18,
              alignItems: 'center',
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 16,
              padding: 16,
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <div style={{ fontSize: 11, color: '#64748b' }}>PASSENGER</div>
                <div style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                  {booking.passenger_name}
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{booking.passenger_phone}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#64748b' }}>SEAT(S)</div>
                <div
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: '#06d6a0',
                    fontFamily: 'var(--font-mono)',
                    marginTop: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Armchair size={15} /> {(booking.seats || []).join(', ')}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#64748b' }}>BOARDING POINT</div>
                <div style={{ fontSize: 12.5, marginTop: 2, display: 'flex', gap: 4 }}>
                  <MapPin size={13} color="#ff4d5a" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{booking.boarding_point}</span>
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#64748b' }}>TOTAL PAID</div>
                <div
                  style={{
                    fontSize: 16,
                    fontWeight: 800,
                    fontFamily: 'var(--font-mono)',
                    color: '#fff',
                    marginTop: 2,
                  }}
                >
                  ₹{booking.total_amount}
                </div>
              </div>
            </div>
            <DeterministicQrSvg value={`${booking.pnr}-${booking.travel_date}`} />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: 18,
            }}
          >
            <span style={{ fontSize: 12, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Calendar size={14} /> Show this pass at boarding gate
            </span>
            <button className="btn-secondary" onClick={() => window.print()}>
              <Printer size={15} /> Print Ticket
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
