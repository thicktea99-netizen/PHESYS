// src/components/LoadingBar.tsx
import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import '../styles/LoadingBar.css';

export default function LoadingBar() {
  const location = useLocation();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      setLoading(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [location.pathname]);

  if (!loading) return null;

  return (
    <div className="loading-bar">
      <div className="loading-bar-progress"></div>
    </div>
  );
}