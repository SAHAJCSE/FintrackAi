import React, { useEffect, useMemo, useState } from 'react';
import '../proFeatures.css';
import { formatCurrency } from '../utils/finance';
import { useToast } from './ToastProvider';
import { validatePositiveAmount } from '../utils/validation';

const COLORS = ['#34d399', '#60a5fa', '#fbbf24', '#f472b6', '#a78bfa', '#fb923c'];
const starterJars = [
  { id: 'jar-emergency', name: 'Emergency fund', emoji: '🛡️', target: 50000, saved: 12500, color: COLORS[0] },
  { id: 'jar-travel', name: 'Dream trip', emoji: '✈️', target: 30000, saved: 8400, color: COLORS[1] },
  { id: 'jar-gadget', name: 'New gadget', emoji: '💻', target: 60000, saved: 18000, color: COLORS[2] },
];

function readJars() {
  try {
    const saved = localStorage.getItem('fintrack-pro-jars');
    return saved ? JSON.parse(saved) : starterJars;
  } catch { return starterJars; }
}

function JarCard({ jar, onChange, onDelete }) {
  const { showToast } = useToast();
  const [custom, setCustom] = useState('');
  const pct = jar.target > 0 ? Math.min(100, Math.round((jar.saved / jar.target) * 100)) : 0;
  const add = (amount) => onChange(jar.id, Math.max(0, jar.saved + amount));
  const submit = (e) => {
    e.preventDefault();
    const check = validatePositiveAmount(custom, 'Deposit amount');
    if (!check.valid) {
      showToast(check.error, 'error');
      return;
    }
    const rounded = Math.round(check.value);
    add(rounded);
    showToast(`Added ${formatCurrency(rounded)} to ${jar.name}.`, 'success');
    setCustom('');
  };
  return <article className={`pf-jar-card ${pct >= 100 ? 'is-complete' : ''}`}>
    <div className="pf-jar-top">
      <div className="pf-jar-visual" style={{ '--jar-color': jar.color }}>
        <div className="pf-jar-liquid" style={{ height: `${pct}%` }} />
        <span>{jar.emoji}</span>
      </div>
      <button className="pf-icon-button" type="button" onClick={() => onDelete(jar.id)} aria-label={`Delete ${jar.name}`}>×</button>
    </div>
    <h3>{jar.name}</h3>
    <div className="pf-jar-amount">{formatCurrency(jar.saved)} <small>of {formatCurrency(jar.target)}</small></div>
    <div className="pf-progress-track"><div style={{ width: `${pct}%`, background: jar.color }} /></div>
    <div className="pf-jar-meta"><span>{pct >= 100 ? '🎉 Goal reached!' : `${pct}% complete`}</span><span>{formatCurrency(Math.max(0, jar.target - jar.saved))} left</span></div>
    {pct < 100 && <>
      <div className="pf-quick-add">{[100, 500, 1000].map(n => <button key={n} type="button" onClick={() => add(n)}>+₹{n.toLocaleString('en-IN')}</button>)}</div>
      <form className="pf-inline-form" onSubmit={submit} noValidate><input aria-label={`Custom deposit for ${jar.name}`} type="number" min="0.01" step="0.01" placeholder="Custom amount ₹" value={custom} onChange={e => setCustom(e.target.value)} /><button className="btn-primary" type="submit">Add</button></form>
      <button type="button" className="pf-text-button" onClick={() => add(-500)} disabled={jar.saved <= 0}>Withdraw ₹500</button>
    </>}
  </article>;
}

export default function Jars() {
  const { showToast } = useToast();
  const [jars, setJars] = useState(readJars);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🎯');
  const [target, setTarget] = useState('');
  useEffect(() => { localStorage.setItem('fintrack-pro-jars', JSON.stringify(jars)); }, [jars]);
  const totalSaved = useMemo(() => jars.reduce((sum, j) => sum + j.saved, 0), [jars]);
  const totalTarget = useMemo(() => jars.reduce((sum, j) => sum + j.target, 0), [jars]);
  const update = (id, saved) => setJars(prev => prev.map(j => j.id === id ? { ...j, saved } : j));
  const createJar = e => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      showToast('Jar name cannot be empty.', 'error');
      return;
    }
    const targetCheck = validatePositiveAmount(target, 'Target amount');
    if (!targetCheck.valid) {
      showToast(targetCheck.error, 'error');
      return;
    }
    setJars(prev => [...prev, { id: `jar-${Date.now()}`, name: cleanName, emoji, target: targetCheck.value, saved: 0, color: COLORS[prev.length % COLORS.length] }]);
    showToast(`Created "${cleanName}" savings jar.`, 'success');
    setName(''); setTarget(''); setEmoji('🎯'); setShowForm(false);
  };
  return <main className="pf-page">
    <header className="pf-page-heading"><div><span className="pf-eyebrow">SAVE WITH PURPOSE</span><h1>Your money jars</h1><p>Give every goal a home. Add money, track progress, and celebrate each milestone.</p></div><button className="btn-primary" onClick={() => setShowForm(v => !v)}>{showForm ? 'Cancel' : '+ New jar'}</button></header>
    <section className="pf-summary-grid">
      <div className="pf-summary-card"><span>Total saved</span><strong>{formatCurrency(totalSaved)}</strong><small>Across {jars.length} goals</small></div>
      <div className="pf-summary-card"><span>Combined goals</span><strong>{formatCurrency(totalTarget)}</strong><small>Keep building, one deposit at a time</small></div>
      <div className="pf-summary-card"><span>Overall progress</span><strong>{totalTarget ? Math.round(totalSaved / totalTarget * 100) : 0}%</strong><small>{formatCurrency(Math.max(0, totalTarget-totalSaved))} to reach all goals</small></div>
    </section>
    {showForm && <form className="pf-create-card" onSubmit={createJar} noValidate><h2>Create a savings jar</h2><div className="pf-form-grid"><label>Jar name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. New laptop" /></label><label>Target amount (₹)<input type="number" min="0.01" step="0.01" value={target} onChange={e=>setTarget(e.target.value)} placeholder="50000" /></label><label>Icon<select value={emoji} onChange={e=>setEmoji(e.target.value)}>{['🎯','✈️','🏍️','📱','🎓','💍','🏡','🎁','🛡️','💻'].map(x=><option key={x}>{x}</option>)}</select></label></div><button className="btn-primary" type="submit">Create jar</button></form>}
    {jars.length ? <section className="pf-jars-grid">{jars.map(jar=><JarCard key={jar.id} jar={jar} onChange={update} onDelete={id=>setJars(prev=>prev.filter(j=>j.id!==id))}/>)}</section> : <div className="pf-empty-state"><h2>No jars yet</h2><p>Create a savings goal to get started.</p></div>}
  </main>;
}
