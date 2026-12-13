import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { formatCurrency } from '../utils/finance';
import { translate } from '../utils/i18n';
import ContributionSkyline from './ui/contribution-skyline';

export default function ProfilePage({ onBackToDashboard, onToggleSidebar }) {
  const finance = useFinance();
  const t = (text) => translate(text, finance.language);
  const currentUser = finance.currentUser || {
    name: 'New User',
    email: 'Not signed in',
    createdAt: new Date().toISOString(),
  };

  const [palette, setPalette] = useState('github');
  const [useRealData, setUseRealData] = useState(true);

  // Convert app transactions to ContributionDay[] if user wants to toggle between demo and real data
  const realContributionData = React.useMemo(() => {
    const counts = {};
    (finance.transactions || []).forEach((tx) => {
      if (tx.date) {
        counts[tx.date] = (counts[tx.date] || 0) + 1;
      }
    });
    return Object.entries(counts).map(([date, count]) => ({ date, count }));
  }, [finance.transactions]);

  const totalTxCount = finance.transactions?.length || 0;
  const memberSince = currentUser.createdAt
    ? new Date(currentUser.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : 'September 2026';

  const avatarUrl =
    currentUser.avatar ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80';

  return (
    <div className="profile-page-content" style={{ maxWidth: '1100px', margin: '0 auto', padding: '16px' }}>
      {/* Header Bar */}
      <div className="view-header-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button
            type="button"
            className="sidebar-toggle-btn"
            onClick={onToggleSidebar || finance.toggleSidebar}
            title={t('Toggle Sidebar Menu')}
          >
            ☰
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={onBackToDashboard || (() => finance.navigateTo('dashboard', '/dashboard'))}
          >
            ← {t('Back to Dashboard')}
          </button>
        </div>

        <button
          type="button"
          className="theme-toggle-btn"
          onClick={finance.toggleTheme}
          title={`Switch to ${finance.theme === 'dark' ? 'Light' : 'Dark'} Mode`}
        >
          {finance.theme === 'dark' ? '☀️ Light Theme' : '🌙 Dark Theme'}
        </button>
      </div>

      {/* User Hero Banner Card */}
      <div
        className="profile-hero-card"
        style={{
          background: 'var(--bg-card, #0f1217)',
          border: '1px solid var(--color-border, rgba(255,255,255,0.12))',
          borderRadius: '16px',
          padding: '24px',
          marginBottom: '28px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div
            style={{
              position: 'relative',
              width: '84px',
              height: '84px',
              borderRadius: '50%',
              overflow: 'hidden',
              border: '3px solid var(--color-primary, #34d399)',
              flexShrink: 0,
            }}
          >
            <img
              src={avatarUrl}
              alt={currentUser.name}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 700, color: 'var(--text-main, #ffffff)' }}>
                {currentUser.name}
              </h2>
              {currentUser.email === 'rohan@example.com' && (
                <span className="demo-data-badge">Demo account</span>
              )}
            </div>
            <p style={{ margin: '4px 0 0', color: 'var(--text-muted, #8e95a5)', fontSize: '14px' }}>
              {currentUser.email} • {t('Member since')} {memberSince}
            </p>
          </div>
        </div>

        {/* Quick Profile Summary Stats */}
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <div
            style={{
              background: 'var(--bg-secondary, #161a22)',
              border: '1px solid var(--color-border, rgba(255,255,255,0.08))',
              borderRadius: '12px',
              padding: '12px 18px',
              minWidth: '120px',
              textAlign: 'center',
            }}
          >
            <span style={{ fontSize: '12px', color: 'var(--text-muted, #8e95a5)', display: 'block' }}>
              {t('Transactions')}
            </span>
            <span style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-main, #ffffff)' }}>
              {totalTxCount}
            </span>
          </div>

          <div
            style={{
              background: 'var(--bg-secondary, #161a22)',
              border: '1px solid var(--color-border, rgba(255,255,255,0.08))',
              borderRadius: '12px',
              padding: '12px 18px',
              minWidth: '120px',
              textAlign: 'center',
            }}
          >
            <span style={{ fontSize: '12px', color: 'var(--text-muted, #8e95a5)', display: 'block' }}>
              {t('Health Score')}
            </span>
            <span style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-primary, #34d399)' }}>
              {finance.financialSummary?.healthScore ?? 0}/100
            </span>
          </div>

          <div
            style={{
              background: 'var(--bg-secondary, #161a22)',
              border: '1px solid var(--color-border, rgba(255,255,255,0.08))',
              borderRadius: '12px',
              padding: '12px 18px',
              minWidth: '120px',
              textAlign: 'center',
            }}
          >
            <span style={{ fontSize: '12px', color: 'var(--text-muted, #8e95a5)', display: 'block' }}>
              {t('Total Balance')}
            </span>
            <span style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-main, #ffffff)' }}>
              {formatCurrency(finance.financialSummary?.totalBalance || 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Skyline Contribution Chart Section */}
      <div style={{ marginBottom: '28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: 'var(--text-main, #ffffff)' }}>
                Activity Skyline
              </h3>
              {!useRealData && <span className="demo-data-badge">Demo data</span>}
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-muted, #8e95a5)' }}>
              3D isometric skyline graph of financial contributions and activity. Drag to orbit, click to pin, and hover for daily totals.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* Color Palette Selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-muted, #8e95a5)' }}>Palette:</span>
              {(['github', 'ocean', 'ember', 'grape', 'halloween', 'mono']).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPalette(p)}
                  style={{
                    padding: '4px 8px',
                    fontSize: '11px',
                    textTransform: 'capitalize',
                    borderRadius: '6px',
                    border: palette === p ? '1px solid var(--color-primary, #34d399)' : '1px solid rgba(255,255,255,0.1)',
                    background: palette === p ? 'rgba(52, 211, 153, 0.2)' : 'var(--bg-secondary, #161a22)',
                    color: palette === p ? 'var(--color-primary, #34d399)' : 'var(--text-muted, #8e95a5)',
                    cursor: 'pointer',
                  }}
                >
                  {p}
                </button>
              ))}
            </div>

            {/* Toggle demo vs recorded transactions */}
            <button
              type="button"
              onClick={() => setUseRealData((prev) => !prev)}
              style={{
                padding: '4px 10px',
                fontSize: '12px',
                borderRadius: '6px',
                border: '1px solid var(--color-border, rgba(255,255,255,0.12))',
                background: 'var(--bg-secondary, #161a22)',
                color: 'var(--text-main, #ffffff)',
                cursor: 'pointer',
              }}
              title="Toggle between rich demo activity and current logged transactions"
            >
              {useRealData ? '📊 Switch to Demo Data' : '💼 Switch to My Transactions'}
            </button>
          </div>
        </div>

        {/* The 3D Contribution Skyline Component */}
        <ContributionSkyline
          palette={palette}
          defaultView="3d"
          data={useRealData ? realContributionData : undefined}
          endDate={useRealData ? undefined : '2026-10-28'}
          unit="activity"
          unitPlural="activities"
        />
      </div>

      {/* Profile Details & Account Settings */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '20px',
          marginTop: '24px',
        }}
      >
        <div
          style={{
            background: 'var(--bg-card, #0f1217)',
            border: '1px solid var(--color-border, rgba(255,255,255,0.12))',
            borderRadius: '16px',
            padding: '20px',
          }}
        >
          <h4 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 600, color: 'var(--text-main, #ffffff)' }}>
            {t('Account Information')}
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-muted, #8e95a5)', fontSize: '13px' }}>Full Name</span>
              <span style={{ color: 'var(--text-main, #ffffff)', fontSize: '13px', fontWeight: 500 }}>{currentUser.name}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-muted, #8e95a5)', fontSize: '13px' }}>Email Address</span>
              <span style={{ color: 'var(--text-main, #ffffff)', fontSize: '13px', fontWeight: 500 }}>{currentUser.email}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-muted, #8e95a5)', fontSize: '13px' }}>Default Currency</span>
              <span style={{ color: 'var(--text-main, #ffffff)', fontSize: '13px', fontWeight: 500 }}>INR (₹)</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '4px' }}>
              <span style={{ color: 'var(--text-muted, #8e95a5)', fontSize: '13px' }}>Active Language</span>
              <span style={{ color: 'var(--text-main, #ffffff)', fontSize: '13px', fontWeight: 500, textTransform: 'uppercase' }}>{finance.language}</span>
            </div>
          </div>
        </div>

        <div
          style={{
            background: 'var(--bg-card, #0f1217)',
            border: '1px solid var(--color-border, rgba(255,255,255,0.12))',
            borderRadius: '16px',
            padding: '20px',
          }}
        >
          <h4 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 600, color: 'var(--text-main, #ffffff)' }}>
            {t('Quick Actions')}
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => finance.navigateTo('transactions', '/transactions')}
              style={{ width: '100%', justifyContent: 'flex-start', padding: '10px 14px' }}
            >
              📑 {t('View All Transactions')}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => finance.navigateTo('health', '/health')}
              style={{ width: '100%', justifyContent: 'flex-start', padding: '10px 14px' }}
            >
              ❤️ {t('Check Financial Health')}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => finance.navigateTo('shortcuts', '/shortcuts')}
              style={{ width: '100%', justifyContent: 'flex-start', padding: '10px 14px' }}
            >
              ⌨️ {t('Keyboard Shortcuts')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
