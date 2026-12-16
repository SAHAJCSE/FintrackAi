export const PAGE_TO_PATH = {
  home: '/',
  dashboard: '/dashboard',
  transactions: '/transactions',
  health: '/health',
  budget: '/budget',
  aicoach: '/ai-coach',
  scanner: '/receipt-scanner',
  voice: '/voice-finance',
  nospend: '/no-spend',
  river: '/money-river',
  jars: '/jars',
  split: '/split',
  subscriptions: '/subscriptions',
  'instant-add': '/instant-add',
  login: '/login',
  register: '/register',
};

export function getPathForPage(page, fallbackPath) {
  return fallbackPath || PAGE_TO_PATH[page] || (page === 'home' ? '/' : `/${page}`);
}

export function getPageFromPath(pathname) {
  const path = (pathname || '').replace(/\/+$/, '') || '/';
  if (path === '/receipt-scanner' || path === '/scanner') return 'scanner';
  if (path === '/voice-finance' || path === '/voice') return 'voice';
  if (path === '/ai-coach' || path === '/aicoach') return 'aicoach';
  if (path === '/health') return 'health';
  if (path === '/budget') return 'budget';
  if (path === '/no-spend' || path === '/nospend' || path === '/calendar' || path === '/activity-calendar') return 'nospend';
  if (path === '/money-river' || path === '/river') return 'river';
  if (path === '/jars' || path === '/money-jars') return 'jars';
  if (path === '/split' || path === '/split-bill' || path === '/split-bills') return 'split';
  if (path === '/instant-add' || path === '/instant' || path === '/instant-bar') return 'instant-add';
  if (path === '/subscriptions' || path === '/subscription' || path === '/recurring') return 'subscriptions';
  if (path === '/transactions' || path === '/transaction' || path === '/all-transactions') return 'transactions';
  if (path === '/dashboard') return 'dashboard';
  if (path === '/login') return 'login';
  if (path === '/register') return 'register';
  return 'home';
}
