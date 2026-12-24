// Her phone: chats with everything that was written, calls and the clue board.
import { useEffect, useRef, useState } from 'react';
import { Avatar, Icon, Rich } from './parts.tsx';
import type { Session } from './session.ts';
import type { Contact } from './store.ts';

const nobody: Contact = { name: 'Unknown number', art: '-', outfit: '-' };
export function PhoneView({ s, tab, setTab, onClose }: { s: Session; tab: string; setTab: (t: string) => void; onClose: () => void }) {
  const v = s.view;
  const [chat, setChat] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (chat) { s.read(chat); end.current?.scrollIntoView(); } }, [chat, s]);
  const id = s.story.id;
  const calls = Object.entries(v.chats).flatMap(([k, list]) => list.filter(m => m.k).map(m => ({ k, m }))).reverse();
  const people = s.story.cast.filter(c => v.contacts[`${id}:${c.id}`]);

  return (
    <div className="phone-wrap" onClick={onClose}>
      <div className="phone" onClick={e => e.stopPropagation()}>
        <div className="status"><span>{s.time()}</span><i /><span><Icon n="lock" s={11} /> offline</span></div>
        {chat ? (
          <>
            <header><button className="ib" onClick={() => setChat('')} aria-label="Back"><Icon n="back" /></button><Avatar name={(v.contacts[chat] ?? nobody).name} size={34} /><b>{(v.contacts[chat] ?? nobody).name}</b></header>
            <div className="thread">
              {(v.chats[chat] ?? []).map((m, i, all) => m.k
                ? <div key={i} className="event">{m.k === 'missed' ? 'Missed call' : 'Call'} · {m.s}</div>
                : <div key={i} className={`bub ${m.me ? 'me' : 'them'}`}>{!m.me && m.who !== chat && all[i - 1]?.who !== m.who && <small>{v.contacts[m.who]?.name}</small>}<Rich t={m.t} /><time>{m.s}{m.me ? ' ✓✓' : ''}</time></div>)}
              <div ref={end} />
            </div>
          </>
        ) : (
          <>
            <header><h3>{{ chats: 'Messages', calls: 'Calls', board: 'Clue board' }[tab]}</h3><button className="ib" onClick={onClose} aria-label="Close phone"><Icon n="close" /></button></header>
            <div className="pane">
              {tab === 'chats' && (v.order.length ? v.order.filter(k => v.chats[k]?.length).map(k => {
                const c = v.contacts[k] ?? nobody, m = v.chats[k][v.chats[k].length - 1], n = v.unread.includes(k);
                return (
                  <button key={k} className={`who${n ? ' new' : ''}`} onClick={() => setChat(k)}>
                    <Avatar name={c.name} size={48} /><span><b>{c.name}</b><small>{m.me ? 'You: ' : ''}{m.t.replace(/\*/g, '')}</small></span><time>{m.s}{n && <i />}</time>
                  </button>
                );
              }) : <p className="none">Nobody has written to you yet.</p>)}
              {tab === 'calls' && (calls.length ? calls.map(({ k, m }, i) => <div key={i} className={`who${m.k === 'missed' ? ' miss' : ''}`}><Avatar name={(v.contacts[k] ?? nobody).name} size={44} /><span><b>{(v.contacts[k] ?? nobody).name}</b><small>{m.k === 'missed' ? 'Missed call' : 'Answered'}</small></span><time>{m.s}</time></div>) : <p className="none">No calls tonight.</p>)}
              {tab === 'board' && (
                <div className="board">
                  {people && people.length > 0 && <div className="faces">{people.map(c => <figure key={c.id}><Avatar name={c.name} size={56} /><figcaption><b>{c.name}</b>{c.role}</figcaption></figure>)}</div>}
                  {s.story.clues.map((c, i) => v.clues.includes(`${id}:${c.id}`)
                    ? <article key={c.id} style={{ rotate: `${((i * 37) % 5) - 2}deg` }}><b>{c.title}</b><p><Rich t={c.text} /></p></article>
                    : <article key={c.id} className="blank" style={{ rotate: `${((i * 53) % 5) - 2}deg` }}><b>?</b></article>)}
                  {!s.story.clues.length && <p className="none">Nothing pinned here.</p>}
                </div>
              )}
            </div>
            <nav>{[['chats', 'chat', 'Messages'], ['calls', 'call', 'Calls'], ['board', 'board', 'Clues']].map(([k, ic, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Icon n={ic} s={21} /><small>{n}</small>{k === 'chats' && v.unread.length > 0 && <i className="badge">{v.unread.length}</i>}</button>)}</nav>
          </>
        )}
      </div>
    </div>
  );
}
