'use strict';

/* ─── CONSTANTS ─── */
const CATS = {
  health:        { label:'Health',        icon:'💪', color:'#4ade80' },
  mindset:       { label:'Mindset',       icon:'🧠', color:'#a78bfa' },
  wealth:        { label:'Wealth',        icon:'💰', color:'#fbbf24' },
  relationships: { label:'Relationships', icon:'❤️',  color:'#fb7185' },
  career:        { label:'Career',        icon:'🚀', color:'#38bdf8' },
  hobbies:       { label:'Hobbies',       icon:'🎯', color:'#fb923c' },
};

const QUOTES = [
  { text:"We are what we repeatedly do. Excellence, then, is not an act, but a habit.", author:"Aristotle" },
  { text:"Discipline is the bridge between goals and accomplishment.", author:"Jim Rohn" },
  { text:"The secret of your future is hidden in your daily routine.", author:"Mike Murdock" },
  { text:"Motivation is what gets you started. Habit is what keeps you going.", author:"Jim Ryun" },
  { text:"Chains of habit are too light to be felt until they are too heavy to be broken.", author:"Warren Buffett" },
  { text:"You'll never change your life until you change something you do daily.", author:"John C. Maxwell" },
  { text:"Success is the sum of small efforts, repeated day in and day out.", author:"Robert Collier" },
  { text:"I fear not the man who has practiced 10,000 kicks once, but I fear the man who has practiced one kick 10,000 times.", author:"Bruce Lee" },
];

/* Category-targeted quotes shown when that category scored lowest yesterday */
const CAT_QUOTES = {
  health:[
    { text:"Take care of your body. It's the only place you have to live.", author:"Jim Rohn", cat:"Health" },
    { text:"Those who think they have no time for exercise will sooner or later have to find time for illness.", author:"Edward Stanley", cat:"Health" },
    { text:"Physical fitness is not only one of the most important keys to a healthy body — it is the basis of dynamic and creative intellectual activity.", author:"JFK", cat:"Health" },
  ],
  mindset:[
    { text:"The mind is everything. What you think, you become.", author:"Buddha", cat:"Mindset" },
    { text:"You have power over your mind, not outside events. Realize this, and you will find strength.", author:"Marcus Aurelius", cat:"Mindset" },
    { text:"Whether you think you can, or you think you can't — you're right.", author:"Henry Ford", cat:"Mindset" },
  ],
  wealth:[
    { text:"An investment in knowledge pays the best interest.", author:"Benjamin Franklin", cat:"Wealth" },
    { text:"Formal education will make you a living; self-education will make you a fortune.", author:"Jim Rohn", cat:"Wealth" },
    { text:"It's not your salary that makes you rich, it's your spending habits.", author:"Charles A. Jaffe", cat:"Wealth" },
  ],
  relationships:[
    { text:"The quality of your life is the quality of your relationships.", author:"Tony Robbins", cat:"Relationships" },
    { text:"You are the average of the five people you spend the most time with.", author:"Jim Rohn", cat:"Relationships" },
    { text:"Connection is the energy that exists between people when they feel seen, heard and valued.", author:"Brené Brown", cat:"Relationships" },
  ],
  career:[
    { text:"The only way to do great work is to love what you do.", author:"Steve Jobs", cat:"Career" },
    { text:"Hard work beats talent when talent doesn't work hard.", author:"Tim Notke", cat:"Career" },
    { text:"Don't watch the clock; do what it does. Keep going.", author:"Sam Levenson", cat:"Career" },
  ],
  hobbies:[
    { text:"Play is the highest form of research.", author:"Albert Einstein", cat:"Hobbies" },
    { text:"To practice any art, no matter how well or badly, is a way to make your soul grow.", author:"Kurt Vonnegut", cat:"Hobbies" },
    { text:"The more I practice, the luckier I get.", author:"Gary Player", cat:"Hobbies" },
  ],
};

const FALLBACK_SUGGESTIONS = [
  { habit_name:'Read 10 pages of a technical book', suggested_category:'mindset' },
  { habit_name:'Drink 2 litres of water', suggested_category:'health' },
  { habit_name:'Exercise for 20 minutes', suggested_category:'health' },
];

/* ─── STORAGE KEYS ─── */
const KEY_STATE    = 'lifeTracker_v4';
const KEY_IDENTITY  = 'lifeTracker_identity';
const KEY_APIKEY    = 'lifeTracker_apiKey';
const KEY_THEME     = 'lifeTracker_theme';
const CLAUDE_MODEL  = 'claude-haiku-4-5-20251001';

/* ─── THEME ─── */
function loadTheme() {
  const saved = localStorage.getItem(KEY_THEME);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function setTheme(t) { localStorage.setItem(KEY_THEME, t); }
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.textContent = t === 'dark' ? '☀️ Toggle Light Mode' : '🌙 Toggle Dark Mode';
}

/* ─── IDENTITY ─── */
function loadIdentity() {
  try { const r = localStorage.getItem(KEY_IDENTITY); return r ? JSON.parse(r) : null; }
  catch { return null; }
}
function saveIdentity(p) { localStorage.setItem(KEY_IDENTITY, JSON.stringify(p)); }

/* ─── STATE  (v4 schema) ───
   effort: { [id]: number(0-100) | 'rest' }
   heatmap: { 'YYYY-MM-DD': { overall, cats:{}, habits:{} } }
*/
function todayKey() { return new Date().toISOString().slice(0,10); }

function freshState() {
  return { habits:[], effort:{}, lastDate:todayKey(),
           habitOrder:[], heatmap:{}, notes:{}, archivedLifetimePoints:0, celebrated100:false };
}

function applyDefaults(s) {
  s.heatmap               = s.heatmap               ?? {};
  s.habitOrder            = s.habitOrder            ?? (s.habits||[]).map(h=>h.id);
  s.notes                 = s.notes                 ?? {};
  s.archivedLifetimePoints= s.archivedLifetimePoints ?? 0;
  s.celebrated100         = s.celebrated100         ?? false;
  s.habits = (s.habits||[]).map(h => ({ ...h, archived: h.archived ?? false }));
  const idSet = new Set(s.habits.map(h=>h.id));
  s.habitOrder = (s.habitOrder||[]).filter(id => idSet.has(id));
  return s;
}

/* ─── NOTES ─── */
function getNote(habitId, dateKey) {
  return (state.notes?.[habitId]?.[dateKey]) || '';
}
function setNote(habitId, dateKey, text) {
  if (!state.notes) state.notes = {};
  if (!state.notes[habitId]) state.notes[habitId] = {};
  const trimmed = (text || '').trim();
  if (trimmed) state.notes[habitId][dateKey] = trimmed;
  else delete state.notes[habitId][dateKey];
  saveState();
}
function hasNoteToday(habitId) {
  return !!getNote(habitId, todayKey());
}
function collectRecentNotes(days = 7) {
  const out = [];
  const today = new Date();
  const habitMap = Object.fromEntries(state.habits.map(h => [h.id, h.name]));
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const dk = d.toISOString().slice(0,10);
    Object.keys(state.notes || {}).forEach(hid => {
      const txt = state.notes[hid]?.[dk];
      if (txt) out.push(`${dk} · ${habitMap[hid] || 'unknown'}: ${txt}`);
    });
  }
  return out.join('\n');
}

function loadState() {
  try {
    const raw4 = localStorage.getItem(KEY_STATE);
    if (raw4) return applyDefaults(JSON.parse(raw4));
    const raw3 = localStorage.getItem('lifeTracker_v3');
    if (raw3) {
      const o = JSON.parse(raw3);
      return applyDefaults({
        habits:   (o.habits||[]).map(h=>({...h,archived:false})),
        effort:   o.effort  || {},
        lastDate: o.lastDate|| todayKey(),
      });
    }
    return freshState();
  } catch { return freshState(); }
}

let state = loadState();
function saveState() { localStorage.setItem(KEY_STATE, JSON.stringify(state)); }

function checkNewDay() {
  const today = todayKey();
  if (state.lastDate !== today) {
    if (state.habits.some(h => !h.archived && state.effort[h.id] !== undefined)) {
      _snapshotDay(state.lastDate);
    }
    state.effort        = {};
    state.lastDate      = today;
    state.celebrated100 = false;
    saveState();
  }
}

/* ─── API KEY ─── */
function getApiKey() { return localStorage.getItem(KEY_APIKEY) || ''; }
function setApiKey(k) { k ? localStorage.setItem(KEY_APIKEY,k) : localStorage.removeItem(KEY_APIKEY); }

function refreshKeyUI(forceOpen=false) {
  const key   = getApiKey();
  const panel = document.getElementById('api-key-panel');
  const eBtn  = document.getElementById('edit-key-btn');
  const inp   = document.getElementById('api-key-input');
  if (key && !forceOpen) {
    panel.classList.remove('visible'); eBtn.classList.add('visible'); inp.value = key;
  } else {
    panel.classList.add('visible'); eBtn.classList.remove('visible');
    if (!key) inp.value = '';
    setTimeout(()=>inp.focus(),80);
  }
}

document.getElementById('save-key-btn').addEventListener('click',()=>{
  const val = document.getElementById('api-key-input').value.trim();
  if (val && !val.startsWith('sk-ant-')) { showToast('⚠️ Key must start with sk-ant-'); return; }
  setApiKey(val); refreshKeyUI();
  if (val) { showToast('🔑 API key saved!'); generateSuggestions(); }
  else showToast('🗑️ API key removed.');
});
document.getElementById('api-key-input').addEventListener('keydown', e=>{
  if (e.key==='Enter')  document.getElementById('save-key-btn').click();
  if (e.key==='Escape') document.getElementById('dismiss-key-btn').click();
});
document.getElementById('edit-key-btn').addEventListener('click',()=>refreshKeyUI(true));
document.getElementById('dismiss-key-btn').addEventListener('click',()=>refreshKeyUI(false));

/* ─── SETTINGS PANEL ─── */
document.getElementById('settings-btn').addEventListener('click',e=>{
  e.stopPropagation();
  document.getElementById('settings-panel').classList.toggle('open');
});
document.addEventListener('click',()=>document.getElementById('settings-panel').classList.remove('open'));
document.getElementById('settings-panel').addEventListener('click',e=>e.stopPropagation());
document.getElementById('export-btn').addEventListener('click',exportData);
document.getElementById('import-trigger-btn').addEventListener('click',()=>document.getElementById('import-file').click());
document.getElementById('import-file').addEventListener('change',function(){ importData(this); });

function updateArchivedDisplay() {
  const el = document.getElementById('archived-pts-display');
  if (el) el.textContent = (state.archivedLifetimePoints||0).toLocaleString();
}

/* ─── EXPORT / IMPORT ─── */
function exportData() {
  const payload = { version:4, exportedAt:new Date().toISOString(), state, identity:loadIdentity() };
  const blob = new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'),{ href:url, download:`life-tracker-${todayKey()}.json` });
  a.click(); URL.revokeObjectURL(url);
  showToast('📤 Data exported!');
}

function importData(input) {
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data || typeof data !== 'object') throw new Error('Bad format');
      if (data.state && typeof data.state === 'object') {
        state = applyDefaults({ ...data.state, celebrated100:false });
        saveState();
      }
      if (data.identity && typeof data.identity === 'object') saveIdentity(data.identity);
      render(); refreshIdentityPill(); updateArchivedDisplay();
      showToast('📥 Data imported successfully!');
    } catch (err) {
      showToast('❌ Import failed — invalid backup file.');
      console.error('Import error:',err);
    }
  };
  reader.readAsText(file);
  input.value = '';
}

/* ─── CONTEXTUAL QUOTE ─── */
function getContextualQuote() {
  const d = new Date(); d.setDate(d.getDate()-1);
  const yd = state.heatmap?.[d.toISOString().slice(0,10)];
  if (yd && yd.cats) {
    let lowestCat=null, lowestScore=Infinity;
    Object.entries(yd.cats).forEach(([cat,score])=>{
      if (typeof score==='number' && score < lowestScore) {
        if (state.habits.some(h=>!h.archived && h.cat===cat)) { lowestScore=score; lowestCat=cat; }
      }
    });
    if (lowestCat && CAT_QUOTES[lowestCat]) {
      const pool = CAT_QUOTES[lowestCat];
      return pool[Math.floor(Math.random()*pool.length)];
    }
  }
  return QUOTES[Math.floor(Math.random()*QUOTES.length)];
}

function showOverlay() {
  const q = getContextualQuote();
  document.getElementById('ov-quote').textContent  = `"${q.text}"`;
  document.getElementById('ov-author').textContent = `— ${q.author}`;
  const cl = document.getElementById('ov-cat-label');
  cl.textContent = q.cat ? `Your ${q.cat} needs attention today.` : '';
  document.getElementById('loading-overlay').classList.add('visible');
}
function hideOverlay(){ document.getElementById('loading-overlay').classList.remove('visible'); }

/* ─── ANTHROPIC API ─── */
async function callClaude(system, user, maxTokens=350) {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  const res = await fetch('https://api.anthropic.com/v1/messages',{
    method:'POST',
    headers:{
      'Content-Type':'application/json',
      'x-api-key':apiKey,
      'anthropic-version':'2023-06-01',
      'anthropic-dangerous-direct-browser-access':'true',
    },
    body:JSON.stringify({ model:CLAUDE_MODEL, max_tokens:maxTokens, system, messages:[{role:'user',content:user}] }),
  });
  if (!res.ok) {
    const err = await res.json().catch(()=>({}));
    if (res.status===401) showToast('❌ Invalid API key — click ⚙️ Edit API Key to fix it.');
    throw new Error(`API ${res.status}: ${JSON.stringify(err)}`);
  }
  const data = await res.json().catch(()=>null);
  if (!data) throw new Error('Failed to parse API response body');
  const txt = data?.content?.[0]?.text;
  return (typeof txt === 'string') ? txt.trim() : '';
}

/* ─── AI SCORING ─── */
async function scoreHabit(name, category) {
  if (!getApiKey()) return 50;
  const profile = loadIdentity();
  const cat     = CATS[category]?.label || category;
  const system  = `You are a precision life-alignment scoring engine. Scores must be highly differentiated.
User Identity:
- Current State: "${profile.current}"
- Future State: "${profile.future}"
- Core Motive: "${profile.motive}"
Rules (be strict):
• 85-100: DIRECTLY tied to Future State
• 50-84: clear but indirect benefit
• 20-49: tangentially related
• 1-19: mostly irrelevant
Return ONLY valid JSON, no markdown: {"importance_score":<integer 1-100>}`;
  const user = `Habit: "${name}"\nCategory: ${cat}`;
  try {
    const text = await callClaude(system, user, 60);
    if (!text) return 50;
    // Strip any markdown fences, then extract JSON object
    const stripped = text.replace(/```[a-z]*/gi,'').replace(/```/g,'').trim();
    const match    = stripped.match(/\{[\s\S]*?\}/);
    if (!match) throw new Error('No JSON object in: '+text.slice(0,80));
    const parsed = JSON.parse(match[0]);
    const score  = parseInt(parsed.importance_score, 10);
    if (isNaN(score)||score<1||score>100) throw new Error('Out of range: '+score);
    return score;
  } catch (err) { console.warn('Scoring error:',err); return null; }
}

async function analyzeHabitFull(name, category) {
  const fallback = {
    importance_score: 50,
    development_value_per_100_effort: Math.max(1000, Math.round(getTotalRequiredPoints() * 0.00001)),
    milestone_weights: [],
    development_reason: 'Fallback value; AI analysis unavailable.'
  };
  if (!getApiKey()) return fallback;
  const id = loadIdentity() || {};
  const cat = CATS[category]?.label || category;
  const blueprint = id.invisible_blueprint || [];
  const system = `You are a precise life-alignment and dream-progress analyst.
The user has a declared dream and a 10-milestone blueprint. Analyze the given habit ONCE and return ONLY valid JSON — no markdown — with exactly four keys:
1. "importance_score": integer 1-100. How much this habit contributes to the daily life-alignment score.
   85-100: directly builds Future State; 50-84: clear indirect benefit; 20-49: tangential; 1-19: mostly irrelevant.
2. "development_value_per_100_effort": integer. Points toward the dream earned when this habit is logged at 100% effort.
   Scale this to total_required_points=${id.total_required_points||1000000000}. A powerful identity-changing habit might give ~0.002% of total per day; a minor habit ~0.0001%. Never let one habit move the dream more than 0.01% per day.
3. "milestone_weights": array of objects {"milestone_index":0-9,"weight":integer}. Which milestones does this habit advance? Weights should sum to 100. Only include milestones genuinely affected.
4. "development_reason": one sentence explaining the score and value.
User profile — Current: "${id.current||''}" | Future: "${id.future||''}" | Motive: "${id.motive||''}"${id.testimony?` | Testimony: "${id.testimony}"`:''}
Blueprint: ${JSON.stringify(blueprint.map((m,i)=>({i,name:m.name,pts:m.importance_points})))}`;
  const user = `Habit: "${name}"\nCategory: ${cat}`;
  try {
    const raw = await callClaude(system, user, 300);
    if (!raw||!raw.trim()) throw new Error('Empty response');
    const jsonStr = (raw.match(/\{[\s\S]*\}/) || [])[0];
    if (!jsonStr) throw new Error('No JSON found');
    const p = JSON.parse(jsonStr);
    return {
      importance_score: (Number.isInteger(p.importance_score)&&p.importance_score>=1&&p.importance_score<=100)?p.importance_score:50,
      development_value_per_100_effort: (Number.isInteger(p.development_value_per_100_effort)&&p.development_value_per_100_effort>0)?p.development_value_per_100_effort:fallback.development_value_per_100_effort,
      milestone_weights: Array.isArray(p.milestone_weights)?p.milestone_weights:[],
      development_reason: p.development_reason||fallback.development_reason
    };
  } catch(err) { console.warn('analyzeHabitFull error:',err); return fallback; }
}

/* ─── AI SUGGESTIONS ─── */
let suggestions = [];

async function generateSuggestions() {
  const btn = document.getElementById('regen-btn');
  btn.disabled=true; btn.classList.add('spinning');
  renderSuggestionsLoading();
  if (!getApiKey()) {
    suggestions=[...FALLBACK_SUGGESTIONS]; renderSuggestions(suggestions);
    btn.disabled=false; btn.classList.remove('spinning'); return;
  }
  const profile = loadIdentity();
  const system  = `You are a world-class life coach specialising in high performance.
User:
- Current State: "${profile.current}"
- Future State: "${profile.future}"
- Motive: "${profile.motive}"
Generate exactly 3 highly specific, actionable daily habits that directly serve the Future State. Vary the categories.
Return ONLY a valid JSON array, no markdown:
[{"habit_name":"<habit>","suggested_category":"<health|mindset|wealth|relationships|career|hobbies>"},{"habit_name":"<habit>","suggested_category":"<cat>"},{"habit_name":"<habit>","suggested_category":"<cat>"}]`;
  try {
    const text = await callClaude(system,'Generate 3 personalised daily habits.',400);
    if (!text) throw new Error('Empty response');
    const cleaned = text.replace(/```[a-z]*/gi,'').replace(/```/g,'').trim();
    const match   = cleaned.match(/\[[\s\S]*\]/);
    if (!match) throw new Error('No JSON array in: '+text.slice(0,200));
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed)||parsed.length===0) throw new Error('Empty array');
    suggestions = parsed.slice(0,3)
      .map(s=>({ habit_name:String(s.habit_name||'').trim().slice(0,100),
                 suggested_category:CATS[s.suggested_category]?s.suggested_category:'mindset' }))
      .filter(s=>s.habit_name.length>0);
    if (!suggestions.length) throw new Error('All filtered');
    renderSuggestions(suggestions);
  } catch(err) {
    console.warn('Suggestions fallback:',err);
    suggestions=[...FALLBACK_SUGGESTIONS]; renderSuggestions(suggestions);
  } finally { btn.disabled=false; btn.classList.remove('spinning'); }
}

function renderSuggestionsLoading() {
  document.getElementById('sug-container').innerHTML=`<div class="suggestions-grid">
    ${[1,2,3].map(()=>`<div class="skel-card"><div class="skel-line s"></div><div class="skel-line l"></div><div class="skel-line m"></div><div class="skel-line s"></div></div>`).join('')}
  </div>`;
}
function renderSuggestions(items) {
  const con=document.getElementById('sug-container');
  if (!items||!items.length){ con.innerHTML=`<div class="sug-notice"><span class="ni">⚠️</span>Couldn't generate suggestions. Click Regenerate to retry.</div>`; return; }
  con.innerHTML=`<div class="suggestions-grid">${items.map((s,i)=>{
    const cat=CATS[s.suggested_category]||CATS.mindset;
    return `<div class="sug-card" id="sug-card-${i}">
      <div class="sug-cat-label" style="color:${cat.color}">${cat.icon} ${cat.label}</div>
      <div class="sug-name">${escHtml(s.habit_name)}</div>
      <button class="btn-add-sug" data-sug-idx="${i}" data-sug-name="${escAttr(s.habit_name)}" data-sug-cat="${s.suggested_category}">
        <div class="s-spinner"></div>+ Add to tracker
      </button></div>`;
  }).join('')}</div>`;
}

document.getElementById('sug-container').addEventListener('click',async e=>{
  const btn=e.target.closest('.btn-add-sug');
  if (!btn||btn.disabled) return;
  const name=btn.dataset.sugName, cat=btn.dataset.sugCat, idx=parseInt(btn.dataset.sugIdx,10);
  btn.disabled=true; btn.classList.add('loading');
  await addHabitCore(name,cat);
  suggestions.splice(idx,1); renderSuggestions(suggestions);
  showToast(`✅ "${name.slice(0,28)}" added!`);
});
document.getElementById('regen-btn').addEventListener('click',generateSuggestions);

/* ─── STREAK DETECTION ───
   A habit "has a streak" if effort > 80% for 3+ consecutive days
   (checking today's current value + heatmap history).
*/
function getStreakCount(habitId) {
  let count=0;
  for (let i=0; i<14; i++) {
    const d=new Date(); d.setDate(d.getDate()-i);
    const dk=d.toISOString().slice(0,10);
    const effort = (i===0) ? state.effort[habitId]
                            : state.heatmap?.[dk]?.habits?.[habitId];
    if (typeof effort==='number' && effort>80) { count++; }
    else break; // streak broken
  }
  return count;
}
function hasStreak(id){ return getStreakCount(id)>=3; }

/* ─── WEIGHTED SCORE MATH ───
   Formula:
     score = MIN(100, ROUND( Σ(imp_i × eff_i/100 × mult_i) / Σ(imp_i) × 100 ))
   Where:
     - Rest habits are excluded from BOTH numerator and denominator
     - Unlogged habits contribute eff=0 (intentional drag)
     - Streak habits apply mult=1.2 (bonus)
*/
function getImportance(h){ return typeof h.score==='number' ? Math.max(1,h.score) : 50; }

function calcCategoryScore(habits) {
  const active=habits.filter(h=>!h.archived && state.effort[h.id]!=='rest');
  if (!active.length) return 0;
  const totalImp=active.reduce((s,h)=>s+getImportance(h),0);
  if (!totalImp) return 0;
  const earned=active.reduce((s,h)=>{
    const eff=typeof state.effort[h.id]==='number'?state.effort[h.id]:0;
    return s+getImportance(h)*eff/100*(hasStreak(h.id)?1.2:1.0);
  },0);
  return Math.min(100,Math.round(earned/totalImp*100));
}

function calcOverallScore() {
  const active=state.habits.filter(h=>!h.archived && state.effort[h.id]!=='rest');
  if (!active.length) return 0;
  const totalImp=active.reduce((s,h)=>s+getImportance(h),0);
  if (!totalImp) return 0;
  const earned=active.reduce((s,h)=>{
    const eff=typeof state.effort[h.id]==='number'?state.effort[h.id]:0;
    return s+getImportance(h)*eff/100*(hasStreak(h.id)?1.2:1.0);
  },0);
  return Math.min(100,Math.round(earned/totalImp*100));
}

/* ─── CONFETTI ─── */
function launchConfetti() {
  const canvas=document.createElement('canvas');
  canvas.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9998';
  canvas.width=window.innerWidth; canvas.height=window.innerHeight;
  document.body.appendChild(canvas);
  const ctx=canvas.getContext('2d');
  const colors=['#6366f1','#a855f7','#ec4899','#4ade80','#fbbf24','#38bdf8','#f97316'];
  const particles=Array.from({length:160},()=>({
    x:Math.random()*canvas.width, y:Math.random()*canvas.height*-1.2,
    vx:(Math.random()-0.5)*3, vy:Math.random()*3+1.5,
    r:Math.random()*6+2.5, color:colors[Math.floor(Math.random()*colors.length)],
    rot:Math.random()*360, rotV:(Math.random()-0.5)*8,
    shape:Math.random()>0.5?'rect':'circle',
  }));
  let frame=0; const TOTAL=220;
  function draw(){
    ctx.clearRect(0,0,canvas.width,canvas.height); frame++;
    const alpha=frame>TOTAL-50?(TOTAL-frame)/50:1;
    particles.forEach(p=>{
      p.x+=p.vx; p.y+=p.vy; p.vy+=0.06; p.rot+=p.rotV;
      if (p.y>canvas.height+20&&frame<TOTAL-50){ p.y=-20; p.x=Math.random()*canvas.width; p.vy=Math.random()*3+1.5; }
      ctx.save(); ctx.globalAlpha=Math.max(0,alpha); ctx.translate(p.x,p.y); ctx.rotate(p.rot*Math.PI/180); ctx.fillStyle=p.color;
      if (p.shape==='rect') ctx.fillRect(-p.r,-p.r*0.4,p.r*2,p.r*0.8);
      else { ctx.beginPath(); ctx.arc(0,0,p.r,0,Math.PI*2); ctx.fill(); }
      ctx.restore();
    });
    if (frame<TOTAL) requestAnimationFrame(draw); else canvas.remove();
  }
  draw();
}

/* ─── HEATMAP ─── */
function _snapshotDay(dateKey) {
  if (!state.heatmap) state.heatmap={};
  const active=state.habits.filter(h=>!h.archived);
  const overall=calcOverallScore();
  const cats={};
  Object.keys(CATS).forEach(k=>{ cats[k]=calcCategoryScore(active.filter(h=>h.cat===k)); });
  const habits={};
  active.forEach(h=>{ const e=state.effort[h.id]; if (e!==undefined) habits[h.id]=e; });
  state.heatmap[dateKey]={overall,cats,habits,development_points:getTodayDevelopmentPoints()};
}

function renderHeatmap() {
  const grid=document.getElementById('heatmap-grid');
  grid.innerHTML='';
  for (let i=29;i>=0;i--) {
    const d=new Date(); d.setDate(d.getDate()-i);
    const dk=d.toISOString().slice(0,10);
    const label=d.toLocaleDateString(undefined,{month:'short',day:'numeric'});
    let score=null;
    if (i===0) {
      const hasAny=state.habits.some(h=>!h.archived&&state.effort[h.id]!==undefined);
      if (hasAny) score=calcOverallScore();
    } else {
      score=state.heatmap?.[dk]?.overall??null;
    }
    const cell=document.createElement('div'); cell.className='hm-cell';
    if (score!==null) {
      const op=(0.12+score/100*0.88).toFixed(2);
      cell.style.background=`rgba(74,222,128,${op})`;
      cell.style.borderColor=`rgba(74,222,128,${Math.min(1,+op*1.4).toFixed(2)})`;
      cell.title=`${label}: ${score}%`;
    } else {
      cell.style.background='rgba(255,255,255,0.04)';
      cell.style.borderColor='rgba(255,255,255,0.06)';
      cell.title=`${label}: No data`;
    }
    grid.appendChild(cell);
  }
}

/* ─── HABIT DETAIL ─── */
function _longestStreak(habitId) {
  const dates = Object.keys(state.heatmap || {}).sort();
  let longest = 0, current = 0, prev = null;
  for (const dk of dates) {
    const eff = state.heatmap[dk]?.habits?.[habitId];
    const active = typeof eff === 'number' && eff > 0;
    if (active) {
      if (prev) {
        const a = new Date(prev), b = new Date(dk);
        const diff = Math.round((b - a) / 86400000);
        current = diff === 1 ? current + 1 : 1;
      } else current = 1;
      if (current > longest) longest = current;
      prev = dk;
    } else { current = 0; prev = null; }
  }
  return longest;
}

function _habitStats(habitId) {
  const efforts = [];
  Object.values(state.heatmap || {}).forEach(d => {
    const e = d?.habits?.[habitId];
    if (typeof e === 'number') efforts.push(e);
  });
  const todayEff = state.effort[habitId];
  if (typeof todayEff === 'number') efforts.push(todayEff);
  const habit = state.habits.find(h => h.id === habitId);
  const created = habit?.created ? new Date(habit.created) : null;
  const daysSinceCreated = created ? Math.max(1, Math.floor((Date.now() - created.getTime()) / 86400000) + 1) : efforts.length || 1;
  const completionRate = Math.round((efforts.length / daysSinceCreated) * 100);
  const avgEffort = efforts.length ? Math.round(efforts.reduce((a,b) => a+b, 0) / efforts.length) : 0;
  const buckets = [0, 0, 0, 0]; // 0-25, 25-50, 50-75, 75-100
  efforts.forEach(e => {
    const i = e < 25 ? 0 : e < 50 ? 1 : e < 75 ? 2 : 3;
    buckets[i]++;
  });
  return { completionRate: Math.min(100, completionRate), avgEffort, buckets, totalLogged: efforts.length };
}

function renderHabitDetail(habitId) {
  const habit = state.habits.find(h => h.id === habitId);
  if (!habit) { window._showView && window._showView('dashboard'); return; }
  const cat = CATS[habit.cat] || CATS.health;

  document.getElementById('detail-habit-name').textContent = habit.name;
  const catBadge = document.getElementById('detail-cat-badge');
  catBadge.textContent = `${cat.icon} ${cat.label}`;
  catBadge.style.background = `${cat.color}22`;
  catBadge.style.color = cat.color;
  const aiScore = document.getElementById('detail-ai-score');
  aiScore.textContent = typeof habit.score === 'number' ? `AI Importance: ${habit.score} pts` : 'AI Importance: —';

  document.getElementById('detail-streak').textContent  = getStreakCount(habitId);
  document.getElementById('detail-longest').textContent = _longestStreak(habitId);
  const stats = _habitStats(habitId);
  document.getElementById('detail-rate').textContent = stats.completionRate + '%';
  document.getElementById('detail-avg').textContent  = stats.avgEffort + '%';

  // 90-day mini-heatmap (per-habit)
  const grid = document.getElementById('detail-heatmap'); grid.innerHTML = '';
  for (let i = 89; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const dk = d.toISOString().slice(0,10);
    const label = d.toLocaleDateString(undefined, { month:'short', day:'numeric' });
    let eff = null;
    if (i === 0) {
      const e = state.effort[habitId];
      if (typeof e === 'number') eff = e;
    } else {
      const e = state.heatmap?.[dk]?.habits?.[habitId];
      if (typeof e === 'number') eff = e;
    }
    const cell = document.createElement('div'); cell.className = 'hm-cell';
    if (eff !== null) {
      const op = (0.15 + eff/100 * 0.85).toFixed(2);
      cell.style.background = `${cat.color}${Math.round(parseFloat(op)*255).toString(16).padStart(2,'0')}`;
      cell.style.borderColor = cat.color;
      cell.title = `${label}: ${eff}%`;
    } else {
      cell.style.background = 'var(--bg-warm)';
      cell.style.borderColor = 'var(--border)';
      cell.title = `${label}: No data`;
    }
    grid.appendChild(cell);
  }

  // Effort histogram
  const histo = document.getElementById('detail-histogram'); histo.innerHTML = '';
  const labels = ['0–25%', '25–50%', '50–75%', '75–100%'];
  const maxBucket = Math.max(1, ...stats.buckets);
  stats.buckets.forEach((count, i) => {
    const bar = document.createElement('div'); bar.className = 'hist-bar';
    const heightPct = (count / maxBucket) * 100;
    bar.innerHTML = `
      <div class="hist-bar-fill" style="height:${heightPct}%;opacity:${0.45 + (i*0.18)}"></div>
      <div class="hist-count">${count}</div>
      <div class="hist-label">${labels[i]}</div>`;
    histo.appendChild(bar);
  });

  // Notes timeline
  const notesEl = document.getElementById('detail-notes'); notesEl.innerHTML = '';
  const habitNotes = state.notes?.[habitId] || {};
  const entries = Object.entries(habitNotes).sort((a,b) => b[0].localeCompare(a[0])).slice(0, 30);
  if (!entries.length) {
    notesEl.innerHTML = `<div class="notes-empty">No reflections yet — click 📝 on the dashboard to add one for today.</div>`;
  } else {
    entries.forEach(([dk, text]) => {
      const friendly = new Date(dk + 'T00:00:00').toLocaleDateString(undefined, { weekday:'long', month:'short', day:'numeric' });
      const entry = document.createElement('div'); entry.className = 'note-entry';
      entry.innerHTML = `<div class="note-date">${friendly}</div><div class="note-text">${escHtml(text)}</div>`;
      notesEl.appendChild(entry);
    });
  }
}

/* ─── RENDER ─── */
let _prevOverall=-1;
function render(){ renderGrid(); renderList(); renderHeatmap(); updateArchivedDisplay(); syncRoadmapUI(); }

function renderGrid() {
  const grid=document.getElementById('cat-grid'); grid.innerHTML='';
  Object.entries(CATS).forEach(([key,cat])=>{
    const habits=state.habits.filter(h=>h.cat===key&&!h.archived);
    const rested=habits.filter(h=>state.effort[h.id]==='rest').length;
    const logged=habits.filter(h=>typeof state.effort[h.id]==='number').length;
    const allRest=habits.length>0&&rested===habits.length;
    const pct=allRest?null:calcCategoryScore(habits);
    const card=document.createElement('div');
    card.className='category-card'; card.style.setProperty('--accent',cat.color);
    card.innerHTML=`<div class="card-top"><div>
      <div class="cat-name">${cat.label}</div>
      <div class="cat-score${allRest?' rest-score':''}">${allRest?'💤':(pct??0)}<sup>${allRest?'':' %'}</sup></div>
      <div class="cat-meta">${allRest?'Rest day':`${logged}/${habits.length} logged`}</div>
    </div><div class="cat-icon">${cat.icon}</div></div>
    <div class="prog-track"><div class="prog-fill" style="width:${allRest?0:(pct??0)}%"></div></div>`;
    grid.appendChild(card);
  });
  const overall=calcOverallScore();
  document.getElementById('overall-fill').style.width=overall+'%';
  document.getElementById('overall-pct').textContent=overall+'%';
  // Confetti: trigger exactly once when score first reaches 100 this day
  if (overall>=100 && _prevOverall<100 && !state.celebrated100) {
    state.celebrated100=true; saveState();
    setTimeout(launchConfetti,200);
    setTimeout(()=>showToast('🎉 Perfect day! You absolutely crushed it — 100%!'),120);
  }
  _prevOverall=overall;
}

function scoreBadgeHTML(score) {
  if (score===null)  return `<span class="score-badge tier-pend">scoring…</span>`;
  if (score===false) return `<span class="score-badge tier-pend">— pts</span>`;
  const tier=score>=70?'tier-high':score>=40?'tier-mid':'tier-low';
  return `<span class="score-badge ${tier}" title="AI Importance Score">${score} pts</span>`;
}

/* Maintain drag order, ensuring all active habits appear */
function getOrderedHabits() {
  const active=state.habits.filter(h=>!h.archived);
  const activeIds=new Set(active.map(h=>h.id));
  active.forEach(h=>{ if (!state.habitOrder.includes(h.id)) state.habitOrder.push(h.id); });
  return state.habitOrder.filter(id=>activeIds.has(id)).map(id=>state.habits.find(h=>h.id===id)).filter(Boolean);
}

function renderList() {
  const list=document.getElementById('habit-list'); list.innerHTML='';
  const ordered=getOrderedHabits();
  if (!ordered.length) {
    list.innerHTML=`<div class="empty"><span class="em-icon">✨</span>Add your first habit above to start building your score.</div>`;
    return;
  }
  ordered.forEach(habit=>{
    const cat=CATS[habit.cat]||CATS.health;
    const imp=getImportance(habit);
    const effortVal=state.effort[habit.id];
    const isRest=effortVal==='rest';
    const isLogged=typeof effortVal==='number';
    const streak=getStreakCount(habit.id);
    const streakMult=streak>=3?1.2:1.0;
    const earnedPts=isLogged?Math.round(imp*effortVal/100*streakMult):0;
    const streakHtml=streak>=3?`<span class="streak-badge" title="🔥 ${streak}-day streak — 1.2× bonus active">🔥</span>`:'';
    const defaultSlider=100;
    const defaultPts=Math.round(imp*defaultSlider/100);

    const item=document.createElement('div');
    item.className='habit-item'+(isLogged?' logged':'')+(isRest?' rested':'');
    item.style.setProperty('--cat-color',cat.color);
    item.setAttribute('draggable','true');
    item.dataset.habitId=habit.id;

    const noteFilled = hasNoteToday(habit.id);
    item.innerHTML=`
      <div class="habit-top">
        <span class="drag-handle" title="Drag to reorder">⠿</span>
        <div class="h-dot"></div>
        <div class="h-name clickable${(isLogged&&effortVal>0)||isRest?' done':''}" data-detail="${habit.id}" title="View full history">${escHtml(habit.name)}</div>
        ${streakHtml}
        <span class="cat-badge">${cat.icon} ${cat.label}</span>
        ${scoreBadgeHTML(habit.score)}
        <button class="btn-note${noteFilled?' has-note':''}" data-note="${habit.id}" title="${noteFilled?'Edit today&#39;s reflection':'Add a daily reflection'}">📝</button>
        <button class="btn-archive" data-archive="${habit.id}" title="Archive this habit">📦</button>
        <button class="btn-del" data-del="${habit.id}" title="Delete habit">×</button>
      </div>
      ${isRest
        ?`<div class="logged-row">
            <span class="rest-pill">💤 Intentional rest — excluded from score</span>
            <button class="btn-edit-effort" data-edit="${habit.id}">Undo</button>
          </div>`
        :isLogged
          ?`<div class="logged-row">
              <span class="effort-pill" style="--cat-color:${cat.color}">${effortVal}% effort · ${earnedPts} pts${streak>=3?' 🔥':''}</span>
              <button class="btn-edit-effort" data-edit="${habit.id}">Edit</button>
            </div>`
          :`<div class="effort-row">
              <input type="range" class="effort-slider" min="0" max="100" value="${defaultSlider}"
                     data-id="${habit.id}" style="--val:${defaultSlider}%;--cat-color:${cat.color}">
              <span class="effort-preview" id="prev-${habit.id}">${defaultSlider}% · ${defaultPts} pts</span>
              <button class="btn-rest" data-rest="${habit.id}" title="Mark as intentional rest">💤 Rest</button>
              <button class="btn-log" data-id="${habit.id}">Log</button>
            </div>`
      }`;
    list.appendChild(item);
  });
}

/* ─── DRAG AND DROP ─── */
let _dragSrcId=null;
const _habitList=document.getElementById('habit-list');

_habitList.addEventListener('dragstart',e=>{
  const item=e.target.closest('.habit-item[draggable]'); if (!item) return;
  _dragSrcId=item.dataset.habitId; item.classList.add('dragging');
  e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',_dragSrcId);
});
_habitList.addEventListener('dragover',e=>{
  e.preventDefault(); e.dataTransfer.dropEffect='move';
  const item=e.target.closest('.habit-item[draggable]');
  if (!item||item.dataset.habitId===_dragSrcId) return;
  document.querySelectorAll('.habit-item.drag-over').forEach(el=>el.classList.remove('drag-over'));
  item.classList.add('drag-over');
});
_habitList.addEventListener('dragleave',e=>{
  const item=e.target.closest('.habit-item[draggable]'); if (item) item.classList.remove('drag-over');
});
_habitList.addEventListener('drop',e=>{
  e.preventDefault();
  const target=e.target.closest('.habit-item[draggable]');
  if (!target||!_dragSrcId) return;
  const tgtId=target.dataset.habitId; if (tgtId===_dragSrcId) return;
  const si=state.habitOrder.indexOf(_dragSrcId), ti=state.habitOrder.indexOf(tgtId);
  if (si===-1||ti===-1) return;
  state.habitOrder.splice(si,1); state.habitOrder.splice(ti,0,_dragSrcId);
  saveState(); renderList();
});
_habitList.addEventListener('dragend',()=>{
  document.querySelectorAll('.habit-item.dragging,.habit-item.drag-over').forEach(el=>el.classList.remove('dragging','drag-over'));
  _dragSrcId=null;
});

/* ─── ACTIONS ─── */
async function addHabitCore(name,category) {
  const hasKey=!!getApiKey();
  const habit={ id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),
                name, cat:category, score:null, created:Date.now(), archived:false };
  state.habits.push(habit); state.habitOrder.push(habit.id);
  saveState(); render();
  const analysis=await analyzeHabitFull(name,category);
  const idx=state.habits.findIndex(h=>h.id===habit.id);
  if (idx!==-1){
    state.habits[idx].score=analysis.importance_score;
    state.habits[idx].development_value_per_100_effort=analysis.development_value_per_100_effort;
    state.habits[idx].milestone_weights=analysis.milestone_weights;
    state.habits[idx].development_reason=analysis.development_reason;
  }
  saveState(); render();
  return habit;
}

async function addHabit() {
  const input=document.getElementById('habit-input'),sel=document.getElementById('cat-select'),btn=document.getElementById('add-btn');
  const name=input.value.trim();
  if (!name){ showToast('⚠️ Please type a habit name first.'); input.focus(); return; }
  const hasKey=!!getApiKey();
  if (!hasKey) showToast('💡 No API key — habit gets neutral importance of 50 pts.');
  btn.disabled=true; btn.classList.add('loading');
  btn.querySelector('.btn-label').textContent=hasKey?'Scoring…':'Adding…'; input.disabled=true;
  const habit=await addHabitCore(name,sel.value);
  const fs=state.habits.find(h=>h.id===habit.id)?.score;
  btn.disabled=false; btn.classList.remove('loading');
  btn.querySelector('.btn-label').textContent='+ Add Habit'; input.disabled=false; input.value=''; input.focus();
  const st=typeof fs==='number'?` · Importance: ${fs} pts`:hasKey?' · Scoring failed':' · Importance: 50 pts';
  showToast(`✅ "${name.slice(0,30)}" added to ${CATS[sel.value].label}!${st}`);
}

function setEffort(id,val) { state.effort[id]=Math.max(0,Math.min(100,val)); saveState(); render(); }
function markRest(id)       { state.effort[id]='rest'; saveState(); render(); }
function clearEffort(id)    { delete state.effort[id]; saveState(); render(); }

function deleteHabit(id) {
  const h=state.habits.find(h=>h.id===id); if (!h) return;
  if (!confirm(`Delete "${h.name}"?\nThis cannot be undone.`)) return;
  state.habits=state.habits.filter(h=>h.id!==id);
  state.habitOrder=state.habitOrder.filter(hid=>hid!==id);
  delete state.effort[id]; saveState(); render(); showToast('🗑️ Habit removed.');
}

function archiveHabit(id) {
  const h=state.habits.find(h=>h.id===id); if (!h) return;
  if (!confirm(`Archive "${h.name}"?\nToday's earned points will be saved to your lifetime score. It won't appear in the daily list anymore.`)) return;
  const eff=typeof state.effort[id]==='number'?state.effort[id]:0;
  const pts=Math.round(getImportance(h)*eff/100);
  state.archivedLifetimePoints=(state.archivedLifetimePoints||0)+pts;
  h.archived=true;
  state.habitOrder=state.habitOrder.filter(hid=>hid!==id);
  delete state.effort[id]; saveState(); render();
  showToast(`📦 Archived! +${pts} pts saved to your lifetime score (total: ${state.archivedLifetimePoints})`);
}

function resetDay() {
  if (!confirm("Reset today's effort logs?\nYour habits stay — only today's logged effort is cleared.")) return;
  state.effort={}; state.celebrated100=false; _prevOverall=-1;
  saveState(); render(); showToast('↺ Day reset! Fresh start.');
}

function maxOutDay() {
  const ordered=getOrderedHabits();
  if (!ordered.length){ showToast('⚠️ No active habits to max out.'); return; }
  let changed=0;
  ordered.forEach(h=>{ if (state.effort[h.id]!=='rest'){ state.effort[h.id]=100; changed++; } });
  saveState(); render(); showToast(`⚡ All ${changed} habit${changed!==1?'s':''} maxed out! 💯`);
}

function completeDay() {
  const hasEffort=state.habits.some(h=>!h.archived&&state.effort[h.id]!==undefined);
  const msg=hasEffort
    ?"Complete today? This permanently saves your scores to the heatmap and resets sliders for tomorrow."
    :"No habits logged yet — complete the day anyway? A 0% entry will be saved.";
  if (!confirm(msg)) return;
  _snapshotDay(todayKey());
  state.effort={}; state.celebrated100=false; _prevOverall=-1;
  saveState(); render(); showToast('🌟 Day completed and saved to the heatmap!');
}

/* ─── BUTTON WIRING ─── */
document.getElementById('add-btn').addEventListener('click',addHabit);
document.getElementById('habit-input').addEventListener('keydown',e=>{ if (e.key==='Enter') addHabit(); });
document.getElementById('reset-btn').addEventListener('click',resetDay);
document.getElementById('maxout-btn').addEventListener('click',maxOutDay);
document.getElementById('complete-day-btn').addEventListener('click',completeDay);

/* Slider live-update */
_habitList.addEventListener('input',e=>{
  const slider=e.target.closest('.effort-slider'); if (!slider) return;
  const id=slider.dataset.id, val=parseInt(slider.value,10);
  const habit=state.habits.find(h=>h.id===id);
  const imp=habit?getImportance(habit):50;
  const mult=hasStreak(id)?1.2:1.0;
  const pts=Math.round(imp*val/100*mult);
  slider.style.setProperty('--val',val+'%');
  const prev=document.getElementById('prev-'+id);
  if (prev) prev.textContent=`${val}% · ${pts} pts${hasStreak(id)?' 🔥':''}`;
});

/* Click delegation: Log / Rest / Edit / Delete / Archive / Note / Detail */
_habitList.addEventListener('click',e=>{
  const logBtn=e.target.closest('.btn-log');
  const restBtn=e.target.closest('.btn-rest');
  const editBtn=e.target.closest('.btn-edit-effort');
  const delBtn=e.target.closest('[data-del]');
  const archBtn=e.target.closest('[data-archive]');
  const noteBtn=e.target.closest('[data-note]');
  const detailEl=e.target.closest('[data-detail]');
  if (logBtn) { const id=logBtn.dataset.id; const sl=document.querySelector(`.effort-slider[data-id="${id}"]`); setEffort(id,sl?parseInt(sl.value,10):100); return; }
  if (restBtn) { markRest(restBtn.dataset.rest); return; }
  if (editBtn) { clearEffort(editBtn.dataset.edit); return; }
  if (delBtn)  { deleteHabit(delBtn.dataset.del); return; }
  if (archBtn) { archiveHabit(archBtn.dataset.archive); return; }
  if (noteBtn) { openNoteModal(noteBtn.dataset.note); return; }
  if (detailEl && window._showView) window._showView('habit-detail', detailEl.dataset.detail);
});

/* ─── NOTE MODAL ─── */
let _noteEditingHabitId = null;
function openNoteModal(habitId) {
  const habit = state.habits.find(h => h.id === habitId); if (!habit) return;
  _noteEditingHabitId = habitId;
  document.getElementById('note-modal-habit').textContent = habit.name;
  document.getElementById('note-modal-text').value = getNote(habitId, todayKey());
  document.getElementById('note-modal').classList.add('open');
  setTimeout(() => document.getElementById('note-modal-text').focus(), 50);
}
function closeNoteModal() {
  document.getElementById('note-modal').classList.remove('open');
  _noteEditingHabitId = null;
}
document.getElementById('note-modal-cancel').addEventListener('click', closeNoteModal);
document.getElementById('note-modal-save').addEventListener('click', () => {
  if (!_noteEditingHabitId) return closeNoteModal();
  const text = document.getElementById('note-modal-text').value;
  setNote(_noteEditingHabitId, todayKey(), text);
  closeNoteModal();
  render();
  showToast(text.trim() ? '📝 Reflection saved.' : '🗑️ Reflection cleared.');
});

/* ─── SUNDAY AI REVIEW ─── */
function checkSundayVisibility() {
  const sec=document.getElementById('sunday-section');
  if (sec) sec.classList.toggle('visible', new Date().getDay()===0);
}

document.getElementById('sunday-btn').addEventListener('click',async()=>{
  const btn=document.getElementById('sunday-btn');
  if (!getApiKey()){ showToast('⚠️ Add your Anthropic API key first.'); refreshKeyUI(true); return; }
  btn.disabled=true; btn.textContent='⏳ Generating…';

  // Compile last 7 days
  const lines=[];
  for (let i=6;i>=1;i--) {
    const d=new Date(); d.setDate(d.getDate()-i);
    const dk=d.toISOString().slice(0,10);
    const day=d.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'});
    const dd=state.heatmap?.[dk];
    if (dd) {
      const cats=Object.entries(dd.cats||{}).map(([k,v])=>`${CATS[k]?.label||k}: ${v??0}%`).join(', ');
      lines.push(`${day}: Overall ${dd.overall??0}% | ${cats}`);
    }
  }
  // Add today
  const todayLabel=new Date().toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'});
  const todayCats=Object.keys(CATS).map(k=>`${CATS[k].label}: ${calcCategoryScore(state.habits.filter(h=>!h.archived&&h.cat===k))}%`).join(', ');
  lines.push(`${todayLabel} (today): Overall ${calcOverallScore()}% | ${todayCats}`);

  if (lines.length<2){ showToast('⚠️ Not enough data yet — complete a few days first!'); btn.disabled=false; btn.textContent='Generate Review'; return; }

  const profile=loadIdentity();
  const notes=collectRecentNotes(7);
  const notesBlock=notes ? `\n\nMy reflections this week:\n${notes}` : '';
  const system=`You are a warm, direct, and precise performance coach. Keep it sharp — no filler.`;
  const user=`My habit tracker data for the past week:\n\n${lines.join('\n')}${notesBlock}\n\nGoal: "${profile?.future||'personal excellence'}"\nMotive: "${profile?.motive||''}"\n\nWrite a 3-sentence weekly review: (1) name my single strongest performance day or category with a specific compliment, (2) name my weakest area with one concrete action I can take THIS week to fix it, (3) set one energising and focused intention for next week. Be direct and personal — no generic coaching speak. ${notes ? 'Reference my reflections where relevant.' : ''}`;

  try {
    const text=await callClaude(system,user,300);
    if (!text) throw new Error('Empty response');
    document.getElementById('review-text').textContent=text;
    document.getElementById('review-modal').classList.add('open');
  } catch(err) {
    showToast('❌ Review failed. Check your API key.');
    console.error('Sunday review error:',err);
  } finally { btn.disabled=false; btn.textContent='Generate Review'; }
});

document.getElementById('review-close').addEventListener('click',()=>document.getElementById('review-modal').classList.remove('open'));
document.getElementById('review-modal').addEventListener('click',e=>{ if (e.target===document.getElementById('review-modal')) document.getElementById('review-modal').classList.remove('open'); });

/* ─── IDENTITY PILL + MODAL ─── */
function refreshIdentityPill() {
  const p=loadIdentity(); if (!p) return;
  const initials=(p.future||'').split(' ').slice(0,2).map(w=>(w[0]||'').toUpperCase()).join('')||'⚡';
  document.getElementById('pill-avatar').textContent=initials;
  document.getElementById('pill-text').textContent=p.future.length>52?p.future.slice(0,52)+'…':p.future;
}
document.getElementById('identity-pill').addEventListener('click',openModal);
function openModal() {
  const p=loadIdentity()||{};
  document.getElementById('modal-current').value=p.current||'';
  document.getElementById('modal-future').value=p.future||'';
  document.getElementById('modal-motive').value=p.motive||'';
  document.getElementById('id-modal').classList.add('open');
}
function closeModal(){ document.getElementById('id-modal').classList.remove('open'); }
document.getElementById('modal-cancel').addEventListener('click',closeModal);
document.getElementById('id-modal').addEventListener('click',e=>{ if (e.target===document.getElementById('id-modal')) closeModal(); });
document.getElementById('modal-save').addEventListener('click',()=>{
  const current=document.getElementById('modal-current').value.trim();
  const future=document.getElementById('modal-future').value.trim();
  const motive=document.getElementById('modal-motive').value.trim();
  if (!current||!future||!motive){ showToast('⚠️ Please fill in all three fields.'); return; }
  const prev=loadIdentity()||{};
  saveIdentity({...prev,current,future,motive}); refreshIdentityPill(); closeModal();
  showToast('✅ Identity updated! Refreshing AI suggestions…'); generateSuggestions();
});

/* ─── ONBOARDING ─── */
document.getElementById('ob-submit').addEventListener('click', async ()=>{
  const current    = document.getElementById('ob-current').value.trim();
  const future     = document.getElementById('ob-future').value.trim();
  const motive     = document.getElementById('ob-motive').value.trim();
  const testimony  = document.getElementById('ob-testimony').value.trim();
  if (!current||!future||!motive||!testimony){
    showToast('⚠️ Please answer all four questions.'); return;
  }
  if (!getApiKey()){ showToast('⚠️ Add your Anthropic API key first.'); refreshKeyUI(true); return; }
  const btn = document.getElementById('ob-submit');
  btn.disabled = true; btn.textContent = 'Analysing your declaration…';
  const system = `You are a ruthlessly honest psychological profiler and strategic planner. The user has declared their transformation. Return ONLY a JSON object — no markdown, no commentary — with exactly three keys:
1. "determination_profile": a 3-sentence, hard-hitting psychological assessment of their intent and timeline realism.
2. "invisible_blueprint": an array of exactly 10 chronological milestone objects, each with "name" (string) and "importance_points" (integer). The sum of all importance_points MUST equal exactly 100.
3. "dream_difficulty": an object with two keys:
   - "total_required_points": an integer reflecting the sheer scale of this dream. Scale examples: modest personal goal ~100000000; serious professional ambition ~500000000; elite world-class achievement ~1000000000; generational/billionaire-tier dream ~10000000000 or higher. Do NOT use a fixed value — reason about this dream's actual scale.
   - "difficulty_factors": an object with keys time_required, skill_difficulty, consistency_required, money_required, competition_level, identity_change_required, uncertainty_risk — each an integer 1-100.`;
  const user = `Current State: ${current}\nFuture State: ${future}\nCore Motive: ${motive}\nTestimony: ${testimony}`;
  try {
    const raw = await callClaude(system, user, 900);
    if (!raw || !raw.trim()) throw new Error('Empty response from Claude');
    const jsonStr = (raw.match(/\{[\s\S]*\}/) || [])[0];
    if (!jsonStr) throw new Error('No JSON object found in response');
    const parsed = JSON.parse(jsonStr);
    if (!parsed.determination_profile || !Array.isArray(parsed.invisible_blueprint))
      throw new Error('Unexpected JSON shape — missing determination_profile or invisible_blueprint');
    const dd = parsed.dream_difficulty || {};
    saveIdentity({current, future, motive, testimony,
      determination_profile: parsed.determination_profile,
      invisible_blueprint: parsed.invisible_blueprint,
      total_required_points: dd.total_required_points || 1000000000,
      difficulty_factors: dd.difficulty_factors || {}});
    showToast('🧠 ' + parsed.determination_profile);
    showDashboard();
  } catch(err) {
    showToast('❌ Blueprint failed: ' + (err.message || err));
    console.error(err);
  } finally {
    btn.disabled = false; btn.textContent = 'Begin tracking →';
  }
});
document.getElementById('ob-motive').addEventListener('keydown',e=>{ if (e.key==='Enter') document.getElementById('ob-submit').click(); });
document.getElementById('ob-testimony').addEventListener('keydown',e=>{ if (e.key==='Enter') document.getElementById('ob-submit').click(); });

/* ─── AUDIT & ROADMAP REVEAL ─── */
document.getElementById('skip-audit-btn').addEventListener('click',()=>{
  document.getElementById('roadmap-state-a').style.display='none';
  document.getElementById('roadmap-state-b').style.display='block';
  const identity=loadIdentity();
  if (identity&&identity.invisible_blueprint) renderMilestones(identity.invisible_blueprint,0);
});

document.getElementById('audit-btn').addEventListener('click', async ()=>{
  const summary=document.getElementById('life-summary-input').value.trim();
  if (!summary){ showToast('⚠️ Please paste your life summary first.'); return; }
  const identity=loadIdentity();
  if (!identity||!identity.invisible_blueprint){ showToast('⚠️ No blueprint found — complete onboarding first.'); return; }
  const btn=document.getElementById('audit-btn');
  btn.disabled=true; btn.textContent='Auditing…';
  const system=`You are a precise progress auditor. Given a user's life summary and their 10-milestone blueprint, return ONLY a JSON object with one key "blueprint": the same array of 10 milestones in the same order, each with "name", "importance_points", and a new "earned_points" integer (0 to that milestone's importance_points) reflecting how much the user has already achieved. No markdown, no commentary.`;
  const user=`Life Summary:\n${summary}\n\nBlueprint:\n${JSON.stringify(identity.invisible_blueprint)}`;
  try {
    const raw=await callClaude(system,user,700);
    const parsed=JSON.parse(raw.trim().replace(/^```json\s*/,'').replace(/```$/,''));
    if (!Array.isArray(parsed.blueprint)||parsed.blueprint.length!==10) throw new Error('Bad shape');
    const startingPct=parsed.blueprint.reduce((s,m)=>s+(m.earned_points||0),0);
    const totalPts=identity.total_required_points||1000000000;
    const startingDevPts=Math.round(totalPts*startingPct/100);
    saveIdentity({...identity, invisible_blueprint:parsed.blueprint, starting_percentage:startingPct,
      life_summary:summary, audit_completed:true, audit_completed_at:new Date().toISOString(),
      starting_development_points:startingDevPts, current_development_points:startingDevPts});
    document.getElementById('roadmap-state-a').style.display='none';
    document.getElementById('roadmap-state-b').style.display='block';
    renderMilestones(parsed.blueprint,startingPct);
    showToast(`🎯 Audit complete — you're starting at ${startingPct}%`);
  } catch(err){
    showToast('❌ Audit failed — check API key or try again.'); console.error(err);
  } finally {
    btn.disabled=false; btn.textContent='Analyze Past Efforts';
  }
});

function ensureDevelopmentIdentityDefaults(){
  const id=loadIdentity(); if (!id) return;
  let changed=false;
  if (id.starting_percentage!=null){
    if (!id.total_required_points||!(Number(id.total_required_points)>0)){
      id.total_required_points=1000000000; changed=true;
    }
    const trp=Number(id.total_required_points);
    if (id.starting_development_points==null||!(Number(id.starting_development_points)>=0)){
      id.starting_development_points=Math.round(trp*id.starting_percentage/100); changed=true;
    }
    if (id.current_development_points==null){
      id.current_development_points=id.starting_development_points; changed=true;
    }
  }
  if (!id.difficulty_factors){ id.difficulty_factors={}; changed=true; }
  if (changed) saveIdentity(id);
}

function syncRoadmapUI(){
  ensureDevelopmentIdentityDefaults();
  const identity=loadIdentity();
  if (identity&&identity.audit_completed&&identity.invisible_blueprint&&identity.starting_percentage!=null){
    document.getElementById('roadmap-state-a').style.display='none';
    document.getElementById('roadmap-state-b').style.display='block';
    renderMilestones(identity.invisible_blueprint,identity.starting_percentage);
  } else {
    document.getElementById('roadmap-state-a').style.display='block';
    document.getElementById('roadmap-state-b').style.display='none';
  }
}

/* ─── DEVELOPMENT POINTS HELPERS ─── */
function getTotalRequiredPoints(){
  const id=loadIdentity(); const v=Number(id&&id.total_required_points);
  return (isFinite(v)&&v>0)?v:1000000000;
}
function getStartingDevelopmentPoints(){
  const id=loadIdentity();
  const v=Number(id&&id.starting_development_points);
  if (isFinite(v)&&v>=0) return v;
  if (id&&id.starting_percentage!=null) return Math.round(getTotalRequiredPoints()*id.starting_percentage/100);
  return 0;
}
function getHistoricalDevelopmentPoints(){
  if (!state.heatmap) return 0;
  return Object.values(state.heatmap).reduce((sum,day)=>sum+(day.development_points||0),0);
}
function getTodayDevelopmentPoints(){
  const fallbackDevVal=Math.max(1000,Math.round(getTotalRequiredPoints()*0.00001));
  return state.habits.filter(h=>!h.archived).reduce((sum,h)=>{
    const e=state.effort[h.id];
    if (e===undefined||e==='rest') return sum;
    const devVal=h.development_value_per_100_effort||fallbackDevVal;
    return sum+Math.round(devVal*e/100);
  },0);
}
function getCurrentDevelopmentPoints(){
  return getStartingDevelopmentPoints()+getHistoricalDevelopmentPoints()+getTodayDevelopmentPoints();
}
function getCurrentDevelopmentPercentage(){
  const total=getTotalRequiredPoints(); if(!total) return 0;
  return getCurrentDevelopmentPoints()/total*100;
}

function renderMilestones(blueprint,startingPct){
  const id=loadIdentity();
  const canCalc=id&&(id.starting_percentage!=null||id.starting_development_points!=null);
  const displayPct=canCalc?getCurrentDevelopmentPercentage():startingPct;
  const basePct=id&&id.starting_percentage!=null?id.starting_percentage:startingPct;
  document.getElementById('starting-percentage-display').textContent=displayPct.toFixed(6)+'%';
  const todayPts=getTodayDevelopmentPoints();
  const total=getTotalRequiredPoints();
  const todayPctStr=total?(todayPts/total*100).toFixed(6)+'%':'—';
  const spLabel=document.getElementById('start-pct-sub');
  if(spLabel) spLabel.textContent=
    'Base: '+basePct.toFixed(2)+'%'
    +(todayPts>0?' · Today: +'+todayPts.toLocaleString()+' pts (+'+todayPctStr+')':'');
  const grid=document.getElementById('milestone-grid');
  grid.innerHTML=blueprint.map(m=>{
    const earned=m.earned_points||0;
    const pct=m.importance_points>0?Math.round((earned/m.importance_points)*100):0;
    return `<div class="ms-item">
      <span class="ms-name">${m.name}</span>
      <div class="ms-bar-wrap"><div class="ms-bar" style="width:${pct}%"></div></div>
      <span class="ms-pts">${earned}/${m.importance_points}pts</span>
    </div>`;
  }).join('');
}

/* ─── SCREEN SWITCHING ─── */
function showOnboarding() {
  document.getElementById('onboarding').classList.add('visible');
  document.getElementById('dashboard').classList.remove('visible');
  setTimeout(()=>document.getElementById('ob-current').focus(),100);
}
function showDashboard() {
  document.getElementById('onboarding').classList.remove('visible');
  document.getElementById('dashboard').classList.add('visible');
  ensureDevelopmentIdentityDefaults(); ensureDevelopmentIdentityDefaults(); ensureDevelopmentIdentityDefaults(); ensureDevelopmentIdentityDefaults(); ensureDevelopmentIdentityDefaults(); ensureDevelopmentIdentityDefaults(); ensureDevelopmentIdentityDefaults(); ensureDevelopmentIdentityDefaults(); ensureDevelopmentIdentityDefaults(); refreshIdentityPill(); refreshKeyUI(); checkSundayVisibility(); render(); generateSuggestions(); syncRoadmapUI();
}

/* ─── UTILITIES ─── */
function escHtml(str){ const d=document.createElement('div'); d.textContent=str; return d.innerHTML; }
function escAttr(str){ return str.replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
let _toastTimer;
function showToast(msg) {
  const t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show');
  clearTimeout(_toastTimer); _toastTimer=setTimeout(()=>t.classList.remove('show'),3500);
}
function setDateDisplay() {
  document.getElementById('today-date').textContent=
    new Date().toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'});
}

/* ─── POMODORO ─── */
const KEY_POMODORO = 'lifeTracker_pomodoro';
const POMO_RING_CIRC = 578; // 2π × r (r=92) ≈ 578
let pomoState = {
  mode:'idle',          // 'idle' | 'work' | 'break' | 'paused'
  prevMode:'work',      // last running mode (used when paused)
  endTime:null,         // ms timestamp when current session ends
  remaining:null,       // ms remaining when paused
  workMin:25,
  breakMin:5,
  sessionsToday:0,
  totalSecondsToday:0,
  lastDate:todayKey()
};
let _pomoInterval = null;
let _origPageTitle = document.title;

function loadPomoState() {
  try {
    const raw = localStorage.getItem(KEY_POMODORO);
    if (!raw) return;
    pomoState = { ...pomoState, ...JSON.parse(raw) };
  } catch {}
  if (pomoState.lastDate !== todayKey()) {
    pomoState.sessionsToday = 0;
    pomoState.totalSecondsToday = 0;
    pomoState.lastDate = todayKey();
    savePomoState();
  }
  // If a running session expired while page was closed, settle it
  if ((pomoState.mode==='work' || pomoState.mode==='break') && pomoState.endTime && pomoState.endTime <= Date.now()) {
    pomoSettleExpired();
  }
}
function savePomoState() { localStorage.setItem(KEY_POMODORO, JSON.stringify(pomoState)); }

function pomoDurationSec(mode) {
  if (mode === 'break') return Math.max(60, (pomoState.breakMin||5)*60);
  return Math.max(60, (pomoState.workMin||25)*60);
}
function pomoActiveMode() {
  return pomoState.mode === 'paused' ? (pomoState.prevMode||'work') : pomoState.mode;
}
function pomoRemainingSec() {
  if (pomoState.mode === 'paused') return Math.max(0, Math.round((pomoState.remaining||0)/1000));
  if (pomoState.mode === 'idle')   return pomoDurationSec('work');
  if (!pomoState.endTime) return 0;
  return Math.max(0, Math.round((pomoState.endTime - Date.now())/1000));
}
function formatPomoTime(sec) {
  const m = Math.floor(sec/60).toString().padStart(2,'0');
  const s = Math.max(0,sec%60).toString().padStart(2,'0');
  return `${m}:${s}`;
}

function renderPomo() {
  const modeEl = document.getElementById('pomo-mode-label');
  if (!modeEl) return;
  const active   = pomoActiveMode();
  const isBreak  = active === 'break';
  const isIdle   = pomoState.mode === 'idle';
  const isRun    = pomoState.mode === 'work' || pomoState.mode === 'break';
  const isPaused = pomoState.mode === 'paused';

  modeEl.textContent = isBreak ? '☕ Break Time' : '⚡ Focus Session';
  modeEl.classList.toggle('break-mode', isBreak);

  const baseMode = isIdle ? 'work' : active;
  const total    = pomoDurationSec(baseMode);
  const remain   = isIdle ? total : pomoRemainingSec();
  document.getElementById('pomo-time').textContent = formatPomoTime(remain);

  const ring = document.getElementById('pomo-ring-progress');
  const pct  = total > 0 ? remain/total : 1;
  ring.style.strokeDashoffset = (POMO_RING_CIRC * (1 - pct)).toFixed(2);
  ring.classList.toggle('break-color', isBreak);

  const startBtn = document.getElementById('pomo-start-btn');
  startBtn.textContent = isRun ? '⏸ Pause' : isPaused ? '▶ Resume' : '▶ Start';

  document.getElementById('pomo-sessions-today').textContent = pomoState.sessionsToday;
  document.getElementById('pomo-total-time').textContent = Math.round(pomoState.totalSecondsToday/60) + 'm';

  // Don't clobber user input mid-edit — only refresh when not focused
  const wIn = document.getElementById('pomo-work-min');
  const bIn = document.getElementById('pomo-break-min');
  if (wIn && document.activeElement !== wIn) wIn.value = pomoState.workMin;
  if (bIn && document.activeElement !== bIn) bIn.value = pomoState.breakMin;

  // Tab title reflects live timer when running
  document.title = isRun
    ? `${formatPomoTime(remain)} · ${isBreak?'Break':'Focus'} — Life Tracker`
    : _origPageTitle;
}

function _beep(freq=880, dur=320) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = freq; gain.gain.value = 0.06;
    osc.start();
    setTimeout(() => { osc.stop(); ctx.close(); }, dur);
  } catch {}
}

function pomoStartInterval() {
  if (_pomoInterval) clearInterval(_pomoInterval);
  _pomoInterval = setInterval(pomoTick, 1000);
}
function pomoStopInterval() {
  if (_pomoInterval) { clearInterval(_pomoInterval); _pomoInterval = null; }
}
function pomoTick() {
  if (pomoState.mode !== 'work' && pomoState.mode !== 'break') return;
  const remain = pomoRemainingSec();
  if (pomoState.mode === 'work') {
    pomoState.totalSecondsToday = (pomoState.totalSecondsToday||0) + 1;
    if ((pomoState.totalSecondsToday % 15) === 0) savePomoState();
  }
  if (remain <= 0) { pomoComplete(); return; }
  renderPomo();
}

function pomoComplete() {
  const wasWork = pomoState.mode === 'work';
  pomoStopInterval();
  if (wasWork) {
    pomoState.sessionsToday = (pomoState.sessionsToday||0) + 1;
    pomoState.mode = 'break';
    pomoState.endTime = Date.now() + pomoDurationSec('break')*1000;
    pomoState.remaining = null;
    savePomoState();
    showToast('🎉 Focus session done! Take a ' + pomoState.breakMin + '-min break.');
    _beep(880, 280); setTimeout(()=>_beep(1100, 280), 320);
    pomoStartInterval();
  } else {
    // Break finished → auto-start next focus session
    pomoState.mode    = 'work';
    pomoState.endTime = Date.now() + pomoDurationSec('work') * 1000;
    pomoState.remaining = null;
    savePomoState();
    showToast('🎯 Break over — next focus session started!');
    _beep(660, 280);
    pomoStartInterval();
  }
  renderPomo();
}

function pomoSettleExpired() {
  // Called when the timer expired while the page was closed.
  // Advance state silently without playing sounds.
  if (pomoState.mode === 'work') {
    pomoState.sessionsToday = (pomoState.sessionsToday||0) + 1;
    pomoState.totalSecondsToday = (pomoState.totalSecondsToday||0) + pomoDurationSec('work');
    pomoState.mode = 'idle';
    pomoState.endTime = null;
  } else if (pomoState.mode === 'break') {
    pomoState.mode = 'idle';
    pomoState.endTime = null;
  }
  pomoState.remaining = null;
  savePomoState();
}

function pomoStart() {
  if (pomoState.mode === 'work' || pomoState.mode === 'break') {
    // Pause
    pomoState.remaining = pomoState.endTime - Date.now();
    pomoState.prevMode  = pomoState.mode;
    pomoState.mode      = 'paused';
    pomoStopInterval();
  } else if (pomoState.mode === 'paused') {
    pomoState.mode    = pomoState.prevMode || 'work';
    pomoState.endTime = Date.now() + (pomoState.remaining||0);
    pomoState.remaining = null;
    pomoStartInterval();
  } else {
    pomoState.mode    = 'work';
    pomoState.endTime = Date.now() + pomoDurationSec('work')*1000;
    pomoState.remaining = null;
    pomoStartInterval();
  }
  savePomoState();
  renderPomo();
}
function pomoReset() {
  pomoStopInterval();
  pomoState.mode = 'idle';
  pomoState.endTime = null;
  pomoState.remaining = null;
  savePomoState();
  renderPomo();
}
function pomoSkip() {
  if (pomoState.mode === 'idle') return;
  pomoComplete();
}

/* ─── JOURNAL ─── */
const KEY_JOURNAL = 'lifeTracker_journal';
const JOURNAL_HISTORY_MAX = 7;
let _journalEditingDate = null; // null = today; 'YYYY-MM-DD' = editing past

function loadJournal() {
  try { return JSON.parse(localStorage.getItem(KEY_JOURNAL) || '{}') || {}; }
  catch { return {}; }
}
function saveJournalAll(all) { localStorage.setItem(KEY_JOURNAL, JSON.stringify(all)); }

// Returns the text string for a date (handles both old string format and new {text,savedAt} format)
function getJournalText(dateKey) {
  const raw = loadJournal()[dateKey];
  if (!raw) return '';
  return (typeof raw === 'object' && raw.text) ? raw.text : String(raw);
}

// Save with {text, savedAt} schema; delete if empty
function setJournalEntry(dateKey, text) {
  const all = loadJournal();
  const t = (text || '').trim();
  if (t) all[dateKey] = { text: t, savedAt: new Date().toISOString() };
  else delete all[dateKey];
  saveJournalAll(all);
}

function hasJournalToday() { return !!loadJournal()[todayKey()]; }

function refreshJournalNavDot() {
  const dot = document.getElementById('journal-nav-dot');
  if (dot) dot.classList.toggle('active', !hasJournalToday());
}

function _journalFriendlyDate(dateKey) {
  return new Date(dateKey + 'T00:00:00')
    .toLocaleDateString(undefined, { weekday:'long', month:'long', day:'numeric', year:'numeric' });
}

function _journalShortDate(dateKey) {
  return new Date(dateKey + 'T00:00:00')
    .toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' });
}

function renderJournalView() {
  const today = todayKey();
  const editing = _journalEditingDate || today;
  const ta      = document.getElementById('journal-today-text');
  const dateLabel = document.getElementById('journal-today-date');
  const titleEl  = document.querySelector('.journal-title');
  const saveBtn  = document.getElementById('journal-save-btn');
  const statusEl = document.getElementById('journal-status');

  // Populate textarea
  ta.value = getJournalText(editing);

  if (editing === today) {
    titleEl.textContent  = "Write one honest reflection today.";
    dateLabel.textContent = _journalFriendlyDate(today);
    saveBtn.textContent  = 'Save Today\'s Journal';
  } else {
    titleEl.textContent  = 'Editing Past Entry';
    dateLabel.textContent = _journalFriendlyDate(editing);
    saveBtn.textContent  = 'Update Entry';
  }

  // Status indicator (only for today's entry)
  if (editing === today && statusEl) {
    if (hasJournalToday()) {
      const entry = loadJournal()[today];
      const when = entry && entry.savedAt
        ? ' · saved at ' + new Date(entry.savedAt).toLocaleTimeString(undefined, {hour:'2-digit', minute:'2-digit'})
        : '';
      statusEl.className = 'journal-status done';
      statusEl.innerHTML = `<span class="journal-status-dot"></span>Journal completed today${when}`;
    } else {
      statusEl.className = 'journal-status pending';
      statusEl.innerHTML = `<span class="journal-status-dot"></span>Not written yet — write one honest reflection before the day ends.`;
    }
  } else if (statusEl) {
    statusEl.innerHTML = '';
    statusEl.className = 'journal-status';
  }

  updateJournalCharCount();
  renderJournalHistory(today);
}

function renderJournalHistory(today) {
  const tl  = document.getElementById('journal-timeline');
  const cntEl = document.getElementById('journal-history-count');
  const all = loadJournal();
  const past = Object.entries(all)
    .filter(([dk]) => dk !== today)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, JOURNAL_HISTORY_MAX);

  if (cntEl) cntEl.textContent = past.length ? `(${past.length})` : '';

  if (!past.length) {
    tl.innerHTML = `<div class="journal-empty">No past entries yet — your story begins today.</div>`;
    return;
  }

  tl.innerHTML = past.map(([dk, raw]) => {
    const text    = (typeof raw === 'object' && raw.text) ? raw.text : String(raw);
    const savedAt = (typeof raw === 'object' && raw.savedAt)
      ? new Date(raw.savedAt).toLocaleTimeString(undefined, {hour:'2-digit', minute:'2-digit'})
      : '';
    const preview = text.length > 110 ? escHtml(text.slice(0, 110)) + '…' : escHtml(text);
    return `<div class="journal-entry">
      <div class="journal-entry-header">
        <span class="journal-entry-date">${_journalShortDate(dk)}</span>
        ${savedAt ? `<span class="journal-saved-at">${savedAt}</span>` : ''}
        <div class="journal-entry-actions">
          <button class="btn-journal-edit" data-journal-edit="${dk}" title="Edit">✏️</button>
          <button class="btn-journal-del"  data-journal-del="${dk}"  title="Delete">🗑️</button>
        </div>
      </div>
      <div class="journal-entry-preview">${preview}</div>
    </div>`;
  }).join('');
}

function updateJournalCharCount() {
  const ta = document.getElementById('journal-today-text');
  const el = document.getElementById('journal-char-count');
  if (ta && el) el.textContent = ta.value.length + ' chars';
}

/* ─── TO-DO VIEW ─── */
function renderTodoView() {
  const dateEl = document.getElementById('todo-today-date');
  if (dateEl) dateEl.textContent =
    new Date().toLocaleDateString(undefined, { weekday:'long', month:'long', day:'numeric' });

  const active       = getOrderedHabits();
  const journalDone  = hasJournalToday();
  const restedCount  = active.filter(h => state.effort[h.id] === 'rest').length;
  const loggedHabits = active.filter(h => typeof state.effort[h.id] === 'number');
  const denom        = (active.length - restedCount) + 1; // +1 journal
  const numerator    = loggedHabits.length + (journalDone ? 1 : 0);
  const pct          = denom > 0 ? Math.round(numerator / denom * 100) : 0;

  const progText = document.getElementById('todo-progress-text');
  const progPct  = document.getElementById('todo-progress-pct');
  const progFill = document.getElementById('todo-progress-fill');
  if (progText) progText.textContent = `${numerator} of ${denom} tasks completed`;
  if (progPct)  progPct.textContent  = pct + '%';
  if (progFill) progFill.style.width = pct + '%';

  const high = [], medium = [], low = [], rest = [];
  active.forEach(h => {
    const score  = typeof h.score === 'number' ? h.score : 50;
    const effort = state.effort[h.id];
    const isRest   = effort === 'rest';
    const isLogged = typeof effort === 'number';
    const item = { habit:h, score, isLogged, isRest, effort };
    if (isRest)         rest.push(item);
    else if (score>=70) high.push(item);
    else if (score>=40) medium.push(item);
    else                low.push(item);
  });
  [high, medium, low].forEach(g => g.sort((a,b) => b.score - a.score));

  function itemHtml(item, pClass, pLabel) {
    const cat   = CATS[item.habit.cat] || CATS.health;
    const doneC = item.isLogged ? ' done' : item.isRest ? ' rest' : '';
    const icon  = item.isLogged ? '✅' : item.isRest ? '💤' : '○';
    const meta  = item.isLogged
      ? `<span class="todo-score-badge">✓ ${item.effort}% effort</span>`
      : item.isRest ? `<span class="todo-score-badge">💤 rest day</span>`
      : `<span class="todo-score-badge">${item.score} pts</span>`;
    return `<div class="todo-item${doneC}" data-todo-habit="${escAttr(item.habit.id)}">
      <span class="todo-status-icon">${icon}</span>
      <div class="todo-item-body">
        <div class="todo-item-name">${escHtml(item.habit.name)}</div>
        <div class="todo-item-meta">
          <span style="color:${cat.color}">${cat.icon} ${cat.label}</span>
          ${meta}
          <span class="todo-priority ${pClass}">${pLabel}</span>
        </div>
      </div>
      <span class="todo-arrow">→</span>
    </div>`;
  }

  let html = '';
  if (!active.length) {
    html = `<div class="empty"><span class="em-icon">📋</span>No active habits. Go to Dashboard to add some.</div>`;
  } else {
    if (high.length)   html += `<div class="todo-group-label">🔥 High Priority</div>`  + high.map(i=>itemHtml(i,'high','High')).join('');
    if (medium.length) html += `<div class="todo-group-label">⭐ Medium Priority</div>` + medium.map(i=>itemHtml(i,'medium','Medium')).join('');
    if (low.length)    html += `<div class="todo-group-label">📌 Low Priority</div>`    + low.map(i=>itemHtml(i,'low','Low')).join('');
    if (rest.length)   html += `<div class="todo-group-label">💤 Resting Today</div>`  + rest.map(i=>itemHtml(i,'low','Rest')).join('');
  }

  const jDoneClass = journalDone ? ' journal-done todo-journal-border' : ' todo-journal-border';
  html += `<div class="todo-group-label">📔 Daily Journal</div>
    <div class="todo-item${jDoneClass}" id="todo-journal-task">
      <span class="todo-status-icon">${journalDone ? '✅' : '○'}</span>
      <div class="todo-item-body">
        <div class="todo-item-name">Write today's journal</div>
        <div class="todo-item-meta">
          <span style="color:var(--gold)">📔 Daily Reflection</span>
          <span class="todo-score-badge">${journalDone ? '✓ Saved today' : 'Not written yet'}</span>
        </div>
      </div>
      <span class="todo-arrow">→</span>
    </div>`;

  html += `<div class="todo-future-section">
    <div class="todo-future-title">💡 Future Improvements Coming</div>
    <ul class="todo-future-list">
      <li>AI-generated daily focus order — Claude ranks your tasks by energy and context</li>
      <li>"Deep work first" mode — surfaces highest-importance habits each morning</li>
      <li>Overdue tracking — highlights habits you missed yesterday</li>
      <li>Morning planning vs evening review split mode</li>
      <li>Energy-based grouping — sort by light / medium / intense effort level</li>
    </ul>
  </div>`;

  const listEl = document.getElementById('todo-list');
  if (listEl) listEl.innerHTML = html;
}

/* ─── PROFILE MILESTONE PATHWAY ─── */
function buildMilestones() {
  const id      = loadIdentity() || {};
  const hDays   = Object.keys(state.heatmap || {}).length;
  const archPts = state.archivedLifetimePoints || 0;
  const jKeys   = Object.keys(loadJournal()).length;
  const allH    = state.habits.length; // includes archived
  return [
    { icon:'🌱', title:'Identity Defined',    desc:'Completed your identity profile and declared your future self.',
      done: !!(id.future && id.motive) },
    { icon:'⚡', title:'First Habit Added',   desc:'Added your first habit to start tracking.',
      done: allH > 0 },
    { icon:'📅', title:'First Day Completed', desc:'Completed and saved your first day to the heatmap.',
      done: hDays > 0 },
    { icon:'📔', title:'First Journal Written', desc:'Wrote your first daily reflection in the journal.',
      done: jKeys > 0 },
    { icon:'🔥', title:'7-Day Streak',        desc:'Tracked your habits for a full week.',
      done: hDays >= 7,
      progress: hDays < 7 ? { current: hDays, total: 7 } : null },
    { icon:'💎', title:'100 Lifetime Points', desc:'Earned 100 archived lifetime points.',
      done: archPts >= 100,
      progress: archPts < 100 ? { current: archPts, total: 100 } : null },
    { icon:'🗓️', title:'30-Day Consistency',  desc:'Tracked habits for 30 days total.',
      done: hDays >= 30,
      progress: hDays < 30 ? { current: hDays, total: 30 } : null },
    { icon:'🏆', title:'1000 Lifetime Points', desc:'Reached serious dedication — 1000 archived points.',
      done: archPts >= 1000,
      progress: archPts < 1000 ? { current: Math.min(archPts, 1000), total: 1000 } : null },
  ];
}

function renderProfileMilestones() {
  const milestones = buildMilestones();
  const currentIdx = milestones.findIndex(m => !m.done);

  let html = `<div class="profile-milestone-pathway">
    <div class="pathway-title">Achievement Pathway</div>
    <div class="pathway-track">`;

  milestones.forEach((m, i) => {
    const isDone    = m.done;
    const isCurrent = i === currentIdx;
    const isLocked  = !isDone && !isCurrent;
    const dotClass  = isDone ? 'completed' : isCurrent ? 'current' : 'locked';
    const dotLabel  = isDone ? '✓' : String(i + 1);
    const contClass = isCurrent ? 'current' : '';
    const ttlClass  = isLocked  ? 'locked-title' : '';
    const descClass = isDone    ? 'done-desc' : '';
    const descText  = isDone    ? '✓ Completed!' : m.desc;

    let progressHtml = '';
    if (!isDone && m.progress) {
      const pct = Math.min(100, Math.round(m.progress.current / m.progress.total * 100));
      progressHtml = `<div class="pathway-ms-progress-wrap">
        <div class="pathway-ms-progress"><div class="pathway-ms-progress-fill" style="width:${pct}%"></div></div>
        <div class="pathway-ms-meta">${m.progress.current.toLocaleString()} / ${m.progress.total.toLocaleString()}</div>
      </div>`;
    }

    html += `<div class="pathway-milestone">
      <div class="pathway-dot ${dotClass}">${dotLabel}</div>
      <div class="pathway-content ${contClass}">
        <div class="pathway-ms-title ${ttlClass}">${m.icon} ${m.title}</div>
        <div class="pathway-ms-desc ${descClass}">${escHtml(descText)}</div>
        ${progressHtml}
      </div>
    </div>`;
  });

  html += `</div></div>`;

  let section = document.getElementById('profile-milestone-section');
  if (!section) {
    section = document.createElement('div');
    section.id = 'profile-milestone-section';
    section.style.width = '100%';
    const inner = document.querySelector('.profile-view-inner');
    if (inner) inner.appendChild(section);
  }
  section.innerHTML = html;
}

/* ─── BOOT ─── */
async function boot() {
  applyTheme(loadTheme());
  // Auto-load API key from config.js if not already saved in localStorage
  if (!getApiKey() && typeof CONFIG !== 'undefined' && CONFIG.ANTHROPIC_API_KEY &&
      CONFIG.ANTHROPIC_API_KEY !== 'YOUR_API_KEY_HERE') {
    setApiKey(CONFIG.ANTHROPIC_API_KEY);
  }
  loadPomoState();
  showOverlay(); checkNewDay(); setDateDisplay();
  await new Promise(r=>setTimeout(r,1700));
  hideOverlay();
  if (!loadIdentity()) showOnboarding(); else showDashboard();
  refreshJournalNavDot();
  // Resume pomodoro ticking if it was running across reload
  if (pomoState.mode === 'work' || pomoState.mode === 'break') pomoStartInterval();
  renderPomo();
  // Gentle daily nudge — only if no journal entry yet today
  if (loadIdentity() && !hasJournalToday()) {
    setTimeout(() => showToast('📔 No journal entry yet today — open the Journal from the menu.'), 2200);
  }
}
boot();

/* ═══ SIDEBAR / NAV / PROFILE VIEW ═══ */
(function(){
  const sidebar  = document.getElementById('sidebar-menu');
  const overlay  = document.getElementById('sidebar-overlay');

  function openSidebar(){
    sidebar.classList.add('active');
    overlay.classList.add('active');
  }
  function closeSidebar(){
    sidebar.classList.remove('active');
    overlay.classList.remove('active');
  }
  document.getElementById('menu-toggle-btn').addEventListener('click', openSidebar);
  document.getElementById('close-sidebar-btn').addEventListener('click', closeSidebar);
  overlay.addEventListener('click', closeSidebar);

  /* ── View routing ── */
  function showView(name, habitId){
    const dash    = document.getElementById('dashboard-view');
    const prof    = document.getElementById('profile-view');
    const detail  = document.getElementById('habit-detail-view');
    const pomo    = document.getElementById('pomodoro-view');
    const journal = document.getElementById('journal-view');
    const todo    = document.getElementById('todo-view');
    dash.style.display    = (name === 'dashboard')     ? '' : 'none';
    prof.style.display    = (name === 'profile')       ? '' : 'none';
    detail.style.display  = (name === 'habit-detail')  ? '' : 'none';
    pomo.style.display    = (name === 'pomodoro')      ? '' : 'none';
    journal.style.display = (name === 'journal')       ? '' : 'none';
    todo.style.display    = (name === 'todo')          ? '' : 'none';
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    const activeNav = document.getElementById('nav-' + name);
    if (activeNav) activeNav.classList.add('active');
    if (name === 'profile')      populateProfile();
    if (name === 'habit-detail') renderHabitDetail(habitId);
    if (name === 'pomodoro')     renderPomo();
    if (name === 'journal')      { _journalEditingDate = null; renderJournalView(); }
    if (name === 'todo')         renderTodoView();
    if (name !== 'habit-detail') window.scrollTo({ top:0, behavior:'instant' });
    closeSidebar();
  }
  window._showView = showView;
  document.getElementById('detail-back-btn').addEventListener('click',   () => showView('dashboard'));
  document.getElementById('pomodoro-back-btn').addEventListener('click', () => showView('dashboard'));
  document.getElementById('journal-back-btn').addEventListener('click',  () => showView('dashboard'));
  document.getElementById('back-to-dash-btn').addEventListener('click',  () => showView('dashboard'));
  document.getElementById('todo-back-btn').addEventListener('click',     () => showView('dashboard'));
  document.getElementById('nav-dashboard').addEventListener('click', () => showView('dashboard'));
  document.getElementById('nav-pomodoro').addEventListener('click',  () => showView('pomodoro'));
  document.getElementById('nav-journal').addEventListener('click',   () => showView('journal'));
  document.getElementById('nav-profile').addEventListener('click',   () => showView('profile'));
  document.getElementById('nav-todo').addEventListener('click',      () => showView('todo'));
  /* todo-list click delegation: habit → dashboard, journal → journal */
  document.getElementById('todo-list').addEventListener('click', e => {
    if (e.target.closest('[data-todo-habit]')) { showView('dashboard'); return; }
    if (e.target.closest('#todo-journal-task')){ showView('journal');   return; }
  });
  document.getElementById('nav-settings').addEventListener('click',  () => {
    closeSidebar();
    document.getElementById('settings-btn').click();
  });

  /* ── Pomodoro controls ── */
  document.getElementById('pomo-start-btn').addEventListener('click', pomoStart);
  document.getElementById('pomo-reset-btn').addEventListener('click', pomoReset);
  document.getElementById('pomo-skip-btn').addEventListener('click', pomoSkip);
  document.getElementById('pomo-work-min').addEventListener('change', function(){
    const v = parseInt(this.value, 10);
    if (!isFinite(v) || v < 1) { this.value = pomoState.workMin; return; }
    pomoState.workMin = Math.min(120, v);
    savePomoState();
    if (pomoState.mode === 'idle') renderPomo();
  });
  document.getElementById('pomo-break-min').addEventListener('change', function(){
    const v = parseInt(this.value, 10);
    if (!isFinite(v) || v < 1) { this.value = pomoState.breakMin; return; }
    pomoState.breakMin = Math.min(60, v);
    savePomoState();
    if (pomoState.mode === 'idle') renderPomo();
  });

  /* ── Journal controls ── */
  document.getElementById('journal-today-text').addEventListener('input', updateJournalCharCount);
  document.getElementById('journal-save-btn').addEventListener('click', () => {
    const editing = _journalEditingDate || todayKey();
    const text = document.getElementById('journal-today-text').value.trim();
    if (!text) {
      showToast('⚠️ Write something before saving your journal.');
      document.getElementById('journal-today-text').focus();
      return;
    }
    setJournalEntry(editing, text);
    _journalEditingDate = null;
    refreshJournalNavDot();
    renderJournalView();
    showToast('📔 Journal saved!');
  });
  document.getElementById('journal-timeline').addEventListener('click', e => {
    const editBtn = e.target.closest('[data-journal-edit]');
    const delBtn  = e.target.closest('[data-journal-del]');
    if (editBtn) {
      _journalEditingDate = editBtn.dataset.journalEdit;
      renderJournalView();
      document.getElementById('journal-today-text').focus();
      window.scrollTo({ top:0, behavior:'smooth' });
      return;
    }
    if (delBtn) {
      const dk = delBtn.dataset.journalDel;
      if (!confirm(`Delete entry from ${_journalFriendlyDate(dk)}?\nThis cannot be undone.`)) return;
      setJournalEntry(dk, '');
      if (_journalEditingDate === dk) _journalEditingDate = null;
      refreshJournalNavDot();
      renderJournalView();
      showToast('🗑️ Entry deleted.');
    }
  });

  /* ── Theme toggle ── */
  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  });

  /* ── Milestone collapse ── */
  document.getElementById('toggle-milestones-btn').addEventListener('click', function(){
    const grid = document.getElementById('milestone-grid');
    const hidden = grid.style.maxHeight === '0px';
    if (hidden) {
      grid.style.maxHeight = grid.scrollHeight + 'px';
      grid.style.opacity   = '1';
      this.textContent     = 'Hide Milestones';
    } else {
      grid.style.maxHeight = '0px';
      grid.style.opacity   = '0';
      this.textContent     = 'Show Milestones';
    }
  });
  /* ── Dashboard meter toggle ── */
  document.getElementById('starting-percentage-display').addEventListener('click', function(){
    if (this.dataset.view === 'percentage') {
      this.textContent = getCurrentDevelopmentPoints().toLocaleString() + ' pts';
      this.dataset.view = 'points';
    } else {
      this.textContent = getCurrentDevelopmentPercentage().toFixed(6) + '%';
      this.dataset.view = 'percentage';
    }
  });

  /* ── Image upload ── */
  document.getElementById('profile-pic-wrapper').addEventListener('click', () => {
    document.getElementById('profile-upload').click();
  });
  document.getElementById('profile-upload').addEventListener('change', function(){
    const file = this.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      const b64 = e.target.result;
      document.getElementById('profile-pic-img').src = b64;
      document.getElementById('profile-pic-img').style.display = '';
      const id = loadIdentity() || {};
      id.profile_pic = b64;
      saveIdentity(id);
    };
    reader.readAsDataURL(file);
  });

  /* ── Name edit ── */
  document.getElementById('profile-name').addEventListener('blur', function(){
    const id = loadIdentity() || {};
    id.name = this.value.trim();
    saveIdentity(id);
  });

  /* ── Populate profile view ── */
  function fmtPts(n){
    if (n>=1e9) return (n/1e9).toFixed(2)+'B';
    if (n>=1e6) return (n/1e6).toFixed(1)+'M';
    if (n>=1e3) return (n/1e3).toFixed(1)+'K';
    return String(Math.round(n));
  }
  function populateProfile(){
    const id  = loadIdentity() || {};
    const img = document.getElementById('profile-pic-img');
    if (id.profile_pic){ img.src = id.profile_pic; img.style.display = ''; }
    else { img.src = ''; img.style.display = 'none'; }
    document.getElementById('profile-name').value              = id.name      || '';
    document.getElementById('profile-future').textContent      = id.future    || id.dream || '—';
    document.getElementById('profile-testimony').textContent   = id.testimony || '—';
    const current  = getCurrentDevelopmentPoints();
    const required = getTotalRequiredPoints();
    const pct      = required > 0 ? Math.min(current / required * 100, 100) : 0;
    document.getElementById('profile-points-text').textContent = current.toLocaleString() + ' / ' + required.toLocaleString() + ' pts';
    document.getElementById('profile-points-bar').style.width  = pct.toFixed(4) + '%';
    renderProfileMilestones();
  }
})();
