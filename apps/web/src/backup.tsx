import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Library } from './demos/demo-library';
import './index.css';
import { usePath } from './router';

/** Entry point of the one-file backup: the labs and demonstrations, with no server and no password. */
const Backup = () => <Library id={usePath().split('/')[2]} />;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Backup />
  </StrictMode>,
);
