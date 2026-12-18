import React, { useEffect, useState } from 'react';
import { LogOut, Wallet, Plus } from 'lucide-react';
import { apiRequest, getStoredToken, setStoredToken } from './api.js';
import OurBookLogo from './components/OurBookLogo.jsx';
import LoginGateway from './components/LoginGateway.jsx';
import CustomerPortal from './components/CustomerPortal.jsx';
import SellerPortal from './components/SellerPortal.jsx';
import RenterPortal from './components/RenterPortal.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [topupBusy, setTopupBusy] = useState(false);

  useEffect(() => {
    async function restoreSession() {
      const token = getStoredToken();
      if (!token) {
        setBooting(false);
        return;
      }
      try {
        const data = await apiRequest('/auth/me');
        setUser(data.user);
      } catch {
        setStoredToken(null);
      } finally {
        setBooting(false);
      }
    }
    restoreSession();
  }, []);

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
  }

  async function handleQuickTopup() {
    setTopupBusy(true);
    try {
      const data = await apiRequest('/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({ amount: 1000 }),
      });
      setUser(data.user);
    } finally {
      setTopupBusy(false);
    }
  }

  if (booting) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <OurBookLogo size={54} showTagline />
      </div>
    );
  }

  // Starting page is always the 3-role Email/Phone Login Gateway when unauthenticated
  if (!user) {
    return <LoginGateway onAuthenticated={(u) => setUser(u)} />;
  }

  return (
    <div className={`app-shell theme-${user.role}`}>
      <header className="topbar">
        <div className="topbar-inner">
          <OurBookLogo size={38} showTagline compact />

          <div className="user-chip">
            <span className="role-badge">{user.role}</span>

            <button
              className="wallet-badge"
              onClick={handleQuickTopup}
              disabled={topupBusy}
              title="Click to add ₹1,000 to OurBook Wallet"
            >
              <Wallet size={15} />
              <span>₹{Number(user.wallet_balance || 0).toLocaleString('en-IN')}</span>
              <Plus size={13} />
            </button>

            <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 13.5, fontWeight: 700 }}>{user.name}</span>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                {user.email || `+91 ${user.phone}`}
              </span>
            </div>

            <button className="btn-secondary" onClick={handleLogout} title="Sign Out">
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {user.role === 'customer' && <CustomerPortal user={user} onUserUpdate={setUser} />}
        {user.role === 'seller' && <SellerPortal user={user} />}
        {user.role === 'renter' && <RenterPortal user={user} onUserUpdate={setUser} />}
      </main>
    </div>
  );
}
