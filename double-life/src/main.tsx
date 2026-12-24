import '@fontsource/playfair-display/latin-500.css';
import '@fontsource/playfair-display/latin-ext-500.css';
import '@fontsource/playfair-display/latin-500-italic.css';
import '@fontsource/spectral/latin-400.css';
import '@fontsource/spectral/latin-ext-400.css';
import '@fontsource/spectral/latin-400-italic.css';
import '@fontsource/spectral/latin-ext-400-italic.css';
import './ui/app.css';
import './ui/old.css';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';
import { watchFrames } from './ui/motion.ts';

createRoot(document.getElementById('root')!).render(<App />);
watchFrames();
