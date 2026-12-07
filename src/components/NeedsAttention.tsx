// src/components/NeedsAttention.tsx
import { AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import '../styles/Alerts.css';

interface AttentionItem {
  label: string;
  count: number;
  link: string;
}

export default function NeedsAttention({ items }: { items: AttentionItem[] }) {
  const navigate = useNavigate();

  return (
    <div className="alert-card">
      <div className="alert-header">
        <h3>Needs Attention</h3>
        <span className="alert-badge">{items.length} Alerts</span>
      </div>

      <div className="alert-list">
        {items.length === 0 ? (
          <p className="alert-empty">✅ All clear! Nothing needs your attention.</p>
        ) : (
          items.map((item, index) => (
            <div
              key={index}
              className="alert-item alert-item-clickable"
              onClick={() => navigate(item.link)}
            >
              <div className="alert-icon danger">
                <AlertCircle size={20} />
              </div>
              <div className="alert-content">
                <h4>{item.label}</h4>
                <p>{item.count} item(s) pending.</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}