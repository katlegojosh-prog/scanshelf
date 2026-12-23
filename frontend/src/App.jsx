
import React, { useEffect, useState, useRef } from 'react';
import { api, getServerUrl, setServerUrl as saveServerUrl } from './api.js';

const DEMO = [
  { barcode:'6001100001234', name:'Fresh Milk', brand:'Clover', size_value:1, size_unit:'L', category:'Dairy', icon:'🥛' },
  { barcode:'6001100002345', name:'Baked Beans', brand:'Koo', size_value:410, size_unit:'g', category:'Pantry', icon:'🥫' },
  { barcode:'6001100003456', name:'Peanut Butter', brand:'Black Cat', size_value:400, size_unit:'g', category:'Pantry', icon:'🥜' },
  { barcode:'6001100004567', name:'Oats', brand:'Jungle', size_value:1, size_unit:'kg', category:'Pantry', icon:'🥣' },
  { barcode:'6001100005678', name:'Tomato Sauce', brand:'All Gold', size_value:700, size_unit:'ml', category:'Pantry', icon:'🍅' },
  { barcode:'6001100006789', name:'Paracetamol 20s', brand:'Panado', size_value:20, size_unit:'tablets', category:'Medicine', icon:'💊' },
];

function daysLeft(d){ if(!d) return null; const now=new Date(); now.setHours(0,0,0,0); const e=new Date(d); e.setHours(0,0,0,0); return Math.ceil((e-now)/86400000); }

export default function App(){
  const [tab,setTab]=useState('dashboard');
  const [items,setItems]=useState([]);
  const [notifs,setNotifs]=useState([]);
  const [shopping,setShopping]=useState([]);
  const [settings,setSettings]=useState({low_stock_threshold:2,expiry_warning_days:7});
  const [health,setHealth]=useState(null);
  const [search,setSearch]=useState('');
  const [catFilter,setCatFilter]=useState('All');
  const [showNotif,setShowNotif]=useState(false);
  const [readIds,setReadIds]=useState(new Set());
  const [serverUrl,setServerUrlState]=useState(getServerUrl());
  function updateServerUrl(v){ setServerUrlState(v); saveServerUrl(v); }

  // Add wizard state
  const [step,setStep]=useState(1);
  const [selectedDemo,setSelectedDemo]=useState(null);
  const [barcode,setBarcode]=useState('');
  const [barcodeResult,setBarcodeResult]=useState(null);
  const [photoFile,setPhotoFile]=useState(null);
  const [photoPreview,setPhotoPreview]=useState('');
  const [aiResult,setAiResult]=useState(null);
  const [aiLoading,setAiLoading]=useState(false);
  const [form,setForm]=useState({name:'',brand:'',size_value:'',size_unit:'ml',quantity:1,category:'Pantry',barcode:'',expiration_date:'',low_threshold:2});
  const [saving,setSaving]=useState(false);
  const [msg,setMsg]=useState('');
  const fileRef=useRef(null);

  async function load(){
    try{ const [it,nt,sh,st,h]=await Promise.all([api.items(),api.notifications(),api.shopping(),api.settings(),api.health().catch(()=>null)]); setItems(it); setNotifs(nt.notifications||[]); setShopping(sh); setSettings(st); setHealth(h); }catch(e){ setMsg('Backend not running - start backend on :5000. Demo mode still works for UI.'); }
  }
  useEffect(()=>{ load(); },[]);

  const filtered = items.filter(i=> (catFilter==='All'||i.category===catFilter) && (i.name||'').toLowerCase().includes(search.toLowerCase()));
  const expiring = items.filter(i=>{ const d=daysLeft(i.expiration_date); return d!==null && d>=0 && d<=settings.expiry_warning_days; });
  const expired = items.filter(i=>{ const d=daysLeft(i.expiration_date); return d!==null && d<0; });
  const lowStock = items.filter(i=> i.quantity <= (i.low_threshold||settings.low_stock_threshold||2));
  const unread = notifs.filter(n=>!readIds.has(n.itemId+n.type+n.message)).length;

  function pickDemo(d){
    setSelectedDemo(d); setBarcode(d.barcode); setForm(f=>({...f, name:d.name, brand:d.brand, size_value:d.size_value, size_unit:d.size_unit, category:d.category, barcode:d.barcode, quantity:1}));
  }
  async function doBarcode(){
    if(!barcode) return;
    setMsg('Looking up barcode via Open Food Facts (real API)...');
    try{ const r=await api.barcode(barcode); setBarcodeResult(r);
      if(r.found){ setForm(f=>({...f, name:r.name, brand:r.brand||f.brand, size_value:r.size_value||f.size_value, size_unit:r.size_unit||f.size_unit, barcode})); setMsg(`Barcode found: ${r.name} via ${r.source}`); }
      else setMsg('No barcode match - AI will try from photo.');
    }catch(e){ setMsg('Barcode lookup failed - using demo data.'); }
  }
  async function doAI(){
    setAiLoading(true); setMsg('AI Vision analysing (OpenAI/Gemini real API)...');
    try{
      if(photoFile){ const r=await api.aiExtract(photoFile); setAiResult(r); setForm(f=>({...f, name:r.name||f.name, brand:r.brand||f.brand, size_value:r.size_value??f.size_value, size_unit:r.size_unit||f.size_unit, quantity:r.quantity||f.quantity, category:r.category||f.category})); setMsg(`AI done via ${r.provider||'AI'} - confidence ${r.confidence||''}`); }
      else { await new Promise(r=>setTimeout(r,1200)); const fake={name:form.name||'Demo Product',brand:form.brand, size_value:form.size_value, size_unit:form.size_unit, quantity:form.quantity, category:form.category, confidence:0.88, provider:'demo-simulated'}; setAiResult(fake); setMsg('AI simulated (no photo uploaded - select a photo for real AI).'); }
    }catch(e){ setMsg('AI failed: '+e.message); } finally{ setAiLoading(false); }
  }
  function onPhoto(e){
    const f=e.target.files?.[0]; if(!f) return; setPhotoFile(f); setPhotoPreview(URL.createObjectURL(f));
  }
  async function saveItem(){
    if(!form.name) return setMsg('Name required');
    if(!form.expiration_date) return setMsg('Expiration date is REQUIRED - user must fill manually');
    if(new Date(form.expiration_date) < new Date(new Date().toDateString())) return setMsg('Expiration date cannot be in the past');
    setSaving(true);
    try{ await api.createItem({...form, size_value: form.size_value?Number(form.size_value):null, quantity:Number(form.quantity), ai_confidence: aiResult?.confidence||null, ai_raw_json: aiResult||null, status:'confirmed'}); setMsg('Saved to database!'); setStep(6); await load(); }
    catch(e){ // fallback local
      const local={...form, id:Date.now().toString(), created_at:new Date().toISOString()}; setItems(p=>[local,...p]); setMsg('Saved locally (backend offline)'); setStep(6);
    } finally{ setSaving(false); }
  }
  async function generateShopping(){ try{ const r=await api.generateShopping(); setMsg(`Added ${r.total} items to shopping list`); await load(); }catch(e){ setMsg('Generate failed - backend offline'); } }

  return (
    <div style={{maxWidth:980, margin:'0 auto', padding:16}}>
      <header style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
        <div><h1 style={{margin:0}}>🥛 ScanShelf</h1><p style={{margin:0, color:'#666'}}>Photo → Barcode → AI → Expiration → Database</p></div>
        <div style={{display:'flex', gap:8, alignItems:'center'}}>
          <button className="btn2 btn" onClick={()=>setShowNotif(!showNotif)} style={{position:'relative'}}>🔔 {unread>0 && <span style={{background:'red', color:'#fff', borderRadius:999, padding:'2px 7px', fontSize:12}}>{unread}</span>}</button>
          <span className="badge" style={{background: health?'#dcfce7':'#fee2e2'}}>{health?`API: ${health.provider} • DB: ${health.hasDb?'Postgres':'JSON'}`:'API offline - demo mode'}</span>
        </div>
      </header>
      {msg && <div className="card" style={{marginTop:12, background:'#fffbeb'}}>{msg} <button onClick={()=>setMsg('')} style={{float:'right'}}>✕</button></div>}
      {showNotif && <div className="card" style={{marginTop:12}}><b>Notifications ({notifs.length})</b><button className="btn2 btn" style={{float:'right'}} onClick={()=>{setReadIds(new Set(notifs.map(n=>n.itemId+n.type+n.message))); setShowNotif(false);}}>Mark All Read</button><div style={{marginTop:12}}>{notifs.length===0?<p>No alerts 🎉</p>:notifs.map((n,i)=><div key={i} style={{padding:10, borderBottom:'1px solid #eee'}}>🔔 {n.message} <span className="badge" style={{background:n.severity==='high'?'#fee2e2':'#fef3c7'}}>{n.type}</span></div>)}</div></div>}

      <nav style={{display:'flex', gap:8, margin:'16px 0', flexWrap:'wrap'}}>
        {['dashboard','inventory','add','shopping','settings'].map(t=><button key={t} className="btn" style={{background: tab===t?'#111':'#eef2ff', color: tab===t?'#fff':'#111'}} onClick={()=>setTab(t)}>{t==='add'?'+ Add Item': t[0].toUpperCase()+t.slice(1)} {t==='shopping' && `(${shopping.length})`}</button>)}
      </nav>

      {tab==='dashboard' && <div>
        <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))'}}>
          <div className="card"><b>{items.length}</b><div>Total Items</div></div>
          <div className="card"><b style={{color:'#ea580c'}}>{expiring.length}</b><div>Expiring in {settings.expiry_warning_days} days</div></div>
          <div className="card"><b style={{color:'red'}}>{expired.length}</b><div>Expired</div></div>
          <div className="card"><b style={{color:'#ca8a04'}}>{lowStock.length}</b><div>Low Stock</div></div>
        </div>
        <div className="card" style={{marginTop:12}}><h3>⚠️ Low Stock Alerts</h3>{lowStock.length===0?<p>No low stock</p>:lowStock.map(i=><div key={i.id}>{i.name} - only {i.quantity} left</div>)}</div>
        <div className="card" style={{marginTop:12}}><h3>⏰ Expiry Alerts</h3>{[...expired,...expiring].length===0?<p>All good</p>:[...expired,...expiring].map(i=>{ const d=daysLeft(i.expiration_date); return <div key={i.id}>{i.name} - {d<0?`Expired ${Math.abs(d)}d ago`:`Expires in ${d}d`} - {i.expiration_date}</div>})}</div>
        <div className="card" style={{marginTop:12}}><h3>Recent Items</h3>{items.slice(0,5).map(i=><div key={i.id}>{i.name} • {i.size_value}{i.size_unit} • Qty {i.quantity} • Exp {i.expiration_date||'-'}</div>)}</div>
      </div>}

      {tab==='inventory' && <div>
        <div style={{display:'flex', gap:8, marginBottom:12}}><input placeholder="Search name / brand" value={search} onChange={e=>setSearch(e.target.value)} /><select value={catFilter} onChange={e=>setCatFilter(e.target.value)}><option>All</option><option>Dairy</option><option>Pantry</option><option>Medicine</option><option>Cleaning</option></select></div>
        <div className="grid">{filtered.map(i=>{ const d=daysLeft(i.expiration_date); const isLow=i.quantity <= (i.low_threshold||settings.low_stock_threshold||2); return <div key={i.id} className="card" style={{display:'flex', justifyContent:'space-between'}}><div><b>{i.name}</b> <span className="badge" style={{background:'#eef2ff'}}>{i.category}</span> {isLow && <span className="badge" style={{background:'#fef3c7'}}>LOW</span>}<div>{i.brand} • {i.size_value}{i.size_unit} • Barcode {i.barcode||'-'}</div><div>Exp: {i.expiration_date||'-'} • <span style={{color: d!==null && d<0?'red': d!==null && d<=7?'#ea580c':'green'}}>{d===null?'': d<0?`Expired ${Math.abs(d)}d ago`:`${d}d left`}</span></div></div><div style={{display:'flex', gap:6, alignItems:'center'}}><button onClick={async()=>{ await api.updateItem(i.id,{quantity: Math.max(0, (i.quantity||1)-1)}); load(); }}>-</button><b>{i.quantity}</b><button onClick={async()=>{ await api.updateItem(i.id,{quantity:(i.quantity||0)+1}); load(); }}>+</button><button onClick={async()=>{ if(confirm('Delete?')){ await api.deleteItem(i.id); load(); }}}>🗑️</button></div></div>})}{filtered.length===0 && <p>No items yet. Go to + Add Item.</p>}</div>
      </div>}

      {tab==='add' && <div className="card">
        <h2>Add Item - 6 Steps</h2>
        <div style={{display:'flex', gap:4, marginBottom:16}}>{[1,2,3,4,5,6].map(s=><div key={s} style={{flex:1, height:8, borderRadius:99, background: s<=step?'#111':'#eee'}} />)}</div>
        {step===1 && <div><h3>1. Photo Taken</h3><p>Take / upload a photo (real AI) OR pick a demo product below.</p><input type="file" accept="image/*" ref={fileRef} onChange={onPhoto} /><button className="btn btn2" onClick={()=>fileRef.current?.click()} style={{marginTop:8}}>📸 Choose Photo</button>{photoPreview && <img src={photoPreview} style={{width:'100%', maxHeight:240, objectFit:'cover', borderRadius:12, marginTop:12}} />}<div className="grid" style={{gridTemplateColumns:'repeat(2,1fr)', marginTop:12}}>{DEMO.map(d=><button key={d.barcode} className="card" style={{textAlign:'left', border: selectedDemo?.barcode===d.barcode?'2px solid #111':'1px solid #eee'}} onClick={()=>pickDemo(d)}>{d.icon} <b>{d.name}</b><div>{d.brand} • {d.size_value}{d.size_unit} • {d.barcode}</div></button>)}</div><button className="btn" style={{marginTop:16}} onClick={()=>setStep(2)}>Next: Barcode →</button></div>}
        {step===2 && <div><h3>2. Barcode Scan</h3><p>Real API: Open Food Facts</p><input placeholder="Enter barcode e.g. 6001100001234" value={barcode} onChange={e=>setBarcode(e.target.value)} /><button className="btn" style={{marginTop:8}} onClick={doBarcode}>🔍 Lookup Barcode (Real API)</button>{barcodeResult && <div className="card" style={{marginTop:12}}>{barcodeResult.found?`✅ Found: ${barcodeResult.name} - ${barcodeResult.brand}`:'❌ Not found - AI will try from photo'}</div>}<div style={{display:'flex', gap:8, marginTop:16}}><button className="btn2 btn" onClick={()=>setStep(1)}>← Back</button><button className="btn" onClick={()=>setStep(3)}>Next: AI →</button></div></div>}
        {step===3 && <div><h3>3. AI Vision</h3><p>Real API: {health?.provider||'OpenAI'} GPT-4o-mini / Gemini</p><button className="btn" onClick={doAI} disabled={aiLoading}>{aiLoading?'Analysing...':'✨ Run AI Extraction'}</button>{aiResult && <div className="card" style={{marginTop:12}}><pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify(aiResult,null,2)}</pre></div>}<div style={{display:'flex', gap:8, marginTop:16}}><button className="btn2 btn" onClick={()=>setStep(2)}>← Back</button><button className="btn" onClick={()=>setStep(4)}>Next: Draft →</button></div></div>}
        {step===4 && <div><h3>4. Draft Form (AI pre-filled, editable)</h3><div className="grid"><label>Name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} /></label><label>Brand<input value={form.brand} onChange={e=>setForm({...form,brand:e.target.value})} /></label><label>Size Value<input type="number" value={form.size_value} onChange={e=>setForm({...form,size_value:e.target.value})} /></label><label>Size Unit<select value={form.size_unit} onChange={e=>setForm({...form,size_unit:e.target.value})}><option>ml</option><option>g</option><option>kg</option><option>L</option><option>tablets</option><option>pcs</option></select></label><label>Quantity<input type="number" value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})} /></label><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option>Pantry</option><option>Dairy</option><option>Medicine</option><option>Cleaning</option></select></label><label>Barcode<input value={form.barcode} onChange={e=>setForm({...form,barcode:e.target.value})} /></label></div><div style={{display:'flex', gap:8, marginTop:16}}><button className="btn2 btn" onClick={()=>setStep(3)}>← Back</button><button className="btn" onClick={()=>setStep(5)}>Next: Review + Expiration →</button></div></div>}
        {step===5 && <div><h3>5. User Review - Expiration REQUIRED</h3><p>AI does NOT fill expiration. You must fill it manually.</p><label>Expiration Date *<input type="date" value={form.expiration_date} onChange={e=>setForm({...form,expiration_date:e.target.value})} /></label><label style={{marginTop:12, display:'block'}}>Low Threshold<input type="number" value={form.low_threshold} onChange={e=>setForm({...form,low_threshold:Number(e.target.value)})} /></label><div className="card" style={{marginTop:12}}>Preview: <b>{form.name}</b> • {form.brand} • {form.size_value}{form.size_unit} • Qty {form.quantity} • Exp {form.expiration_date||'(missing)'}</div><div style={{display:'flex', gap:8, marginTop:16}}><button className="btn2 btn" onClick={()=>setStep(4)}>← Back</button><button className="btn" onClick={saveItem} disabled={saving}>{saving?'Saving...':'💾 Save to Database'}</button></div></div>}
        {step===6 && <div style={{textAlign:'center'}}><h1>✅ Saved!</h1><p>{form.name} added to inventory.</p><button className="btn" onClick={()=>{setTab('inventory'); setStep(1);}}>View in Inventory</button> <button className="btn btn2" onClick={()=>{setStep(1); setForm({name:'',brand:'',size_value:'',size_unit:'ml',quantity:1,category:'Pantry',barcode:'',expiration_date:'',low_threshold:2}); setSelectedDemo(null); setAiResult(null);}}>Add Another</button></div>}
      </div>}

      {tab==='shopping' && <div><div className="card"><h3>🛒 Shopping List</h3><button className="btn" onClick={generateShopping}>Generate from Alerts (Expired + Expiring + Low Stock)</button><div style={{marginTop:12}}>{shopping.map(s=><div key={s.id} style={{display:'flex', justifyContent:'space-between', padding:10, borderBottom:'1px solid #eee'}}><span><input type="checkbox" checked={s.bought} onChange={async()=>{ await api.updateShopping(s.id,{bought:!s.bought}); load(); }} style={{width:18}} /> <b>{s.name}</b> • {s.size} • Qty {s.quantity} • <span className="badge" style={{background:'#fef3c7'}}>{s.reason}</span></span><button onClick={async()=>{ await api.deleteShopping(s.id); load(); }}>✕</button></div>)}{shopping.length===0 && <p>Empty. Click Generate.</p>}</div></div></div>}

      {tab==='settings' && <div className="card"><h3>Settings</h3><label>Low Stock Threshold<input type="number" value={settings.low_stock_threshold} onChange={e=>setSettings({...settings, low_stock_threshold:Number(e.target.value)})} /></label><label style={{marginTop:12, display:'block'}}>Expiry Warning Days<input type="number" value={settings.expiry_warning_days} onChange={e=>setSettings({...settings, expiry_warning_days:Number(e.target.value)})} /></label><label style={{marginTop:12, display:'block'}}>Server URL<input type="text" value={serverUrl} onChange={e=>updateServerUrl(e.target.value)} placeholder="https://" /></label><button className="btn" style={{marginTop:12}} onClick={async()=>{ await api.updateSettings(settings); setMsg('Settings saved'); load(); }}>Save Settings</button><div style={{marginTop:16}}><b>Real API Status</b><div>Provider: {health?.provider||'unknown'} • DB: {health?.hasDb?'Postgres':'JSON fallback'} • Barcode: Open Food Facts • AI: OpenAI / Gemini</div></div></div>}
    </div>
  );
}
