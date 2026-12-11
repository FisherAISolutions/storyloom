import { useEffect, useState } from 'react';
import { Loader2, Search, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import * as admin from '@/services/admin';

const ROLES = ['owner', 'user', 'tester', 'support', 'moderator', 'admin'];
const money = (value) => value == null ? 'Unavailable' : `$${Number(value).toFixed(2)}`;

export default function AdminControlCenter() {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [affiliates, setAffiliates] = useState([]);
  const [providers, setProviders] = useState(null);
  const [marketplaceSettings, setMarketplaceSettings] = useState(null);
  const [financialOps, setFinancialOps] = useState(null);
  const [premiumMedia, setPremiumMedia] = useState(null);
  const [grantDraft,setGrantDraft]=useState(null);
  const [success,setSuccess]=useState('');

  async function load(term = search) {
    setBusy(true); setError('');
    try {
      const controlCenter = await admin.getControlCenter(term);
      const [affiliateRows, imageProviders, marketplace, operations, premium] = await Promise.all([admin.getAffiliates(), admin.getImageProviders(), controlCenter.actor_role === 'owner' ? admin.getMarketplaceSettings() : Promise.resolve(null), controlCenter.actor_role === 'owner' ? admin.getFinancialOperations() : Promise.resolve(null), controlCenter.actor_role === 'owner' ? admin.getPremiumMediaSettings() : Promise.resolve(null)]);
      setData(controlCenter); setAffiliates(affiliateRows || []); setProviders(imageProviders); setMarketplaceSettings(marketplace); setFinancialOps(operations); setPremiumMedia(premium);
    }
    catch (caught) { setError(caught?.message || 'The Admin Control Center could not be loaded.'); }
    setBusy(false);
  }
  useEffect(() => { void load(''); }, []);

  async function changeRole(row, role) {
    const reason = window.prompt(`Reason for changing ${row.email || 'this user'} to ${role}:`);
    if (!reason) return;
    setBusy(true); setError('');
    try { await admin.setUserRole(row.id, role, reason); await load(); }
    catch (caught) { setError(caught?.message || 'The role could not be changed.'); setBusy(false); }
  }

  function addCredits(row){setGrantDraft({row,storyUnits:1,imageUnits:5,reason:'',expirationDays:30});setError('');setSuccess('');}
  async function submitCredits(event){event.preventDefault();if(!grantDraft)return;const story=Number(grantDraft.storyUnits),images=Number(grantDraft.imageUnits),days=Number(grantDraft.expirationDays);if(!Number.isInteger(story)||!Number.isInteger(images)||story<0||images<0||story+images===0||!grantDraft.reason.trim()||!Number.isInteger(days)||days<1){setError('Enter whole credit amounts, a reason, and a supported expiration.');return;}const expires=new Date(Date.now()+days*86400000);setBusy(true);setError('');try{await admin.grantCredits(grantDraft.row.id,story,images,expires.toISOString(),grantDraft.reason.trim());setSuccess(`Granted ${story} story and ${images} image credits to ${grantDraft.row.email||'the selected account'}.`);setGrantDraft(null);await load();}catch(caught){setError(caught?.message||'Credits could not be granted.');setBusy(false);}}

  async function configureTesting(row, enabled) {
    if (!enabled) {
      const reason = window.prompt('Reason for disabling staff AI testing:');
      if (!reason) return;
      setBusy(true); setError('');
      try { await admin.setTestLimit(row.id, false, row.test_limit_cents || 0, reason); await load(); }
      catch (caught) { setError(caught?.message || 'The testing limit could not be changed.'); setBusy(false); }
      return;
    }
    const dollars = Number(window.prompt('Monthly staff testing limit in dollars:', String((row.test_limit_cents || 0) / 100)));
    const reason = window.prompt('Reason for this testing limit:');
    if (!reason || !Number.isFinite(dollars) || dollars < 0) return;
    setBusy(true); setError('');
    try { await admin.setTestLimit(row.id, true, Math.round(dollars * 100), reason); await load(); }
    catch (caught) { setError(caught?.message || 'The testing limit could not be changed.'); setBusy(false); }
  }

  async function revokeCredits(grant) {
    const reason = window.prompt('Reason for revoking this complimentary credit grant:');
    if (!reason) return;
    setBusy(true); setError('');
    try { await admin.revokeCredits(grant.id, reason); await load(); }
    catch (caught) { setError(caught?.message || 'Credits could not be revoked.'); setBusy(false); }
  }

  async function reviewAffiliate(row, status) {
    const percent = Number(window.prompt('Commission percentage (0–50):', String(row.commission_bps / 100)));
    const reason = window.prompt(`Reason for marking this affiliate ${status}:`);
    if (!reason || !Number.isFinite(percent) || percent < 0 || percent > 50) return;
    setBusy(true); setError('');
    try { await admin.reviewAffiliate(row.id, status, Math.round(percent * 100), reason); await load(); }
    catch (caught) { setError(caught?.message || 'The affiliate could not be updated.'); setBusy(false); }
  }

  async function saveProvider(setting) {
    const reason = window.prompt('Reason for changing image-provider configuration:');
    if (!reason) return;
    setBusy(true); setError('');
    try { await admin.updateImageProvider(setting, reason); await load(); }
    catch (caught) { setError(caught?.message || 'The image-provider configuration could not be saved.'); setBusy(false); }
  }

  function patchProvider(key, changes) {
    setProviders((current) => ({ ...current, settings: current.settings.map((setting) => setting.provider_key === key ? { ...setting, ...changes } : setting) }));
  }

  async function saveMarketplaceSettings() {
    const percent = Number(window.prompt('Author share after payment processing fees, excluding tax (0–100%):', String((marketplaceSettings?.author_share_bps || 8000) / 100)));
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) return;
    setBusy(true); setError('');
    try { await admin.updateMarketplaceSettings(Math.round(percent * 100)); await load(); }
    catch (caught) { setError(caught?.message || 'Marketplace settings could not be saved.'); setBusy(false); }
  }

  async function saveCommercialSettings(changes) {
    const reason = window.prompt('Reason for this commercial-program setting change:');
    if (!reason) return;
    setBusy(true);setError('');setSuccess('');
    try { await admin.updateCommercialSettings(changes,reason);await load();setSuccess('Commercial settings saved. The requested change is now active.'); }
    catch(caught){setError(caught?.message||'Commercial settings could not be saved.');setBusy(false);}
  }

  async function savePremiumSettings(changes) {
    const reason = window.prompt('Reason for this premium-media setting change:');
    if (!reason) return;
    setBusy(true); setError('');
    try { await admin.updatePremiumMediaSettings(changes, reason); await load(); }
    catch (caught) { setError(caught?.message || 'Premium media settings could not be saved.'); setBusy(false); }
  }

  function exportFinancialReport() {
    const rows=[['type','beneficiary_user_id','amount_cents','status','created_at'],...(financialOps?.payouts||[]).map((row)=>[row.beneficiary_type,row.beneficiary_user_id,row.amount_cents,row.status,row.created_at])];
    const blob=new Blob([rows.map((row)=>row.map((cell)=>`"${String(cell??'').replaceAll('"','""')}"`).join(',')).join('\n')],{type:'text/csv'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`mystorybook-financial-report-${new Date().toISOString().slice(0,10)}.csv`;link.click();URL.revokeObjectURL(url);
  }

  if (!data && busy) return <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  const overview = data?.overview || {};
  return <div className="space-y-8">
    <header><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#087f7c]">Secure operations</p><h1 className="mt-1 font-display text-4xl font-semibold">Admin Control Center</h1><p className="mt-2 text-stone-500">Server-authorized user, credit, testing, and operational controls.</p></header>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}{success&&<p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{success}</p>}
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {[['Users', overview.total_users ?? '—'], ['Active subscriptions', overview.active_subscriptions ?? '—'], ['AI generations · 30d', overview.ai_generations_30d ?? '—'], ['Generation errors · 30d', overview.ai_failures_30d ?? '—'], ['Estimated AI cost · 30d', money(overview.estimated_ai_cost_30d)], ['Estimated monthly revenue', overview.estimated_monthly_revenue_cents == null ? 'Unavailable' : money(overview.estimated_monthly_revenue_cents / 100)]].map(([label, value]) => <div key={label} className="rounded-2xl border bg-white p-5"><p className="text-sm text-stone-500">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}
    </section>
    {grantDraft&&<section role="dialog" aria-modal="true" aria-labelledby="grant-credit-title" className="rounded-3xl border-2 border-[#087f7c]/25 bg-white p-5 shadow-lg"><div className="flex items-start justify-between gap-4"><div><h2 id="grant-credit-title" className="font-display text-2xl font-semibold">Grant complimentary credits</h2><p className="mt-1 text-sm text-stone-500">Review and confirm a time-limited grant for {grantDraft.row.email||grantDraft.row.id}. Purchased credits are never changed.</p></div><Button variant="ghost" onClick={()=>setGrantDraft(null)} disabled={busy}>Close</Button></div><form onSubmit={submitCredits} className="mt-5 grid gap-4 md:grid-cols-2"><label className="text-sm font-medium">Story units<Input type="number" min="0" max="1000" step="1" className="mt-1" value={grantDraft.storyUnits} onChange={(e)=>setGrantDraft({...grantDraft,storyUnits:e.target.value})}/></label><label className="text-sm font-medium">Image credits<Input type="number" min="0" max="10000" step="1" className="mt-1" value={grantDraft.imageUnits} onChange={(e)=>setGrantDraft({...grantDraft,imageUnits:e.target.value})}/></label><label className="text-sm font-medium">Expiration<select className="mt-1 w-full rounded-md border p-2" value={grantDraft.expirationDays} onChange={(e)=>setGrantDraft({...grantDraft,expirationDays:Number(e.target.value)})}><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option><option value={180}>180 days</option></select></label><label className="text-sm font-medium">Reason<Input className="mt-1" minLength="3" maxLength="500" required value={grantDraft.reason} onChange={(e)=>setGrantDraft({...grantDraft,reason:e.target.value})} placeholder="Beta testing or customer support"/></label><div className="md:col-span-2 flex justify-end gap-3"><Button type="button" variant="outline" onClick={()=>setGrantDraft(null)} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy}>{busy&&<Loader2 className="mr-2 h-4 w-4 animate-spin"/>}Confirm grant</Button></div></form></section>}
    <section className="rounded-3xl border bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-2xl font-semibold">User management</h2><p className="text-sm text-stone-500">Email, role, billing state, complimentary balances, and staff testing controls.</p></div><form onSubmit={(event) => { event.preventDefault(); void load(search); }} className="flex gap-2"><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search email" className="w-64" /><Button type="submit" variant="outline"><Search className="mr-2 h-4 w-4" />Search</Button></form></div>
      <div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-stone-500"><th className="p-2">Account</th><th className="p-2">Role</th><th className="p-2">Billing</th><th className="p-2">Complimentary</th><th className="p-2">Testing</th><th className="p-2">Actions</th></tr></thead><tbody>{(data?.users || []).map((row) => <tr key={row.id} className="border-b align-top"><td className="p-2"><div>{row.email || 'No email'}</div><div className="text-xs text-stone-400">{row.id}</div></td><td className="p-2"><select value={row.role} disabled={busy || row.role === 'owner' || (data.actor_role !== 'owner' && row.role === 'admin')} onChange={(event) => void changeRole(row, event.target.value)} className="rounded border p-1">{ROLES.map((role) => <option key={role}>{role}</option>)}</select></td><td className="p-2">{row.plan_key || 'none'}<div className="text-xs text-stone-400">{row.subscription_status || 'unsubscribed'}</div></td><td className="p-2">{row.promo_story_units} story · {row.promo_image_units} image</td><td className="p-2">{row.test_enabled ? `$${(row.test_limit_cents / 100).toFixed(2)}/mo` : 'Disabled'}</td><td className="p-2"><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => void addCredits(row)} disabled={busy}>Grant credits</Button>{['owner', 'admin', 'tester'].includes(row.role) && <><Button size="sm" variant="outline" onClick={() => void configureTesting(row, true)} disabled={busy}>Test limit</Button>{row.test_enabled && <Button size="sm" variant="outline" onClick={() => void configureTesting(row, false)} disabled={busy}>Disable testing</Button>}</>}</div></td></tr>)}</tbody></table></div>
    </section>
    <section className="rounded-3xl border bg-white p-5"><h2 className="font-display text-2xl font-semibold">Active complimentary credit grants</h2><div className="mt-4 space-y-2">{(data?.credit_grants || []).map((grant) => <div key={grant.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-stone-50 p-3 text-sm"><span>{grant.email || grant.user_id}: {grant.remaining_story_units} story · {grant.remaining_image_units} image, expires {new Date(grant.expires_at).toLocaleDateString()}</span><Button size="sm" variant="outline" onClick={() => void revokeCredits(grant)} disabled={busy}>Revoke</Button></div>)}</div></section>
    <section className="rounded-3xl border bg-white p-5"><h2 className="font-display text-2xl font-semibold">Affiliate management</h2><p className="mt-1 text-sm text-stone-500">Approve applicants, configure commissions, and review referral performance. Payouts remain manual.</p><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-stone-500"><th className="p-2">Affiliate</th><th className="p-2">Status</th><th className="p-2">Commission</th><th className="p-2">Performance</th><th className="p-2">Earnings</th><th className="p-2">Actions</th></tr></thead><tbody>{affiliates.map((row)=><tr key={row.id} className="border-b"><td className="p-2">{row.display_name}<div className="text-xs text-stone-400">{row.email}</div></td><td className="p-2 capitalize">{row.status}</td><td className="p-2">{(row.commission_bps/100).toFixed(2)}%</td><td className="p-2">{row.clicks} clicks · {row.signups} signups · {row.conversions} sales</td><td className="p-2">{money(row.earnings_cents/100)}</td><td className="p-2"><div className="flex gap-2"><Button size="sm" variant="outline" disabled={busy||data?.actor_role!=='owner'} onClick={()=>void reviewAffiliate(row,'approved')}>Approve</Button><Button size="sm" variant="outline" disabled={busy||data?.actor_role!=='owner'} onClick={()=>void reviewAffiliate(row,'suspended')}>Suspend</Button></div></td></tr>)}</tbody></table></div></section>
    <section className="rounded-3xl border bg-white p-5">
      <h2 className="font-display text-2xl font-semibold">Image Providers</h2><p className="mt-1 text-sm text-stone-500">Server-side routing, free allowances, paid fallback, and safety caps. Credentials remain in Supabase secrets.</p>
      <div className="mt-4 space-y-3">{(providers?.settings || []).map((setting) => <div key={setting.provider_key} className="grid gap-3 rounded-xl bg-stone-50 p-4 text-sm md:grid-cols-7 md:items-end">
        <div><div className="font-semibold capitalize">{setting.provider_key}</div><label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={setting.enabled} disabled={setting.provider_key === 'policy'} onChange={(event) => patchProvider(setting.provider_key, { enabled: event.target.checked })} />Enabled</label></div>
        {setting.provider_key === 'policy' ? <label>Mode<select className="mt-1 w-full rounded border p-2" value={setting.selection_mode} onChange={(event) => patchProvider(setting.provider_key, { selection_mode: event.target.value })}><option value="openai_only">OpenAI Only</option><option value="free_first">Free First</option><option value="manual">Manual Provider</option></select></label> : <label>Model<input className="mt-1 w-full rounded border p-2" value={setting.model_key || ''} onChange={(event) => patchProvider(setting.provider_key, { model_key: event.target.value })} /></label>}
        <label>Priority<input type="number" className="mt-1 w-full rounded border p-2" value={setting.priority} onChange={(event) => patchProvider(setting.provider_key, { priority: Number(event.target.value) })} /></label>
        <label>Daily requests<input type="number" className="mt-1 w-full rounded border p-2" value={setting.daily_request_limit ?? ''} onChange={(event) => patchProvider(setting.provider_key, { daily_request_limit: event.target.value === '' ? null : Number(event.target.value) })} /></label>
        <label>Daily spend ($)<input type="number" step="0.01" className="mt-1 w-full rounded border p-2" value={setting.daily_spend_limit_usd ?? ''} onChange={(event) => patchProvider(setting.provider_key, { daily_spend_limit_usd: event.target.value === '' ? null : Number(event.target.value) })} /></label>
        <label>Daily neurons<input type="number" className="mt-1 w-full rounded border p-2" value={setting.daily_neuron_limit ?? ''} onChange={(event) => patchProvider(setting.provider_key, { daily_neuron_limit: event.target.value === '' ? null : Number(event.target.value) })} /></label>
        <div><label className="flex items-center gap-2"><input type="checkbox" checked={setting.allow_paid_fallback} onChange={(event) => patchProvider(setting.provider_key, { allow_paid_fallback: event.target.checked })} />Paid fallback</label><Button className="mt-2" size="sm" variant="outline" disabled={busy || data?.actor_role !== 'owner'} onClick={() => void saveProvider(setting)}>Save</Button></div>
      </div>)}</div>
      <div className="mt-5 grid gap-3 md:grid-cols-2"><div><h3 className="font-semibold">Usage · last 7 days</h3>{(providers?.daily_usage || []).map((row) => <p key={`${row.provider_key}-${row.usage_date}`} className="mt-1 text-sm text-stone-600">{row.usage_date} · {row.provider_key}: {row.success_count}/{row.request_count} succeeded · {money(row.estimated_cost_usd)} estimated standard API cost{row.unpriced_success_count ? ` · ${row.unpriced_success_count} unpriced` : ''}</p>)}</div><div><h3 className="font-semibold">Recent provider events</h3>{(providers?.recent_events || []).slice(0, 8).map((event) => <p key={event.id} className="mt-1 text-sm text-stone-600">{event.provider_key} · {event.model_key} · {event.outcome}{event.failure_reason ? ` (${event.failure_reason})` : ''}</p>)}</div></div>
    </section>
    {data?.actor_role==='owner'&&marketplaceSettings&&<section className="rounded-3xl border bg-white p-5"><h2 className="font-display text-2xl font-semibold">Marketplace economics</h2><p className="mt-1 text-sm text-stone-500">The share is snapshotted on each new purchase after payment processing fees and excluding tax. Historical earnings never change retroactively.</p><div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-stone-50 p-4"><div><p className="font-semibold">Author revenue share</p><p className="text-sm text-stone-500">{(marketplaceSettings.author_share_bps/100).toFixed(2)}% author · {(100-marketplaceSettings.author_share_bps/100).toFixed(2)}% platform</p></div><Button variant="outline" disabled={busy} onClick={()=>void saveMarketplaceSettings()}>Change split</Button></div></section>}
    {data?.actor_role==='owner'&&financialOps&&<section className="rounded-3xl border bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-2xl font-semibold">Commercial activation controls</h2><p className="mt-1 text-sm text-stone-500">All money-moving and reward programs remain independently disabled until legal, tax, Stripe, and Owner approval are complete.</p></div><Button variant="outline" onClick={exportFinancialReport}>Export payout report</Button></div><div className="mt-4 grid gap-3 md:grid-cols-2">{[['Paid marketplace selling','paid_selling_enabled',financialOps.marketplace_settings?.paid_selling_enabled],['Author payouts','author_payouts_enabled',financialOps.marketplace_settings?.author_payouts_enabled],['Affiliate commissions','affiliate_commissions_enabled',financialOps.settings?.affiliate_commissions_enabled],['Affiliate payouts','affiliate_payouts_enabled',financialOps.settings?.affiliate_payouts_enabled],['Customer referral rewards','customer_referrals_enabled',financialOps.settings?.customer_referrals_enabled]].map(([label,key,enabled])=><div key={key} className="flex items-center justify-between rounded-xl bg-stone-50 p-4"><div><p className="font-semibold">{label}</p><p className={`text-xs ${enabled?'text-emerald-700':'text-stone-500'}`}>{enabled?'Enabled':'Disabled'}</p></div><Button size="sm" variant="outline" disabled={busy} onClick={()=>void saveCommercialSettings({[key]:!enabled})}>{enabled?'Disable':'Enable'}</Button></div>)}</div><div className="mt-5 grid gap-3 md:grid-cols-3"><div className="rounded-xl border p-4"><p className="text-sm text-stone-500">Seller accounts</p><p className="text-2xl font-semibold">{financialOps.sellers?.length||0}</p></div><div className="rounded-xl border p-4"><p className="text-sm text-stone-500">Payout records</p><p className="text-2xl font-semibold">{financialOps.payouts?.length||0}</p></div><div className="rounded-xl border p-4"><p className="text-sm text-stone-500">Open risk flags</p><p className="text-2xl font-semibold">{financialOps.flags?.length||0}</p></div></div></section>}
    {data?.actor_role==='owner'&&premiumMedia?.settings&&<section className="rounded-3xl border border-violet-200 bg-white p-5"><h2 className="font-display text-2xl font-semibold">Living Storybooks</h2><p className="mt-1 text-sm text-stone-500">Premium narration, video generation, and the public demo remain independently disabled until providers, pricing, privacy, and budgets are approved.</p><div className="mt-4 grid gap-3 md:grid-cols-2">{[['Premium AI narration','narration_enabled'],['VIP Living Storybooks','living_storybooks_enabled'],['Paid video generation','paid_video_generation_enabled'],['Official public demo','public_demo_enabled']].map(([label,key])=>{const enabled=Boolean(premiumMedia.settings[key]);return <div key={key} className="flex items-center justify-between rounded-xl bg-violet-50 p-4"><div><p className="font-semibold">{label}</p><p className={`text-xs ${enabled?'text-emerald-700':'text-stone-500'}`}>{enabled?'Enabled':'Disabled'}</p></div><Button size="sm" variant="outline" disabled={busy} onClick={()=>void savePremiumSettings({[key]:!enabled})}>{enabled?'Disable':'Enable'}</Button></div>;})}</div><div className="mt-4 grid gap-3 text-sm md:grid-cols-3"><div className="rounded-xl border p-3">Clip range: {premiumMedia.settings.minimum_clip_seconds}–{premiumMedia.settings.maximum_clip_seconds}s</div><div className="rounded-xl border p-3">Concurrent jobs: {premiumMedia.settings.max_concurrent_jobs}</div><div className="rounded-xl border p-3">Recent jobs: {premiumMedia.jobs?.length||0}</div></div></section>}
    <section className="rounded-3xl border bg-white p-5"><h2 className="flex items-center gap-2 font-display text-2xl font-semibold"><ShieldCheck className="h-5 w-5" />Administrative activity</h2><div className="mt-4 space-y-2">{(data?.audit || []).map((entry) => <div key={entry.id} className="rounded-xl bg-stone-50 p-3 text-sm"><span className="font-medium">{entry.action}</span><span className="ml-2 text-stone-500">{new Date(entry.created_at).toLocaleString()}</span></div>)}</div></section>
  </div>;
}
