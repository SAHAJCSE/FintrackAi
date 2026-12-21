import React from 'react';

/**
 * Unique, high-contrast color palette — every category gets its own distinct color.
 */
export const CATEGORY_COLORS = {
  // Expense categories
  shopping: '#f97316',
  food: '#ef4444',
  phone: '#3b82f6',
  entertainment: '#a855f7',
  education: '#10b981',
  beauty: '#ec4899',
  sports: '#06b6d4',
  social: '#f43f5e',
  transportation: '#6366f1',
  transport: '#4f46e5',
  clothing: '#e11d48',
  car: '#0ea5e9',
  alcohol: '#9333ea',
  cigarettes: '#78716c',
  electronics: '#2563eb',
  travel: '#0284c7',
  health: '#14b8a6',
  pets: '#d97706',
  repairs: '#ca8a04',
  housing: '#4338ca',
  home: '#7c3aed',
  rent: '#60a5fa',
  gifts: '#db2777',
  donations: '#0d9488',
  lottery: '#eab308',
  snacks: '#fb923c',
  kids: '#f472b6',
  vegetables: '#22c55e',
  fruits: '#dc2626',
  groceries: '#84cc16',
  bills: '#facc15',
  utilities: '#0891b2',
  services: '#65a30d',
  personal: '#c084fc',
  emergency: '#b91c1c',
  hospital: '#2dd4bf',
  fitness: '#be185d',
  productivity: '#0f766e',
  transfer: '#64748b',

  // Income categories
  salary: '#16a34a',
  investments: '#059669',
  'part-time': '#22d3ee',
  bonus: '#fbbf24',
  income: '#4ade80',
  others: '#94a3b8',
};

function hashToDistinctColor(str = '') {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 37 + str.charCodeAt(i)) % 360;
  }
  return `hsl(${hash}, 72%, 50%)`;
}

export function getCategoryColor(category = '') {
  const key = String(category || '').trim().toLowerCase();
  if (!key) return '#94a3b8';

  // Exact unique match first
  if (CATEGORY_COLORS[key]) return CATEGORY_COLORS[key];

  // Keyword fallbacks for fuzzy/normalized names
  if (key.includes('veget')) return CATEGORY_COLORS.vegetables;
  if (key.includes('fruit')) return CATEGORY_COLORS.fruits;
  if (key.includes('snack') || key.includes('coffee') || key.includes('cafe')) return CATEGORY_COLORS.snacks;
  if (key.includes('groc')) return CATEGORY_COLORS.groceries;
  if (key.includes('food') || key.includes('dine') || key.includes('restaur') || key.includes('meal')) return CATEGORY_COLORS.food;
  if (key.includes('cloth') || key.includes('apparel')) return CATEGORY_COLORS.clothing;
  if (key.includes('shop') || key.includes('store')) return CATEGORY_COLORS.shopping;
  if (key.includes('phone') || key.includes('mobile') || key.includes('telecom')) return CATEGORY_COLORS.phone;
  if (key.includes('electro') || key.includes('gadget') || key.includes('tech')) return CATEGORY_COLORS.electronics;
  if (key.includes('entertain') || key.includes('movie') || key.includes('stream') || key.includes('music')) return CATEGORY_COLORS.entertainment;
  if (key.includes('educat') || key.includes('course') || key.includes('book') || key.includes('school')) return CATEGORY_COLORS.education;
  if (key.includes('beauty') || key.includes('salon') || key.includes('spa')) return CATEGORY_COLORS.beauty;
  if (key.includes('sport')) return CATEGORY_COLORS.sports;
  if (key.includes('fit') || key.includes('gym')) return CATEGORY_COLORS.fitness;
  if (key.includes('social') || key.includes('party')) return CATEGORY_COLORS.social;
  if (key.includes('travel') || key.includes('flight') || key.includes('hotel')) return CATEGORY_COLORS.travel;
  if (key.includes('car') || key.includes('fuel') || key.includes('petrol')) return CATEGORY_COLORS.car;
  if (key.includes('trans') || key.includes('cab') || key.includes('uber') || key.includes('bus') || key.includes('metro')) return CATEGORY_COLORS.transportation;
  if (key.includes('alcohol') || key.includes('wine') || key.includes('beer') || key.includes('bar')) return CATEGORY_COLORS.alcohol;
  if (key.includes('cigar') || key.includes('smoke')) return CATEGORY_COLORS.cigarettes;
  if (key.includes('pet') || key.includes('vet')) return CATEGORY_COLORS.pets;
  if (key.includes('repair') || key.includes('maint')) return CATEGORY_COLORS.repairs;
  if (key.includes('housing')) return CATEGORY_COLORS.housing;
  if (key.includes('rent')) return CATEGORY_COLORS.rent;
  if (key.includes('home') || key.includes('house') || key.includes('furnit')) return CATEGORY_COLORS.home;
  if (key.includes('gift')) return CATEGORY_COLORS.gifts;
  if (key.includes('donat') || key.includes('charity')) return CATEGORY_COLORS.donations;
  if (key.includes('lottery') || key.includes('bet')) return CATEGORY_COLORS.lottery;
  if (key.includes('kid') || key.includes('baby') || key.includes('child')) return CATEGORY_COLORS.kids;
  if (key.includes('hosp')) return CATEGORY_COLORS.hospital;
  if (key.includes('health') || key.includes('medic') || key.includes('pharm')) return CATEGORY_COLORS.health;
  if (key.includes('util') || key.includes('power') || key.includes('water') || key.includes('broadband')) return CATEGORY_COLORS.utilities;
  if (key.includes('bill') || key.includes('cloud')) return CATEGORY_COLORS.bills;
  if (key.includes('product') || key.includes('work') || key.includes('soft')) return CATEGORY_COLORS.productivity;
  if (key.includes('service')) return CATEGORY_COLORS.services;
  if (key.includes('emerg')) return CATEGORY_COLORS.emergency;
  if (key.includes('person')) return CATEGORY_COLORS.personal;
  if (key.includes('invest') || key.includes('stock') || key.includes('mutual')) return CATEGORY_COLORS.investments;
  if (key.includes('part-time') || key.includes('part time') || key.includes('freelance')) return CATEGORY_COLORS['part-time'];
  if (key.includes('bonus') || key.includes('reward')) return CATEGORY_COLORS.bonus;
  if (key.includes('salar') || key.includes('payroll')) return CATEGORY_COLORS.salary;
  if (key.includes('income')) return CATEGORY_COLORS.income;
  if (key.includes('transfer')) return CATEGORY_COLORS.transfer;
  if (key.includes('other')) return CATEGORY_COLORS.others;

  // Deterministic unique hue for any custom category created by the user
  return hashToDistinctColor(key);
}

function CategoryIcon({ category = '', size = 18, color = 'currentColor', className = '' }) {
  const cat = String(category).trim().toLowerCase();

  let iconContent = null;

  if (cat.includes('entertain') || cat.includes('movie') || cat.includes('stream') || cat.includes('music') || cat.includes('video')) {
    iconContent = (
      <>
        <rect x="2" y="5" width="20" height="14" rx="2.5" />
        <polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none" />
      </>
    );
  } else if (cat.includes('fit') || cat.includes('gym') || cat.includes('workout') || cat.includes('sport')) {
    iconContent = <path d="M6 5v14M18 5v14M3 8v8M21 8v8M6 12h12" />;
  } else if (cat.includes('product') || cat.includes('work') || cat.includes('soft') || cat.includes('tool') || cat.includes('ai') || cat.includes('tech') || cat.includes('electro')) {
    iconContent = (
      <>
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
        <line x1="14" y1="4" x2="10" y2="20" />
      </>
    );
  } else if (cat.includes('util') || cat.includes('bill') || cat.includes('water') || cat.includes('broadband') || cat.includes('cloud') || cat.includes('phone')) {
    iconContent = <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />;
  } else if (cat.includes('shop') || cat.includes('cloth') || cat.includes('store') || cat.includes('gift')) {
    iconContent = (
      <>
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <line x1="3" y1="6" x2="21" y2="6" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </>
    );
  } else if (cat.includes('food') || cat.includes('dine') || cat.includes('cafe') || cat.includes('restaur') || cat.includes('snack') || cat.includes('coffee')) {
    iconContent = <path d="M18 2v20M21 2v6a3 3 0 0 1-3 3M6 2v7a3 3 0 0 0 3 3v10M9 2v4M3 2v4" />;
  } else if (cat.includes('groc') || cat.includes('veget') || cat.includes('fruit')) {
    iconContent = (
      <>
        <path d="m4 10 2 10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l2-10" />
        <path d="M2 10h20" />
        <path d="m8 10 4-7 4 7" />
      </>
    );
  } else if (cat.includes('trans') || cat.includes('cab') || cat.includes('uber') || cat.includes('ola') || cat.includes('fuel') || cat.includes('commute') || cat.includes('car') || cat.includes('travel')) {
    iconContent = (
      <>
        <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.7C2 10.9 2 11.3 2 11.7V16c0 .6.4 1 1 1h2" />
        <circle cx="7" cy="17" r="2" />
        <circle cx="17" cy="17" r="2" />
      </>
    );
  } else if (cat.includes('rent') || cat.includes('house') || cat.includes('home') || cat.includes('housing')) {
    iconContent = (
      <>
        <path d="m3 10 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
        <path d="M9 22V12h6v10" />
      </>
    );
  } else if (cat.includes('health') || cat.includes('medic') || cat.includes('hosp') || cat.includes('doctor') || cat.includes('donat')) {
    iconContent = (
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    );
  } else if (cat.includes('income') || cat.includes('salar') || cat.includes('freelance') || cat.includes('credit') || cat.includes('invest') || cat.includes('bonus') || cat.includes('part')) {
    iconContent = (
      <>
        <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
        <polyline points="17 6 23 6 23 12" />
      </>
    );
  } else if (cat.includes('emerg') || cat.includes('save')) {
    iconContent = <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />;
  } else if (cat.includes('person') || cat.includes('social') || cat.includes('kid')) {
    iconContent = (
      <>
        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </>
    );
  } else {
    iconContent = (
      <>
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
        <line x1="6" y1="15" x2="10" y2="15" />
      </>
    );
  }

  return (
    <svg
      className={`category-icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconContent}
    </svg>
  );
}

export default CategoryIcon;
