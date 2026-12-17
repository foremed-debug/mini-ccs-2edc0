import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import CCSeCTDDashboard from './CCSeCTDDashboard';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <CCSeCTDDashboard />
  </React.StrictMode>
);
