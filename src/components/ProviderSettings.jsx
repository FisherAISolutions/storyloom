import { IMAGE_MODELS } from '../../supabase/functions/story-ai/imageProviders/catalog.js';

const field = 'mt-1 block w-full min-w-0 rounded-lg border border-stone-300 bg-white p-2 text-sm disabled:opacity-70';
const modes = {
  openai_only: 'OpenAI only',
  free_first: 'Cloudflare first for staff tests',
  manual: 'Manual priority',
};
const names = {
  'gpt-image-2': 'GPT Image 2 (current default)',
  'gpt-image-2.6-sunburst': 'GPT Image 2.6 Sunburst',
  'gpt-image-2.6-flare': 'GPT Image 2.6 Flare',
};
function Limit({ label, value, change, max, step = 1, min = 0, required = min > 0 }) {
  return <label>{label}<input className={field} type="number" min={min} max={max} required={required} step={step}
    placeholder={min ? '' : 'No limit'} value={value ?? ''}
    onChange={event => change(event.target.value === '' ? null : Number(event.target.value))} /></label>;
}

export default function ProviderSettings({ providers, canEdit, busy, patch, save }) {
  return <>
    <h2 className="font-display text-2xl font-semibold">Image Providers</h2>
    <div className="mt-2 space-y-2 text-sm leading-6 text-stone-600">
      <p><strong>OpenAI only</strong> uses the saved model. <strong>Cloudflare first</strong> tries the free allowance for staff tests. Customer requests still use OpenAI directly in this mode. <strong>Manual</strong> uses the lowest priority number for staff tests. Customers stay on OpenAI. OpenAI wins a tie.</p>
      <p><strong>Paid fallback</strong> allows one OpenAI attempt for staff tests when Cloudflare lacks capacity or cannot handle the reference. Enable it on both Policy and OpenAI and set an OpenAI spend limit. Paid requests are never automatically retried.</p>
      <p>Limits reset at midnight UTC. Requests count attempts. Cloudflare neurons measure compute; a daily neuron limit is required. Keep it within the free allowance shared by your account. Spend limits use token estimates and an $0.08 allowance per pending OpenAI request, not a guaranteed invoice cap. Blank means no optional limit; zero stops that resource.</p>
      <p>Save each row with a reason. New requests read the saved model immediately. GPT Image 2 is scheduled for retirement on February 10, 2027.</p>
    </div>
    {(providers?.settings || []).map(row => {
      const key = row.provider_key;
      const change = (name, value) => patch(key, { [name]: value });
      const models = Object.values(IMAGE_MODELS).filter(item => item.provider === key);
      return <form key={key} onSubmit={event => { event.preventDefault(); if (canEdit && !busy) save(row); }}>
        <fieldset disabled={!canEdit || busy} className="mt-4 min-w-0 rounded-xl bg-stone-50 p-4 text-sm">
          <legend className="float-left mb-3 w-full font-semibold capitalize">{key}</legend>
          <div className="clear-both grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
            {key === 'policy' ? <label>Mode<select required className={field} value={row.selection_mode || ''} onChange={e => change('selection_mode', e.target.value)}>
              {Object.entries(modes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label> : <>
              <label className="sm:col-span-2">{key === 'openai' ? 'OpenAI image model' : 'Cloudflare model'}
                <select required className={field} value={row.model_key || ''} onChange={e => change('model_key', e.target.value)}>
                  {!models.some(item => item.model === row.model_key) && <option value={row.model_key || ''} disabled>Unsupported model — choose one</option>}
                  {models.map(({model}) => <option key={model} value={model}>{names[model] || model}</option>)}
                </select>
              </label>
              <Limit label="Priority" min={1} max={1000} value={row.priority} change={v => change('priority', v)} />
              <Limit label="Daily requests" max={100000} value={row.daily_request_limit} change={v => change('daily_request_limit', v)} />
              {key === 'openai' ? <Limit label="Daily spend ($)" step={0.0001} max={10000} value={row.daily_spend_limit_usd} change={v => change('daily_spend_limit_usd', v)} />
                : <Limit label="Daily neurons" required={row.enabled} max={10000000} value={row.daily_neuron_limit} change={v => change('daily_neuron_limit', v)} />}
              <label><input type="checkbox" checked={row.enabled} onChange={e => change('enabled', e.target.checked)} /> Enabled</label>
            </>}
            {key !== 'cloudflare' && <label><input type="checkbox" checked={row.allow_paid_fallback} onChange={e => change('allow_paid_fallback', e.target.checked)} /> Paid fallback</label>}
            <button className="rounded-xl bg-[#162e4a] px-4 py-2 font-semibold text-white disabled:opacity-50" disabled={!canEdit || busy}>Save {key === 'openai' ? 'OpenAI' : key}</button>
          </div>
        </fieldset>
      </form>;
    })}
  </>;
}
