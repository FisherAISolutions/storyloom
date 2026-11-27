import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function BillingSuccess() {
  const [params]=useSearchParams();const sessionId=params.get('session_id');const [result,setResult]=useState(null);const [finished,setFinished]=useState(false);
  useEffect(()=>{let active=true;let attempts=0;const refresh=async()=>{if(!sessionId){setFinished(true);return;}try{const value=await import('@/services/billing').then((module)=>module.getCheckoutFulfillment(sessionId));if(!active)return;setResult(value);if(value?.status==='fulfilled'){setFinished(true);return;}}catch{}if(active&&attempts++<8)window.setTimeout(refresh,1500);else if(active)setFinished(true);};void refresh();return()=>{active=false;};},[sessionId]);
  const ready=result?.status==='fulfilled';const credits=result?.kind==='credits';
  return <div className="mx-auto max-w-xl rounded-3xl border border-stone-200 bg-white p-8 text-center"><h1 className="font-display text-3xl font-semibold">{ready?(credits?'Credits added':'Subscription ready'):finished?'Payment confirmation pending':'Confirming your purchase…'}</h1><p className="mt-3 text-stone-500">{ready?(credits?`${result.story_units} story units and ${result.image_units} image credits were verified and added.`:`Your ${result.plan_key} subscription is active.`):'This page waits for verified Stripe webhook fulfillment. A checkout redirect alone never grants credits or displays success.'}</p>{!finished&&<Loader2 className="mx-auto mt-6 h-6 w-6 animate-spin text-stone-400"/>}<Button asChild className="mt-7 rounded-full"><Link to="/billing">View billing</Link></Button></div>;
}
