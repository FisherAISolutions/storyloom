import { useEffect, useState } from 'react';
import { BadgeCheck, Star, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/lib/AuthContext';
import * as reviews from '@/services/reviews';

const colors = 'Amber Blue Coral Golden Green Indigo Lilac Mint Silver Sunny Violet Wild'.split(' ');
const animals = 'Badger Bear Finch Fox Hare Heron Lynx Owl Otter Panda Robin Wren'.split(' ');
const reasons = { spam:'Spam or advertising', harassment:'Harassment', fraud:'Fraud or impersonation', inappropriate:'Inappropriate content', privacy:'Personal or child information' };
const statuses = {pending:'Awaiting review', published:'Published', hidden:'Hidden', rejected:'Not published'};
const input = 'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900';
const button = 'inline-flex min-h-11 items-center justify-center rounded-full bg-violet-700 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50';
const outline = 'inline-flex min-h-11 items-center justify-center rounded-full border border-current px-5 py-2 text-sm font-semibold disabled:opacity-50';
const date = value => new Date(value).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const toLogin = '/login?returnTo=' + encodeURIComponent('/?review=1');

function Stars({ rating }) {
  return <span className="inline-flex items-center gap-1 text-amber-300" role="img" aria-label={rating + ' out of 5 stars'}>
    {[1,2,3,4,5].map(n => <Star key={n} size={17} fill={n<=rating?'currentColor':'none'} aria-hidden="true" />)}
  </span>;
}

function ReviewCard({ row, children }) {
  return <article className="flex min-w-0 flex-col rounded-2xl bg-white/10 p-5 text-left text-white [overflow-wrap:anywhere]">
    <div className="flex flex-wrap items-center justify-between gap-2"><Stars rating={row.rating} />
      <span className="text-xs text-slate-200">{date(row.published_at || row.updated_at)}</span></div>
    <h3 className="mt-4 text-lg font-semibold">{row.title}</h3><p className="mb-5 mt-2 whitespace-pre-line leading-7">{row.body}</p>
    <div className="mt-auto flex flex-wrap items-center gap-2 text-sm"><strong>{row.alias}</strong>
      {row.verified && <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2 py-1 text-xs font-semibold text-teal-900"><BadgeCheck size={15}/>Verified Customer</span>}
    </div>{children}
  </article>;
}

function ReviewForm({ close, changed }) {
  const [draft,setDraft] = useState(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    let active=true;
    reviews.mine().then(row => { if(active) setDraft(row || {alias:'',rating:0,title:'',body:'',revision:0}); })
      .catch(err => { if(active) setError(err.message); });
    return () => { active=false; };
  },[]);
  const update = values => setDraft(current => ({...current,...values}));
  async function submit(event, deleting=false) {
    event.preventDefault();
    if (busy || (deleting && !window.confirm('Remove your review, linked reports and moderation history from Immagined? Other copies and backups may remain.'))) return;
    setBusy(true); setError('');
    try {
      if (deleting) await reviews.remove(draft.id);
      else await reviews.save(draft);
      changed(deleting ? 'Your review was deleted.' : 'Thank you. Your review is private until a moderator approves it.');
      close();
    } catch (err) { setError(err.message); setBusy(false); }
  }
  return <>
    <DialogTitle>{draft?.id ? 'Manage your review' : 'Review Immagined'}</DialogTitle>
    <DialogDescription>All honest ratings are welcome. No purchase is required. A moderator checks every submission for privacy and safety before it appears.</DialogDescription>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!draft && !error && <p role="status">Loading your review…</p>}
    {draft && <form className="space-y-4 text-sm text-slate-800" onSubmit={submit}>
      {draft.id && <p className="rounded-xl bg-violet-50 p-3">{statuses[draft.status]} · Saving an edit removes the old version from public view until approved again. For privacy requests or appeals, email <a href="mailto:support@immagined.com" className="underline">support@immagined.com</a>.</p>}
      <fieldset><legend className="font-semibold">How would you rate Immagined?</legend>
        <div className="flex items-center gap-1">{[1,2,3,4,5].map(n =>
          <label key={n} className="cursor-pointer">
            <input className="peer sr-only" type="radio" name="stars" value={n} aria-label={n+' out of 5'} required checked={draft.rating===n} onChange={()=>update({rating:n})}/>
            <span className="grid size-10 place-items-center rounded-lg peer-focus-visible:ring-2 peer-focus-visible:ring-violet-700">
              <Star size={29} aria-hidden="true" className={draft.rating>=n?'fill-amber-400 text-amber-600':'text-slate-500'}/>
            </span>
          </label>)}<span aria-live="polite">{draft.rating ? draft.rating+' / 5' : ''}</span></div>
      </fieldset>
      <label className="block font-semibold">Public display name
        <select className={input} required value={draft.alias} onChange={e=>update({alias:e.target.value})}>
          <option value="">Choose a pen name</option>
          {colors.flatMap(color=>animals.map(animal=><option key={color+animal}>{color} {animal}</option>))}
        </select>
      </label>
      <p className="rounded-xl bg-amber-50 p-3 text-amber-950">Write about the platform, not a child. Never include names, ages, schools, locations, contact details, or links. No photos. Your pen name, stars, title, review, publication date and eligible purchase badge will be public.</p>
      <label className="block font-semibold">Review title<input className={input} required minLength={3} maxLength={80} value={draft.title} onChange={e=>update({title:e.target.value})}/></label>
      <label className="block font-semibold">Your review<textarea className={input} required rows={4} minLength={20} maxLength={1000} value={draft.body} onChange={e=>update({body:e.target.value})}/>
        <span className="text-xs font-normal text-slate-600">20–1,000 characters · {draft.body.length} used</span>
      </label>
      {Object.entries({adult:'I am an adult (18 or older).',genuine:'This is my genuine experience using Immagined.',consent:'I consent to public display and have included no identifying details about children or other people.'}).map(([key,label])=>
        <label key={key} className="flex items-start gap-2"><input className="mt-1 size-4 shrink-0" type="checkbox" required checked={!!draft[key]} onChange={e=>update({[key]:e.target.checked})}/>{label}</label>)}
      <div className="flex flex-wrap items-center gap-3">
        <button className={button} disabled={busy}>{busy?'Saving…':draft.id?'Resubmit for review':'Submit for review'}</button>
        <button type="button" onClick={close}>Cancel</button>
        {draft.id && <button className="text-red-700 underline" type="button" disabled={busy} onClick={e=>submit(e,true)}>Delete review</button>}
      </div>
    </form>}
  </>;
}

function ReviewDialog({ open, close, changed, report }) {
  const { user, isAuthenticated } = useAuth();
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  async function send(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try { await reviews.report(report,new FormData(event.currentTarget).get('reason')); changed('Report sent to moderators.'); close(); }
    catch (err) { setError(err.message); setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={value=>{if(!value)close();}}>
    <DialogContent className="max-h-[90dvh] max-w-[min(94vw,32rem)] overflow-y-auto rounded-2xl bg-white p-6">
      {!isAuthenticated ? <>
        <DialogTitle>Sign in to share feedback</DialogTitle><DialogDescription>Reviews and reports are for adult account holders. You don’t need a purchase to leave a review.</DialogDescription>
        <Link to={report?'/login?returnTo=/':toLogin} className={button}>Sign in</Link>
      </> : report ? <>
        <DialogTitle>Report this review</DialogTitle><DialogDescription>Flag a safety or authenticity concern, not disagreement with a rating. For privacy requests or appeals, email <a href="mailto:support@immagined.com" className="underline">support@immagined.com</a>.</DialogDescription>
        <form className="space-y-4" onSubmit={send}><label>Reason<select className={input} name="reason" required><option value="">Select reason</option><Reasons /></select></label>
          {error && <p role="alert">{error}</p>}<button disabled={busy} className={button}>Send report</button></form>
      </> : <ReviewForm key={user?.id} close={close} changed={changed}/>}
    </DialogContent>
  </Dialog>;
}

function Reasons() {
  return Object.entries(reasons).map(([value,label])=><option key={value} value={value}>{label}</option>);
}

export function ReviewInvitation({ completed = false }) {
  const { user }=useAuth();
  const [open,setOpen]=useState(false);
  const [note,setNote]=useState('');
  const [dismissed,setDismissed]=useState(completed);
  const key='immagined:review-dismissed:'+user?.id;
  useEffect(()=>{
    if(!completed || !user?.id) return;
    try { if (localStorage.getItem(key)) {setDismissed(true);return;} } catch { /* Optional storage */ }
    let active=true;
    setDismissed(true);
    reviews.mine().then(row=>{if(active && !row)setDismissed(false);else if(active)setDismissed(true);}).catch(()=>setDismissed(true));
    return ()=>{active=false;};
  },[completed,key,user?.id]);
  function dismiss() {
    setDismissed(true);
    try { localStorage.setItem(key,'1'); } catch { /* Still dismissed this session. */ }
  }
  if(completed && dismissed && !open)return null;
  return <aside className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-indigo-950">
    <div><strong>{completed?'Your storybook is ready.':'Your Immagined review'}</strong><p role="status">{note || (completed?'How was creating it? Sharing feedback is optional.':'Share your experience, edit your review or remove it anytime.')}</p></div>
    <div className="flex items-center gap-4"><button className="font-semibold underline" onClick={()=>setOpen(true)}>{completed?'Leave a Review':'Leave a Review / Manage'}</button>
      {completed && <button aria-label="Dismiss review invitation" onClick={dismiss}><X size={18}/></button>}</div>
    {open && <ReviewDialog open close={()=>{setOpen(false);if(completed)dismiss();}} changed={setNote}/>}
  </aside>;
}

export default function PlatformReviews() {
  const {isAuthenticated,user}=useAuth();
  const [result,setResult]=useState(null);
  const [page,setPage]=useState(0);
  const [all,setAll]=useState(false);
  const [dialog,setDialog]=useState(null);
  const [notice,setNotice]=useState('');
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    if(isAuthenticated && new URLSearchParams(location.search).get('review')==='1'){
      setDialog('write');
      const url=new URL(location.href);url.searchParams.delete('review');
      history.replaceState(history.state,'',url);
    }
  },[isAuthenticated]);
  useEffect(()=>{
    let active=true;
    reviews.published(page).then(data=>{if (!active) return; if (data.total && page*6>=data.total) setPage(0); else setResult(data);}).catch(()=>{if(active)setResult({error:true});});
    return ()=>{active=false;};
  },[page,refresh]);
  const visible=all ? result?.items : result?.items?.slice(0,3);
  return <section aria-labelledby="reviews-heading" className="rounded-3xl bg-[#12304b] px-6 py-10 text-white md:px-10">
    <div className="mx-auto max-w-2xl text-center">
      <span className="text-xs font-bold uppercase tracking-[.18em] text-amber-200">Customer reviews</span>
      <h2 id="reviews-heading" className="mt-3 font-display text-3xl font-semibold">What families are saying</h2>
      {result?.total>0 && <p className="mt-2 text-slate-200"><strong className="text-amber-200">{result.average} out of 5</strong> · {result.total} published review{result.total!==1?'s':''}</p>}
      {result?.total===0 && <p className="mt-3 text-slate-200">Be the first to share your Immagined experience.</p>}
      {result?.error && <p role="alert" className="mt-3">Reviews couldn’t load. <button className="underline" onClick={()=>setRefresh(n=>n+1)}>Try again</button></p>}
      {result?.total>0 && <p className="mt-2 text-sm text-slate-300">Newest published first, at every rating. Verified Customer means we confirmed a live purchase. Everyone can share an honest experience.</p>}
    </div>
    {visible?.length>0 && <div className="mt-7 grid gap-4 md:grid-cols-3">{visible.map(row=><ReviewCard row={row} key={row.id}>
      {isAuthenticated && <button className="mt-3 self-start text-xs text-slate-200 underline" onClick={()=>setDialog(row)}>Report review</button>}
    </ReviewCard>)}</div>}
    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
      <button className="inline-flex min-h-11 items-center rounded-full bg-amber-200 px-5 py-2 text-sm font-bold text-[#12304b] hover:bg-amber-100" onClick={()=>setDialog('write')}>Leave a Review</button>
      {result?.total>3 && <button className={outline} onClick={()=>{setPage(0);setAll(!all);}}>{all?'Show fewer':'View All Reviews'}</button>}
      {all && <Pager page={page} count={result?.total} size={6} change={setPage}/>}
    </div>
    <p className="mt-2 text-center text-sm" role="status">{notice}</p>
    {dialog && <ReviewDialog key={user?.id || 'anonymous'} open report={dialog==='write'?null:dialog} close={()=>setDialog(null)} changed={message=>{setNotice(message);setPage(0);setRefresh(n=>n+1);}}/>}
  </section>;
}

function Pager({ page, count, size, change }) {
  return <div className="flex items-center gap-3">
    {page>0 && <button className="underline" onClick={()=>change(page-1)}>Previous</button>}
    {count>size && <span>Page {page+1} of {Math.ceil(count/size)}</span>}
    {(page+1)*size<count && <button className="underline" onClick={()=>change(page+1)}>Next</button>}
  </div>;
}
function ModerationCard({ row, refresh }) {
  const [reason,setReason]=useState('');
  const [checked,setChecked]=useState(false);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function decide(action, why) {
    if(busy || row.own || !why)return;
    setBusy(true);setError('');
    try {await reviews.moderate(row,action,why);refresh();}
    catch(err){setError(err.message);setBusy(false);}
  }
  return <ReviewCard row={row}>
    <p className="mt-3 text-sm">{statuses[row.status]} · Revision {row.revision}</p>
    {row.reports.length>0 && <p className="mt-2 rounded-lg bg-amber-100 p-2 text-sm text-amber-950">Reported: {row.reports.map(code=>reasons[code]).join(', ')}</p>}
    <details className="my-3 text-sm"><summary className="cursor-pointer underline">Moderation history</summary>
      {row.history?.map((item,i)=><p key={i}>{date(item.at)} · v{item.revision} · {item.action} · {reasons[item.reason] || item.reason}</p>)}
    </details>
    {row.own ? <p>Another moderator must review this submission.</p> : <>
      {(row.status!=='published' || row.reports.length>0) && <>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={checked} onChange={e=>setChecked(e.target.checked)}/>I checked the text for children’s names, personal details, abuse and spam. It meets the review rules.</label>
        <button className={outline+' mt-2'} disabled={busy || !checked} onClick={()=>decide(row.status==='pending'?'publish':row.status==='published'?'dismiss':'restore','checked')}>
          {row.status==='pending'?'Publish':row.status==='published'?'Dismiss reports':'Restore'}
        </button>
      </>}
      {['pending','published'].includes(row.status) && <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 text-sm">Policy violation<select className={input} value={reason} onChange={e=>setReason(e.target.value)}><option value="">Choose reason</option><Reasons/></select></label>
        <button className={outline} disabled={!reason || busy} onClick={()=>decide(row.status==='pending'?'reject':'hide',reason)}>{row.status==='pending'?'Reject':'Hide'}</button>
      </div>}
    </>}
    {error && <p role="alert">{error}</p>}
  </ReviewCard>;
}

export function AdminReviews() {
  const [filter,setFilter]=useState({status:'pending',search:'',page:0});
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    setError('');setResult(null);
    reviews.queue(filter.status,filter.search,filter.page).then(data=>{if(active)setResult(data);}).catch(err=>{if(active)setError(err.message);});
    return ()=>{active=false;};
  },[filter]);
  return <section aria-labelledby="admin-reviews" className="min-w-0 rounded-3xl border bg-white p-5">
    <h2 id="admin-reviews" className="font-display text-2xl font-semibold">Customer Reviews</h2>
    <p className="mt-1 text-sm text-stone-600">Owner moderation only. Apply the same rules to every rating. Never reject criticism. Check for identifying details, especially about children. If in doubt, keep it private. Only authors can edit the text or stars.</p>
    {result && <>
      <div className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {Object.entries({Total:result.total,'Average / 5':result.average ?? '—',Pending:result.pending,Published:result.published,Reported:result.reported}).map(([label,value])=>
          <div className="rounded-xl bg-violet-50 p-3" key={label}><div className="text-xs text-slate-600">{label}</div><strong className="text-2xl">{value}</strong></div>)}
      </div>
      <p className="text-sm">All submissions · {result.distribution.map((count,n)=> (n+1)+'★: '+count).join('  ·  ')}</p>
    </>}
    <form className="my-4 flex flex-wrap items-end gap-3" onSubmit={event=>{event.preventDefault();setFilter({...filter,search:new FormData(event.currentTarget).get('search'),page:0});}}>
      <label className="min-w-0 flex-1 text-sm">Search public name, title or review<input type="search" name="search" className={input} maxLength={80}/></label>
      <label className="text-sm">Status<select value={filter.status} className={input} onChange={e=>setFilter({...filter,status:e.target.value,page:0})}>
        {['pending','published','reported','hidden','rejected','all'].map(key=><option key={key} value={key}>{key}</option>)}</select></label>
      <button className={button}>Search</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {result?.items.length===0 && <p>No matching reviews.</p>}
    <div className="grid gap-3 md:grid-cols-2">{result?.items.map(row=><div key={row.id+':'+row.revision} className="min-w-0 rounded-2xl bg-[#12304b]"><ModerationCard row={row} refresh={()=>setFilter({...filter,page:0})}/></div>)}</div>
    <Pager page={filter.page} count={result?.matches} size={15} change={page=>setFilter({...filter,page})}/>
  </section>;
}
