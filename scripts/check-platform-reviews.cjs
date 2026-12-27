// Run after npm run build, with Playwright available externally. No Supabase or provider network.
const {chromium}=require('playwright');
const {build}=require('esbuild'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{
const folder=process.env.REVIEW_SCREENSHOTS; if(folder)fs.mkdirSync(folder,{recursive:true});
const css=fs.readFileSync('dist/assets/'+fs.readdirSync('dist/assets').find(name=>name.endsWith('.css')), 'utf8');
const js=await build({logLevel:"silent",write:false,bundle:true,jsx:'automatic',format:'iife',alias:{'@':path.resolve('src')},define:{'process.env.NODE_ENV':'"production"'},stdin:{resolveDir:process.cwd(),loader:'jsx',contents:`
import {createRoot} from 'react-dom/client'; import React from 'react';import { MemoryRouter } from 'react-router-dom';
import Reviews,{AdminReviews,ReviewInvitation} from './src/components/PlatformReviews.jsx';
import Dashboard from './src/pages/AdminControlCenter.jsx';
const root=createRoot(document.getElementById('root'));
window.show=(view)=>root.render(<MemoryRouter><main key={view} className="mx-auto max-w-6xl px-4 py-10">{view==='home'?<Reviews/>:view==='admin'?<AdminReviews/>:view==='owner'?<Dashboard/>:<ReviewInvitation completed={view==='end'}/>}</main></MemoryRouter>);
window.show('home');
`},plugins:[{name:'mock',setup(b){
b.onResolve({filter:/^@\/(services\/admin|lib\/AuthContext|lib\/supabase)$/},args=>({path:args.path,namespace:'mock'}));
b.onLoad({filter:/.*/,namespace:'mock'},({path})=>({loader:'jsx',resolveDir:process.cwd(),contents:path.includes('admin')?
"export const getControlCenter=async()=>({actor_role:window.role,users:[],audit_log:[]}), getAffiliates=async()=>[], getImageProviders=async()=>({settings:[{provider_key:'openai',model_key:window.saved,priority:100,enabled:true,allow_paid_fallback:false}]}),getMarketplaceSettings=async()=>null,getFinancialOperations=async()=>null,getPremiumMediaSettings=async()=>null,updateImageProvider=async(s,r)=>{window.saved=s.model_key; window.saves.push([s.model_key,r]);};":
path.includes('AuthContext')?"export const useAuth=()=>({user:window.auth?{id:'local'}:null,isAuthenticated:window.auth})":
"export const getSupabaseClient=()=>({rpc:async(name,args)=>({data:window.rpc(name,args),error:null})})"}));
}}]});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
try{
const page=await browser.newPage({viewport:{width:1216,height:980},reducedMotion:'reduce'});page.setDefaultTimeout(7500);await page.route('**/*',r=>r.abort());page.on('pageerror',e=>console.log('ERR',e.message));
await page.setContent('<!doctype html><html lang="en"><meta charset="utf-8"><body style="background:#fbfafd"><div id="root"></div></body></html>');
await page.addStyleTag({content:css});
await page.evaluate(()=>{
window.role='owner';window.auth=true;window.saved='gpt-image-2';window.saves=[];window.prompt=()=>'visual review';window.confirm=()=>true;window.calls=[];
window.rpc=(name,a)=>{
window.calls.push([name,a]);
if(name==='my_platform_review')return window.mine||null;
if(name==='public_platform_reviews')return {total:window.rows?.length||0,items:window.rows?.slice(a.p_page*6,a.p_page*6+6)||[],average:3};
if(name==='save_platform_review'){window.mine={id:'1',alias:a.p_alias,title:a.p_title,body:a.p_body,rating:a.p_rating,status:'pending',revision:a.p_revision+1};return}
if(name==='delete_platform_review'){window.mine=null;return}
if(name==='admin_platform_reviews')return {total:+!!window.mine,average:window.mine?.rating,pending:+!!window.mine,published:0,reported:0,distribution:[+!!window.mine,0,0,0,0],matches:+!!window.mine,items:window.mine?[{...window.mine,reports:[],history:[],updated_at:'2026-12-26T12:00:00Z'}]:[]};
if(name==='moderate_platform_review'){window.mine.status='published';return}
if(name==='report_platform_review')return;
throw Error(name);
}
});
await page.addScriptTag({content:js.outputFiles[0].text});
const show=async name=>{await page.evaluate(name=>window.show(name),name);await page.waitForTimeout(150)};
const snap=async(name,loc)=>{await page.waitForTimeout(300);if(folder) await loc.screenshot({path:path.join(folder,name+'.png')})};
const click=name=>page.getByRole('button',{name,exact:true}).first().click();
const mobile=async()=>{await page.setViewportSize({width:375,height:812});await page.waitForTimeout(100);assert(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('[role=dialog],main,section')].every(e=>e.scrollWidth<=e.clientWidth+1)),'overflow')};
const desktop=async()=>page.setViewportSize({width:1216,height:980});
await page.getByText(/Be the first/).waitFor();assert.equal(await page.locator('article').count(),0);
await snap('homepage',page.locator('main'));await mobile();await snap('mobile',page.locator('main'));await desktop();
await click('Leave a Review');const dialog=page.getByRole('dialog');await dialog.locator('textarea').waitFor();
await snap('form',dialog);await mobile();await desktop();
await dialog.locator('label:has(input[type=radio])').first().click();
await dialog.locator('select').selectOption({index:1});
await dialog.locator('input:not([type=radio],[type=checkbox])').fill('Local UI check');
await dialog.locator('textarea').fill('Local validation only. No public customer data.');
await click('Submit for review');assert(await dialog.count());for(const box of await dialog.getByRole('checkbox').all()){
  await box.focus();await box.press('Space');assert(await box.isChecked());
}
await click('Submit for review');await dialog.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>window.mine.rating),1);console.log('one star and required consent OK');
await show('admin');await mobile();await desktop();await snap('admin',page.locator('main'));
assert(await page.getByRole('button',{name:'Publish',exact:true}).isDisabled());
await page.getByRole('checkbox').first().check();await click('Publish');await page.waitForFunction(()=>window.mine.status==='published');
await page.locator('select').first().selectOption('reported');await click('Search');await page.waitForFunction(()=>window.calls.some(([n,a])=>a.p_status==='reported'));
await show('billing');await page.locator('aside button').first().click();await dialog.locator('textarea').fill('Revised local validation. No public customer data.');for(const box of await dialog.getByRole('checkbox').all()){
  await box.focus();await box.press('Space');assert(await box.isChecked());
}await click('Resubmit for review');await dialog.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>window.mine.revision),2);
await page.locator('aside button').first().click();await click('Delete review');await dialog.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>window.mine),null);
console.log('moderator, search, edit, deletion OK');
await page.evaluate(()=>{window.rows=Array.from({length:7},(_,i)=>({id:i+2,revision:1,rating:i%2?5:1,title:'Local layout check',body:'Local validation only, not a public review.',alias:'Mint Owl',verified:i===2,published_at:'2026-12-26T12:00:00Z'}))});await show('home');assert.equal(await page.locator('article').count(),3);await click('View All Reviews');assert.equal(await page.locator('article').count(),6);await mobile();await click('Next');await page.waitForFunction(()=>document.querySelectorAll('article').length===1);await click('Report review');await dialog.locator('select').selectOption('privacy');await click('Send report');await dialog.waitFor({state:'hidden'});await desktop();
await page.evaluate(()=>window.auth=false);await show('billing');await show('home');await click('Leave a Review');await dialog.getByText(/Sign in to share/).waitFor();assert.equal(await dialog.locator('textarea').count(),0);await page.keyboard.press('Escape');console.log('mobile, pagination, reporting and anonymous boundary OK');
await show('owner');await page.locator('#admin-reviews').waitFor();const select=page.getByLabel('OpenAI image model');await select.waitFor();
for(const model of ['gpt-image-2.6-sunburst','gpt-image-2.6-flare','gpt-image-2']){await select.selectOption(model);await click('Save OpenAI');await page.waitForFunction(id=>window.saved===id,model);await show('admin');await show('owner');assert.equal(await select.inputValue(),model)}
await page.evaluate(()=>window.role='admin');await show('home');await show('owner');assert(await select.isDisabled());assert.equal(await page.locator("#admin-reviews").count(),0);console.log('Owner save/reload, non-Owner read-only OK');
}finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,700));process.exitCode=1})
