/* Studio Job Tracker — connection to Supabase (login, studios, jobs, team, settings).
   The page script talks to `Backend` only; nothing else in the app knows about Supabase. */
(function(){
  const cfg = window.APP_CONFIG || {};
  const PRIVATE = ['total','payments','phone','link'];   // owner/admin only — kept in job_private
  let sb = null, session = null, studio = null, role = null, myMemberId = null, members = [], stored = new Map();

  function client(){
    if(sb) return sb;
    if(!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY || /YOUR-/.test(cfg.SUPABASE_URL)) throw {code:'not_configured'};
    if(!window.supabase || !window.supabase.createClient) throw {code:'offline'};
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {auth:{persistSession:true, autoRefreshToken:true}});
    return sb;
  }
  const must = r => { if(r.error) throw r.error; return r.data; };

  /* ---------- login ---------- */
  async function getSession(){ const {data} = await client().auth.getSession(); session = data.session; return session; }
  function onAuth(cb){ client().auth.onAuthStateChange((ev, s)=>{ session = s; cb(ev, s); }); }
  async function signIn(email, password){ const r = await client().auth.signInWithPassword({email, password}); if(r.error) throw r.error; session = r.data.session; return session; }
  async function signUp(email, password){
    const r = await client().auth.signUp({email, password, options:{emailRedirectTo: location.origin + location.pathname}});
    if(r.error) throw r.error; session = r.data.session; return {session, needsConfirm: !r.data.session};
  }
  async function resetPassword(email){ const r = await client().auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname + '#reset'}); if(r.error) throw r.error; }
  async function setPassword(password){ const r = await client().auth.updateUser({password}); if(r.error) throw r.error; }
  async function signOut(){ try{ await client().auth.signOut(); }catch(e){} session = null; studio = null; role = null; try{ localStorage.removeItem('sjt_studio'); }catch(e){} }

  /* ---------- studios ---------- */
  async function myStudios(){
    try{ await client().rpc('claim_invites'); }catch(e){}
    const uid = session && session.user.id;
    const rows = must(await client().from('members').select('id, role, studio_id, studios(id, name, order_prefix, plan)').eq('user_id', uid));
    return rows.filter(r=>r.studios && r.role!=='contact').map(r=>({id:r.studios.id, name:r.studios.name, prefix:r.studios.order_prefix, plan:r.studios.plan, role:r.role, memberId:r.id}));
  }
  async function createStudio(name, myName, prefix){ return must(await client().rpc('create_studio', {p_name:name, p_my_name:myName, p_prefix:prefix})); }
  function useStudio(s){ studio = s; role = s.role; myMemberId = s.memberId; try{ localStorage.setItem('sjt_studio', s.id); }catch(e){} }
  async function renameStudio(name, prefix){
    must(await client().from('studios').update({name, order_prefix:prefix}).eq('id', studio.id));
    studio.name = name; studio.prefix = prefix;
  }
  const isAdmin = () => role==='owner' || role==='admin';

  /* ---------- team (members table) ---------- */
  async function loadTeam(){
    const rows = must(await client().from('members').select('id, user_id, email, name, phone, role, job_role').eq('studio_id', studio.id).order('created_at'));
    members = rows;
    return rows.map(r=>({id:r.id, name:r.name, phone:r.phone||'', email:r.email||'', role:r.job_role||'', access:r.role, linked:!!r.user_id, userId:r.user_id, me: r.id===myMemberId}));
  }
  async function saveMember(m){
    const row = {name:m.name, phone:m.phone||null, email:(m.email||'').trim().toLowerCase()||null, job_role:m.role||null};
    if(m.access && m.access!=='owner') row.role = m.access;
    if(m.id && !String(m.id).startsWith('new')) must(await client().from('members').update(row).eq('id', m.id));
    else must(await client().from('members').insert({...row, studio_id: studio.id, role: row.role || 'contact'}));
  }
  async function deleteMember(id){ must(await client().from('members').delete().eq('id', id)); }

  // logins of crew named in a job's Photographer / Editor box get to see that job
  function assigneesFor(job){
    const t = ' ' + [job.photographer, job.editor].join(' ').toLowerCase().replace(/[^a-z0-9ఀ-౿]+/g,' ') + ' ';
    return members.filter(m=>m.user_id && m.role==='crew').filter(m=>{ const f = String(m.name).toLowerCase().trim().split(/\s+/)[0]; return f && t.includes(' '+f+' '); }).map(m=>m.user_id);
  }

  /* ---------- jobs ---------- */
  async function loadJobs(){
    const base = must(await client().from('jobs').select('id, data, assignees').eq('studio_id', studio.id));
    stored = new Map(base.map(r=>[r.id, (r.assignees||[]).slice().sort().join(',')]));
    let priv = [];
    if(isAdmin()) priv = must(await client().from('job_private').select('job_id, data').eq('studio_id', studio.id));
    const pm = new Map(priv.map(p=>[p.job_id, p.data]));
    return base.map(r=>({id:r.id, ...r.data, ...(pm.get(r.id)||{})}));
  }
  async function saveJob(id, data){
    const pub = {}, prv = {};
    for(const [k,v] of Object.entries(data)) (PRIVATE.includes(k) ? prv : pub)[k] = v;
    const row = {studio_id: studio.id, id, data: pub};
    if(isAdmin()) row.assignees = assigneesFor(data);
    if(isAdmin()){
      must(await client().from('jobs').upsert(row)); stored.set(id, row.assignees.slice().sort().join(','));
      must(await client().from('job_private').upsert({studio_id: studio.id, job_id: id, data: prv}));
    } else {
      must(await client().from('jobs').update({data: pub}).eq('studio_id', studio.id).eq('id', id));
    }
  }
  // after team changes (someone given Crew access, or signs in for the first time),
  // make sure each job is visible to exactly the crew named on it
  async function syncAssignees(list){
    if(!isAdmin()) return 0; let n = 0;
    for(const j of list){
      const want = assigneesFor(j).slice().sort();
      if(stored.has(j.id) && stored.get(j.id) !== want.join(',')){
        try{ must(await client().from('jobs').update({assignees: want}).eq('studio_id', studio.id).eq('id', j.id)); stored.set(j.id, want.join(',')); n++; }catch(e){}
      }
    }
    return n;
  }
  async function deleteJob(id){ must(await client().from('jobs').delete().eq('studio_id', studio.id).eq('id', id)); }

  // live updates: any change to this studio's jobs reloads the list (debounced)
  function watchJobs(onChange){
    let t = null; const kick = ()=>{ clearTimeout(t); t = setTimeout(onChange, 350); };
    const ch = client().channel('studio-' + studio.id)
      .on('postgres_changes', {event:'*', schema:'public', table:'jobs', filter:'studio_id=eq.' + studio.id}, kick);
    if(isAdmin()) ch.on('postgres_changes', {event:'*', schema:'public', table:'job_private', filter:'studio_id=eq.' + studio.id}, kick);
    ch.on('postgres_changes', {event:'*', schema:'public', table:'members', filter:'studio_id=eq.' + studio.id}, kick);
    ch.on('postgres_changes', {event:'*', schema:'public', table:'reminders', filter:'studio_id=eq.' + studio.id}, kick);
    ch.subscribe();
    // also refresh when the app comes back to the screen (phones pause sockets in the background)
    document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible') kick(); });
    return ()=>client().removeChannel(ch);
  }

  /* ---------- reminders (shared with the studio's team) ---------- */
  async function loadReminders(){
    const rows = must(await client().from('reminders').select('id, data').eq('studio_id', studio.id));
    return rows.map(r=>({id:r.id, ...r.data}));
  }
  async function saveReminder(r){ const {id, ...data} = r; must(await client().from('reminders').upsert({studio_id: studio.id, id, data})); }
  async function deleteReminder(id){ must(await client().from('reminders').delete().eq('studio_id', studio.id).eq('id', id)); }

  /* ---------- assistant ---------- */
  const assistantUrl = () => cfg.ASSISTANT_URL || (cfg.SUPABASE_URL.replace(/\/$/,'') + '/functions/v1/assistant');
  async function accessToken(){ const {data} = await client().auth.getSession(); return data.session ? data.session.access_token : ''; }
  async function assistantReady(){
    try{
      const tok = await accessToken();
      const r = await fetch(assistantUrl() + '?ping=1', {cache:'no-store', headers: {Authorization: 'Bearer ' + tok, apikey: cfg.SUPABASE_ANON_KEY}});
      if(!r.ok) return false; const d = await r.json(); return !!(d && d.ready);
    }catch(e){ return false; }
  }

  /* ---------- settings ---------- */
  async function getMeta(key){ const r = must(await client().from('meta').select('data').eq('studio_id', studio.id).eq('key', key).maybeSingle()); return r ? r.data : null; }
  async function setMeta(key, data){ must(await client().from('meta').upsert({studio_id: studio.id, key, data})); }

  window.Backend = {
    PRIVATE, client, getSession, onAuth, signIn, signUp, resetPassword, setPassword, signOut,
    myStudios, createStudio, useStudio, renameStudio,
    get studio(){ return studio; }, get role(){ return role; }, get user(){ return session && session.user; }, isAdmin,
    loadTeam, saveMember, deleteMember, loadJobs, saveJob, deleteJob, syncAssignees, loadReminders, saveReminder, deleteReminder, accessToken, assistantReady, assistantUrl, watchJobs, getMeta, setMeta
  };
})();
