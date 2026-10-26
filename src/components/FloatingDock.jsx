import React from 'react';

/**
 * Floating Dock Navigation Bar
 * Features 6 iconic buttons matching the exact visual design in both screenshots:
 * 1. Sun (Dashboard / Overview)
 * 2. Down Double Chevrons (Money River Flow)
 * 3. Jar (Savings Jars)
 * 4. Split nodes (Expense Splitter)
 * 5. Document Receipt (Receipt Scanner)
 * 6. Bullseye Target (AI Coach)
 */
export default function FloatingDock({ activeTab = 'dashboard', onSelectTab }) {
  const tabs = [
    {
      id: 'dashboard',
      label: 'Overview',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="dock-svg">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ),
    },
    {
      id: 'river',
      label: 'Money River',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="dock-svg">
          <polyline points="7 6 12 11 17 6" />
          <polyline points="7 13 12 18 17 13" />
        </svg>
      ),
    },
    {
      id: 'jars',
      label: 'Jars',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="dock-svg">
          <path d="M8 3h8a1 1 0 0 1 1 1v2H7V4a1 1 0 0 1 1-1z" />
          <path d="M6 6h12a2 2 0 0 1 2 2v11a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8a2 2 0 0 1 2-2z" />
          <line x1="6" y1="11" x2="18" y2="11" />
        </svg>
      ),
    },
    {
      id: 'split',
      label: 'Split',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="dock-svg">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
      ),
    },
    {
      id: 'scanner',
      label: 'Receipts',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="dock-svg">
          <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z" />
          <line x1="8" y1="8" x2="16" y2="8" />
          <line x1="8" y1="12" x2="16" y2="12" />
          <line x1="8" y1="16" x2="12" y2="16" />
        </svg>
      ),
    },
    {
      id: 'aicoach',
      label: 'AI Coach',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="dock-svg">
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="12" r="6" />
          <circle cx="12" cy="12" r="2" />
        </svg>
      ),
    },
  ];

  return (
    <nav className="floating-dock-wrapper" aria-label="Quick Navigation Dock">
      <div className="floating-dock-pill">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <div key={tab.id} className="dock-item-wrapper">
              <button
                type="button"
                className={`dock-btn ${isActive ? 'active' : ''}`}
                onClick={() => onSelectTab(tab.id)}
                title={tab.label}
                aria-label={tab.label}
              >
                {tab.icon}
              </button>
              {isActive && <span className="dock-active-dot" aria-hidden="true" />}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
