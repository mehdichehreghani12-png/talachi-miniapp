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
  return \`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>پنل مدیریت طلاچی</title>
  <style>
  *{box-sizing:border-box}body{margin:0;background:#f5f8f5;color:#183b2c;font:15px Tahoma,Arial;padding:14px}
  main{max-width:760px;margin:auto}h2{text-align:center;color:#126447}.card{background:white;border:1px solid #dce9df;border-radius:16px;padding:16px;margin:12px 0}
  input,select,textarea{width:100%;padding:12px;border:1px solid #ccd9cf;border-radius:9px;font:inherit;margin:5px 0 12px}
  label{display:block;font-weight:bold}button{border:0;border-radius:9px;padding:11px 14px;font:inherit;background:#126447;color:white;margin:4px;cursor:pointer}
  button.alt{background:#e8f0ea;color:#174b36}button.danger{background:#a83232}.item{border-bottom:1px solid #e6eee8;padding:12px 0}
  .muted{color:#718078;font-size:13px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}@media(max-width:520px){.grid{grid-template-columns:1fr}}
  </style></head><body><main><h2>پنل مدیریت طلاچی</h2>
  <section id="loginPanel" class="card"><h3>ورود مدیر</h3><form id="loginForm"><label for="pw">رمز پنل</label><input id="pw" type="password" autocomplete="current-password" required><button id="loginBtn" type="submit">ورود</button></form><p id="loginMsg" class="muted" role="status">برای ورود، رمز پنل را وارد کنید.</p></section>
  <section id="app" hidden><div class="card"><h3 id="formTitle">افزودن محصول</h3><form id="productForm"><input id="pid" type="hidden">
  <label for="name">نام محصول</label><input id="name" required placeholder="نام محصول">
  <label for="category">دسته‌بندی</label><select id="category"><option>انگشتر</option><option>گردنبند</option><option>گوشواره</option><option>نیم‌ست</option><option>سرویس</option><option>النگو</option><option>دستبند</option><option>طلای کارکرده</option></select>
  <div class="grid"><div><label for="weight">وزن (گرم)</label><input id="weight" type="number" step="0.001" min="0"></div><div><label for="wage">اجرت (درصد)</label><input id="wage" type="number" step="0.1" min="0"></div></div>
  <label for="image">نشانی یا نام فایل عکس</label><input id="image" placeholder="مثلاً ring.webp">
  <label for="description">توضیحات</label><textarea id="description" rows="3"></textarea>
  <button type="submit">ذخیره محصول</button><button class="alt" id="resetBtn" type="button">پاک‌کردن فرم</button></form></div>
  <div class="card"><h3>محصولات ثبت‌شده</h3><div id="items" class="muted">در حال دریافت...</div><button class="alt" id="refreshBtn" type="button">به‌روزرسانی فهرست</button><button class="alt" id="logoutBtn" type="button">خروج امن</button></div></section></main>
  <script>
  (function(){
    const $=id=>document.getElementById(id);
    let products=[];
    async function api(url,opts){
      opts=opts||{};opts.headers=Object.assign({'Content-Type':'application/json'},opts.headers||{});
      let response;
      try{response=await fetch(url,opts)}catch(e){throw new Error('ارتباط با سرور برقرار نشد؛ اینترنت را بررسی کنید.')}
      let data={};try{data=await response.json()}catch(e){}
      if(!response.ok)throw new Error(data.error||('خطای سرور: '+response.status));
      return data;
    }
    $('loginForm').addEventListener('submit',async function(e){
      e.preventDefault();const button=$('loginBtn');button.disabled=true;$('loginMsg').textContent='در حال بررسی رمز...';
      try{await api('/api/login',{method:'POST',body:JSON.stringify({password:$('pw').value})});$('loginPanel').hidden=true;$('app').hidden=false;await loadProducts();}
      catch(err){$('loginMsg').textContent=err.message;}
      finally{button.disabled=false;}
    });
    $('productForm').addEventListener('submit',async function(e){
      e.preventDefault();const id=$('pid').value;
      const p={name:$('name').value.trim(),category:$('category').value,weight:Number($('weight').value)||0,wage:Number($('wage').value)||0,image:$('image').value.trim(),description:$('description').value.trim(),active:true};
      try{await api(id?'/api/products/'+encodeURIComponent(id):'/api/products',{method:id?'PATCH':'POST',body:JSON.stringify(p)});resetForm();await loadProducts();alert('محصول ذخیره شد.');}
      catch(err){alert(err.message);}
    });
    function resetForm(){['pid','name','weight','wage','image','description'].forEach(id=>$(id).value='');$('formTitle').textContent='افزودن محصول';}
    function safe(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
    async function loadProducts(){
      $('items').textContent='در حال دریافت...';
      try{const data=await api('/api/products');products=data.products||[];render();}
      catch(err){$('items').textContent=err.message;if(err.message==='Unauthorized'){$('loginPanel').hidden=false;$('app').hidden=true;}}
    }
    function render(){
      $('items').innerHTML=products.map((p,i)=>'<div class="item"><b>'+safe(p.name)+'</b><div class="muted">'+safe(p.category)+' | '+Number(p.weight||0)+' گرم | اجرت '+Number(p.wage||0)+'٪ | '+(p.active?'فعال':'غیرفعال')+'</div><button class="alt" type="button" data-action="edit" data-index="'+i+'">ویرایش</button><button class="alt" type="button" data-action="toggle" data-index="'+i+'">'+(p.active?'غیرفعال‌کردن':'فعال‌کردن')+'</button><button class="danger" type="button" data-action="delete" data-index="'+i+'">حذف</button></div>').join('')||'محصولی ثبت نشده است';
    }
    $('items').addEventListener('click',async function(e){
      const button=e.target.closest('button[data-action]');if(!button)return;const p=products[Number(button.dataset.index)];if(!p)return;
      try{
        if(button.dataset.action==='edit'){$('pid').value=p.id;$('name').value=p.name||'';$('category').value=p.category||'انگشتر';$('weight').value=p.weight||0;$('wage').value=p.wage||0;$('image').value=p.image||'';$('description').value=p.description||p.desc||'';$('formTitle').textContent='ویرایش محصول';window.scrollTo(0,0);}
        if(button.dataset.action==='toggle'){await api('/api/products/'+encodeURIComponent(p.id),{method:'PATCH',body:JSON.stringify({active:!p.active})});await loadProducts();}
        if(button.dataset.action==='delete'&&confirm('این محصول حذف شود؟')){await api('/api/products/'+encodeURIComponent(p.id),{method:'DELETE'});await loadProducts();}
      }catch(err){alert(err.message);}
    });
    $('resetBtn').addEventListener('click',resetForm);
    $('refreshBtn').addEventListener('click',loadProducts);
    $('logoutBtn').addEventListener('click',async function(){try{await api('/api/logout',{method:'POST'});}finally{location.reload();}});
  })();
  </script></body></html>\`;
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