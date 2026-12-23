const DEFAULT_SERVER_URL = 'https://api.scan-shelf.com';
const STORAGE_KEY = 'scanshelf_server_url';

export function getServerUrl() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && stored.trim()) return stored.trim().replace(/\/+$/, '');
  } catch (e) {}
  const env = (import.meta.env.VITE_API_URL || '').trim();
  if (env) return env.replace(/\/+$/, '');
  return DEFAULT_SERVER_URL;
}

export function setServerUrl(url) {
  try {
    localStorage.setItem(STORAGE_KEY, (url || '').trim());
  } catch (e) {}
}

function base() {
  return getServerUrl();
}

async function j(r){ if(!r.ok) throw new Error((await r.json()).error||r.statusText); return r.json(); }
export const api = {
  health: ()=> fetch(`${base()}/api/health`).then(j),
  items: ()=> fetch(`${base()}/api/items`).then(j),
  createItem: (b)=> fetch(`${base()}/api/items`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(j),
  updateItem: (id,b)=> fetch(`${base()}/api/items/${id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(j),
  deleteItem: (id)=> fetch(`${base()}/api/items/${id}`,{method:'DELETE'}).then(j),
  barcode: (code)=> fetch(`${base()}/api/barcode/${code}`).then(j),
  aiExtract: async (file)=>{ const fd=new FormData(); fd.append('image',file); const r=await fetch(`${base()}/api/ai/extract`,{method:'POST',body:fd}); return j(r); },
  notifications: ()=> fetch(`${base()}/api/notifications`).then(j),
  shopping: ()=> fetch(`${base()}/api/shopping-list`).then(j),
  generateShopping: ()=> fetch(`${base()}/api/shopping-list/generate`,{method:'POST'}).then(j),
  addShopping: (b)=> fetch(`${base()}/api/shopping-list`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(j),
  updateShopping: (id,b)=> fetch(`${base()}/api/shopping-list/${id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(j),
  deleteShopping: (id)=> fetch(`${base()}/api/shopping-list/${id}`,{method:'DELETE'}).then(j),
  settings: ()=> fetch(`${base()}/api/settings`).then(j),
  updateSettings: (b)=> fetch(`${base()}/api/settings`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(j),
};

export const DEFAULT_API_URL = DEFAULT_SERVER_URL;
