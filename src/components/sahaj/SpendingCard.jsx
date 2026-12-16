import React from 'react';

function SpendingCard({ icon, name, amount, colorClass }) {
  return (
    <div className={`spending-card ${colorClass}`}>
      <div className="card-top-row">
        <div className="card-icon-circle">{icon}</div>
      </div>
      <div className="card-body">
        <h3 className="card-title">{name}</h3>
        <p className="card-amount">{amount}</p>
      </div>
    </div>
  );
}

export default SpendingCard;
