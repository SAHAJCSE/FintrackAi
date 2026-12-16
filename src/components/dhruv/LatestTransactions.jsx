import React from 'react';
import { useNavigate } from 'react-router-dom';
import Panel from '../chirag/Panel';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectTransactions } from '../../store/slices/transactionSlice';
import { setIsSidebarOpenMobile } from '../../store/slices/uiSlice';

const EMPTY_STYLE = { padding: '24px 16px', textAlign: 'center', color: '#8e8d9a', fontSize: '14px' };

function LatestTransactions({ transactions }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const storeTransactions = useAppSelector(selectTransactions);
  const items = (transactions || storeTransactions || []).slice(0, 5);

  return (
    <Panel
      title="Latest transactions"
      action="Show more"
      onAction={() => { dispatch(setIsSidebarOpenMobile(false)); navigate('/transactions'); }}
    >
      <div className="list-container">
        {items.length === 0 ? (
          <div style={EMPTY_STYLE}>No transactions yet. Click "+ Add Transaction" to start.</div>
        ) : (
          items.map((tx) => {
            const isIncome = tx.amount > 0;
            return (
              <div key={tx.id} className="list-row">
                <div className="list-row-info">
                  <p className="list-row-name">{tx.merchant}</p>
                  <p className="list-row-note">{tx.category} • {tx.date}</p>
                </div>
                <p className={`list-row-value ${isIncome ? 'text-success' : 'text-danger'}`}>
                  {isIncome ? '+' : '-'}₹{Math.abs(tx.amount)}
                </p>
              </div>
            );
          })
        )}
      </div>
    </Panel>
  );
}

export default LatestTransactions;
