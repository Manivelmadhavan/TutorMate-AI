import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { ArrowDown, ArrowLeft, Check, CheckCheck, Download, FileText, ImagePlus, MoreHorizontal, Paperclip, Pin, Search, Send, Smile, X } from 'lucide-react';
import api, { tokenStore, errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Avatar, Button, Card, ConfirmDialog, EmptyState, InlineError, Modal, Skeleton, useToast } from '../components/ui';

const EMOJIS = { People: ['😀','😂','🥰','😎','😭','🙏','👏','👍'], Study: ['📚','✏️','📝','💡','🎉','✅','⭐','🏆'], Nature: ['🌈','☀️','🌻','🌙','🌍','🐱','🐶','🦋'], Food: ['🍎','🍕','🍰','☕','🍉','🍪','🍜','🍫'] };
const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
const FILE_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip';
const dateLabel = (date) => {
  const d = new Date(date); const now = new Date();
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  if (day(d) === day(now)) return 'Today';
  if (day(d) === day(now) - 86400000) return 'Yesterday';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
};
const clock = (value) => new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const sizeLabel = (n = 0) => n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

function ProtectedMedia({ message, onOpen }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let url;
    api.get(`/chat/files/${message.id}`, { responseType: 'blob' }).then(({ data }) => { url = URL.createObjectURL(data); setSrc(url); }).catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [message.id]);
  return src ? <button onClick={() => onOpen(src)} aria-label={`View ${message.fileName || 'photo'}`} className="overflow-hidden rounded-xl"><img src={src} alt={message.fileName || 'Chat photo'} className="max-h-72 max-w-full object-cover" /></button> : <div className="h-40 w-52 animate-pulse rounded-xl bg-surface2" />;
}

function MessageBubble({ message, mine, onAction, onReaction, onReply, onJump, onImage }) {
  const hold = useRef(null); const [touchMenu, setTouchMenu] = useState(false);
  const startHold = () => { hold.current = setTimeout(() => setTouchMenu(true), 500); };
  const stopHold = () => clearTimeout(hold.current);
  return (
    <div id={`message-${message.id}`} className={`group flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`} onTouchStart={startHold} onTouchEnd={stopHold} onTouchMove={stopHold}>
      {!mine && <Avatar name={message.sender.name} imageUrl={message.sender.imageUrl} size={30} />}
      <div className={`relative max-w-[82%] rounded-2xl px-3 py-2 shadow-sm sm:max-w-[70%] ${mine ? 'rounded-br-md bg-brand text-onbrand' : 'rounded-bl-md bg-surface2 text-ink'}`}>
        {!mine && <p className="mb-1 text-xs font-bold text-brand">{message.sender.name}</p>}
        {message.replyTo && <button onClick={() => onJump(message.replyTo.id)} className="mb-2 block w-full rounded-lg border-l-2 border-brand bg-black/5 px-2 py-1 text-left text-xs"><b>Reply</b><span className="ml-1 line-clamp-2">{message.replyTo.body || message.replyTo.fileName || 'Photo'}</span></button>}
        {message.deletedAt ? <p className="italic opacity-70">{message.deletedBy === 'TEACHER' ? 'Removed by teacher' : 'This message was deleted'}</p> : <>
          {message.type === 'IMAGE' && <ProtectedMedia message={message} onOpen={onImage} />}
          {message.type === 'FILE' && <div className="flex min-w-56 items-center gap-2"><FileText size={22} /><span className="min-w-0 flex-1"><b className="block truncate">{message.fileName}</b><small>{sizeLabel(message.fileSize)} · {message.fileMime?.split('/').pop()}</small></span><button aria-label="Download file" onClick={() => onAction('download', message)} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-black/10"><Download size={18} /></button></div>}
          {message.body && <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>}
        </>}
        <div className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${mine ? 'opacity-75' : 'text-muted'}`}>
          {message.editedAt && <span>edited</span>}<span>{clock(message.createdAt)}</span>{mine && <CheckCheck size={13} aria-label="sent" />}
          <button onClick={() => setTouchMenu(true)} onMouseEnter={() => {}} aria-label="Message actions" className="ml-1 flex h-7 w-7 items-center justify-center rounded-full opacity-60 hover:bg-black/10 sm:opacity-0 sm:group-hover:opacity-100"><MoreHorizontal size={16} /></button>
        </div>
        {!!message.reactions?.length && <div className="absolute -bottom-4 left-2 flex gap-1">{message.reactions.map((r) => <button key={r.emoji} onClick={() => onReaction(message, r.emoji)} className="rounded-full border border-line bg-surface px-1.5 text-xs shadow">{r.emoji} {r.count}</button>)}</div>}
        {message.seenBy?.length > 0 && <p className="mt-1 text-right text-[10px] opacity-70">Seen by {message.seenBy.length}{message.seenBy.length <= 3 ? ` · ${message.seenBy.join(', ')}` : ''}</p>}
      </div>
      {!mine && <div className={`fixed inset-0 z-[70] ${touchMenu ? '' : 'pointer-events-none hidden'}`} onClick={() => setTouchMenu(false)}>
        <div className="absolute inset-x-4 bottom-20 rounded-2xl border border-line bg-surface p-2 shadow-2xl sm:hidden" onClick={(e) => e.stopPropagation()}>
          {['Reply','React','Copy','Edit','Pin','Delete'].map((action) => <button key={action} onClick={() => { setTouchMenu(false); action === 'Reply' ? onReply(message) : action === 'React' ? onAction('react', message) : onAction(action.toLowerCase(), message); }} className="block min-h-11 w-full rounded-lg px-3 text-left font-semibold hover:bg-surface2">{action}</button>)}
        </div>
      </div>}
      {(mine && touchMenu) && <div className="fixed inset-0 z-[70] sm:hidden" onClick={() => setTouchMenu(false)}><div className="absolute inset-x-4 bottom-20 rounded-2xl border border-line bg-surface p-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>{['Reply','React','Copy','Edit','Pin','Delete'].map((action) => <button key={action} onClick={() => { setTouchMenu(false); action === 'Reply' ? onReply(message) : action === 'React' ? onAction('react', message) : onAction(action.toLowerCase(), message); }} className="block min-h-11 w-full rounded-lg px-3 text-left font-semibold hover:bg-surface2">{action}</button>)}</div></div>}
    </div>
  );
}

export default function Chat({ teacher = false }) {
  const { user } = useAuth(); const toast = useToast();
  const [groups, setGroups] = useState([]); const [active, setActive] = useState(null); const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [draft, setDraft] = useState(''); const [reply, setReply] = useState(null);
  const [attachment, setAttachment] = useState(null); const [emoji, setEmoji] = useState(false); const [actionTarget, setActionTarget] = useState(null); const [confirm, setConfirm] = useState('');
  const [viewer, setViewer] = useState(''); const [search, setSearch] = useState(''); const [results, setResults] = useState(null); const [typing, setTyping] = useState(''); const [pending, setPending] = useState(false); const [showGroups, setShowGroups] = useState(true);
  const [nextCursor, setNextCursor] = useState(null); const [sending, setSending] = useState(false); const scrollRef = useRef(null); const fileRef = useRef(null); const socketRef = useRef(null); const atBottom = useRef(true); const typingTimer = useRef(null);
  const mineId = user.id;
  const loadGroups = useCallback(async () => { const { data } = await api.get('/chat/groups'); setGroups(data.data); setActive((current) => current || (teacher ? null : data.data[0] || null)); }, [teacher]);
  const loadMessages = useCallback(async (groupId, older = false) => {
    try {
      setError(''); const { data } = await api.get(`/chat/groups/${groupId}/messages`, { params: older && nextCursor ? { cursor: nextCursor } : {} });
      setMessages((old) => older ? [...data.data, ...old] : data.data); setNextCursor(data.nextCursor); setPending(false);
      if (!older) { await api.post(`/chat/groups/${groupId}/read`); if (atBottom.current && scrollRef.current) requestAnimationFrame(() => { scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }); }
    } catch (err) { setError(errorMessage(err)); }
  }, [nextCursor]);
  useEffect(() => { loadGroups().catch((err) => setError(errorMessage(err))).finally(() => setLoading(false)); const timer = setInterval(() => loadGroups().catch(() => {}), 5000); return () => clearInterval(timer); }, [loadGroups]);
  useEffect(() => {
    if (!active) return;
    setMessages([]); setLoading(true); loadMessages(active.id).finally(() => setLoading(false));
    const socket = io({ auth: { token: tokenStore.get() }, reconnection: true }); socketRef.current = socket;
    const join = () => socket.emit('chat:join', active.id); socket.on('connect', join); if (socket.connected) join();
    socket.on('message:new', ({ groupId, message }) => { if (groupId !== active.id) return; setMessages((old) => old.some((m) => m.id === message.id) ? old : [...old, message]); if (atBottom.current) requestAnimationFrame(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }); });
    socket.on('message:updated', ({ groupId, message }) => { if (groupId === active.id) setMessages((old) => old.map((m) => m.id === message.id ? message : m)); });
    socket.on('message:deleted', ({ groupId, message }) => { if (groupId === active.id) setMessages((old) => old.map((m) => m.id === message.id ? message : m)); });
    socket.on('reaction:changed', ({ groupId, messageId, reactions }) => { if (groupId === active.id) setMessages((old) => old.map((m) => m.id === messageId ? { ...m, reactions: Object.entries(reactions.reduce((a, r) => ((a[r.emoji] ||= []).push(r.userId), a), {})).map(([e, ids]) => ({ emoji: e, count: ids.length, mine: ids.includes(mineId) })) } : m)); });
    socket.on('typing', (event) => { if (event.groupId !== active.id) return; setTyping(`${event.name} is typing…`); clearTimeout(typingTimer.current); typingTimer.current = setTimeout(() => setTyping(''), 2500); });
    const poll = setInterval(() => { if (!socket.connected) loadMessages(active.id); }, 5000);
    return () => { clearInterval(poll); socket.emit('chat:leave', active.id); socket.disconnect(); };
  }, [active?.id]);
  useEffect(() => { return () => { if (attachment?.preview) URL.revokeObjectURL(attachment.preview); }; }, [attachment]);

  const send = async () => {
    if ((!draft.trim() && !attachment) || sending || !active) return;
    setSending(true); const text = draft; setDraft(''); setReply(null);
    const tempId = `temp-${Date.now()}`; const optimistic = { id: tempId, groupId: active.id, senderUserId: mineId, sender: { id: mineId, name: user.name || user.username, imageUrl: user.profileImageUrl }, type: attachment?.type || 'TEXT', body: text, fileName: attachment?.file?.name, fileSize: attachment?.file?.size, createdAt: new Date().toISOString(), status: 'sending', replyTo: reply, reactions: [] };
    setMessages((old) => [...old, optimistic]);
    try {
      let response;
      if (attachment) { const form = new FormData(); form.append('file', attachment.file); form.append('body', text); if (reply?.id) form.append('replyToId', reply.id); response = await api.post(`/chat/groups/${active.id}/messages`, form); URL.revokeObjectURL(attachment.preview); setAttachment(null); }
      else response = await api.post(`/chat/groups/${active.id}/messages`, { body: text, replyToId: reply?.id || null });
      setMessages((old) => old.map((m) => m.id === tempId ? response.data.data : m));
    } catch (err) { setMessages((old) => old.map((m) => m.id === tempId ? { ...m, status: 'failed' } : m)); setDraft(text); toast.error(errorMessage(err)); }
    finally { setSending(false); requestAnimationFrame(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }); }
  };
  const chooseAttachment = (kind) => { if (fileRef.current) { fileRef.current.accept = kind === 'image' ? IMAGE_ACCEPT : FILE_ACCEPT; fileRef.current.click(); } };
  const pickedFile = (file) => { if (!file) return; const image = file.type.startsWith('image/'); if (image && !['image/jpeg','image/png','image/webp'].includes(file.type)) return toast.error('Choose a JPG, PNG, or WebP photo'); if (file.size > (image ? 5 : 10) * 1024 * 1024) return toast.error(`File exceeds the ${image ? '5' : '10'} MB limit`); setAttachment({ file, type: image ? 'IMAGE' : 'FILE', preview: image ? URL.createObjectURL(file) : '' }); };
  const react = async (message, value) => { try { const { data } = await api.post(`/chat/messages/${message.id}/reactions`, { emoji: value }); setMessages((old) => old.map((m) => m.id === message.id ? { ...m, reactions: Object.entries(data.data.reduce((a,r) => ((a[r.emoji] ||= []).push(r.userId),a),{})).map(([e,ids])=>({emoji:e,count:ids.length,mine:ids.includes(mineId)})) } : m)); } catch (err) { toast.error(errorMessage(err)); } };
  const runAction = async (action, message) => {
    setActionTarget(null);
    try {
      if (action === 'reply') { setReply(message); return; }
      if (action === 'copy') { await navigator.clipboard.writeText(message.body || message.fileName || ''); toast.success('Copied'); return; }
      if (action === 'react') { setActionTarget({ mode: 'react', message }); return; }
      if (action === 'edit') { setReply({ ...message, editing: true }); setDraft(message.body || ''); return; }
      if (action === 'download') { const { data } = await api.get(`/chat/files/${message.id}`, { responseType: 'blob' }); const url = URL.createObjectURL(data); const a = document.createElement('a'); a.href = url; a.download = message.fileName || 'download'; a.click(); URL.revokeObjectURL(url); return; }
      if (action === 'pin') { const { data } = await api.post(`/chat/messages/${message.id}/pin`); setMessages((old) => old.map((m) => m.id === message.id ? data.data : m)); return; }
      setActionTarget({ mode: 'delete', message });
    } catch (err) { toast.error(errorMessage(err)); }
  };
  const deleteMessage = async (scope) => { const m = actionTarget?.message; if (!m) return; try { const { data } = await api.delete(`/chat/messages/${m.id}`, { params: { scope } }); if (scope === 'everyone') setMessages((old) => old.map((x) => x.id === m.id ? data.data : x)); else setMessages((old) => old.filter((x) => x.id !== m.id)); } catch (err) { toast.error(errorMessage(err)); } setActionTarget(null); setConfirm(''); };
  const editMessage = async () => { if (!reply?.editing) return; try { const { data } = await api.put(`/chat/messages/${reply.id}`, { body: draft }); setMessages((old) => old.map((m) => m.id === reply.id ? data.data : m)); setReply(null); setDraft(''); } catch (err) { toast.error(errorMessage(err)); } };
  const chooseGroup = (group) => { setActive(group); setShowGroups(false); setResults(null); };
  const grouped = useMemo(() => messages.reduce((arr, msg) => { const key = dateLabel(msg.createdAt); const last = arr[arr.length - 1]; if (!last || last.date !== key) arr.push({ date: key, messages: [msg] }); else last.messages.push(msg); return arr; }, []), [messages]);
  const sendDisabled = active?.onlyTeacherCanSend && !teacher || active?.muted;
  const disabledText = active?.onlyTeacherCanSend && !teacher ? 'Only the teacher can send messages in this group.' : active?.muted ? 'You are muted in this group.' : '';
  const closeImage = (src) => setViewer(src);
  const clearChat = async () => { if (!active) return; try { await api.post(`/chat/groups/${active.id}/clear`); setMessages([]); toast.success('Chat cleared for you'); } catch (err) { toast.error(errorMessage(err)); } setConfirm(''); };
  const searchMessages = async () => { if (!search.trim() || !active) return; try { const { data } = await api.get(`/chat/groups/${active.id}/search`, { params: { q: search } }); setResults(data.data); } catch (err) { toast.error(errorMessage(err)); } };
  const onScroll = () => { const el = scrollRef.current; if (!el) return; atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100; setPending(!atBottom.current); if (el.scrollTop < 60 && nextCursor) loadMessages(active.id, true); };

  if (loading && !groups.length) return <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-[60vh]" /></div>;
  return <section className="-mx-4 -mt-5 flex h-[calc(100dvh-9.5rem)] min-h-[420px] overflow-hidden border-y border-line bg-surface sm:-mx-6 lg:-mx-8 lg:-mt-8 lg:h-[calc(100dvh-4rem)] lg:rounded-2xl lg:border">
    {teacher && showGroups && <aside className={`${active ? 'hidden lg:flex' : 'flex'} w-full shrink-0 flex-col border-r border-line bg-surface lg:w-80`}>
      <header className="border-b border-line p-4"><h1 className="text-xl font-extrabold">Class Chat</h1><label className="mt-3 flex h-11 items-center gap-2 rounded-xl bg-surface2 px-3"><Search size={17}/><input value={search} onChange={(e)=>setSearch(e.target.value)} onKeyDown={(e)=>e.key==='Enter'&&searchMessages()} placeholder="Search messages" className="min-w-0 flex-1 bg-transparent text-sm outline-none"/><button aria-label="Search" onClick={searchMessages}><Search size={16}/></button></label></header>
      <div className="flex-1 overflow-y-auto">{groups.map((g)=><button key={g.id} onClick={()=>chooseGroup(g)} className={`flex min-h-[76px] w-full items-center gap-3 border-b border-line px-4 text-left hover:bg-surface2 ${active?.id===g.id?'bg-brand-soft':''}`}><div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand"><MessageCircleIcon/></div><span className="min-w-0 flex-1"><b className="block">{g.name}</b><small className="block truncate text-muted">{g.lastMessage?.body||'No messages yet'}</small></span>{g.unreadCount>0&&<span className="rounded-full bg-brand px-2 text-xs text-onbrand">{g.unreadCount}</span>}</button>)}</div>
    </aside>}
    {active ? <div className={`${teacher && showGroups ? 'hidden lg:flex' : 'flex'} min-w-0 flex-1 flex-col`}>
      <header className="z-10 flex min-h-[64px] items-center gap-3 border-b border-line bg-surface px-3 sm:px-4">
        {teacher && <button aria-label="Back to groups" onClick={()=>setShowGroups(true)} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-surface2 lg:hidden"><ArrowLeft/></button>}
        <Avatar name={active.name} size={40}/><div className="min-w-0 flex-1"><h2 className="truncate font-bold">{active.name}</h2><p className="text-xs text-muted">Group chat</p></div>
        {teacher && <label className="flex items-center gap-2 text-xs sm:text-sm"><input type="checkbox" checked={active.onlyTeacherCanSend} onChange={async(e)=>{try{const {data}=await api.put(`/chat/groups/${active.id}/settings`,{onlyTeacherCanSend:e.target.checked});setActive((a)=>({...a,...data.data}));setGroups((gs)=>gs.map((g)=>g.id===active.id?{...g,...data.data}:g));}catch(err){toast.error(errorMessage(err));}}}/>Teacher only</label>}
        <button onClick={()=>setConfirm('clear')} aria-label="Clear chat for me" className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-surface2"><MoreHorizontal/></button>
      </header>
      {active.pinned && <button onClick={()=>onScroll()} className="flex items-center gap-2 border-b border-line bg-brand-soft px-4 py-2 text-left text-sm"><Pin size={15}/>Pinned: {active.pinned.body||active.pinned.fileName||'Photo'}</button>}
      <div ref={scrollRef} onScroll={onScroll} className="relative flex-1 space-y-5 overflow-y-auto bg-surface px-3 py-4 sm:px-5">
        {error&&<InlineError message={error} onRetry={()=>loadMessages(active.id)}/>}
        {(results||grouped).length===0?<EmptyState title={results?'No messages found':'No messages yet, say hello'} hint={results?'Try another word.':'Start a conversation with your class.'}/>:results?results.map((m)=><div key={m.id} onClick={()=>{setResults(null);setTimeout(()=>document.getElementById(`message-${m.id}`)?.scrollIntoView({behavior:'smooth',block:'center'}),50)}} className="cursor-pointer rounded-xl border border-line p-3">{m.sender.name}: {m.body||m.fileName}</div>):grouped.map((group)=><div key={group.date} className="space-y-5"><div className="sticky top-0 z-[1] mx-auto w-fit rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted shadow">{group.date}</div>{group.messages.map((m)=><MessageBubble key={m.id} message={m} mine={m.senderUserId===mineId} onAction={runAction} onReaction={react} onReply={setReply} onJump={(id)=>document.getElementById(`message-${id}`)?.scrollIntoView({behavior:'smooth',block:'center'})} onImage={closeImage}/>)}</div>)}
        {pending&&<button onClick={()=>{atBottom.current=true;setPending(false);scrollRef.current.scrollTop=scrollRef.current.scrollHeight;}} className="sticky bottom-2 ml-auto flex h-11 items-center gap-2 rounded-full bg-brand px-4 text-sm font-bold text-onbrand shadow"><ArrowDown size={17}/>Jump to latest</button>}
        {typing&&<p aria-live="polite" className="text-xs text-muted">{typing}</p>}
      </div>
      {sendDisabled&&<p className="border-t border-line bg-warn-soft px-3 py-2 text-center text-xs text-warn">{disabledText}</p>}
      {reply&&<div className="flex items-center gap-2 border-t border-line bg-surface2 px-3 py-2"><div className="min-w-0 flex-1 border-l-2 border-brand pl-2 text-xs"><b>{reply.editing?'Editing message':`Reply to ${reply.sender?.name||'message'}`}</b><p className="truncate">{reply.body}</p></div><button onClick={()=>{setReply(null);if(reply.editing)setDraft('');}} aria-label="Cancel reply" className="flex h-10 w-10 items-center justify-center"><X size={18}/></button></div>}
      {attachment&&<div className="flex items-center gap-3 border-t border-line bg-surface2 px-3 py-2">{attachment.preview?<img src={attachment.preview} alt="Photo preview" className="h-14 w-14 rounded-lg object-cover"/>:<FileText/>}<span className="min-w-0 flex-1 truncate text-sm">{attachment.file.name} · {sizeLabel(attachment.file.size)}</span><button onClick={()=>{URL.revokeObjectURL(attachment.preview);setAttachment(null);}} aria-label="Remove attachment" className="flex h-10 w-10 items-center justify-center"><X/></button></div>}
      <div className="relative z-10 flex items-end gap-1 border-t border-line bg-surface px-2 py-2 sm:gap-2 sm:px-3">
        <button disabled={sendDisabled} onClick={()=>setEmoji(!emoji)} aria-label="Choose emoji" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-surface2 disabled:opacity-40"><Smile/></button>
        <button disabled={sendDisabled} onClick={()=>chooseAttachment('image')} aria-label="Attach photo" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-surface2 disabled:opacity-40"><ImagePlus/></button>
        <button disabled={sendDisabled} onClick={()=>chooseAttachment('file')} aria-label="Attach file" className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-surface2 disabled:opacity-40 sm:flex"><Paperclip/></button>
        <input ref={fileRef} type="file" className="hidden" onChange={(e)=>pickedFile(e.target.files[0])}/>
        {emoji&&<div className="absolute bottom-16 left-2 z-20 max-h-64 w-72 overflow-y-auto rounded-2xl border border-line bg-surface p-3 shadow-xl">{Object.entries(EMOJIS).map(([cat,items])=><div key={cat}><p className="text-xs font-bold text-muted">{cat}</p><div className="grid grid-cols-8">{items.map((e)=><button key={e} onClick={()=>{setDraft((d)=>d+e);setEmoji(false);}} className="flex h-10 w-9 items-center justify-center text-xl hover:bg-surface2">{e}</button>)}</div></div>)}</div>}
        <textarea value={draft} onChange={(e)=>{setDraft(e.target.value); if(socketRef.current?.connected) socketRef.current.emit('chat:typing',{groupId:active.id,name:user.name||user.username});}} onKeyDown={(e)=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();reply?.editing?editMessage():send();}}} rows={1} maxLength={2000} disabled={sendDisabled} aria-label="Message" placeholder={disabledText||'Message'} className="max-h-32 min-h-11 flex-1 resize-y rounded-2xl bg-surface2 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand disabled:opacity-50"/>
        <button onClick={reply?.editing?editMessage:send} disabled={sendDisabled||(!draft.trim()&&!attachment)||sending} aria-label="Send message" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-onbrand disabled:opacity-40"><Send size={18}/></button>
      </div>
    </div> : <div className="hidden flex-1 items-center justify-center lg:flex"><EmptyState title="Choose a class group" hint="Select a standard to read or send a message."/></div>}
    {actionTarget?.mode==='react'&&<Modal open onClose={()=>setActionTarget(null)} title="React"><div className="grid grid-cols-8 gap-1">{Object.values(EMOJIS).flat().map((e)=><button key={e} onClick={()=>react(actionTarget.message,e)} className="flex h-11 w-10 items-center justify-center text-xl hover:bg-surface2">{e}</button>)}</div></Modal>}
    {actionTarget?.mode==='delete'&&<Modal open onClose={()=>setActionTarget(null)} title="Delete message"><div className="space-y-2"><p className="text-sm text-muted">Choose who can no longer see this message.</p><Button className="w-full" variant="secondary" onClick={()=>deleteMessage('me')}>Delete for me</Button><Button className="w-full" variant="danger" onClick={()=>deleteMessage('everyone')}>Delete for everyone</Button></div></Modal>}
    <ConfirmDialog open={confirm==='clear'} onClose={()=>setConfirm('')} onConfirm={clearChat} title="Clear chat for me?" message="This hides all current messages only for your account." confirmLabel="Clear chat" />
    <Modal open={!!viewer} onClose={()=>{if(viewer.startsWith('blob:'))URL.revokeObjectURL(viewer);setViewer('');}} title="Photo"><img src={viewer} alt="Full-size chat photo" className="mx-auto max-h-[75vh] max-w-full object-contain"/></Modal>
  </section>;
}

function MessageCircleIcon() { return <span aria-hidden className="text-xl">💬</span>; }
