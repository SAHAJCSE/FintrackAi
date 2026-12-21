import React from 'react';
import CategoryIcon from './CategoryIcon';

function SpendingCard({ name, amount, colorClass }) {
  return (
    <div className={`spending-card ${colorClass}`}>
      <div className="card-top-row">
        <div className="card-icon-circle" aria-hidden="true">
          <CategoryIcon category={name} size={18} color="currentColor" />
        </div>
      </div>
      <div className="card-body">
        <h3 className="card-title">{name}</h3>
        <p className="card-amount">{amount}</p>
      </div>
    </div>
  );
}

export default SpendingCard;
