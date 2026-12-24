// Everything around the stories: first start, lock, home, library, story page, collection, saves, settings.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Theme } from '../engine/types.ts';
import { THEMES } from '../engine/types.ts';
import { hasFace } from './art.ts';
import { nav } from './nav.ts';
import { card, CATEGORIES, library, THEME_NAME, themeOfCat } from './packs.ts';
import type { Card } from './packs.ts';
import { Avatar, Icon, Scene, Sheet, Switch } from './parts.tsx';
import type { Actor } from './parts.tsx';
import type { Session } from './session.ts';
import { leaveApp, secure, vibrate } from './shell.ts';
import * as sound from './sound.ts';
import type { Data, Save, Settings } from './store.ts';
import { exportData, hashPin, importData, noProgress, progress, putSave, setSetting, update, useData, wipe } from './store.ts';

export const LOOKS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8'];
export const THEME_COLOR: Record<Theme, string> = { exhibitionism: '#e9b872', dares: '#e0566f', blackmail: '#6fb9c6' };
const THEME_ICON: Record<Theme, string> = { exhibitionism: 'eye', dares: 'flame', blackmail: 'key' };
const nf = (n: number) => n.toLocaleString('en-US');
export const allowed = (d: Data) => library().stories.filter(s => s.themes.every(t => d.settings.themes[t]));
const actorsOf = (s: Card): Actor[] => {
  const by = new Map(s.cast.map(c => [c[0], c])), list = s.show.length ? s.show : s.cast.slice(0, 1).map(c => [c[0], 'calm'] as [string, string]);
  return list.map(([w, m]) => ({ key: w, mood: m || 'calm', art: by.get(w)?.[2] ?? '-', outfit: by.get(w)?.[3] ?? 'evening' })).filter(a => hasFace(a.art));
};
const when = (t: number) => { const d = new Date(t); return `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`; };
const Tag = ({ t }: { t: Theme }) => <span className="tag" style={{ color: THEME_COLOR[t] }}><Icon n={THEME_ICON[t]} s={12} />{THEME_NAME[t]}</span>;

// ---------------------------------------------------------------- first start
export function Welcome() {
  const d = useData(), [step, setStep] = useState(0), [name, setName] = useState(''), [age, setAge] = useState(false);
  const done = () => { update('name', () => name.trim()); };
  return (
    <div className={`welcome step${step}`}>
      <Scene bg={['windows', 'dressing-room', 'rooftop'][step]} actors={[{ key: 'me', art: d.settings.look, outfit: 'evening', mood: step === 2 ? 'smirk' : 'calm' }]} seed="welcome" />
      <div className="veil deep" />
      <div className="wbody" key={step}>
        {step === 0 && (
          <>
            <h1>Double Life</h1>
            <p>What should they call you?</p>
            <input className="field" value={name} maxLength={18} placeholder="Your name" autoComplete="off" autoCapitalize="words" spellCheck={false} onChange={e => setName(e.target.value.replace(/[{}*<>|]/g, ''))} onKeyDown={e => { if (e.key === 'Enter' && name.trim()) setStep(1); }} />
            <small>It stays on this phone. Nothing here ever goes online.</small>
            <button className="btn main" disabled={!name.trim()} onClick={() => setStep(1)}>Go on</button>
          </>
        )}
        {step === 1 && (
          <>
            <h2>And how do they see you?</h2>
            <div className="looks">{LOOKS.map(h => <button key={h} className={d.settings.look === h ? 'on' : ''} onClick={() => setSetting('look', h)} aria-label={`Look ${h[1]}`}><Avatar art={h} name="" size={70} /></button>)}</div>
            <small>You can change this at any time.</small>
            <button className="btn main" onClick={() => setStep(2)}>That is me</button>
            <button className="btn quiet" onClick={() => setStep(0)}>Back</button>
          </>
        )}
        {step === 2 && (
          <>
            <h2>What may happen tonight?</h2>
            <div className="themes">{THEMES.map(t => <button key={t} className={d.settings.themes[t] ? 'on' : ''} style={{ '--c': THEME_COLOR[t] } as CSSProperties} onClick={() => toggleTheme(d, t)}><span><Icon n={THEME_ICON[t]} /><b>{THEME_NAME[t]}</b><small>{{ exhibitionism: 'The thrill of being noticed', dares: 'Somebody says: you would not', blackmail: 'Secrets, and what they cost' }[t]}</small></span></button>)}</div>
            <button className={`check${age ? ' on' : ''}`} role="checkbox" aria-checked={age} onClick={() => setAge(!age)}><i>{age && <Icon n="check" s={16} />}</i><span>I am an adult. These stories are for adults: seductive, tense, never explicit. You can leave any scene with one tap.</span></button>
            <button className="btn main" disabled={!age} onClick={done}>Open the door</button>
            <button className="btn quiet" onClick={() => setStep(1)}>Back</button>
          </>
        )}
      </div>
    </div>
  );
}
function toggleTheme(d: Data, t: Theme) {
  const next = { ...d.settings.themes, [t]: !d.settings.themes[t] };
  if (THEMES.some(x => next[x])) setSetting('themes', next);
}

// ---------------------------------------------------------------- PIN
function Keypad({ title, note, onDone, bad, extra }: { title: string; note?: string; onDone: (pin: string) => void; bad: number; extra?: ReactNode }) {
  const [pin, setPin] = useState('');
  useEffect(() => { setPin(''); if (bad) vibrate([0, 60, 60, 60]); }, [bad]);
  const key = (n: string) => { const p = (pin + n).slice(0, 4); setPin(p); sound.play('tick'); if (p.length === 4) window.setTimeout(() => { onDone(p); setPin(''); }, 130); };
  return (
    <div className="keypad">
      <h2>{title}</h2>{note && <p>{note}</p>}
      <div className={`dots4${bad ? ' bad' : ''}`} key={bad}>{[0, 1, 2, 3].map(i => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div>
      <div className="keys">{['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(n => <button key={n} onClick={() => key(n)}>{n}</button>)}<span>{extra}</span><button onClick={() => key('0')}>0</button><button className="del" onClick={() => setPin(pin.slice(0, -1))} aria-label="Delete"><Icon n="back" /></button></div>
    </div>
  );
}
export function Lock({ onOpen }: { onOpen: () => void }) {
  const d = useData(), [bad, setBad] = useState(0), [ask, setAsk] = useState(false);
  const check = async (p: string) => { if ((await hashPin(p, d.settings.salt)) === d.settings.pin) onOpen(); else setBad(bad + 1); };
  return (
    <div className="lock">
      <Keypad title="Folio" note={bad ? 'That is not it.' : 'Enter your PIN'} bad={bad} onDone={p => { void check(p); }} />
      <button className="btn quiet" onClick={() => setAsk(true)}>Forgotten?</button>
      <button className="btn quiet" onClick={leaveApp}>Close</button>
      {ask && <Sheet title="Start over?" onClose={() => setAsk(false)}><p className="para">Without the PIN the only way in is to erase everything: name, saves, endings and favourites.</p><button className="btn warm" onClick={() => { void wipe().then(onOpen); }}>Erase everything</button><button className="btn" onClick={() => setAsk(false)}>Keep it</button></Sheet>}
    </div>
  );
}

// ---------------------------------------------------------------- home
export function Home() {
  const d = useData(), list = allowed(d), secret = d.saves.secret, [ask, setAsk] = useState(false), [slots, setSlots] = useState(false);
  const last = Object.entries(d.saves).filter(([k]) => k.startsWith('s:')).map(([, s]) => s).filter(s => list.some(x => x.id === s.story)).sort((a, b) => b.at - a.at)[0];
  const ends = Object.entries(d.prog).reduce((a, [, p]) => a + Object.keys(p.ends).length, 0), all = list.reduce((a, s) => a + s.endings.length, 0), h = new Date().getHours();
  const surprise = () => { const fresh = list.filter(s => !(d.prog[s.id]?.runs)); const from = fresh.length ? fresh : list; const s = from[Math.floor(Math.random() * from.length)]; if (s) nav.play(s.id); };
  return (
    <div className="page home">
      <div className="hero"><Scene bg="rooftop" actors={[{ key: 'me', art: d.settings.look, outfit: 'evening', mood: 'smirk' }]} seed="home" /><div className="veil" /></div>
      <header className="htop"><button className="ib" onClick={leaveApp} aria-label="Exit"><Icon n="close" /></button><button className="ib" onClick={() => setSlots(true)} aria-label="Saves"><Icon n="save" /></button></header>
      <div className="hbody">
        <small className="hello">{h < 5 ? 'Still awake' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'}, {d.name}</small>
        <h1>Double Life</h1>
        <button className="bigcard secret" onClick={() => (secret ? nav.secret(false) : nav.secret(true))}>
          <span><small>Secret Mode</small><b>{secret ? `Continue, chapter ${secret.count}` : 'Somebody has opened a file on you'}</b><p>{secret ? secret.chapter : 'One endless night after another. Dares escalate, secrets pile up, and nobody forgets you.'}</p></span><Icon n="key" s={30} />
        </button>
        {secret && <button className="link" onClick={() => setAsk(true)}>Begin a new secret life</button>}
        {last && <button className="bigcard" onClick={() => nav.load(last)}><span><small>Continue reading</small><b>{last.title}</b><p>{last.chapter}</p></span><Icon n="play" s={26} /></button>}
        <div className="two">
          <button className="tile" onClick={() => nav.go({ at: 'library' })}><Icon n="books" s={26} /><b>Story library</b><small>{nf(list.length)} {list.length === 1 ? 'story' : 'stories'}</small></button>
          <button className="tile" onClick={surprise}><Icon n="dice" s={26} /><b>Surprise me</b><small>Something you have not read</small></button>
        </div>
        <p className="stat">{nf(ends)} of {nf(all)} endings found</p>
      </div>
      {ask && <Sheet title="A new secret life?" onClose={() => setAsk(false)}><p className="para">The old one ends at chapter {secret?.count}. Endings and pictures you have found stay with you.</p><button className="btn main" onClick={() => nav.secret(true)}>Begin again</button><button className="btn" onClick={() => setAsk(false)}>Keep the old one</button></Sheet>}
      {slots && <Sheet title="Saves" tall onClose={() => setSlots(false)}><SaveList onDone={() => setSlots(false)} /></Sheet>}
    </div>
  );
}

// ---------------------------------------------------------------- library
type Filter = { q: string; theme: Theme | ''; cat: number; show: 'all' | 'new' | 'started' | 'done' | 'fav'; sort: 'mix' | 'title' | 'long' | 'cat' };
let keep: Filter = { q: '', theme: '', cat: 0, show: 'all', sort: 'mix' }, keepY = 0;
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const mix = (id: string) => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
export function LibraryPage() {
  const d = useData(), [f, setF] = useState<Filter>(keep), [cats, setCats] = useState(false), box = useRef<HTMLDivElement>(null), [y, setY] = useState(keepY), [vh, setVh] = useState(700);
  const set = (x: Partial<Filter>) => { const n = { ...f, ...x }; keep = n; setF(n); keepY = 0; box.current?.scrollTo({ top: 0 }); };
  const hay = useMemo(() => new Map(library().stories.map(s => [s.id, fold(`${s.title} ${s.tagline} ${s.setting} ${s.mood} ${CATEGORIES[s.cat]} ${s.cast.map(c => c[1]).join(' ')}`)])), []);
  const list = useMemo(() => {
    const words = fold(f.q).split(/\s+/).filter(Boolean);
    const l = allowed(d).filter(s => {
      const p = d.prog[s.id], n = p ? Object.keys(p.ends).length : 0;
      return (!f.theme || s.themes.includes(f.theme)) && (!f.cat || s.cat === f.cat) && words.every(w => hay.get(s.id)!.includes(w))
        && (f.show === 'all' || (f.show === 'fav' ? !!p?.fav : f.show === 'new' ? !p?.runs && !d.saves[`s:${s.id}`] : f.show === 'done' ? n > 0 && n >= s.endings.length : (!!p?.runs || !!d.saves[`s:${s.id}`]) && n < s.endings.length));
    });
    return l.sort(f.sort === 'title' ? (a, b) => a.title.localeCompare(b.title) : f.sort === 'long' ? (a, b) => b.words - a.words : f.sort === 'cat' ? (a, b) => a.cat - b.cat || a.id.localeCompare(b.id) : (a, b) => mix(a.id) - mix(b.id));
  }, [d, f, hay]);
  useEffect(() => { const el = box.current!; el.scrollTop = keepY; const m = () => setVh(el.clientHeight); m(); window.addEventListener('resize', m); return () => window.removeEventListener('resize', m); }, []);
  const ROW = 132, a = Math.max(0, Math.floor(y / ROW) - 2), b = Math.min(list.length, Math.ceil((y + vh) / ROW) + 2);
  return (
    <div className="page lib">
      <header className="ptop"><h2>Library</h2><small>{nf(list.length)}</small><button className="ib" onClick={() => { const s = list[Math.floor(Math.random() * list.length)]; if (s) nav.go({ at: 'story', id: s.id }); }} aria-label="Surprise me"><Icon n="dice" /></button><button className="ib" onClick={leaveApp} aria-label="Exit"><Icon n="close" /></button></header>
      <label className="search"><Icon n="search" s={18} /><input value={f.q} placeholder="Title, place, name, mood" onChange={e => set({ q: e.target.value })} />{f.q && <button onClick={() => set({ q: '' })} aria-label="Clear"><Icon n="close" s={16} /></button>}</label>
      <div className="chips">{(['', ...THEMES] as const).filter(t => !t || d.settings.themes[t]).map(t => <button key={t} className={f.theme === t ? 'on' : ''} style={t ? { '--c': THEME_COLOR[t] } as CSSProperties : undefined} onClick={() => set({ theme: t, cat: f.cat && t && themeOfCat(f.cat) !== t ? 0 : f.cat })}>{t ? THEME_NAME[t] : 'All'}</button>)}</div>
      <div className="chips small">
        <button className={f.cat ? 'on' : ''} onClick={() => setCats(true)}>{f.cat ? CATEGORIES[f.cat] : 'Category'} <Icon n="down" s={13} /></button>
        {([['fav', 'Favourites'], ['new', 'Unread'], ['started', 'Started'], ['done', 'All endings']] as const).map(([k, n]) => <button key={k} className={f.show === k ? 'on' : ''} onClick={() => set({ show: f.show === k ? 'all' : k })}>{n}</button>)}
        <button onClick={() => set({ sort: ({ mix: 'title', title: 'long', long: 'cat', cat: 'mix' } as const)[f.sort] })}>Sort: {{ mix: 'mixed', title: 'A to Z', long: 'longest', cat: 'category' }[f.sort]}</button>
      </div>
      <div className="list" ref={box} onScroll={e => { keepY = e.currentTarget.scrollTop; setY(keepY); }}>
        <div style={{ height: list.length * ROW, position: 'relative' }}>
          {list.slice(a, b).map((s, i) => <div key={s.id} style={{ position: 'absolute', top: (a + i) * ROW, left: 0, right: 0, height: ROW }}><Row s={s} d={d} /></div>)}
        </div>
        {!list.length && <p className="none">Nothing fits. Loosen a filter.</p>}
      </div>
      {cats && <Sheet title="Category" tall onClose={() => setCats(false)}><button className="cat" onClick={() => { set({ cat: 0 }); setCats(false); }}>All categories</button>{THEMES.filter(t => d.settings.themes[t]).map(t => <div key={t}><h5 style={{ color: THEME_COLOR[t] }}>{THEME_NAME[t]}</h5>{CATEGORIES.map((c, i) => { const n = i ? allowed(d).filter(s => s.cat === i).length : 0; return i > 0 && n > 0 && themeOfCat(i) === t && <button key={i} className={`cat${f.cat === i ? ' on' : ''}`} onClick={() => { set({ cat: i, theme: '' }); setCats(false); }}>{c}<small>{n}</small></button>; })}</div>)}</Sheet>}
    </div>
  );
}
function Row({ s, d }: { s: Card; d: Data }) {
  const p = d.prog[s.id], n = p ? Object.keys(p.ends).length : 0, open = !!d.saves[`s:${s.id}`];
  return (
    <button className="story" onClick={() => nav.go({ at: 'story', id: s.id })} style={{ '--c': THEME_COLOR[s.themes[0]] } as CSSProperties}>
      <div className="thumb"><Scene bg={s.bg} actors={actorsOf(s).slice(0, 1)} seed={s.id} small /></div>
      <div className="stext"><small style={{ color: THEME_COLOR[s.themes[0]] }}>{CATEGORIES[s.cat]}</small><b>{s.title}</b><p>{s.tagline}</p><em>{open ? 'Reading now' : n ? `${n} of ${s.endings.length} endings` : `${nf(Math.round(s.words / 1000))}k words`}{p?.fav && <Icon n="heart" s={13} fill />}</em></div>
    </button>
  );
}

// ---------------------------------------------------------------- one story
export function StoryPage({ id }: { id: string }) {
  const d = useData(), s = card(id), p = d.prog[id] ?? noProgress(), save = d.saves[`s:${id}`], [ask, setAsk] = useState(false);
  if (!s) return null;
  const n = Object.keys(p.ends).length, act = actorsOf(s);
  return (
    <div className="page story-page">
      <div className="cover"><Scene bg={s.bg} actors={act} seed={s.id} /><div className="veil" /></div>
      <header className="htop"><button className="ib" onClick={() => nav.go({ at: 'library' })} aria-label="Back"><Icon n="back" /></button><button className={`ib${p.fav ? ' fav' : ''}`} onClick={() => progress(id, x => ({ ...x, fav: !x.fav }))} aria-label="Favourite" aria-pressed={p.fav}><Icon n="heart" fill={p.fav} /></button></header>
      <div className="sbody">
        <small style={{ color: THEME_COLOR[s.themes[0]] }}>{CATEGORIES[s.cat]}</small>
        <h1>{s.title}</h1>
        <p className="tagline">{s.tagline}</p>
        <div className="tags">{s.themes.map(t => <Tag key={t} t={t} />)}</div>
        <p className="facts">{s.setting}. {s.mood[0].toUpperCase() + s.mood.slice(1)}. {nf(s.words)} words, {s.routes.length} routes, {s.endings.length} endings.</p>
        <div className="actions">
          {save ? <button className="btn main" onClick={() => nav.load(save)}>Continue: {save.chapter}</button> : <button className="btn main" onClick={() => nav.play(id)}>{p.runs ? 'Play again' : 'Begin'}</button>}
          {save && <button className="btn" onClick={() => setAsk(true)}>Start from the beginning</button>}
        </div>
        <h4>People</h4>
        <div className="cast">{s.cast.map(c => <figure key={c[0]}><Avatar art={c[2]} name={c[1]} size={74} ring={THEME_COLOR[s.themes[0]]} /><figcaption><b>{c[1]}</b>{c[4]}</figcaption></figure>)}</div>
        <h4>Endings <small>{n} of {s.endings.length}</small></h4>
        <ul className="ends">{s.endings.map(e => { const f = !!p.ends[e[0]], hid = !!e[3] && !f; return <li key={e[0]} className={f ? 'on' : ''}><Icon n={f ? 'check' : hid ? 'lock' : 'dot'} s={16} /><span><b>{f ? e[1] : hid ? 'Hidden ending' : e[1]}</b><small>{f ? e[2][0].toUpperCase() + e[2].slice(1) : hid ? 'Hard to find.' : e[4]}</small></span></li>; })}</ul>
        <h4>Routes</h4>
        <ul className="ends">{s.routes.map(r => { const f = p.routes.includes(r[0]); return <li key={r[0]} className={f ? 'on' : ''}><Icon n={f ? 'check' : 'lock'} s={16} /><span><b>{f ? r[1] : 'Not walked yet'}</b>{f && <small>{r[2]}</small>}</span></li>; })}</ul>
        <p className="stat">{p.clues.length} of {s.clues} clues found. Played {p.runs} {p.runs === 1 ? 'time' : 'times'}.</p>
      </div>
      {ask && <Sheet title="Start again?" onClose={() => setAsk(false)}><p className="para">Your place in this story is lost. Endings, routes and clues you have found stay.</p><button className="btn main" onClick={() => { putSave(`s:${id}`, null); nav.play(id); }}>Start again</button><button className="btn" onClick={() => setAsk(false)}>Keep my place</button></Sheet>}
    </div>
  );
}

// ---------------------------------------------------------------- collection
export function Shelf() {
  const d = useData(), [tab, setTab] = useState<'ends' | 'fav' | 'pics'>('ends');
  const known = library().stories.map(s => ({ s, p: d.prog[s.id] })).filter(x => x.p && (x.p.runs || x.p.pics.length || x.p.fav)).sort((a, b) => b.p.last - a.p.last);
  const ends = known.flatMap(({ s, p }) => s.endings.filter(e => p.ends[e[0]]).map(e => ({ s, e }))), fav = known.filter(x => x.p.fav), seen = known.filter(x => x.p.pics.length);
  return (
    <div className="page shelf">
      <header className="ptop"><h2>Collection</h2><button className="ib" onClick={leaveApp} aria-label="Exit"><Icon n="close" /></button></header>
      <div className="chips">{([['ends', `Endings ${ends.length}`], ['fav', `Favourites ${fav.length}`], ['pics', `Pictures ${seen.length}`]] as const).map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}</div>
      <div className="scroll">
        {tab === 'ends' && (ends.length ? ends.map(({ s, e }) => <button key={s.id + e[0]} className={`endcard ${e[2]}`} onClick={() => nav.go({ at: 'story', id: s.id })}><small>{e[2]}{e[3] ? ' · hidden' : ''}</small><b>{e[1]}</b><p>{s.title}</p></button>) : <p className="none">The endings you reach are kept here.</p>)}
        {tab === 'fav' && (fav.length ? fav.map(({ s }) => <div key={s.id} style={{ height: 132 }}><Row s={s} d={d} /></div>) : <p className="none">Tap the heart on a story to keep it here.</p>)}
        {tab === 'pics' && (seen.length ? <div className="grid">{seen.map(({ s }) => <button key={s.id} onClick={() => nav.go({ at: 'story', id: s.id })}><Scene bg={s.bg} actors={actorsOf(s)} seed={s.id} small /><small>{s.title}</small></button>)}</div> : <p className="none">Scenes from the stories you open are kept here.</p>)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- saves
export function SaveList({ session, onDone }: { session?: Session; onDone: () => void }) {
  const d = useData(), [ask, setAsk] = useState('');
  const auto = Object.entries(d.saves).filter(([k]) => !k.startsWith('m')).sort((a, b) => b[1].at - a[1].at), slots = Array.from({ length: 12 }, (_, i) => `m${String(i + 1).padStart(2, '0')}`), chosen = ask ? d.saves[ask] : undefined;
  const item = (k: string, s: Save | undefined, label: string) => (
    <button key={k} className={`saverow${s ? '' : ' empty'}`} onClick={() => { if (s) setAsk(k); else if (session) { session.saveTo(k); onDone(); } }} disabled={!s && !session}>
      <small>{label}</small><span><b>{s ? s.title : session ? 'Save here' : 'Empty'}</b>{s && <em>{s.mode === 'secret' ? `Chapter ${s.count}, ` : ''}{s.chapter}</em>}</span>{s && <time>{when(s.at)}</time>}
    </button>
  );
  return (
    <div className="saves">
      {slots.map((k, i) => item(k, d.saves[k], String(i + 1)))}
      <h5>Autosaves</h5>{auto.length ? auto.map(([k, s]) => item(k, s, 'A')) : <p className="none">The game saves by itself while you play.</p>}
      {ask && chosen && (
        <Sheet title={chosen.title} onClose={() => setAsk('')}>
          <p className="para">{chosen.chapter}, {when(chosen.at)}</p>
          <button className="btn main" onClick={() => { nav.load(chosen); onDone(); }}>Load</button>
          {session && ask.startsWith('m') && <button className="btn" onClick={() => { session.saveTo(ask); onDone(); }}>Overwrite with this moment</button>}
          <button className="btn warm" onClick={() => { putSave(ask, null); setAsk(''); }}>Delete</button>
        </Sheet>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- settings
export function SettingsBody({ inGame = false }: { inGame?: boolean }) {
  const d = useData(), s = d.settings, [pin, setPin] = useState<'' | 'new' | 'again' | 'off'>(''), first = useRef(''), [bad, setBad] = useState(0), [sheet, setSheet] = useState<'' | 'reset' | 'backup' | 'look'>(''), [text, setText] = useState(''), [msg, setMsg] = useState(''), [name, setName] = useState(d.name);
  const on = <K extends keyof Settings>(k: K) => (v: Settings[K]) => setSetting(k, v);
  const pinDone = async (p: string) => {
    if (pin === 'new') { first.current = p; setBad(0); setPin('again'); }
    else if (pin === 'again') { if (p !== first.current) { setBad(bad + 1); setPin('new'); return; } const salt = Math.random().toString(36).slice(2); setSetting('salt', salt); setSetting('pin', await hashPin(p, salt)); setPin(''); }
    else if (pin === 'off') { if ((await hashPin(p, s.salt)) === s.pin) { setSetting('pin', ''); setPin(''); } else setBad(bad + 1); }
  };
  return (
    <div className="settings">
      <h5>Sound and touch</h5>
      <Switch label="Sounds" hint="Messages, doors, footsteps" on={s.sound} set={on('sound')} />
      <Switch label="Atmosphere" hint="A quiet tone under each scene" on={s.music} set={v => { on('music')(v); if (!v) sound.mood(''); }} />
      <Switch label="Heartbeat" hint="When it gets close" on={s.heart} set={v => { on('heart')(v); if (!v) sound.heart(false); }} />
      <Switch label="Vibration" on={s.haptics} set={on('haptics')} />
      <h5>Reading</h5>
      <div className="seg"><span>Text size</span>{['Small', 'Normal', 'Large'].map((n, i) => <button key={n} className={s.size === i ? 'on' : ''} onClick={() => setSetting('size', i)}>{n}</button>)}</div>
      <div className="seg"><span>Pace of chats</span>{['Slow', 'Normal', 'Fast'].map((n, i) => <button key={n} className={s.speed === i ? 'on' : ''} onClick={() => setSetting('speed', i)}>{n}</button>)}</div>
      <Switch label="Timed choices" hint="Off: take all the time you want" on={s.timers} set={on('timers')} />
      <h5>Themes</h5>
      {THEMES.map(t => <Switch key={t} label={THEME_NAME[t]} on={s.themes[t]} set={() => toggleTheme(d, t)} />)}
      <p className="fine">Stories that touch a switched-off theme disappear from the library and from Secret Mode. One theme always stays on.</p>
      <h5>Privacy</h5>
      <Switch label="PIN lock" hint="Asked at every start and after a minute away" on={!!s.pin} set={v => { setBad(0); setPin(v ? 'new' : 'off'); }} />
      <Switch label="Hide from screenshots" hint="Also hides the picture in the list of recent apps" on={s.secure} set={v => { on('secure')(v); secure(v); }} />
      {!inGame && (
        <>
          <h5>You</h5>
          <label className="row field-row"><b>Name</b><input value={name} maxLength={18} onChange={e => setName(e.target.value.replace(/[{}*<>|]/g, ''))} onBlur={() => { if (name.trim()) update('name', () => name.trim()); else setName(d.name); }} /></label>
          <button className="row" onClick={() => setSheet('look')}><span><b>Your look</b></span><Avatar art={s.look} name="" size={40} /></button>
          <button className="row" onClick={() => { setText(''); setMsg(''); setSheet('backup'); }}><span><b>Backup</b><small>Copy your endings and favourites as text, or bring them back</small></span><Icon n="copy" /></button>
          <button className="row danger" onClick={() => setSheet('reset')}><span><b>Erase everything</b></span><Icon n="trash" /></button>
          <p className="fine">{nf(library().stories.length)} stories, {nf(library().words)} words. Everything is inside this app: no internet, no account, no tracking. All characters are invented adults.</p>
        </>
      )}
      {pin && <div className="cover-all"><Keypad key={pin + bad} title={{ new: 'Choose a PIN', again: 'Once more', off: 'Enter your PIN' }[pin]} note={bad ? 'Those were different. Try again.' : 'Four digits. There is no way to recover it.'} bad={bad} onDone={p => { void pinDone(p); }} /><button className="btn quiet" onClick={() => setPin('')}>Cancel</button></div>}
      {sheet === 'look' && <Sheet title="Your look" onClose={() => setSheet('')}><div className="looks">{LOOKS.map(h => <button key={h} className={s.look === h ? 'on' : ''} onClick={() => setSetting('look', h)} aria-label={`Look ${h[1]}`}><Avatar art={h} name="" size={70} /></button>)}</div></Sheet>}
      {sheet === 'reset' && <Sheet title="Erase everything?" onClose={() => setSheet('')}><p className="para">Name, saves, endings, favourites and PIN are deleted from this phone. This cannot be undone.</p><button className="btn warm" onClick={() => { void wipe(); }}>Erase</button><button className="btn" onClick={() => setSheet('')}>Keep it</button></Sheet>}
      {sheet === 'backup' && (
        <Sheet title="Backup" onClose={() => setSheet('')}>
          <button className="btn" onClick={() => { const t = exportData(); setText(t); void navigator.clipboard?.writeText(t).then(() => setMsg('Copied. Keep the text somewhere safe.'), () => setMsg('Select the text and copy it.')); }}>Copy my progress</button>
          <textarea value={text} onChange={e => setText(e.target.value)} placeholder="Paste a backup here" spellCheck={false} />
          {msg && <p className="para">{msg}</p>}
          <button className="btn main" disabled={!text.trim()} onClick={() => setMsg(importData(text) ? 'Done. Everything is back.' : 'That text is not a backup.')}>Bring it back</button>
        </Sheet>
      )}
    </div>
  );
}
export function SettingsPage() {
  return <div className="page"><header className="ptop"><h2>Settings</h2><button className="ib" onClick={leaveApp} aria-label="Exit"><Icon n="close" /></button></header><div className="scroll"><SettingsBody /></div></div>;
}
