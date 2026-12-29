import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { startOffline } from './offline/offline';
import { startStudent } from './student/student';

startOffline();
// Instructor pages have no student to ask about.
if (!/^\/(admin|demos)(\/|$)/.test(window.location.pathname)) startStudent();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
