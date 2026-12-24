import { useEffect, useRef, useState } from 'react';
import { loadArt } from './art.ts';
import { nav } from './nav.ts';
import type { Screen } from './nav.ts';
import { loadLibrary } from './packs.ts';
import { Icon } from './parts.tsx';
import { PlayerView } from './PlayerView.tsx';
import { Home, LibraryPage, Lock, SettingsPage, Shelf, StoryPage, Welcome } from './screens.tsx';
import { Session } from './session.ts';
import { leaveApp, secure } from './shell.ts';
import * as sound from './sound.ts';
import { current, flush, loadStore, useData } from './store.ts';

export function App() {
  const [ready, setReady] = useState(false), [broken, setBroken] = useState('');
  useEffect(() => {
    Promise.all([loadStore(), loadLibrary(), loadArt()]).then(() => { if (current().settings.secure) secure(true); setReady(true); }, e => setBroken(String(e)));
    const wake = () => sound.wake();
    document.addEventListener('pointerdown', wake, { passive: true });
    return () => document.removeEventListener('pointerdown', wake);
  }, []);
  if (broken) return <div className="broken"><p>The app could not open its files.</p><small>{broken}</small><button className="btn" onClick={() => location.reload()}>Try again</button></div>;
  if (!ready) return <div className="broken"><div className="pulse" /></div>;
  return <Main />;
}

function Main() {
  const d = useData();
  const [open, setOpen] = useState(!d.settings.pin);
  const [screen, setScreen] = useState<Screen>({ at: 'home' });
  const [game, setGame] = useState<Session | null>(null);
  const live = useRef<{ game: Session | null; screen: Screen; open: boolean }>({ game, screen, open });
  live.current = { game, screen, open };

  // everything the screens can ask for
  const stop = () => { live.current.game?.autosave(); live.current.game?.close(); sound.mood(''); flush(); };
  const start = (s: Session, run: Promise<void>) => { live.current.game?.close(); setGame(s); run.catch(e => { s.error = String(e); setGame(null); }); };
  nav.go = s => { setScreen(s); };
  nav.play = id => { const s = new Session('story', `s:${id}`); start(s, s.startStory(id)); };
  nav.secret = fresh => { const old = current().saves.secret, s = new Session('secret', 'secret'); start(s, fresh || !old ? s.startSecret() : old.next ? s.continueSecret(old) : s.load(old)); };
  nav.load = save => { const s = new Session(save.mode, save.mode === 'secret' ? 'secret' : `s:${save.story}`); start(s, save.next ? s.continueSecret(save) : s.load(save)); };
  const exit = () => { stop(); setGame(null); };

  useEffect(() => {
    const back = () => {
      const e = new Event('goback', { cancelable: true });
      document.dispatchEvent(e);
      if (e.defaultPrevented) return;
      const at = live.current.screen.at;
      if (!live.current.open || at === 'home') leaveApp();
      else setScreen({ at: at === 'story' ? 'library' : 'home' });
    };
    let away = 0;
    const hide = () => {
      if (document.hidden) { away = Date.now(); live.current.game?.autosave(); flush(); }
      else if (current().settings.pin && away && Date.now() - away > 60000) setOpen(false);
    };
    document.addEventListener('shellback', back);
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('shellback', back); document.removeEventListener('visibilitychange', hide); };
  }, []);

  if (d.settings.pin && !open) return <Lock onOpen={() => setOpen(true)} />;
  if (!d.name) return <Welcome />;
  if (game) return <PlayerView key={game.uid} s={game} onExit={exit} onAgain={() => { const id = game.story.id; nav.play(id); }} />;
  return (
    <div className="shell">
      {screen.at === 'home' && <Home />}
      {screen.at === 'library' && <LibraryPage />}
      {screen.at === 'story' && <StoryPage key={screen.id} id={screen.id} />}
      {screen.at === 'shelf' && <Shelf />}
      {screen.at === 'settings' && <SettingsPage />}
      <nav className="tabs">{([['home', 'home', 'Tonight'], ['library', 'books', 'Library'], ['shelf', 'star', 'Collection'], ['settings', 'gear', 'Settings']] as const).map(([k, ic, n]) => <button key={k} className={screen.at === k || (k === 'library' && screen.at === 'story') ? 'on' : ''} onClick={() => setScreen({ at: k })}><Icon n={ic} s={22} /><small>{n}</small></button>)}</nav>
    </div>
  );
}
