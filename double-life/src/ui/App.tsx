import { useEffect, useState } from 'react';
import { inflateSync } from 'fflate';

export function App() {
  const [t, setT] = useState('...');
  useEffect(() => {
    fetch('packs/index.bin').then(r => r.arrayBuffer()).then(b => {
      const d = JSON.parse(new TextDecoder().decode(inflateSync(new Uint8Array(b))));
      setT(`${d.stories.length} stories, ${d.words} words`);
    });
  }, []);
  return <div style={{ padding: 40, fontFamily: 'serif' }}>{t}</div>;
}
