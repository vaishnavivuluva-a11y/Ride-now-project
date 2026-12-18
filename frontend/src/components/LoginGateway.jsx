import React, { useState } from 'react';
import {
  User,
  Bus,
  Car,
  Mail,
  Phone,
  Lock,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  QrCode,
  TrendingUp,
  Gauge,
  Building2,
  MapPin,
} from 'lucide-react';
import OurBookLogo from './OurBookLogo.jsx';
import { apiRequest, setStoredToken } from '../api.js';

const ROLE_CONFIG = {
  customer: {
    label: 'Customer',
    shortDesc: 'Book Buses & Rides',
    badge: 'PASSENGER & RIDER PORTAL',
    headline: 'Reserve express sleeper buses & smart rides in one pass.',
    description:
      'Pick exact lower/upper deck berths with live seat availability, unlock instant QR boarding passes, or hail eco-friendly city cabs and outstation rentals.',
    features: [
      { icon: Bus, text: 'Interactive 2-Deck Bus Seat Map' },
      { icon: QrCode, text: 'Instant PNR & QR Boarding Pass' },
      { icon: Car, text: 'Smart EV Rides & Fleet Rentals' },
      { icon: ShieldCheck, text: '90% Instant Wallet Cancellation' },
    ],
    demoIdentifierEmail: 'customer@ourbook.in',
    demoIdentifierPhone: '9876543210',
    demoPassword: 'password123',
  },
  seller: {
    label: 'Seller',
    shortDesc: 'Bus Operator Hub',
    badge: 'BUS OPERATOR & TICKET SELLER',
    headline: 'Command your bus fleet, routes, and live ticket manifests.',
    description:
      'Launch new AC Sleeper or Seater schedules, monitor real-time seat occupancy, verify passenger PNRs at the boarding gate, and track payouts effortlessly.',
    features: [
      { icon: Bus, text: 'Publish New Intercity Bus Routes' },
      { icon: TrendingUp, text: 'Live Revenue & Seat Occupancy' },
      { icon: QrCode, text: '1-Click PNR Boarding Verification' },
      { icon: ShieldCheck, text: 'Automated Net Ticket Settlements' },
    ],
    demoIdentifierEmail: 'seller@ourbook.in',
    demoIdentifierPhone: '9876543211',
    demoPassword: 'password123',
  },
  renter: {
    label: 'Renter',
    shortDesc: 'Fleet & Ride Partner',
    badge: 'VEHICLE RENTER & RIDE PARTNER',
    headline: 'Monetize every EV cab, SUV, and shuttle on OurBook RideNow.',
    description:
      'List your vehicles for per-km smart rides or daily self-rentals, control real-time availability, and accept incoming customer ride requests on the fly.',
    features: [
      { icon: Car, text: 'List EVs, SUVs, Mini-Buses & Scooters' },
      { icon: Gauge, text: 'Live Available / On-Trip Controls' },
      { icon: Sparkles, text: 'Accept & Dispatch Ride Requests' },
      { icon: TrendingUp, text: 'Instant Wallet Payout on Completion' },
    ],
    demoIdentifierEmail: 'renter@ourbook.in',
    demoIdentifierPhone: '9876543212',
    demoPassword: 'password123',
  },
};

export default function LoginGateway({ onAuthenticated }) {
  const [role, setRole] = useState('customer');
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [loginMethod, setLoginMethod] = useState('email'); // 'email' | 'phone'

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [name, setName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [city, setCity] = useState('Bengaluru');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const activeRole = ROLE_CONFIG[role];

  function handleRoleSwitch(nextRole) {
    setRole(nextRole);
    setError('');
  }

  function fillDemoCredentials() {
    setAuthMode('login');
    setIdentifier(
      loginMethod === 'email'
        ? activeRole.demoIdentifierEmail
        : activeRole.demoIdentifierPhone
    );
    setPassword(activeRole.demoPassword);
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (authMode === 'login') {
        const data = await apiRequest('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier, password, role }),
        });
        setStoredToken(data.token);
        onAuthenticated(data.user);
      } else {
        const data = await apiRequest('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name,
            email: regEmail || undefined,
            phone: regPhone || undefined,
            password,
            role,
            company_name: role !== 'customer' ? companyName : undefined,
            city,
          }),
        });
        setStoredToken(data.token);
        onAuthenticated(data.user);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`theme-${role}`}>
      <div className="auth-shell">
        {/* LEFT BRAND & DYNAMIC ROLE HERO */}
        <section className="auth-hero-panel">
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <OurBookLogo size={48} showTagline />
              <span className="auth-hero-eyebrow">
                <Sparkles size={14} /> {activeRole.badge}
              </span>
            </div>

            <h1 className="auth-hero-title">{activeRole.headline}</h1>
            <p className="auth-hero-desc">{activeRole.description}</p>

            <div className="role-showcase-card">
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--role-accent)', letterSpacing: '0.06em' }}>
                WHAT YOU UNLOCK AS {activeRole.label.toUpperCase()}
              </div>
              <div className="role-showcase-grid">
                {activeRole.features.map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div key={feat.text} className="role-feature-pill">
                      <Icon size={16} color="var(--role-accent)" style={{ flexShrink: 0 }} />
                      <span>{feat.text}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="auth-stats-strip">
            <div>
              <div className="auth-stat-val">3-in-1</div>
              <div className="auth-stat-lbl">Customer · Seller · Renter</div>
            </div>
            <div>
              <div className="auth-stat-val">Dual-Deck</div>
              <div className="auth-stat-lbl">Live Sleeper &amp; Seater Maps</div>
            </div>
            <div>
              <div className="auth-stat-val">Zero-Wait</div>
              <div className="auth-stat-lbl">Instant QR Pass &amp; Smart Rides</div>
            </div>
          </div>
        </section>

        {/* RIGHT 3-ROLE LOGIN / REGISTER PANEL */}
        <section className="auth-form-panel">
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', letterSpacing: '0.06em', marginBottom: 10 }}>
              1. SELECT YOUR PORTAL ROLE
            </div>
            <div className="role-selector-tabs">
              <button
                type="button"
                className={`role-tab-btn ${role === 'customer' ? 'active' : ''}`}
                onClick={() => handleRoleSwitch('customer')}
              >
                <User size={19} color={role === 'customer' ? '#ff4d5a' : '#94a3b8'} />
                <div className="role-tab-title">Customer</div>
                <div className="role-tab-sub">Traveler &amp; Rider</div>
              </button>

              <button
                type="button"
                className={`role-tab-btn ${role === 'seller' ? 'active' : ''}`}
                onClick={() => handleRoleSwitch('seller')}
              >
                <Bus size={19} color={role === 'seller' ? '#ffb020' : '#94a3b8'} />
                <div className="role-tab-title">Seller</div>
                <div className="role-tab-sub">Bus Operator</div>
              </button>

              <button
                type="button"
                className={`role-tab-btn ${role === 'renter' ? 'active' : ''}`}
                onClick={() => handleRoleSwitch('renter')}
              >
                <Car size={19} color={role === 'renter' ? '#06d6a0' : '#94a3b8'} />
                <div className="role-tab-title">Renter</div>
                <div className="role-tab-sub">Fleet &amp; Ride Owner</div>
              </button>
            </div>
          </div>

          <div className="mode-toggle-bar">
            <button
              type="button"
              className={`mode-toggle-btn ${authMode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setAuthMode('login');
                setError('');
              }}
            >
              Sign In to {activeRole.label}
            </button>
            <button
              type="button"
              className={`mode-toggle-btn ${authMode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setAuthMode('register');
                setError('');
              }}
            >
              Create {activeRole.label} Account
            </button>
          </div>

          {error && <div className="error-banner">{error}</div>}

          <form onSubmit={handleSubmit}>
            {authMode === 'login' ? (
              <>
                <div className="field-group">
                  <div className="field-label-row">
                    <span>
                      {loginMethod === 'email' ? 'Email Address' : 'Phone Number'}
                    </span>
                    <div className="identifier-toggle">
                      <button
                        type="button"
                        className={`identifier-pill ${loginMethod === 'email' ? 'active' : ''}`}
                        onClick={() => {
                          setLoginMethod('email');
                          setIdentifier('');
                        }}
                      >
                        <Mail size={11} /> Email
                      </button>
                      <button
                        type="button"
                        className={`identifier-pill ${loginMethod === 'phone' ? 'active' : ''}`}
                        onClick={() => {
                          setLoginMethod('phone');
                          setIdentifier('');
                        }}
                      >
                        <Phone size={11} /> Phone
                      </button>
                    </div>
                  </div>
                  <div className="input-box">
                    {loginMethod === 'email' ? (
                      <Mail size={17} color="#94a3b8" />
                    ) : (
                      <span className="prefix-chip">+91</span>
                    )}
                    <input
                      type={loginMethod === 'email' ? 'email' : 'tel'}
                      placeholder={
                        loginMethod === 'email'
                          ? activeRole.demoIdentifierEmail
                          : activeRole.demoIdentifierPhone
                      }
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="field-group">
                  <div className="field-label-row">
                    <span>Password</span>
                  </div>
                  <div className="input-box">
                    <Lock size={17} color="#94a3b8" />
                    <input
                      type="password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="field-group">
                  <div className="field-label-row">
                    <span>Full Name</span>
                  </div>
                  <div className="input-box">
                    <User size={17} color="#94a3b8" />
                    <input
                      type="text"
                      placeholder="e.g., Priya Nair"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="field-group">
                    <div className="field-label-row">
                      <span>Email Address</span>
                    </div>
                    <div className="input-box">
                      <Mail size={16} color="#94a3b8" />
                      <input
                        type="email"
                        placeholder="you@example.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="field-group">
                    <div className="field-label-row">
                      <span>Phone Number</span>
                    </div>
                    <div className="input-box">
                      <span className="prefix-chip">+91</span>
                      <input
                        type="tel"
                        placeholder="9876543210"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {role !== 'customer' && (
                  <div className="field-group">
                    <div className="field-label-row">
                      <span>
                        {role === 'seller' ? 'Bus Travels / Agency Name' : 'Fleet / Rental Brand Name'}
                      </span>
                    </div>
                    <div className="input-box">
                      <Building2 size={16} color="#94a3b8" />
                      <input
                        type="text"
                        placeholder={
                          role === 'seller' ? 'e.g., Skyline Express Travels' : 'e.g., EcoVolt Fleet'
                        }
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="field-group">
                    <div className="field-label-row">
                      <span>Base City</span>
                    </div>
                    <div className="input-box">
                      <MapPin size={16} color="#94a3b8" />
                      <input
                        type="text"
                        placeholder="Bengaluru"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="field-group">
                    <div className="field-label-row">
                      <span>Create Password</span>
                    </div>
                    <div className="input-box">
                      <Lock size={16} color="#94a3b8" />
                      <input
                        type="password"
                        placeholder="Min 6 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              className="btn-primary"
              style={{ width: '100%', marginTop: 6 }}
              disabled={loading}
            >
              {loading
                ? 'Authenticating...'
                : authMode === 'login'
                ? `Continue as ${activeRole.label}`
                : `Launch ${activeRole.label} Account`}
              <ArrowRight size={18} />
            </button>
          </form>

          <div className="demo-box">
            <div style={{ fontSize: 12, lineHeight: 1.5 }}>
              <div style={{ fontWeight: 700, color: '#e2e8f0' }}>
                Quick {activeRole.label} Demo Access
              </div>
              <div style={{ color: '#94a3b8', fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                {loginMethod === 'email'
                  ? activeRole.demoIdentifierEmail
                  : `+91 ${activeRole.demoIdentifierPhone}`}{' '}
                · pass: {activeRole.demoPassword}
              </div>
            </div>
            <button type="button" className="btn-secondary" onClick={fillDemoCredentials}>
              Auto-Fill
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
