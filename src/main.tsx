import { createRoot } from 'react-dom/client';
import { loadTuning } from './game/tuning';
void loadTuning();
import { App } from './ui/App';
import { GoogleCallback } from './ui/GoogleCallback';
import './styles.css';

// Google returns to auth/callback/google. A tiny static page forwards that URL to the game with
// google_callback=1, and this check also catches a host that serves index.html on that path.
const params = new URLSearchParams(window.location.search);
const googleCallback = params.get('google_callback') === '1' || /\/auth\/callback\/google\/?$/.test(window.location.pathname);

createRoot(document.getElementById('root')!).render(googleCallback ? <GoogleCallback /> : <App />);
