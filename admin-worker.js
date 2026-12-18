const COOKIE = "talachi_admin_session";
const MAX_AGE = 12 * 60 * 60;
const ALLOWED_ORIGIN = "https://mehdichehreghani12-png.github.io";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}
function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : "null",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function b64url(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}
async function makeSession(env) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ exp: Math.floor(Date.now()/1000) + MAX_AGE })));
  return payload + "." + await sign(payload, env.SESSION_SECRET);
}
async function validSession(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.split(";").map(x => x.trim()).find(x => x.startsWith(COOKIE + "="));
  if (!match) return false;
  const token = match.slice(COOKIE.length + 1);
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  if (await sign(parts[0], env.SESSION_SECRET) !== parts[1]) return false;
  try {
    const raw = parts[0].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(raw + "=".repeat((4 - raw.length % 4) % 4)));
    return payload.exp > Math.floor(Date.now()/1000);
  } catch { return false; }
}
const cookieOptions = "Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + MAX_AGE;
function panel() {
  return `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>پنل مدیریت طلاچی</title>
  <style>
  *{box-sizing:border-box}body{margin:0;background:#f5f8f5;color:#183b2c;font:15px Tahoma,Arial;padding:14px}
  main{max-width:760px;margin:auto}h2{text-align:center;color:#126447}.card{background:white;border:1px solid #dce9df;border-radius:16px;padding:16px;margin:12px 0}
  input,select,textarea{width:100%;padding:12px;border:1px solid #ccd9cf;border-radius:9px;font:inherit;margin:5px 0 12px}
  label{display:block;font-weight:bold}button{border:0;border-radius:9px;padding:11px 14px;font:inherit;background:#126447;color:white;margin:4px;cursor:pointer}
  button.alt{background:#e8f0ea;color:#174b36}button.danger{background:#a83232}.item{border-bottom:1px solid #e6eee8;padding:12px 0}
  .muted{color:#718078;font-size:13px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}@media(max-width:520px){.grid{grid-template-columns:1fr}}
  </style><main><h2>پنل مدیریت طلاچی</h2><div id="loginPanel" class="card"><h3>ورود مدیر</h3><label>رمز پنل</label><input id="pw" type="password" autocomplete="current-password"><button id="loginBtn" type="button" onclick="doLogin()">ورود</button><p id="loginMsg" class="muted"></p></div>
  <div id="app" hidden><div class="card"><h3 id="formTitle">افزودن محصول</h3><input id="pid" type="hidden">
  <label>نام محصول</label><input id="name" placeholder="نام محصول">
  <label>دسته‌بندی</label><select id="category"><option>انگشتر</option><option>گردنبند</option><option>گوشواره</option><option>نیم‌ست</option><option>سرویس</option><option>النگو</option><option>دستبند</option><option>طلای کارکرده</option></select>
  <div class="grid"><div><label>وزن (گرم)</label><input id="weight" type="number" step="0.001" min="0"></div><div><label>اجرت (درصد)</label><input id="wage" type="number" step="0.1" min="0"></div></div>
  <label>نشانی یا نام فایل عکس</label><input id="image" placeholder="مثلاً ring.webp">
  <label>توضیحات</label><textarea id="description" rows="3"></textarea>
  <button onclick="save()">ذخیره محصول</button><button class="alt" onclick="resetForm()">پاک‌کردن فرم</button></div>
  <div class="card"><h3>محصولات ثبت‌شده</h3><div id="items" class="muted">در حال دریافت...</div><button class="alt" onclick="load()">به‌روزرسانی فهرست</button><button class="alt" onclick="logout()">خروج امن</button></div></div></main>
  <script>
  const $=id=>document.getElementById(id);
  window.addEventListener("load",()=>{$("loginMsg").textContent="آماده ورود";$("loginBtn").addEventListener("click",doLogin);$("pw").addEventListener("keydown",e=>{if(e.key==="Enter")doLogin()})});
  async function api(url,opts={}){const r=await fetch(url,{...opts,headers:{'Content-Type':'application/json',...(opts.headers||{})}});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'خطا در ارتباط با سرور');return d}
  async function doLogin(){ $('loginMsg').textContent='در حال بررسی...';try{await api('/api/login',{method:'POST',body:JSON.stringify({password:$('pw').value})});$('loginPanel').hidden=true;$('app').hidden=false;load()}catch(e){$('loginMsg').textContent=e.message}}
  async function logout(){await api('/api/logout',{method:'POST'});location.reload()}
  function resetForm(){['pid','name','weight','wage','image','description'].forEach(x=>$(x).value='');$('formTitle').textContent='افزودن محصول'}
  async function save(){const id=$('pid').value;const p={name:$('name').value.trim(),category:$('category').value,weight:Number($('weight').value)||0,wage:Number($('wage').value)||0,image:$('image').value.trim(),description:$('description').value.trim(),active:true};if(!p.name){alert('نام محصول را وارد کن');return}try{await api(id?'/api/products/'+encodeURIComponent(id):'/api/products',{method:id?'PATCH':'POST',body:JSON.stringify(p)});resetForm();await load();alert('ذخیره شد')}catch(e){alert(e.message)}}
  function edit(p){$('pid').value=p.id;$('name').value=p.name||'';$('category').value=p.category||'انگشتر';$('weight').value=p.weight||0;$('wage').value=p.wage||0;$('image').value=p.image||'';$('description').value=p.description||p.desc||'';$('formTitle').textContent='ویرایش محصول';window.scrollTo({top:0,behavior:'smooth'})}
  async function toggle(p){try{await api('/api/products/'+encodeURIComponent(p.id),{method:'PATCH',body:JSON.stringify({active:!p.active})});load()}catch(e){alert(e.message)}}
  async function remove(p){if(!confirm('این محصول حذف شود؟'))return;try{await api('/api/products/'+encodeURIComponent(p.id),{method:'DELETE'});load()}catch(e){alert(e.message)}}
  async function load(){try{const d=await api('/api/products');$('items').innerHTML=d.products.map(p=>'<div class="item"><b>'+esc(p.name)+'</b><div class="muted">'+esc(p.category||'')+' | '+Number(p.weight||0)+' گرم | اجرت '+Number(p.wage||0)+'٪ | '+(p.active?'فعال':'غیرفعال')+'</div><button class="alt" onclick="editById(\''+escAttr(p.id)+'\')">ویرایش</button><button class="alt" onclick="toggleById(\''+escAttr(p.id)+'\')">'+(p.active?'غیرفعال‌کردن':'فعال‌کردن')+'</button><button class="danger" onclick="removeById(\''+escAttr(p.id)+'\')">حذف</button></div>').join('')||'محصولی ثبت نشده است';window.products=d.products}catch(e){$('items').textContent=e.message;if(String(e.message).includes('Unauthorized')){$('loginPanel').hidden=false;$('app').hidden=true}}}
  function editById(id){edit(window.products.find(p=>p.id===id))}function toggleById(id){toggle(window.products.find(p=>p.id===id))}function removeById(id){remove(window.products.find(p=>p.id===id))}
  function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}function escAttr(s){return String(s??'').replace(/\\/g,'').replace(/'/g,'')}
  </script></html>`;
}
export default {
 async fetch(request, env) {
  const url = new URL(request.url);
  if (!env.DB || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) return new Response("Worker configuration incomplete", {status:500});
  if (url.pathname === "/" || url.pathname === "/admin") return new Response(panel(), {headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
  if (url.pathname === "/api/login" && request.method === "POST") {
   let body={};try{body=await request.json()}catch{}
   if (String(body.password||"") !== env.ADMIN_PASSWORD) return json({ok:false,error:"رمز ورود اشتباه است"},401);
   const token=await makeSession(env);
   return json({ok:true},200,{ "Set-Cookie": COOKIE+"="+token+"; "+cookieOptions, "Cache-Control":"no-store" });
  }
  if (url.pathname === "/api/logout" && request.method === "POST") return json({ok:true},200,{"Set-Cookie":COOKIE+"=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"});
  if (url.pathname === "/api/public/products" && request.method === "GET") {
   const origin=request.headers.get("Origin")||"";
   if(origin!==ALLOWED_ORIGIN)return json({ok:false,error:"Origin not allowed"},403,cors(origin));
   const {results}=await env.DB.prepare("SELECT id,name,category,image,description,weight,wage,active FROM products WHERE active=1 ORDER BY created_at DESC").all();
   return json({ok:true,products:results.map(p=>({...p,active:!!p.active,desc:p.description,price:0}))},200,cors(origin));
  }
  if (!url.pathname.startsWith("/api/")) return new Response("Not found",{status:404});
  if (!await validSession(request,env)) return json({ok:false,error:"Unauthorized"},401);
  if(url.pathname==="/api/products" && request.method==="GET"){
   const {results}=await env.DB.prepare("SELECT id,name,category,image,description,weight,wage,active FROM products ORDER BY created_at DESC").all();
   return json({ok:true,products:results.map(p=>({...p,active:!!p.active,desc:p.description}))});
  }
  if(url.pathname==="/api/products" && request.method==="POST"){
   let p;try{p=await request.json()}catch{return json({ok:false,error:"Invalid JSON"},400)}
   const id="p"+crypto.randomUUID().replace(/-/g,"").slice(0,12);
   const name=String(p.name||"").trim();if(!name)return json({ok:false,error:"نام محصول الزامی است"},400);
   await env.DB.prepare("INSERT INTO products (id,name,category,image,description,weight,wage,active) VALUES (?,?,?,?,?,?,?,1)").bind(id,name,String(p.category||""),String(p.image||""),String(p.description||p.desc||""),Math.max(0,Number(p.weight)||0),Math.max(0,Number(p.wage)||0)).run();
   return json({ok:true,id},201);
  }
  const m=url.pathname.match(/^\/api\/products\/([^/]+)$/);
  if(m){
   const id=decodeURIComponent(m[1]);
   if(request.method==="DELETE"){await env.DB.prepare("DELETE FROM products WHERE id=?").bind(id).run();return json({ok:true})}
   if(request.method==="PATCH"||request.method==="PUT"){
    let p;try{p=await request.json()}catch{return json({ok:false,error:"Invalid JSON"},400)}
    const current=await env.DB.prepare("SELECT * FROM products WHERE id=?").bind(id).first();if(!current)return json({ok:false,error:"محصول پیدا نشد"},404);
    const v={name:p.name===undefined?current.name:String(p.name).trim(),category:p.category===undefined?current.category:String(p.category),image:p.image===undefined?current.image:String(p.image),description:p.description===undefined?(p.desc===undefined?current.description:String(p.desc)):String(p.description),weight:p.weight===undefined?current.weight:Math.max(0,Number(p.weight)||0),wage:p.wage===undefined?current.wage:Math.max(0,Number(p.wage)||0),active:p.active===undefined?current.active:(p.active?1:0)};
    await env.DB.prepare("UPDATE products SET name=?,category=?,image=?,description=?,weight=?,wage=?,active=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(v.name,v.category,v.image,v.description,v.weight,v.wage,v.active,id).run();
    return json({ok:true});
   }
  }
  return json({ok:false,error:"Not found"},404);
 }
};