/* My Memories gallery
   Add your Supabase Project URL and Publishable key below.
   Never put a Supabase secret/service_role key in browser code. */
const SUPABASE_URL = "https://zxmgzkzkiiqevfjffxly.supabase.co/rest/v1/";
const SUPABASE_ANON_KEY = "sb_publishable_bsbVL5ubWMY4jfRS9NXKGw_reiPrABW";
const BUCKET = "photos";

let supabaseClient, currentUser, currentView = "private", albums = [], photos = [], sharedGroups = [], activeAlbum = null;
let isSignup = false, realtimeChannel = null, toastTimer;

const $ = (id) => document.getElementById(id);
const authView = $("authView"), appView = $("appView");

function notify(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 3500);
}
function escapeHtml(value="") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function configured() {
  return SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("PASTE_") && SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes("PASTE_");
}
function showAuth() { authView.classList.remove("hidden"); appView.classList.add("hidden"); }
function showApp() { authView.classList.add("hidden"); appView.classList.remove("hidden"); }
function setAuthMode(signup) {
  isSignup = signup;
  $("authTitle").textContent = signup ? "Create your gallery account" : "Sign in to your gallery";
  $("authSubtitle").textContent = signup ? "Start keeping your memories together." : "Your memories are waiting for you.";
  $("authSubmit").innerHTML = signup ? 'Create account <span>→</span>' : 'Sign in <span>→</span>';
  $("toggleAuth").textContent = signup ? "Already have an account? Sign in" : "Create an account";
  $("confirmWrap").classList.toggle("hidden", !signup);
  $("authPassword").autocomplete = signup ? "new-password" : "current-password";
}
async function authSubmit(event) {
  event.preventDefault();
  const email = $("authEmail").value.trim(), password = $("authPassword").value;
  try {
    if (isSignup) {
      if (password !== $("authConfirm").value) return notify("Passwords do not match.");
      const {data,error} = await supabaseClient.auth.signUp({email,password});
      if (error) throw error;
      if (!data.session) notify("Account created. Check your email to confirm, then sign in.");
      else notify("Account created successfully.");
    } else {
      const {error} = await supabaseClient.auth.signInWithPassword({email,password});
      if (error) throw error;
    }
  } catch (e) { notify(e.message || "Authentication failed."); }
}
async function forgotPassword() {
  const email = $("authEmail").value.trim();
  if (!email) return notify("Enter your email address first.");
  try {
    const {error} = await supabaseClient.auth.resetPasswordForEmail(email, {redirectTo: location.origin});
    if (error) throw error; notify("Password reset email sent if the account exists.");
  } catch(e) { notify(e.message); }
}
async function signOut() { await supabaseClient.auth.signOut(); }

async function loadGroups() {
  const {data,error} = await supabaseClient.from("gallery_members").select("group_id, role, shared_galleries(id,name,invite_code,created_at)").eq("user_id",currentUser.id);
  if (error) { console.warn(error); sharedGroups=[]; return; }
  sharedGroups = (data||[]).map(x=>({...x.shared_galleries, role:x.role})).filter(Boolean);
}
async function loadData() {
  try {
    await loadGroups();
    let albumQuery = supabaseClient.from("albums").select("*").order("created_at",{ascending:false});
    let photoQuery = supabaseClient.from("photos").select("*").order("created_at",{ascending:false});
    if (currentView === "private" || currentView === "favorites") {
      albumQuery = albumQuery.eq("visibility","private").eq("user_id",currentUser.id);
      photoQuery = photoQuery.eq("visibility","private").eq("user_id",currentUser.id);
    } else {
      const ids = sharedGroups.map(g=>g.id);
      albumQuery = albumQuery.eq("visibility","shared").in("group_id",ids.length?ids:["00000000-0000-0000-0000-000000000000"]);
      photoQuery = photoQuery.eq("visibility","shared").in("group_id",ids.length?ids:["00000000-0000-0000-0000-000000000000"]);
    }
    if (currentView === "favorites") photoQuery = photoQuery.eq("is_favorite",true);
    const [a,p] = await Promise.all([albumQuery,photoQuery]);
    if (a.error) throw a.error; if (p.error) throw p.error;
    albums=a.data||[]; photos=p.data||[];
    render();
  } catch(e) { notify("Could not load gallery: "+e.message); }
}
function visiblePhotos() {
  const term=$("searchInput").value.toLowerCase(), sort=$("sortSelect").value, filter=$("albumFilter").value;
  let list=photos.filter(p=>(!filter||p.album_id===filter) && (!term||`${p.file_name||""} ${p.mime_type||""}`.toLowerCase().includes(term)));
  if(sort==="oldest") list.reverse();
  if(sort==="name") list.sort((a,b)=>(a.file_name||"").localeCompare(b.file_name||""));
  if(activeAlbum) list=list.filter(p=>p.album_id===activeAlbum);
  return list;
}
function render() {
  $("userEmail").textContent=currentUser.email||"Gallery member";
  $("userAvatar").textContent=(currentUser.email||"M").charAt(0).toUpperCase();
  $("pageTitle").textContent=currentView==="private"?"My private gallery":currentView==="shared"?"Shared gallery":"Favourites";
  $("sectionEyebrow").textContent=currentView==="shared"?"MEMORIES WITH YOUR CIRCLE":"YOUR PERSONAL SPACE";
  $("sharedTools").classList.toggle("hidden",currentView!=="shared");
  $("albumSection").classList.toggle("hidden",currentView==="favorites");
  $("mediaHeading").textContent=activeAlbum?(albums.find(a=>a.id===activeAlbum)?.name||"Album"):"All memories";
  $("albumCount").textContent=`${albums.length} albums`;
  $("mediaCount").textContent=`${visiblePhotos().length} items`;
  $("albumFilter").innerHTML='<option value="">All albums</option>'+albums.map(a=>`<option value="${a.id}">${escapeHtml(a.name)}</option>`).join("");
  $("albumGrid").innerHTML=albums.map(a=>`<button class="album-card ${activeAlbum===a.id?"selected":""}" data-album="${a.id}"><span class="album-icon">▤</span><span><strong>${escapeHtml(a.name)}</strong><small>${photos.filter(p=>p.album_id===a.id).length} memories</small></span></button>`).join("");
  $("mediaGrid").innerHTML=visiblePhotos().map(p=>`<article class="media-card"><div class="media-thumb" data-open="${p.id}">${p.mime_type?.startsWith("video/")?'<div class="video-placeholder">▶</div>':`<img loading="lazy" alt="" src="${escapeHtml(p.signed_url||"")}">`}</div><div class="media-info"><div><strong>${escapeHtml(p.file_name||"Untitled")}</strong><small>${new Date(p.created_at).toLocaleDateString()}</small></div><div class="media-buttons"><button class="icon-button" data-fav="${p.id}" title="Favourite" ${currentView==="shared"&&p.user_id!==currentUser.id?"disabled":""}>${p.is_favorite?"♥":"♡"}</button><button class="icon-button danger" data-delete="${p.id}" title="Delete" ${currentView==="shared"&&p.user_id!==currentUser.id?"disabled":""}>×</button></div></div></article>`).join("");
  $("emptyState").classList.toggle("hidden",visiblePhotos().length>0);
  $("mediaGrid").classList.toggle("hidden",visiblePhotos().length===0);
  document.querySelectorAll(".nav-item[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===currentView));
}
async function addSignedUrls() {
  const paths=photos.map(p=>p.file_path).filter(Boolean);
  if(!paths.length)return;
  const result=await Promise.all(photos.map(async p=>{
    const {data,error}=await supabaseClient.storage.from(BUCKET).createSignedUrl(p.file_path,3600);
    return {...p,signed_url:error?null:data?.signedUrl};
  }));
  photos=result;
}
async function refresh() { await loadData(); await addSignedUrls(); render(); }
async function createAlbum() {
  const name=$("albumName").value.trim(); if(!name)return;
  const shared=currentView==="shared";
  const group=sharedGroups[0];
  if(shared&&!group)return notify("Create a shared space or join one first.");
  const row={user_id:currentUser.id,name,visibility:shared?"shared":"private",group_id:shared?group.id:null};
  const {error}=await supabaseClient.from("albums").insert(row);
  if(error) return notify(error.message);
  $("albumDialog").close(); $("albumName").value=""; notify("Album created."); await refresh();
}
async function uploadFiles(files) {
  if(!files.length)return;
  const shared=currentView==="shared", group=sharedGroups[0];
  if(shared&&!group)return notify("Create or join a shared space before uploading.");
  for(const file of files) {
    if(file.size>50*1024*1024){notify(`${file.name} is larger than 50 MB and was skipped.`);continue;}
    if(!file.type.startsWith("image/")&&!file.type.startsWith("video/")){notify(`${file.name} is not an image or video.`);continue;}
    const folder=shared?group.id:currentUser.id;
    const path=`${folder}/${shared?"shared":"private"}/${crypto.randomUUID()}-${file.name.replace(/[^\w.\-]/g,"_")}`;
    const {error:uploadError}=await supabaseClient.storage.from(BUCKET).upload(path,file,{contentType:file.type,upsert:false});
    if(uploadError){notify(`Upload failed: ${uploadError.message}`);continue;}
    const row={user_id:currentUser.id,file_path:path,file_name:file.name,mime_type:file.type,visibility:shared?"shared":"private",group_id:shared?group.id:null};
    const {error:insertError}=await supabaseClient.from("photos").insert(row);
    if(insertError){await supabaseClient.storage.from(BUCKET).remove([path]);notify(`Photo record failed: ${insertError.message}`);}
  }
  $("fileInput").value=""; notify("Upload process finished."); await refresh();
}
async function toggleFavorite(id) {
  const p=photos.find(x=>x.id===id); if(!p)return;
  const {error}=await supabaseClient.from("photos").update({is_favorite:!p.is_favorite}).eq("id",id);
  if(error)return notify(error.message); await refresh();
}
async function deletePhoto(id) {
  if(!confirm("Delete this photo or video permanently?"))return;
  const p=photos.find(x=>x.id===id); if(!p)return;
  const {error}=await supabaseClient.from("photos").delete().eq("id",id);
  if(error)return notify(error.message);
  const {error:storageError}=await supabaseClient.storage.from(BUCKET).remove([p.file_path]);
  if(storageError)notify("Record deleted, but file cleanup failed: "+storageError.message); else notify("Memory deleted.");
  await refresh();
}
async function createShared() {
  const name=prompt("Name your shared space (for example, Family Gallery):"); if(!name?.trim())return;
  const {data,error}=await supabaseClient.rpc("create_shared_gallery",{gallery_name:name.trim()});
  if(error)return notify(error.message);
  await refresh(); const code=data?.invite_code;
  if(code){prompt("Share this invite code with members:",code);notify("Shared space created.");}
}
async function joinShared() {
  const code=$("inviteCode").value.trim(); if(!code)return notify("Enter an invite code.");
  const {error}=await supabaseClient.rpc("join_shared_gallery",{code_input:code});
  if(error)return notify(error.message);
  $("inviteCode").value="";notify("You joined the shared gallery.");await refresh();
}
function openMedia(id) {
  const p=photos.find(x=>x.id===id);if(!p)return;
  const dlg=$("lightbox"),content=$("lightboxContent");
  if(p.mime_type?.startsWith("video/"))content.innerHTML=`<video controls autoplay src="${escapeHtml(p.signed_url)}"></video>`;
  else content.innerHTML=`<img src="${escapeHtml(p.signed_url)}" alt="${escapeHtml(p.file_name)}">`;
  $("lightboxCaption").textContent=p.file_name||"";
  dlg.showModal();
}
function subscribeRealtime() {
  if(realtimeChannel)supabaseClient.removeChannel(realtimeChannel);
  realtimeChannel=supabaseClient.channel("gallery-live-"+currentUser.id)
    .on("postgres_changes",{event:"*",schema:"public",table:"photos"},()=>refresh())
    .on("postgres_changes",{event:"*",schema:"public",table:"albums"},()=>refresh())
    .subscribe();
}
async function startApp(user) { currentUser=user;showApp();await refresh();subscribeRealtime(); }
function bindEvents() {
  $("authForm").addEventListener("submit",authSubmit);
  $("toggleAuth").addEventListener("click",()=>setAuthMode(!isSignup));
  $("forgotPassword").addEventListener("click",forgotPassword);
  $("signOut").addEventListener("click",signOut);
  $("newAlbum").addEventListener("click",()=>{if(currentView==="favorites")return; $("albumDialog").showModal();});
  $("albumForm").addEventListener("submit",e=>{if(e.submitter?.id==="saveAlbum"){e.preventDefault();createAlbum();}});
  $("fileInput").addEventListener("change",e=>uploadFiles([...e.target.files]));
  $("searchInput").addEventListener("input",render);$("sortSelect").addEventListener("change",render);$("albumFilter").addEventListener("change",e=>{activeAlbum=null;render();});
  document.querySelectorAll(".nav-item[data-view]").forEach(b=>b.addEventListener("click",async()=>{currentView=b.dataset.view;activeAlbum=null;await refresh();}));
  $("albumGrid").addEventListener("click",e=>{const b=e.target.closest("[data-album]");if(b){activeAlbum=b.dataset.album;render();}});
  $("mediaGrid").addEventListener("click",e=>{const open=e.target.closest("[data-open]"),fav=e.target.closest("[data-fav]"),del=e.target.closest("[data-delete]");if(open)openMedia(open.dataset.open);if(fav)toggleFavorite(fav.dataset.fav);if(del)deletePhoto(del.dataset.delete);});
  $("createShared").addEventListener("click",createShared);$("joinShared").addEventListener("click",joinShared);
  $("closeLightbox").addEventListener("click",()=>$("lightbox").close());
}
async function init() {
  bindEvents();setAuthMode(false);
  if(!configured()){showAuth();notify("Add your Supabase URL and publishable key in script.js first.");return;}
  supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  const {data:{session}}=await supabaseClient.auth.getSession();
  if(session)await startApp(session.user);else showAuth();
  supabaseClient.auth.onAuthStateChange(async(_event,session)=>{if(session)await startApp(session.user);else{currentUser=null;showAuth();}});
}
document.addEventListener("DOMContentLoaded",init);
