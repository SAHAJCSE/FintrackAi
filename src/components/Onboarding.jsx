import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import { ChevronLeft, ChevronDown, ChevronUp, Plus, Check, ArrowRight, Sparkles } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';

const TOTAL_STEPS = 7;

const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'INR' },
  { code: 'USD', symbol: '$', label: 'USD' },
  { code: 'EUR', symbol: '€', label: 'EUR' },
  { code: 'GBP', symbol: '£', label: 'GBP' },
];

const INCOME_PRESETS_BY_CURRENCY = {
  INR: [
    { id: 'under-20k', label: 'Less than ₹20K', preview: 15000 },
    { id: '20k-50k', label: '₹20K – ₹50K', preview: 35000 },
    { id: '50k-1l', label: '₹50K – ₹1L', preview: 75000 },
    { id: 'over-1l', label: 'More than ₹1L', preview: 125000 },
  ],
  USD: [
    { id: 'under-20k', label: 'Less than $1K', preview: 800 },
    { id: '20k-50k', label: '$1K – $3K', preview: 2200 },
    { id: '50k-1l', label: '$3K – $6K', preview: 4500 },
    { id: 'over-1l', label: 'More than $6K', preview: 8000 },
  ],
  EUR: [
    { id: 'under-20k', label: 'Less than €1K', preview: 800 },
    { id: '20k-50k', label: '€1K – €3K', preview: 2100 },
    { id: '50k-1l', label: '€3K – €6K', preview: 4400 },
    { id: 'over-1l', label: 'More than €6K', preview: 7500 },
  ],
  GBP: [
    { id: 'under-20k', label: 'Less than £800', preview: 650 },
    { id: '20k-50k', label: '£800 – £2.5K', preview: 1800 },
    { id: '50k-1l', label: '£2.5K – £5K', preview: 3800 },
    { id: 'over-1l', label: 'More than £5K', preview: 6500 },
  ],
};

const GOALS = [
  { id: 'save-more', label: 'Save More', icon: 'piggy' },
  { id: 'track-expenses', label: 'Track Expenses', icon: 'chart' },
  { id: 'emergency-fund', label: 'Emergency Fund', icon: 'umbrella' },
  { id: 'pay-off-debt', label: 'Pay Off Debt', icon: 'debt' },
  { id: 'invest-wealth', label: 'Grow Wealth', icon: 'sprout' },
  { id: 'budget-better', label: 'Budget Better', icon: 'sliders' },
  { id: 'financial-health', label: 'Financial Health', icon: 'shield' },
  { id: 'big-dreams', label: 'Big Dreams', icon: 'rocket' },
];

const METHODS = [
  { id: 'manual', label: 'Manual Tracking (Notebook / Notes)', icon: 'notebook' },
  { id: 'statements', label: 'Bank / UPI Statements', icon: 'card' },
  { id: 'spreadsheets', label: 'Spreadsheets (Excel / Sheets)', icon: 'sheet' },
  { id: 'apps', label: 'Expense Tracker Apps', icon: 'phone' },
  { id: 'mental', label: 'Mental Estimate Only', icon: 'sparkles' },
  { id: 'none', label: "I don't track yet", icon: 'help' },
];

const INCOME_SOURCES = [
  { id: 'salary', label: 'Salary', icon: 'briefcase' },
  { id: 'investments', label: 'Investments', icon: 'trending' },
  { id: 'part-time', label: 'Part-Time', icon: 'part-time' },
  { id: 'bonus', label: 'Bonus', icon: 'trophy' },
  { id: 'freelance', label: 'Freelance', icon: 'laptop' },
  { id: 'rental', label: 'Rental / Passive', icon: 'home-income' },
  { id: 'allowance', label: 'Allowance', icon: 'users' },
  { id: 'others', label: 'Others', icon: 'coins' },
];

const TOP_CATEGORY_IDS = ['Food', 'Shopping', 'Transportation', 'Bills', 'Entertainment'];

const DEFAULT_CATEGORIES = [
  { id: 'Food', label: 'Food', icon: 'food' },
  { id: 'Shopping', label: 'Shopping', icon: 'shopping-cart' },
  { id: 'Transportation', label: 'Transportation', icon: 'bus' },
  { id: 'Bills', label: 'Bills', icon: 'bolt' },
  { id: 'Entertainment', label: 'Entertainment', icon: 'gamepad' },
  { id: 'Phone', label: 'Phone', icon: 'phone' },
  { id: 'Education', label: 'Education', icon: 'education' },
  { id: 'Beauty', label: 'Beauty', icon: 'scissors' },
  { id: 'Sports', label: 'Sports', icon: 'sports' },
  { id: 'Social', label: 'Social', icon: 'users' },
  { id: 'Clothing', label: 'Clothing', icon: 'shirt' },
  { id: 'Car', label: 'Car', icon: 'car' },
  { id: 'Alcohol', label: 'Alcohol', icon: 'wine' },
  { id: 'Cigarettes', label: 'Cigarettes', icon: 'smoke' },
  { id: 'Electronics', label: 'Electronics', icon: 'monitor' },
  { id: 'Travel', label: 'Travel', icon: 'plane' },
  { id: 'Health', label: 'Health', icon: 'health' },
  { id: 'Pets', label: 'Pets', icon: 'pet' },
  { id: 'Repairs', label: 'Repairs', icon: 'wrench' },
  { id: 'Housing', label: 'Housing', icon: 'house' },
  { id: 'Home', label: 'Home', icon: 'sofa' },
  { id: 'Gifts', label: 'Gifts', icon: 'gift' },
  { id: 'Donations', label: 'Donations', icon: 'donate' },
  { id: 'Lottery', label: 'Lottery', icon: 'dice' },
  { id: 'Snacks', label: 'Snacks', icon: 'snacks' },
  { id: 'Kids', label: 'Kids', icon: 'baby' },
  { id: 'Vegetables', label: 'Vegetables', icon: 'carrot' },
  { id: 'Fruits', label: 'Fruits', icon: 'cherries' },
  { id: 'Others', label: 'Others', icon: 'dots' },
];

function LineIcon({ name, size = 21 }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (name) {
    case 'piggy':
      return (
        <svg {...common}>
          <path d="M19 11a6 6 0 0 0-6-6H9a6 6 0 0 0-6 6c0 2.1 1.1 4 2.8 5V19h2.5v-1.5h5.4V19h2.5v-2.7c.9-.7 1.6-1.5 2-2.5H20v-2.8h-1Z" />
          <path d="M9 5V3.5M12.5 5V3.5M15.5 9.5h.01" />
        </svg>
      );
    case 'chart':
      return (
        <svg {...common}>
          <path d="M4 19h16M7 16v-5M12 16V8M17 16v-3" />
          <path d="m7 9 5-4 5 5" />
        </svg>
      );
    case 'umbrella':
      return (
        <svg {...common}>
          <path d="M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9Z" />
          <path d="M12 12v6a2 2 0 0 0 4 0" />
        </svg>
      );
    case 'debt':
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M3 10h18M7 15h4m3-1 4 4m0-4-4 4" />
        </svg>
      );
    case 'sprout':
      return (
        <svg {...common}>
          <path d="M12 20v-9" />
          <path d="M12 14C7 14 5 10.5 5 6c4.5 0 7 2.5 7 8Z" />
          <path d="M12 11c5 0 7-3.5 7-8-4.5 0-7 2.5-7 8Z" />
        </svg>
      );
    case 'sliders':
      return (
        <svg {...common}>
          <path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="10" cy="12" r="2" />
          <circle cx="18" cy="17" r="2" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 3 5 6v5.5c0 4.5 3 8.2 7 9.5 4-1.3 7-5 7-9.5V6l-7-3Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'rocket':
      return (
        <svg {...common}>
          <path d="M14.5 4.5c3.5-.5 5.5 1.5 5 5-1.2 3.2-3.5 5.5-6.7 6.7l-4.5-4.5c1.2-3.2 3.5-5.5 6.2-7.2Z" />
          <circle cx="14.5" cy="9.5" r="1.4" />
          <path d="m8.3 11.7-3.3.8 2.5 2.5M12.8 16.2l-.8 3.3-2.5-2.5M6 18c-1.5.5-2.5 1.5-2.5 3 1.5 0 2.5-1 3-2.5" />
        </svg>
      );
    case 'notebook':
      return (
        <svg {...common}>
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <path d="M9 8h6M9 12h6M9 16h4M3.5 7h2M3.5 12h2M3.5 17h2" />
        </svg>
      );
    case 'card':
      return (
        <svg {...common}>
          <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
          <path d="M2.5 10h19M6.5 15h4" />
        </svg>
      );
    case 'sheet':
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9h18M3 14h18M9 4v16" />
        </svg>
      );
    case 'sparkles':
      return <Sparkles size={size} strokeWidth={1.85} aria-hidden="true" />;
    case 'help':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.2a2.6 2.6 0 0 1 5 .8c0 1.7-2.5 2-2.5 3.6M12 17h.01" />
        </svg>
      );
    case 'briefcase':
      return (
        <svg {...common}>
          <rect x="3" y="7" width="18" height="13" rx="2.5" />
          <path d="M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2M3 12.5h18" />
        </svg>
      );
    case 'trending':
      return (
        <svg {...common}>
          <path d="M4 19h16M4 19V5m3 9 4-4 3 3 5-6m-3 0h3v3" />
        </svg>
      );
    case 'part-time':
      return (
        <svg {...common}>
          <circle cx="12" cy="6.5" r="2" />
          <circle cx="16.5" cy="9.5" r="1.8" />
          <path d="M3 15.5h4l4 2h5.5a2 2 0 0 1 2 2H9l-3-1.5H3" />
        </svg>
      );
    case 'trophy':
      return (
        <svg {...common}>
          <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
          <path d="M7 6H4.5a2.5 2.5 0 0 0 2.5 3M17 6h2.5a2.5 2.5 0 0 1-2.5 3M12 14v4M8.5 19h7" />
        </svg>
      );
    case 'laptop':
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="11" rx="2" />
          <path d="M2 19h20" />
        </svg>
      );
    case 'home-income':
      return (
        <svg {...common}>
          <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5Z" />
          <path d="M9.5 14h5M12 11.5v5" />
        </svg>
      );
    case 'coins':
      return (
        <svg {...common}>
          <ellipse cx="9" cy="8.5" rx="5" ry="2.4" />
          <path d="M4 8.5v3.5c0 1.3 2.2 2.4 5 2.4s5-1.1 5-2.4V8.5" />
          <ellipse cx="15" cy="14" rx="5" ry="2.4" />
          <path d="M10 14v3.2c0 1.3 2.2 2.3 5 2.3s5-1 5-2.3V14" />
        </svg>
      );
    case 'shopping-cart':
      return (
        <svg {...common}>
          <circle cx="9.5" cy="19" r="1.4" />
          <circle cx="17.5" cy="19" r="1.4" />
          <path d="M3.5 5h2.3l2 9.5a1.5 1.5 0 0 0 1.5 1.2h8.5a1.5 1.5 0 0 0 1.5-1.1l1.2-5.6H6.5" />
        </svg>
      );
    case 'food':
      return (
        <svg {...common}>
          <path d="M7 4v6a2.5 2.5 0 0 0 5 0V4M9.5 4v16" />
          <path d="M17.5 4c-1.8 0-2.5 2.3-2.5 5.5S16 13 17.5 13v7" />
        </svg>
      );
    case 'phone':
      return (
        <svg {...common}>
          <rect x="6.5" y="3" width="11" height="18" rx="2.5" />
          <path d="M11 17.5h2" />
        </svg>
      );
    case 'gamepad':
      return (
        <svg {...common}>
          <path d="M6.5 9h11a4 4 0 0 1 3.9 4.8l-.7 3.2a2.5 2.5 0 0 1-4.3 1.1L14.8 16H9.2l-1.6 2.1A2.5 2.5 0 0 1 3.3 17l-.7-3.2A4 4 0 0 1 6.5 9Z" />
          <path d="M7.5 12v2.5M6.25 13.25h2.5M15.8 12.6h.01M17.5 14h.01" />
        </svg>
      );
    case 'education':
      return (
        <svg {...common}>
          <path d="m2.5 9.5 9.5-4.5 9.5 4.5L12 14l-9.5-4.5Z" />
          <path d="M6.5 11.5v4.5c0 1.6 2.5 3 5.5 3s5.5-1.4 5.5-3v-4.5M21.5 9.5V15" />
        </svg>
      );
    case 'scissors':
      return (
        <svg {...common}>
          <circle cx="6.5" cy="7" r="2.5" />
          <circle cx="6.5" cy="17" r="2.5" />
          <path d="M8.5 8.5 19 18M8.5 15.5 19 6" />
        </svg>
      );
    case 'sports':
      return (
        <svg {...common}>
          <circle cx="15" cy="5.2" r="1.7" />
          <path d="m7.5 11 3.5-2 3.2 2.2 3.3-.7M11 9l-1 5 3.8 1.5L16 20M9.8 14l-3.8 4.5" />
        </svg>
      );
    case 'users':
      return (
        <svg {...common}>
          <circle cx="9.2" cy="8.5" r="3" />
          <path d="M3.5 19a5.7 5.7 0 0 1 11.4 0" />
          <circle cx="16.8" cy="9.5" r="2.2" />
          <path d="M16.5 14.3A4.2 4.2 0 0 1 20.5 18.5" />
        </svg>
      );
    case 'bus':
      return (
        <svg {...common}>
          <rect x="4.5" y="4" width="15" height="14" rx="3" />
          <path d="M4.5 11h15M8 14.5h.01M16 14.5h.01M7.5 18v2M16.5 18v2" />
        </svg>
      );
    case 'shirt':
      return (
        <svg {...common}>
          <path d="m8.5 4.5 3.5 2 3.5-2 4.5 3-2 3.8-2.2-1.1V19.5H8.2v-9.3L6 11.3 4 7.5l4.5-3Z" />
        </svg>
      );
    case 'car':
      return (
        <svg {...common}>
          <path d="M5 12 7 6.5A2 2 0 0 1 8.9 5h6.2A2 2 0 0 1 17 6.5L19 12" />
          <rect x="3" y="12" width="18" height="6" rx="2" />
          <path d="M6.5 15h.01M17.5 15h.01M5.5 18v2M18.5 18v2" />
        </svg>
      );
    case 'wine':
      return (
        <svg {...common}>
          <path d="M7.5 4h9l-1 6a3.5 3.5 0 0 1-7 0l-1-6ZM12 13.5V20M8.5 20h7M7 8h10" />
        </svg>
      );
    case 'smoke':
      return (
        <svg {...common}>
          <rect x="3" y="13" width="18" height="4" rx="1" />
          <path d="M16 13v4M17.5 9.5c0-1.5 1.5-2 1.5-3.5M14.5 9.5c0-1 1-1.6 1-2.8" />
        </svg>
      );
    case 'monitor':
      return (
        <svg {...common}>
          <rect x="3" y="4.5" width="18" height="12" rx="2" />
          <path d="M8.5 20h7M12 16.5V20" />
        </svg>
      );
    case 'plane':
      return (
        <svg {...common}>
          <path d="M17.8 19.2 16 11l3.5-3.5c1.1-1.1 1.4-2.8.5-3.5-.8-.8-2.4-.5-3.5.5L13 8 4.8 6.2c-.6-.1-1.2.1-1.5.6L2.5 8l7 3.8L7 14.3 4.3 14l-1.3 1.3 3.5 2.2 2.2 3.5 1.3-1.3-.3-2.7 2.5-2.5 3.8 7 1.2-.8c.5-.3.7-.9.6-1.5Z" />
        </svg>
      );
    case 'health':
      return (
        <svg {...common}>
          <path d="M19.5 13c1.6-1.6 2-4.2.5-6a4.1 4.1 0 0 0-6-.2L12 8.8l-2-2a4.1 4.1 0 0 0-6 .2c-1.5 1.8-1.1 4.4.5 6l7.5 7 7.5-7Z" />
          <path d="M6.5 12h3l1.3-2.5 2 5 1.4-2.5h3.3" />
        </svg>
      );
    case 'pet':
      return (
        <svg {...common}>
          <path d="M5 10.5c-1-3 .5-5.5 2.5-5.5 1 0 1.8.8 2.2 1.8h4.6c.4-1 1.2-1.8 2.2-1.8 2 0 3.5 2.5 2.5 5.5l-.6 4.8c-.4 2.5-2.7 4.2-6.4 4.2s-6-1.7-6.4-4.2L5 10.5Z" />
          <path d="M9.5 12.2h.01M14.5 12.2h.01M11 15l1 1 1-1" />
        </svg>
      );
    case 'wrench':
      return (
        <svg {...common}>
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.4-3.4a5.5 5.5 0 0 1-7.2 7.2l-6.6 6.6a2 2 0 0 1-2.8-2.8l6.6-6.6a5.5 5.5 0 0 1 7.2-7.2l-3.6 3.2Z" />
        </svg>
      );
    case 'house':
      return (
        <svg {...common}>
          <path d="M3.5 10.8 12 4l8.5 6.8V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19v-8.2Z" />
          <path d="M9.5 20.5v-5.8h5v5.8" />
        </svg>
      );
    case 'sofa':
      return (
        <svg {...common}>
          <path d="M5 12V9a2.5 2.5 0 0 1 2.5-2.5h9A2.5 2.5 0 0 1 19 9v3" />
          <path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 1 1 4 0v4.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5V13Z" />
        </svg>
      );
    case 'gift':
      return (
        <svg {...common}>
          <rect x="4" y="8.5" width="16" height="4" rx="1" />
          <path d="M5.5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-6.5M12 8.5v12" />
          <path d="M12 8.5H8.5a2 2 0 1 1 0-4c2.1 0 3.5 4 3.5 4Zm0 0h3.5a2 2 0 1 0 0-4c-2.1 0-3.5 4-3.5 4Z" />
        </svg>
      );
    case 'donate':
      return (
        <svg {...common}>
          <path d="M12 10.5s-3.5-2.1-3.5-4.4a2 2 0 0 1 3.5-1.2 2 2 0 0 1 3.5 1.2c0 2.3-3.5 4.4-3.5 4.4Z" />
          <path d="M3.5 14.5h4.2l3.8 2h5.2a1.8 1.8 0 0 1 1.8 1.8H9l-2.8-1.4H3.5" />
        </svg>
      );
    case 'dice':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth="2.5" />
        </svg>
      );
    case 'snacks':
      return (
        <svg {...common}>
          <path d="m7 9.5 1.5 10.5h7L17 9.5H7Zm3.2 0v10.5m3.6-10.5v10.5M7.8 9.5a2.3 2.3 0 0 1 2.2-3 2.4 2.4 0 0 1 4 0 2.3 2.3 0 0 1 2.2 3" />
        </svg>
      );
    case 'baby':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M9.5 11h.01M14.5 11h.01M9.5 15a3.5 3.5 0 0 0 5 0M12 4a2.2 2.2 0 0 1 2.2 2.2" />
        </svg>
      );
    case 'carrot':
      return (
        <svg {...common}>
          <path d="M15.5 8.5c2.5 2.5-6.5 11.5-9.5 12-.5-3 7-14.5 9.5-12Zm0 0L18 6m-2.5 2.5L15 4.5m.5 4L19.5 9M11 11.5l2 2m-4.2.8 1.6 1.6" />
        </svg>
      );
    case 'cherries':
      return (
        <svg {...common}>
          <circle cx="8" cy="16" r="3.4" />
          <circle cx="16" cy="15.5" r="3.4" />
          <path d="M9 12.8c1-4 4-6.8 6.5-7.8M15.8 12.2c-.3-2.8-.6-5.2-.3-7.2M13.5 5.2c1.8-.8 3.6-.3 4.8.8" />
        </svg>
      );
    case 'bolt':
      return (
        <svg {...common}>
          <path d="M13.5 3 5.5 13h6l-1 8 8-10h-6l1-8Z" />
        </svg>
      );
    case 'dots':
      return (
        <svg {...common}>
          <circle cx="6.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="17.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );
    default:
      return null;
  }
}

function CheckBadge({ active }) {
  return (
    <span className={`ob-check-circle ${active ? 'is-active' : ''}`} aria-hidden="true">
      {active && <Check size={11} strokeWidth={3} />}
    </span>
  );
}

export default function Onboarding() {
  const {
    onboarding,
    saveOnboarding,
    skipOnboarding: clearOnboardingFlag,
    navigateTo,
    showToast,
    language,
    theme,
  } = useFinance();
  const t = (text) => translate(text, language);

  const [step, setStep] = useState(1);
  const [goals, setGoals] = useState(onboarding?.goals || ['save-more']);
  const [method, setMethod] = useState(onboarding?.method || 'manual');
  const [incomeSources, setIncomeSources] = useState(onboarding?.incomeSources || ['salary']);
  const [currency, setCurrency] = useState(onboarding?.currency || 'INR');
  const [incomeRange, setIncomeRange] = useState(onboarding?.incomeRange || '20k-50k');
  const [customIncome, setCustomIncome] = useState(
    onboarding?.customIncome ? String(onboarding.customIncome) : ''
  );
  const [topCategories, setTopCategories] = useState(
    onboarding?.topCategories || ['Food', 'Shopping', 'Bills']
  );
  const [customCategories, setCustomCategories] = useState(onboarding?.customCategories || []);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showCustomCatInput, setShowCustomCatInput] = useState(false);
  const [customCatName, setCustomCatName] = useState('');
  const customIncomeRef = useRef(null);

  const activeCurrency = CURRENCIES.find((c) => c.code === currency) || CURRENCIES[0];
  const incomePresets = INCOME_PRESETS_BY_CURRENCY[currency] || INCOME_PRESETS_BY_CURRENCY.INR;

  const previewAmount =
    incomeRange === 'custom'
      ? Math.max(0, Number(customIncome) || 0)
      : incomePresets.find((p) => p.id === incomeRange)?.preview || 35000;

  const toggleMulti = (setList, id) => {
    setList((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSelectIncomeRange = (id) => {
    setIncomeRange(id);
    if (id === 'custom') {
      setTimeout(() => customIncomeRef.current?.focus(), 60);
    }
  };

  const handleAddCustomCategory = (e) => {
    e.preventDefault();
    const cleaned = customCatName.trim();
    if (!cleaned) return;
    const exists =
      DEFAULT_CATEGORIES.some((c) => c.label.toLowerCase() === cleaned.toLowerCase()) ||
      customCategories.some((c) => c.toLowerCase() === cleaned.toLowerCase());
    if (!exists) {
      setCustomCategories((prev) => [...prev, cleaned]);
    }
    setTopCategories((prev) => (prev.includes(cleaned) ? prev : [...prev, cleaned]));
    setCustomCatName('');
    setShowCustomCatInput(false);
  };

  const finishOnboarding = () => {
    const numericCustom = incomeRange === 'custom' ? Math.max(0, Number(customIncome) || 0) : null;
    saveOnboarding({
      goals,
      method,
      incomeSources,
      currency,
      incomeRange,
      customIncome: numericCustom,
      topCategories,
      customCategories,
    });
    showToast('Preferences saved. Your dashboard is ready!', 'success');
    navigateTo('dashboard', '/dashboard');
  };

  const skipOnboarding = () => {
    clearOnboardingFlag();
    navigateTo('dashboard', '/dashboard');
  };

  const allCategories = [
    ...DEFAULT_CATEGORIES,
    ...customCategories.map((label) => ({ id: label, label, icon: 'sparkles' })),
  ];

  const visibleCategories = showAllCategories
    ? allCategories
    : DEFAULT_CATEGORIES.filter((cat) => TOP_CATEGORY_IDS.includes(cat.id));

  const extraSelectedCount = topCategories.filter((id) => !TOP_CATEGORY_IDS.includes(id)).length;

  const isCustomIncome = incomeRange === 'custom';

  const handleNext = () => {
    if (step < TOTAL_STEPS) setStep((s) => s + 1);
    else finishOnboarding();
  };

  return (
    <div className={`ob-root ${theme === 'dark' ? 'theme-dark' : 'theme-light'}`} data-theme={theme}>
      <div className="ob-shell">
        {/* Top progress bar (no Fintrack AI logo) */}
        <header className="ob-topbar">
          {step > 1 && step < TOTAL_STEPS ? (
            <button
              type="button"
              className="ob-nav-back"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              aria-label="Go back"
            >
              <ChevronLeft size={22} strokeWidth={2.4} />
            </button>
          ) : (
            <span className="ob-nav-spacer" aria-hidden="true" />
          )}

          <div className="ob-dots" role="tablist" aria-label="Onboarding progress">
            {Array.from({ length: TOTAL_STEPS - 1 }, (_, i) => {
              const idx = i + 1;
              const active = step === idx;
              const done = step > idx;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Step ${idx}`}
                  className={`ob-dot ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}
                  onClick={() => setStep(idx)}
                />
              );
            })}
          </div>

          {step < TOTAL_STEPS ? (
            <button type="button" className="ob-skip-top" onClick={skipOnboarding}>
              {t('Skip')}
            </button>
          ) : (
            <span className="ob-nav-spacer" aria-hidden="true" />
          )}
        </header>

        {/* Scroll-free middle viewport */}
        <main className={`ob-body ${step === 6 && showAllCategories ? 'is-scrollable' : ''}`}>
          <AnimatePresence mode="wait">
            <motion.section
              key={step}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className={`ob-step ${step === 2 || step === 4 || step === 6 ? 'ob-step-wide' : 'ob-step-narrow'}`}
              aria-label={`Personalize step ${step} of ${TOTAL_STEPS}`}
            >
              {/* Step 1: Welcome (user's fast WebP checklist image) */}
              {step === 1 && (
                <>
                  <h1 className="ob-title">{t("Let's get to know you better!")}</h1>
                  <p className="ob-subtitle">{t('A few quick questions to personalize your experience')}</p>

                  <div className="ob-img-hero">
                    <img
                      src="/assets/onboarding-checklist.webp"
                      alt="Green clipboard with checklist items, gold coins, and pencil"
                      width="360"
                      height="280"
                      loading="eager"
                      fetchPriority="high"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </>
              )}

              {/* Step 2: Primary goal (8 compact cards) */}
              {step === 2 && (
                <>
                  <h1 className="ob-title">{t("What's your primary goal?")}</h1>
                  <p className="ob-subtitle">{t('Choose one or more')}</p>

                  <div className="ob-compact-grid">
                    {GOALS.map((goal) => {
                      const active = goals.includes(goal.id);
                      return (
                        <button
                          key={goal.id}
                          type="button"
                          className={`ob-tile ${active ? 'is-selected' : ''}`}
                          onClick={() => toggleMulti(setGoals, goal.id)}
                          aria-pressed={active}
                        >
                          <span className="ob-tile-check">
                            <CheckBadge active={active} />
                          </span>
                          <span className="ob-tile-icon-circle">
                            {goal.icon === 'piggy' ? (
                              <img
                                src="/assets/onboarding-piggy.webp"
                                alt=""
                                width="32"
                                height="26"
                                loading="eager"
                                decoding="async"
                                className="ob-piggy-img"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <LineIcon name={goal.icon} size={20} />
                            )}
                          </span>
                          <span className="ob-tile-label">{t(goal.label)}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Step 3: Management method (6 compact rows) */}
              {step === 3 && (
                <>
                  <h1 className="ob-title">{t('How do you usually manage your finances?')}</h1>
                  <p className="ob-subtitle">{t('Select the closest option')}</p>

                  <div className="ob-rows">
                    {METHODS.map((opt) => {
                      const active = method === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          className={`ob-row ${active ? 'is-selected' : ''}`}
                          onClick={() => setMethod(opt.id)}
                          aria-pressed={active}
                        >
                          <span className="ob-row-icon-circle">
                            <LineIcon name={opt.icon} size={18} />
                          </span>
                          <span className="ob-row-label">{t(opt.label)}</span>
                          <CheckBadge active={active} />
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Step 4: Main Income Source (before asking income range) */}
              {step === 4 && (
                <>
                  <h1 className="ob-title">{t("What's your main income source?")}</h1>
                  <p className="ob-subtitle">{t('Choose one or more')}</p>

                  <div className="ob-compact-grid">
                    {INCOME_SOURCES.map((src) => {
                      const active = incomeSources.includes(src.id);
                      return (
                        <button
                          key={src.id}
                          type="button"
                          className={`ob-tile ${active ? 'is-selected' : ''}`}
                          onClick={() => toggleMulti(setIncomeSources, src.id)}
                          aria-pressed={active}
                        >
                          <span className="ob-tile-check">
                            <CheckBadge active={active} />
                          </span>
                          <span className="ob-tile-icon-circle">
                            <LineIcon name={src.icon} size={20} />
                          </span>
                          <span className="ob-tile-label">{t(src.label)}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Step 5: Monthly Income Range — Currency Switcher + Animated NumberFlow + Custom on TOP */}
              {step === 5 && (
                <>
                  <div className="ob-mini-hero">
                    <img
                      src="/assets/onboarding-mini-wallet.webp"
                      alt=""
                      width="76"
                      height="46"
                      loading="eager"
                      decoding="async"
                      className="ob-mini-wallet-img"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <h1 className="ob-title ob-title-tight">{t("What's your monthly income range?")}</h1>

                  {/* Smooth animated Currency Selector */}
                  <div className="ob-currency-switcher" role="group" aria-label="Choose currency">
                    {CURRENCIES.map((cur) => {
                      const selected = currency === cur.code;
                      return (
                        <button
                          key={cur.code}
                          type="button"
                          className={`ob-currency-btn ${selected ? 'is-selected' : ''}`}
                          onClick={() => setCurrency(cur.code)}
                          aria-pressed={selected}
                        >
                          {selected && (
                            <motion.span
                              layoutId="obCurrencyPill"
                              className="ob-currency-pill-bg"
                              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                            />
                          )}
                          <span className="ob-currency-btn-text">
                            {cur.symbol} {cur.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Animated NumberFlow rolling readout */}
                  <div className="ob-number-preview">
                    <NumberFlow
                      value={previewAmount}
                      className="ob-number-flow"
                      format={{
                        style: 'currency',
                        currency,
                        maximumFractionDigits: 0,
                      }}
                    />
                    <span className="ob-number-suffix">/mo</span>
                  </div>

                  <div className="ob-rows ob-rows-income">
                    {/* Custom button moved to TOP */}
                    <button
                      type="button"
                      className={`ob-row ob-row-pill ob-row-custom ${isCustomIncome ? 'is-selected' : ''}`}
                      onClick={() => handleSelectIncomeRange('custom')}
                      aria-pressed={isCustomIncome}
                    >
                      <span className="ob-row-label">{t('Custom')}</span>
                      <CheckBadge active={isCustomIncome} />
                    </button>

                    {isCustomIncome && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="ob-custom-income-wrap"
                      >
                        <div className="ob-currency-input">
                          <span className="ob-currency-prefix" aria-hidden="true">
                            {activeCurrency.symbol}
                          </span>
                          <input
                            ref={customIncomeRef}
                            id="ob-custom-income"
                            type="number"
                            min="0"
                            step="100"
                            inputMode="numeric"
                            placeholder={currency === 'INR' ? '35000' : '3000'}
                            value={customIncome}
                            onChange={(e) => setCustomIncome(e.target.value)}
                            className="ob-tabular"
                            aria-label="Enter custom monthly income"
                          />
                          <span className="ob-currency-suffix">/ mo</span>
                        </div>
                      </motion.div>
                    )}

                    {incomePresets.map((range) => {
                      const active = incomeRange === range.id;
                      return (
                        <button
                          key={range.id}
                          type="button"
                          className={`ob-row ob-row-pill ${active ? 'is-selected' : ''}`}
                          onClick={() => handleSelectIncomeRange(range.id)}
                          aria-pressed={active}
                        >
                          <span className="ob-row-label ob-tabular">{range.label}</span>
                          <CheckBadge active={active} />
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Step 6: Categories — Top 5 by default + "Show more" text toggle */}
              {step === 6 && (
                <>
                  <h1 className="ob-title">{t('Which categories do you spend the most on?')}</h1>
                  <p className="ob-subtitle">
                    {t('Select all that apply')} · <span className="ob-tabular">{topCategories.length} selected</span>
                  </p>

                  <div className={`ob-cat-grid ${showAllCategories ? 'is-expanded' : 'is-top5'}`}>
                    {visibleCategories.map((cat) => {
                      const active = topCategories.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          className={`ob-cat-item ${active ? 'is-selected' : ''}`}
                          onClick={() => toggleMulti(setTopCategories, cat.id)}
                          aria-pressed={active}
                        >
                          <span className="ob-cat-circle">
                            <LineIcon name={cat.icon} size={21} />
                            {active && (
                              <span className="ob-cat-dot" aria-hidden="true">
                                <Check size={9} strokeWidth={3.5} />
                              </span>
                            )}
                          </span>
                          <span className="ob-cat-label">{t(cat.label)}</span>
                        </button>
                      );
                    })}

                    {showAllCategories && (
                      <button
                        type="button"
                        className="ob-cat-item ob-cat-add"
                        onClick={() => setShowCustomCatInput((v) => !v)}
                      >
                        <span className="ob-cat-circle ob-cat-circle-add">
                          <Plus size={20} strokeWidth={2.2} />
                        </span>
                        <span className="ob-cat-label">{t('Custom')}</span>
                      </button>
                    )}
                  </div>

                  {showAllCategories && showCustomCatInput && (
                    <form className="ob-custom-cat-form" onSubmit={handleAddCustomCategory}>
                      <input
                        type="text"
                        placeholder={t('e.g. Subscriptions, Gym, Books')}
                        value={customCatName}
                        onChange={(e) => setCustomCatName(e.target.value)}
                        maxLength={24}
                        autoFocus
                      />
                      <button type="submit" className="ob-custom-cat-btn">
                        {t('Add')}
                      </button>
                    </form>
                  )}

                  <button
                    type="button"
                    className="ob-show-more-link"
                    onClick={() => {
                      setShowAllCategories((prev) => !prev);
                      setShowCustomCatInput(false);
                    }}
                  >
                    <span>
                      {showAllCategories
                        ? t('Show less')
                        : `${t('Show more')}${extraSelectedCount > 0 ? ` (${extraSelectedCount} selected)` : ''}`}
                    </span>
                    {showAllCategories ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </>
              )}

              {/* Step 7: All set (user's fast WebP wallet image) */}
              {step === 7 && (
                <>
                  <div className="ob-img-hero ob-img-wallet">
                    <img
                      src="/assets/onboarding-wallet.webp"
                      alt="Dark green wallet with cards, gold coins, and green checkmark"
                      width="360"
                      height="280"
                      loading="eager"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <h1 className="ob-title ob-title-lg">{t("You're all set!")}</h1>
                  <p className="ob-subtitle">{t("Let's start your financial journey with ease")} ✨</p>

                  <div className="ob-summary-number">
                    <NumberFlow
                      value={previewAmount}
                      className="ob-number-flow ob-number-flow-sm"
                      format={{
                        style: 'currency',
                        currency,
                        maximumFractionDigits: 0,
                      }}
                    />
                    <span className="ob-number-suffix">/mo target</span>
                  </div>

                  <p className="ob-summary-line">
                    {goals.length} {goals.length === 1 ? 'goal' : 'goals'}
                    <span aria-hidden="true"> · </span>
                    {incomeSources.length} income {incomeSources.length === 1 ? 'source' : 'sources'}
                    <span aria-hidden="true"> · </span>
                    {topCategories.length} {topCategories.length === 1 ? 'category' : 'categories'}
                  </p>
                </>
              )}
            </motion.section>
          </AnimatePresence>
        </main>

        {/* Always-pinned bottom button slightly above bottom of screen */}
        <footer className="ob-bottom-dock">
          <button type="button" className="ob-cta" onClick={handleNext}>
            <span>{step === TOTAL_STEPS ? t('Go to Dashboard') : t('Next')}</span>
            <ArrowRight size={18} strokeWidth={2.5} aria-hidden="true" />
          </button>
          {step === 1 && (
            <button type="button" className="ob-skip-bottom" onClick={skipOnboarding}>
              {t("I'd rather skip")}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
