/* Draw Steel character sheet — single-user, offline, localStorage only. */
'use strict';
(() => {
  const KEY = 'ds-sheet-v1';
  const PKEY = 'ds-sheet-v1-portrait';
  const PREV = 'ds-sheet-v1-previous';
  const UIKEY = 'ds-sheet-ui';
  const APP = 'drawsteel-sheet';
  const VERSION = 1;

  const SKILLS = {
    Crafting: ['Alchemy', 'Architecture', 'Blacksmithing', 'Carpentry', 'Cooking', 'Fletching', 'Forgery', 'Jewelry', 'Mechanics', 'Tailoring'],
    Exploration: ['Climb', 'Drive', 'Endurance', 'Gymnastics', 'Heal', 'Jump', 'Lift', 'Navigate', 'Ride', 'Swim'],
    Interpersonal: ['Brag', 'Empathize', 'Flirt', 'Gamble', 'Handle Animals', 'Interrogate', 'Intimidate', 'Lead', 'Lie', 'Music', 'Perform', 'Persuade', 'Read Person'],
    Intrigue: ['Alertness', 'Conceal Object', 'Disguise', 'Eavesdrop', 'Escape Artist', 'Hide', 'Pick Lock', 'Pick Pocket', 'Sabotage', 'Search', 'Sneak', 'Track'],
    Lore: ['Culture', 'Criminal Underworld', 'History', 'Magic', 'Monsters', 'Nature', 'Psionics', 'Religion', 'Rumors', 'Society', 'Strategy', 'Timescape'],
  };
  // Skill keys are "Group:Name" so "Heal" (Exploration) and others stay unambiguous.
  const SKILL_KEYS = Object.entries(SKILLS).flatMap(([g, list]) => list.map(s => `${g}:${s}`));
  const CONDITIONS = ['Bleeding', 'Dazed', 'Frightened', 'Grabbed', 'Prone', 'Restrained', 'Slowed', 'Taunted', 'Weakened'];
  const CATS = ['Free Strike', 'Signature', 'Heroic', 'Other'];
  const CHARS = [['might', 'Might'], ['agility', 'Agility'], ['reason', 'Reason'], ['intuition', 'Intuition'], ['presence', 'Presence']];
  const LISTS = { titles: 'Titles', trinkets: 'Trinkets', treasures: 'Leveled Treasures', consumables: 'Consumables' };

  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = parseInt(String(v).replace('−', '-'), 10); return Number.isFinite(n) ? n : null; };

  // Transcribed from the paper ability cards. A fresh sheet starts with these.
  const SEED_ABILITIES = [
    { name: 'Mind Spike', action: 'Main action', cost: '', category: 'Free Strike', target: 'One creature', distance: 'Ranged 10', keywords: 'Psionic, Ranged, Strike, Telepathy',
      details: 'Power Roll + Reason:\n≤11: 2 + R psychic damage\n12–16: 4 + R psychic damage\n17+: 6 + R psychic damage\n\nStrained: The target takes an extra 2 psychic damage. You also take 2 psychic damage that can\'t be reduced in any way.' },
    { name: 'Accelerate', action: 'Maneuver', cost: '', category: 'Other', target: 'Self or one creature', distance: 'Ranged 10', keywords: 'Psionic, Ranged',
      details: 'Effect: The target shifts up to a number of squares equal to your Reason score.\n\nSpend 2 Clarity: The target can use a maneuver.' },
    { name: 'Again', action: 'Triggered action', cost: '', category: 'Other', target: 'Self or one creature', distance: 'Ranged 10', keywords: 'Psionic, Ranged',
      details: 'Trigger: The target makes an ability roll.\n\nEffect: You can use this ability after seeing the result of the triggering roll. The target must reroll the power roll and use the new roll.' },
    { name: 'Awe', action: 'Main action', cost: '3', category: 'Heroic', target: 'One creature', distance: 'Ranged 10', keywords: 'Psionic, Ranged, Strike, Telepathy',
      details: 'Effect: If you target an ally, they gain temporary Stamina equal to 3 × your Presence, and they can end one effect that is ended by a saving throw or that ends at the end of their turn.\nIf you target an enemy, make a power roll.\n\nPower Roll + Presence:\n≤11: 3 + P psychic damage; I < WEAK, frightened\n12–16: 5 + P psychic damage; I < AVERAGE, frightened\n17+: 9 + P psychic damage; I < STRONG, frightened' },
    { name: 'Flashback', action: 'Maneuver', cost: '5', category: 'Heroic', target: 'Self or one ally', distance: 'Ranged 10', keywords: 'Chronopathy, Psionic, Ranged',
      details: 'Effect: The target uses an ability with a base Heroic Resource cost of 7 or lower that they\'ve previously used this round, without needing to spend the base cost. Augmentations to the ability can be paid for as usual.\n\nStrained: You take 1d6 damage and are slowed (save ends).' },
    { name: 'Applied Chronometrics', action: 'Maneuver', cost: '5', category: 'Other', target: 'Creatures × roll', distance: 'Ranged 10', keywords: 'Chronopathy, Psionic, Ranged',
      details: 'Power Roll + Presence:\n≤11: You target 2 creatures, one of which can be you\n12–16: 3 creatures (can include you)\n17+: 4 creatures (can include you)\n\nEffect: Until the start of your next turn, each target gains a +5 bonus to speed, they can\'t be made dazed, and they can use an additional maneuver on their turn. If a target is already dazed, that condition ends.\n\nStrained: Your speed is halved until the end of the encounter.' },
    { name: 'Entropic Bolt', action: 'Main action', cost: '', category: 'Signature', target: 'One creature or object', distance: 'Ranged 10', keywords: 'Chronopathy, Psionic, Ranged, Strike',
      details: 'Power Roll + Presence:\n≤11: 2 + P corruption damage; P < WEAK, slowed\n12–16: 3 + P corruption damage; P < AVERAGE, slowed\n17+: 5 + P corruption damage; P < STRONG, slowed\n\nEffect: The target takes 1 extra damage for each additional time they are targeted by this ability during the encounter.\n\nStrained: You gain 1 Clarity when you obtain a tier 2 or tier 3 outcome on the power roll.' },
    { name: 'Kinetic Pulse', action: 'Main action', cost: '', category: 'Signature', target: 'Each enemy in the area', distance: '1 burst', keywords: 'Area, Psionic, Telepathy',
      details: 'Power Roll + Reason:\n≤11: 2 psychic damage\n12–16: 5 psychic damage; push 1\n17+: 7 psychic damage; push 2\n\nStrained: The size of the burst increases by 2, and you are bleeding until the start of your next turn.' },
  ];

  const blankAbility = () => ({ id: uid(), name: '', action: '', cost: '', category: '', target: '', distance: '', keywords: '', details: '' });
  const blankProject = () => ({ id: uid(), name: '', assigned: '', characteristic: '', goal: '', points: '' });
  const blankEntry = () => ({ id: uid(), text: '' });
  const blankCond = (name = '', custom = false) => ({ id: uid(), name, custom, eot: false, save: false });

  // Everything else transcribed from the paper sheet (photos, Nov 2026).
  const PAPER = {
    fields: {
      name: 'Hetki hetkien välissä', ancestry: 'High Elf', cls: 'Talent', career: 'Aristocrat', subclass: 'Chronomancer',
      wealth: '2', renown: '2', xp: '17',
      might: '-1', agility: '1', reason: '2', intuition: '1', presence: '2',
      size: '1M', speed: '5', disengage: '1', stability: '0',
      'stamina.current': '17', 'stamina.max': '27', 'stamina.winded': '15', 'stamina.dying': '0 to −15',
      'recoveries.current': '4', 'recoveries.max': '8', 'recoveries.value': '10',
      'resource.name': 'Clarity',
      'potency.0.label': 'Weak', 'potency.0.value': 'R−2',
      'potency.1.label': 'Average', 'potency.1.value': 'R−1',
      'potency.2.label': 'Strong', 'potency.2.value': 'R',
      'equipment.tierLabels.0': '≤11', 'equipment.tierLabels.2': '17+',
      classFeatures: [
        'AUGMENTATION: Force Augmentation',
        'Your damage-dealing psionic abilities gain a +1 bonus to rolled damage.',
        '',
        'TALENT WARD: Steel Ward',
        'Whenever you take damage, after the damage resolves, you gain damage immunity equal to your Reason score until the end of your next turn.',
        '',
        'Stamina: 21 + 6 (Bloodbound Band). +6 Stamina per level.',
        '',
        'HEROIC RESOURCE RULES (Clarity)',
        '- Combatin alussa saa yhtä paljon claritya kuin on victoryja.',
        '- Joka vuoro 1d3 claritya.',
        '- Ensimmäisen kerran joka vuoro, kun creaturea force movetaan, saa yhden (1) clarityn.',
        '- Voit käyttää claritya, jota sulla ei ole, ja pistää heroic resourcen negatiiviseksi, yhteensä R+1 negatiivisiksi.',
        '- Kun menet alle 0 clarityn, olet strained. Huomaa että jossain abilityssa reason scorea.',
        '- Tämä vaikuttaa!',
        '- Menetät jäljelläolevan clarityn/clarityvelan tappelun loputtua.',
      ].join('\n'),
      'culture.environment': 'Secluded', 'culture.organization': 'Bureaucratic', 'culture.upbringing': 'Academic',
      'culture.languages': 'Hyrallic, Caelian, the first language, Mindspeech (range 10?)',
      incident: 'The guardians who instilled in you the virtues of doing the right thing were murdered in a senseless, petty robbery. Though their wealth was bequeathed to you, it did little to assuage the guilt you felt for being unable to stop the crime. You decided to use your riches to fund your life as a hero, whether publicly or using an alter ego.',
      'complication.name': 'Bereaved',
      'complication.details': 'Whenever you don\'t know what to do, you can appeal to your loved one\'s spirit for help. Spend a hero token to have the Director determine the next best thing to do. If the Director can\'t think what to do, don\'t spend the hero token.\n\nDrawback: Weakness — Corruption 5.',
    },
    skills: ['Interpersonal:Empathize', 'Interpersonal:Flirt', 'Interpersonal:Lie', 'Interpersonal:Persuade', 'Interpersonal:Read Person',
      'Intrigue:Alertness', 'Lore:Psionics', 'Lore:Society', 'Lore:Timescape'],
    lists: {
      traits: [
        'High Elf Glamour: Makes others see you as interesting and engaging, granting you an edge on Presence tests using the Flirt or Persuade skills. You appear and sound to each creature you meet …',
        'Glamour of Terror: When a foe strikes you, you reverse the magic of your glamour to instill fear into their heart. Whenever you take damage from a creature, you can use a triggered action to make that creature frightened of you until the end of the next turn.',
        'High Senses: You gain an edge on tests to notice threats.',
        'I\'ve Read About This (perk):\n• Who is the most influential public figure in this settlement?\n• Who in this settlement would be the friendliest to us right now?\n• What does this settlement need most from outsiders?',
        'Ease the Hours (perk): You can increase the number of rounds in a montage test by 1 if the test would end before the heroes hit the success limit.',
      ],
      titles: [
        'Violet\'s Saviour: edge testeihin Broadhurstin asukkaiden kanssa vuorovaikutukseen.',
        'Courser: Chantarelle: One with the wilderness — when in nature, can be surprised.',
      ],
      trinkets: ['Bloodbound Band: +6 Stamina', 'Steel brooch — Courser symbol', 'Delian Knight-commander\'s ring', 'Black Ash Strike'],
      consumables: ['Healing potion', 'Snapdragon ×2'],
    },
    projects: [
      { name: 'Foesense Lenses', assigned: 'Ashley', characteristic: 'R/I', goal: '450', points: '56' },
      { name: 'Healing Potion', assigned: '', characteristic: 'R/I', goal: '45', points: '6' },
    ],
  };

  // Fill only empty fields and add missing entries; never overwrites anything. Returns number of changes.
  function applyPaper(s) {
    let n = 0;
    const getp = p => p.split('.').reduce((o, k) => (o == null ? o : o[k]), s);
    const setp = (p, v) => { const ks = p.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], s)[last] = v; };
    for (const [p, v] of Object.entries(PAPER.fields)) if (getp(p) === '') { setp(p, v); n++; }
    for (const k of PAPER.skills) if (!s.skills.includes(k)) { s.skills.push(k); n++; }
    const norm = t => String(t).trim().toLowerCase();
    for (const [k, arr] of Object.entries(PAPER.lists)) {
      const have = new Set(s[k].map(e => norm(e.text)));
      for (const text of arr) if (!have.has(norm(text))) { s[k].push({ id: uid(), text }); n++; }
    }
    const pn = new Set(s.projects.map(p => norm(p.name)));
    for (const p of PAPER.projects) if (!pn.has(norm(p.name))) { s.projects.push({ ...blankProject(), ...p }); n++; }
    const an = new Set(s.abilities.map(a => norm(a.name)));
    for (const a of SEED_ABILITIES) if (!an.has(norm(a.name))) { s.abilities.push({ ...blankAbility(), ...a }); n++; }
    return n;
  }

  // A brand-new sheet = empty sheet + everything from paper.
  function defaults() { const s = baseSheet(); applyPaper(s); return s; }

  function baseSheet() {
    return {
      app: APP, version: VERSION, updatedAt: '',
      name: '', ancestry: '', cls: '', career: '', subclass: '',
      victories: '', level: '', wealth: '', renown: '', xp: '',
      might: '', agility: '', reason: '', intuition: '', presence: '',
      size: '', speed: '', disengage: '', stability: '',
      stamina: { current: '', max: '', temp: '', winded: '', dying: '' },
      recoveries: { current: '', max: '', value: '' },
      resource: { name: '', current: '' },
      surges: { current: '', damage: '' },
      potency: [{ label: '', value: '' }, { label: '', value: '' }, { label: '', value: '' }],
      saveThreshold: '',
      conditions: [...CONDITIONS.map(n => blankCond(n)), blankCond('', true), blankCond('', true)],
      equipment: {
        name: '', kit: false, weapon: '', armor: '', effects: '',
        speed: '', disengage: '', stamina: '', stability: '', meleeDist: '', rangedDist: '',
        tierLabels: ['', '12–16', ''], melee: ['', '', ''], ranged: ['', '', ''],
      },
      abilities: [],
      classFeatures: '',
      culture: { environment: '', organization: '', upbringing: '', languages: '' },
      careerBenefits: '', incident: '',
      complication: { name: '', details: '' },
      traits: [],
      skills: [],
      titles: [], trinkets: [], treasures: [], consumables: [],
      projects: [],
    };
  }

  /* ---------- Validation / normalisation ---------- */
  const RECORDS = {
    abilities: blankAbility, projects: blankProject, traits: blankEntry,
    titles: blankEntry, trinkets: blankEntry, treasures: blankEntry, consumables: blankEntry,
  };
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

  // Collect type problems in incoming data (missing keys are fine; wrong types are not).
  function typeErrors(def, val, path, out) {
    if (val === undefined) return out;
    if (Array.isArray(def)) {
      if (!Array.isArray(val)) { out.push(`${path} should be a list`); return out; }
      const key = path.split('.').pop();
      if (RECORDS[key] || key === 'conditions') {
        const tmpl = key === 'conditions' ? blankCond() : RECORDS[key]();
        val.forEach((item, i) => isObj(item) ? typeErrors(tmpl, item, `${path}[${i}]`, out) : out.push(`${path}[${i}] should be a record`));
      } else if (key === 'skills') {
        if (val.some(s => typeof s !== 'string')) out.push(`${path} should contain skill names`);
      } else {
        val.forEach((item, i) => def[0] !== undefined && typeErrors(def[0], item, `${path}[${i}]`, out));
      }
      return out;
    }
    if (isObj(def)) {
      if (!isObj(val)) { out.push(`${path} should be a group of fields`); return out; }
      for (const k of Object.keys(def)) if (k !== 'id') typeErrors(def[k], val[k], path ? `${path}.${k}` : k, out);
      if ('id' in def && val.id !== undefined && typeof val.id !== 'string') out.push(`${path}.id should be text`);
      return out;
    }
    if (typeof def === 'string' && !(typeof val === 'string' || (typeof val === 'number' && Number.isFinite(val)))) out.push(`${path} should be text`);
    if (typeof def === 'boolean' && typeof val !== 'boolean') out.push(`${path} should be true/false`);
    return out;
  }

  function merge(def, val) {
    if (Array.isArray(def)) return Array.isArray(val) ? val : def;
    if (isObj(def)) {
      const src = isObj(val) ? val : {};
      const o = {};
      for (const k of Object.keys(def)) o[k] = merge(def[k], src[k]);
      return o;
    }
    if (typeof def === 'string') return typeof val === 'string' ? val : (typeof val === 'number' && Number.isFinite(val) ? String(val) : def);
    if (typeof def === 'boolean') return typeof val === 'boolean' ? val : def;
    return def;
  }

  function normalize(raw) {
    const d = defaults();
    const s = merge(d, raw);
    s.app = APP; s.version = VERSION;
    const seen = new Set();
    const recs = (arr, make) => arr.filter(isObj).map(x => {
      const r = merge(make(), x);
      if (typeof x.id === 'string' && x.id && !seen.has(x.id)) r.id = x.id;
      seen.add(r.id);
      return r;
    });
    for (const [k, make] of Object.entries(RECORDS)) s[k] = recs(s[k], make);
    s.conditions = Array.isArray(raw?.conditions) && raw.conditions.length ? recs(s.conditions, blankCond) : d.conditions;
    const three = (arr, make) => [0, 1, 2].map(i => make(arr[i]));
    s.potency = three(Array.isArray(s.potency) ? s.potency : [], p => merge({ label: '', value: '' }, p));
    for (const k of ['tierLabels', 'melee', 'ranged']) {
      const src = Array.isArray(s.equipment[k]) ? s.equipment[k] : [];
      s.equipment[k] = three(src, (v, i) => merge('', v));
    }
    s.skills = [...new Set(s.skills.filter(k => SKILL_KEYS.includes(k)))];
    s.abilities.forEach(a => { if (a.category && !CATS.includes(a.category)) a.category = 'Other'; });
    return s;
  }

  /* ---------- State, storage ---------- */
  let state, portrait = null, saveTimer = null, loadedFromStorage = false;
  const ui = loadUI();
  const expanded = new Set(), editing = new Set();
  let filter = 'All', query = '';

  function loadUI() { try { return JSON.parse(localStorage.getItem(UIKEY)) || {}; } catch { return {}; } }
  function saveUI() { try { localStorage.setItem(UIKEY, JSON.stringify(ui)); } catch { /* non-essential */ } }

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch { /* storage blocked */ }
    if (raw) {
      try {
        state = normalize(JSON.parse(raw)); loadedFromStorage = true;
        // Saved before Mac copies existed: give it an old time, so any real copy on the Mac counts as newer.
        if (!state.updatedAt) state.updatedAt = '2000-01-01T00:00:00.000Z';
      }
      catch {
        try { localStorage.setItem(KEY + '-unreadable-' + Date.now(), raw); } catch { }
        state = defaults();
        setTimeout(() => toast('Saved data could not be read. A copy was kept; starting a fresh sheet.'), 300);
      }
    } else state = defaults();
    try { portrait = localStorage.getItem(PKEY); } catch { portrait = null; }
  }

  let saveKind = 'saved', macKind = '';
  function setStatus(kind) { saveKind = kind; paintStatus(); }
  function paintStatus() {
    const el = $('#status');
    el.className = 'status' + (saveKind === 'failed' ? ' failed' : '');
    const base = saveKind === 'saved' ? 'Saved on this device' : saveKind === 'saving' ? 'Saving…' : 'Not saved! Tap ⤓ to export';
    const mac = { ok: ' · copied to Mac', off: ' · Mac not reachable', newer: ' · Mac has a newer copy' }[macKind] || '';
    el.textContent = base + (saveKind === 'saving' ? '' : mac);
  }
  // Every edit is time-stamped, so the Mac copy can tell newer from older.
  function scheduleSave() { state.updatedAt = new Date().toISOString(); setStatus('saving'); clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 250); }
  function saveNow() {
    clearTimeout(saveTimer); saveTimer = null;
    try { localStorage.setItem(KEY, JSON.stringify(state)); setStatus('saved'); scheduleSync(); return true; }
    catch { setStatus('failed'); scheduleSync(); return false; }
  }
  const flush = () => { if (saveTimer) saveNow(); if (syncTimer) syncNow(); };

  /* ---------- Copy to the Mac (only when served by serve.js) ---------- */
  const SYNC_URL = 'api/sheet';
  const canSync = /^https?:$/.test(location.protocol);
  let syncTimer = null, syncing = false, syncAgain = false;
  function scheduleSync() { if (!canSync || !state.updatedAt) return; clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 1500); }
  async function syncNow(force = false) {
    clearTimeout(syncTimer); syncTimer = null;
    if (syncing) { syncAgain = true; return; }
    syncing = true;
    try {
      const sent = state.updatedAt;
      // "base" = the Mac copy this device last saw; the Mac refuses if another device saved since.
      const body = JSON.stringify({ ...exportObj(), base: ui.macBase || '' });
      const r = await fetch(SYNC_URL + (force ? '?force=1' : ''), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60000 });
      if (r.ok) { macKind = 'ok'; ui.macBase = sent; saveUI(); hideMacBanner(); }
      else if (r.status === 409) { macKind = 'newer'; checkMacCopy(); }
      else macKind = 'off';
    } catch { macKind = 'off'; }
    syncing = false; paintStatus();
    if (syncAgain) { syncAgain = false; syncNow(); }
  }
  let macCopy = null;
  async function checkMacCopy() {
    if (!canSync) return;
    try {
      const r = await fetch(SYNC_URL, { cache: 'no-store' });
      if (r.status === 404) { macKind = ''; ui.macBase = ''; saveUI(); if (state.updatedAt) scheduleSync(); return paintStatus(); }
      if (!r.ok) return;
      const data = await r.json(), theirs = String(data?.sheet?.updatedAt || '');
      const mine = state.updatedAt || '';
      if (theirs === mine) { macKind = 'ok'; if (ui.macBase !== theirs) { ui.macBase = theirs; saveUI(); } }
      else if (theirs === (ui.macBase || '')) { macKind = 'ok'; scheduleSync(); } // only this device changed
      else { macKind = 'newer'; showMacBanner(data, theirs); }                    // another device saved
      paintStatus();
    } catch { macKind = 'off'; paintStatus(); }
  }
  function showMacBanner(data, when) {
    macCopy = data;
    const b = $('#mac-banner');
    $('#mac-when').textContent = new Date(when).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    b.hidden = false;
  }
  function hideMacBanner() { macCopy = null; $('#mac-banner').hidden = true; }
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  /* ---------- Paths ---------- */
  function stepInto(o, seg) { if (o == null) return undefined; return seg[0] === '#' ? (Array.isArray(o) ? o.find(x => x.id === seg.slice(1)) : undefined) : o[seg]; }
  function resolve(path) { const segs = path.split('.'); let o = state; for (let i = 0; i < segs.length - 1; i++) o = stepInto(o, segs[i]); return [o, segs[segs.length - 1]]; }
  const get = path => { const [o, k] = resolve(path); return o == null ? undefined : o[k]; };
  const set = (path, v) => { const [o, k] = resolve(path); if (o != null) o[k] = v; };

  /* ---------- Undo ---------- */
  const undoStack = [];
  function pushUndo(entry) { undoStack.push(entry); if (undoStack.length > 60) undoStack.shift(); paintUndo(); }
  function paintUndo() {
    const b = $('#undo-btn'), top = undoStack[undoStack.length - 1];
    b.disabled = !top;
    b.setAttribute('aria-label', top ? `Undo: ${top.label}` : 'Nothing to undo');
    b.title = top ? `Undo: ${top.label}` : 'Nothing to undo';
  }
  function undo() {
    const u = undoStack.pop(); if (!u) return;
    u.undo(); paintUndo(); afterChange(); toast(`Undid: ${u.label}`);
  }
  // Apply a set of path changes as one undoable step.
  function change(label, muts) {
    const prev = muts.map(([p]) => [p, get(p)]);
    muts.forEach(([p, v]) => set(p, v));
    pushUndo({ label, undo: () => prev.forEach(([p, v]) => set(p, v)) });
    afterChange();
  }
  function afterChange() { syncBound(); refreshDerived(); scheduleSave(); }

  /* ---------- Template helpers ---------- */
  // o: {num: digits keyboard, signed: allow minus, area, rows, lock, ph, cls, undo}
  function input(path, label, o = {}) {
    const a = [`data-bind="${path}"`, 'autocomplete="off"'];
    if (o.num) a.push('inputmode="numeric"');
    if (o.lock) a.push('data-lock');
    if (o.ph) a.push(`placeholder="${esc(o.ph)}"`);
    if (o.undo) a.push(`data-undo="${esc(o.undo)}"`);
    if (o.aria) a.push(`aria-label="${esc(o.aria)}"`);
    if (o.id) a.push(`id="${o.id}"`);
    if (o.list) a.push(`list="${o.list}"`);
    if (o.area) return `<textarea ${a.join(' ')} rows="${o.rows || 4}"></textarea>`;
    return `<input type="text" ${a.join(' ')} ${o.attrs || ''}>`;
  }
  const fld = (label, path, o = {}) => `<label class="fld ${o.cls || ''}"><span>${label}</span>${input(path, label, o)}</label>`;
  const lockNote = `<div class="lock-note"><span class="is-locked">🔒 Locked for play so nothing changes by accident.</span><span class="is-unlocked">✎ Editing unlocked.</span><button type="button" class="btn sm" data-action="toggle-lock"><span class="is-locked">Unlock editing</span><span class="is-unlocked">Lock again</span></button></div>`;

  function tracker(label, path, o = {}) {
    const id = 'trk-' + path.replace(/\W/g, '-');
    return `<div class="trk">
      <label class="lbl" for="${id}">${label}</label>
      <div class="trk-row">
        <button type="button" class="step minus" data-step="${path}" data-delta="-1" data-label="${esc(o.undo || label)}" aria-label="Decrease ${esc(label)} by 1">−</button>
        ${input(path, label, { id, num: !o.signed, undo: o.undo || label })}
        <button type="button" class="step" data-step="${path}" data-delta="1" data-label="${esc(o.undo || label)}" aria-label="Increase ${esc(label)} by 1">+</button>
      </div></div>`;
  }

  /* ---------- Tabs ---------- */
  function playTab() {
    return `
    <section class="card hero-card" aria-label="Hero summary">
      <div class="portrait" data-portrait></div>
      <div>
        <h1 class="hero-name" data-show="name" data-empty="Unnamed hero"></h1>
        <p class="hero-line"><span data-show="ancestry" data-empty="Ancestry"></span> · <span data-show="cls" data-empty="Class"></span> · Level <span data-show="level" data-empty="—"></span></p>
      </div>
      <dl class="chars">${CHARS.map(([k, l]) => `<div><dt>${l}</dt><dd data-show="${k}" data-empty="—"></dd></div>`).join('')}</dl>
      <dl class="mini">${[['speed', 'Speed'], ['disengage', 'Disengage'], ['stability', 'Stability'], ['size', 'Size']].map(([k, l]) => `<div><dt>${l}</dt><dd data-show="${k}" data-empty="—"></dd></div>`).join('')}</dl>
    </section>

    <section class="card" aria-labelledby="h-stam">
      <div class="card-h"><h2 id="h-stam">Stamina</h2><span id="stam-badge" class="badge" hidden></span></div>
      <div class="stam-main">
        <button type="button" class="step xl minus" data-step="stamina.current" data-delta="-1" data-label="Stamina" aria-label="Lower current Stamina by 1">−</button>
        <div class="stam-val">
          <label class="sr-only" for="stam-cur">Current Stamina (can be negative)</label>
          ${input('stamina.current', 'Current Stamina', { id: 'stam-cur', undo: 'Current Stamina', attrs: 'class="big-in" enterkeyhint="done"' })}
          <div class="of"><button type="button" class="btn sm" data-action="flip-sign" aria-label="Flip sign of current Stamina">±</button>
            <label for="stam-max">of</label>${input('stamina.max', 'Maximum Stamina', { id: 'stam-max', num: true, lock: true, undo: 'Max Stamina', ph: 'max' })}</div>
        </div>
        <button type="button" class="step xl" data-step="stamina.current" data-delta="1" data-label="Stamina" aria-label="Raise current Stamina by 1">+</button>
      </div>
      <div class="quick" role="group" aria-label="Apply an amount">
        <input type="text" id="amt" inputmode="numeric" placeholder="Amount" aria-label="Amount to apply" autocomplete="off">
        <button type="button" class="btn sm" data-action="damage">Damage</button>
        <button type="button" class="btn sm" data-action="heal">Heal</button>
        <button type="button" class="btn sm" data-action="addtemp">+Temp</button>
      </div>
      <p class="note" style="margin-top:6px">Damage takes Temporary Stamina first. Heal stops at your maximum once one is entered.</p>
      <div class="trk-grid">
        ${tracker('Temporary Stamina', 'stamina.temp', { undo: 'Temporary Stamina' })}
        ${fld('Winded at or below', 'stamina.winded', { num: true, lock: true, undo: 'Winded threshold' })}
        ${fld('Dying range', 'stamina.dying', { lock: true, ph: 'e.g. 0 to −10' })}
      </div>
    </section>

    <div class="grid-2">
      <section class="card" aria-labelledby="h-rec">
        <div class="card-h"><h2 id="h-rec">Recoveries</h2></div>
        <div class="trk-grid" style="margin-top:0">
          ${tracker('Remaining', 'recoveries.current', { undo: 'Recoveries' })}
          ${fld('Maximum', 'recoveries.max', { num: true, lock: true })}
          ${fld('Recovery value (Stamina regained)', 'recoveries.value', { num: true, lock: true })}
        </div>
        <button type="button" class="btn primary" style="margin-top:10px;width:100%" data-action="spend-recovery">Spend a Recovery</button>
      </section>
      <section class="card" aria-labelledby="h-res">
        <div class="card-h"><h2 id="h-res">Heroic Resource</h2></div>
        ${fld('Resource name', 'resource.name', { lock: true, ph: 'Name your resource' })}
        <div style="margin-top:10px">${tracker('Current amount', 'resource.current', { undo: 'Heroic Resource', signed: true })}</div>
      </section>
      <section class="card" aria-labelledby="h-surge">
        <div class="card-h"><h2 id="h-surge">Surges</h2></div>
        <div class="trk-grid" style="margin-top:0">
          ${tracker('Surges', 'surges.current', { undo: 'Surges' })}
          ${fld('Damage per Surge spent', 'surges.damage', { lock: true })}
        </div>
        <p class="reminder">Spend 2 surges: increase one ability's potency by 1.</p>
      </section>
      <section class="card" aria-labelledby="h-pot">
        <div class="card-h"><h2 id="h-pot">Potency</h2></div>
        <div class="potency">${[0, 1, 2].map(i => `<div class="pbox">${input(`potency.${i}.label`, '', { lock: true, ph: `Label ${i + 1}`, aria: `Potency ${i + 1} label` })}${input(`potency.${i}.value`, '', { lock: true, ph: '—', aria: `Potency ${i + 1} value` })}</div>`).join('')}</div>
        <p class="note" style="margin-top:8px">Weak · Average · Strong, as on the paper sheet. Labels are editable.</p>
      </section>
    </div>

    <section class="card" aria-labelledby="h-cond">
      <div class="card-h"><h2 id="h-cond">Conditions</h2><button type="button" class="btn sm ghost" data-action="clear-conds">Clear all marks</button></div>
      <div class="active-conds" id="active-conds" aria-live="polite"></div>
      <table class="conds"><thead><tr><th scope="col">Condition</th><th scope="col">End of Turn</th><th scope="col">Save Ends</th></tr></thead><tbody id="cond-body"></tbody></table>
      <div class="trk-grid">
        ${fld('Save threshold', 'saveThreshold', { lock: true, ph: '—' })}
      </div>
      <p class="reminder">Saving throw: roll a d10 at the end of your turn.</p>
    </section>

    <section class="card" aria-labelledby="h-skl">
      <div class="card-h"><h2 id="h-skl">Skills</h2></div>
      <div class="skill-chips" id="skill-chips"></div>
    </section>`;
  }

  function abilitiesTab() {
    return `
    <section class="card ab-tools" aria-label="Find abilities">
      <div class="card-h" style="margin:0"><h2>Abilities <small class="note" id="ab-count"></small></h2>
        <div class="btn-row"><button type="button" class="btn sm ghost" data-action="collapse-all">Collapse all</button><button type="button" class="btn sm primary" data-action="add-ability">+ Add ability</button></div></div>
      <label class="sr-only" for="ab-search">Search abilities</label>
      <input type="search" id="ab-search" placeholder="Search name, keyword, text…" autocomplete="off">
      <div class="filters" role="group" aria-label="Filter by category">${['All', ...CATS].map(c => `<button type="button" data-filter="${c}" aria-pressed="${c === filter}">${c}</button>`).join('')}</div>
    </section>
    <div class="ab-grid" id="ab-grid"></div>
    <div class="empty-state card" id="ab-empty" hidden></div>`;
  }

  function heroTab() {
    const mods = [['speed', 'Speed'], ['disengage', 'Disengage'], ['stamina', 'Stamina'], ['stability', 'Stability'], ['meleeDist', 'Melee Distance'], ['rangedDist', 'Ranged Distance']];
    const tiers = (key, label) => `<fieldset class="fld full" style="border:0;padding:0;margin:0"><legend class="lbl">${label}</legend>
      <div class="eq-tier">${[0, 1, 2].map(i => `<div class="fld">${input(`equipment.${key}.${i}`, '', { lock: true, ph: '—', aria: `${label}, tier ${i + 1}` })}</div>`).join('')}</div></fieldset>`;
    return `
    ${lockNote}
    <section class="card" aria-labelledby="h-id">
      <div class="card-h"><h2 id="h-id">Identity</h2></div>
      <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-bottom:12px">
        <div class="portrait lg" data-portrait></div>
        <div class="btn-row">
          <label class="btn sm" for="portrait-file">Choose picture</label>
          <input type="file" id="portrait-file" accept="image/*" class="sr-only">
          <button type="button" class="btn sm ghost" data-action="remove-portrait">Remove picture</button>
        </div>
      </div>
      <div class="fields wide">
        ${fld('Character Name', 'name', { lock: true })}
        ${fld('Ancestry', 'ancestry', { lock: true })}
        ${fld('Class', 'cls', { lock: true })}
        ${fld('Subclass', 'subclass', { lock: true })}
        ${fld('Career', 'career', { lock: true })}
      </div>
    </section>
    <section class="card" aria-labelledby="h-prog">
      <div class="card-h"><h2 id="h-prog">Progression</h2></div>
      <div class="fields">
        ${fld('Level', 'level', { num: true, lock: true })}
        ${fld('Victories', 'victories', { num: true, lock: true })}
        ${fld('XP / Epic', 'xp', { lock: true })}
        ${fld('Wealth', 'wealth', { lock: true })}
        ${fld('Renown', 'renown', { lock: true })}
      </div>
    </section>
    <section class="card" aria-labelledby="h-char">
      <div class="card-h"><h2 id="h-char">Characteristics</h2></div>
      <div class="fields">${CHARS.map(([k, l]) => fld(l, k, { lock: true, ph: '—' })).join('')}</div>
    </section>
    <section class="card" aria-labelledby="h-stats">
      <div class="card-h"><h2 id="h-stats">Other stats</h2></div>
      <p class="note">These are your recorded totals. Kit modifiers are shown for reference and never added automatically.</p>
      <div class="fields">
        ${fld('Size', 'size', { lock: true, ph: 'e.g. 1M' })}
        ${['speed', 'disengage', 'stability'].map(k => `<div class="fld"><label class="fld"><span>${k[0].toUpperCase() + k.slice(1)}</span>${input(k, '', { lock: true })}</label><span class="mod-hint" data-modhint="${k}"></span></div>`).join('')}
      </div>
    </section>
    <section class="card" aria-labelledby="h-eq">
      <div class="card-h"><h2 id="h-eq">Equipment &amp; modifiers</h2></div>
      <div class="fields wide">
        ${fld('Name', 'equipment.name', { lock: true })}
        <label class="kit-row"><input type="checkbox" data-bind="equipment.kit" data-lock> <span>This is a Kit</span></label>
        ${fld('Weapon / Implement', 'equipment.weapon', { lock: true })}
        ${fld('Armor / Ward', 'equipment.armor', { lock: true })}
        ${fld('Effects', 'equipment.effects', { lock: true, area: true, cls: 'full' })}
      </div>
      <h3>Modifiers</h3>
      <div class="fields">${mods.map(([k, l]) => fld(l, `equipment.${k}`, { lock: true, ph: '—' })).join('')}</div>
      <h3>Damage bonus by tier</h3>
      <div class="fields wide">
        <fieldset class="fld full tierlabels" style="border:0;padding:0;margin:0"><legend class="lbl">Tier labels</legend>
          <div class="eq-tier">${[0, 1, 2].map(i => input(`equipment.tierLabels.${i}`, '', { lock: true, ph: `Tier ${i + 1}`, aria: `Tier ${i + 1} label` })).join('')}</div></fieldset>
        ${tiers('melee', 'Melee Damage Bonus')}
        ${tiers('ranged', 'Ranged Damage Bonus')}
      </div>
    </section>
    <section class="card" aria-labelledby="h-skills">
      <div class="card-h"><h2 id="h-skills">Skills</h2></div>
      <div class="skill-groups">${Object.entries(SKILLS).map(([g, list]) => `<fieldset><legend>${g}</legend>${list.map(s => `<label class="skill"><input type="checkbox" data-skill="${esc(g + ':' + s)}" data-lock> ${s === 'Criminal Underworld' ? 'Criminal Underworld <small class="note">(Criminal Und.)</small>' : s}</label>`).join('')}</fieldset>`).join('')}</div>
    </section>`;
  }

  function listCard(key, title, extra = '') {
    return `<section class="card" aria-labelledby="h-${key}">
      <div class="card-h"><h2 id="h-${key}">${title}</h2></div>${extra}
      <div class="entries" data-list="${key}"></div>
      <button type="button" class="btn sm" data-action="add-entry" data-key="${key}">+ Add to ${title}</button></section>`;
  }

  function storyTab() {
    return `
    ${lockNote}
    <section class="card" aria-labelledby="h-cf">
      <div class="card-h"><h2 id="h-cf">Class Features</h2></div>
      ${input('classFeatures', '', { lock: true, area: true, rows: 10, aria: 'Class Features' })}
    </section>
    ${listCard('traits', 'Ancestry Traits &amp; Perks')}
    <section class="card" aria-labelledby="h-cul">
      <div class="card-h"><h2 id="h-cul">Culture</h2></div>
      <div class="fields wide">
        ${fld('Environment', 'culture.environment', { lock: true })}
        ${fld('Organization', 'culture.organization', { lock: true })}
        ${fld('Upbringing', 'culture.upbringing', { lock: true })}
        ${fld('Languages', 'culture.languages', { lock: true })}
      </div>
    </section>
    <section class="card" aria-labelledby="h-car">
      <div class="card-h"><h2 id="h-car">Career</h2></div>
      <div class="fields wide">
        ${fld('Career name (same as header)', 'career', { lock: true })}
        ${fld('Benefits', 'careerBenefits', { lock: true, area: true, cls: 'full' })}
        ${fld('Inciting Incident', 'incident', { lock: true, area: true, cls: 'full' })}
      </div>
    </section>
    <section class="card" aria-labelledby="h-comp">
      <div class="card-h"><h2 id="h-comp">Complication</h2></div>
      <div class="fields wide">
        ${fld('Name', 'complication.name', { lock: true })}
        ${fld('Details', 'complication.details', { lock: true, area: true, cls: 'full' })}
      </div>
    </section>`;
  }

  function gearTab() {
    return `
    <div class="grid-2">
      ${listCard('titles', 'Titles')}
      ${listCard('trinkets', 'Trinkets')}
      ${listCard('treasures', 'Leveled Treasures', `<p class="reminder" style="margin-top:0">You can carry three leveled treasures safely. <span id="treasure-count"></span></p>`)}
      ${listCard('consumables', 'Consumables')}
    </div>
    <section class="card" aria-labelledby="h-proj">
      <div class="card-h"><h2 id="h-proj">Projects</h2></div>
      <datalist id="char-list">${CHARS.map(([, l]) => `<option value="${l}">`).join('')}</datalist>
      <div class="projects" id="projects"></div>
      <button type="button" class="btn sm" data-action="add-project">+ Add project</button>
    </section>`;
  }

  /* ---------- List renderers ---------- */
  function renderConditions() {
    $('#cond-body').innerHTML = state.conditions.map(c => {
      const p = `conditions.#${c.id}`;
      const name = c.custom
        ? `<input type="text" data-bind="${p}.name" placeholder="Custom condition" aria-label="Custom condition name" autocomplete="off">`
        : esc(c.name);
      const nm = esc(c.name || 'custom condition');
      return `<tr data-cid="${c.id}"><td>${name}</td>
        <td class="mark"><label><input type="checkbox" data-bind="${p}.eot" data-undo="${nm}: End of Turn" aria-label="${nm}: End of Turn"></label></td>
        <td class="mark"><label><input type="checkbox" data-bind="${p}.save" data-undo="${nm}: Save Ends" aria-label="${nm}: Save Ends"></label></td></tr>`;
    }).join('');
  }

  function renderEntries(key) {
    const box = $(`[data-list="${key}"]`); if (!box) return;
    const title = LISTS[key] || 'Ancestry Traits & Perks';
    box.innerHTML = state[key].map((e, i) => `<div class="entry">
        <textarea data-bind="${key}.#${e.id}.text" rows="2" aria-label="${esc(title)} entry ${i + 1}" ${key === 'traits' ? 'data-lock' : ''}></textarea>
        <button type="button" class="del" data-action="del-entry" data-key="${key}" data-id="${e.id}" aria-label="Delete ${esc(title)} entry ${i + 1}" ${key === 'traits' ? 'data-lock' : ''}>✕</button></div>`).join('');
  }

  function renderProjects() {
    $('#projects').innerHTML = state.projects.map((p, i) => {
      const b = `projects.#${p.id}`;
      return `<div class="project" role="group" aria-label="Project ${i + 1}">
        ${fld('Project Name', b + '.name')}
        ${fld('Assigned Hero / Follower', b + '.assigned')}
        ${fld('Characteristic', b + '.characteristic', { list: 'char-list' })}
        ${fld('Goal', b + '.goal', { num: true })}
        ${fld('Points', b + '.points', { num: true, undo: `Project ${i + 1} points` })}
        <button type="button" class="del" data-action="del-project" data-id="${p.id}" aria-label="Delete project ${i + 1}">✕</button></div>`;
    }).join('') || '<p class="note">No projects yet.</p>';
  }

  function abilityCard(a) {
    const p = `abilities.#${a.id}`, open = expanded.has(a.id), ed = editing.has(a.id);
    return `<article class="card ability" data-id="${a.id}">
      <div class="ab-head">
        <button type="button" class="ab-toggle" aria-expanded="${open}" aria-controls="abd-${a.id}">
          <span class="ab-name"></span>
          <span class="ab-meta"><span class="ab-action"></span><span class="cost"></span><span class="cat"></span>
            <svg class="chev" viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px;margin-left:auto"><path d="m6 9 6 6 6-6"/></svg></span>
        </button>
        <button type="button" class="ab-edit-btn" data-action="edit-ability" aria-pressed="${ed}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
      </div>
      <div class="ab-details" id="abd-${a.id}" ${open ? '' : 'hidden'}>
        <dl><dt>Target</dt><dd data-f="target"></dd><dt>Distance</dt><dd data-f="distance"></dd><dt>Keywords</dt><dd data-f="keywords"></dd></dl>
        <p class="ab-text"></p>
      </div>
      ${ed ? `<div class="ab-form" role="group" aria-label="Edit ability">
        <div class="fields">
          ${fld('Ability name', p + '.name', { cls: 'full' })}
          ${fld('Action / timing', p + '.action', { ph: 'e.g. Main action' })}
          ${fld('Cost', p + '.cost', { ph: 'blank = no cost' })}
          <label class="fld full"><span>Category</span><select data-bind="${p}.category"><option value="">Not set</option>${CATS.map(c => `<option>${c}</option>`).join('')}</select></label>
          ${fld('Target', p + '.target')}
          ${fld('Distance', p + '.distance')}
          ${fld('Keywords', p + '.keywords', { cls: 'full' })}
          ${fld('Details (tiers, effects — line breaks kept)', p + '.details', { area: true, rows: 8, cls: 'full' })}
        </div>
        <div class="btn-row">
          <button type="button" class="btn primary sm" data-action="edit-ability">Done</button>
          <button type="button" class="btn sm" data-action="move-ability" data-dir="-1">Move up</button>
          <button type="button" class="btn sm" data-action="move-ability" data-dir="1">Move down</button>
          <button type="button" class="btn sm danger" data-action="del-ability">Delete</button>
        </div></div>` : ''}
    </article>`;
  }

  function paintAbility(card) {
    const a = state.abilities.find(x => x.id === card.dataset.id); if (!a) return;
    const name = a.name.trim() || 'Unnamed ability';
    card.dataset.cat = a.category;
    $('.ab-name', card).textContent = name;
    $('.ab-action', card).textContent = a.action || 'No action set';
    const cost = $('.cost', card);
    const blank = a.cost.trim() === '';
    cost.textContent = blank ? '—' : a.cost;
    cost.classList.toggle('none', blank);
    cost.setAttribute('aria-label', blank ? 'No cost' : `Cost ${a.cost}`);
    $('.cat', card).textContent = a.category || 'Uncategorised';
    for (const dd of $$('[data-f]', card)) dd.textContent = a[dd.dataset.f] || '—';
    const t = $('.ab-text', card);
    t.textContent = a.details || 'No details yet. Tap the pencil to add them.';
    t.classList.toggle('empty', !a.details);
    $('.ab-toggle', card).setAttribute('aria-label', `${name}. ${a.action || 'No action'}. ${blank ? 'No cost' : 'Cost ' + a.cost}. ${expanded.has(a.id) ? 'Hide' : 'Show'} details`);
    $('.ab-edit-btn', card).setAttribute('aria-label', `${editing.has(a.id) ? 'Finish editing' : 'Edit'} ${name}`);
  }

  function abilityMatches(a) {
    if (filter !== 'All' && (a.category || '') !== filter) return false;
    if (!query) return true;
    return [a.name, a.action, a.keywords, a.details, a.target, a.distance].join(' ').toLowerCase().includes(query);
  }

  function renderAbilities() {
    const grid = $('#ab-grid'), list = state.abilities.filter(abilityMatches);
    grid.innerHTML = list.map(abilityCard).join('');
    $$('.ability', grid).forEach(paintAbility);
    $('#ab-count').textContent = `(${state.abilities.length})`;
    const empty = $('#ab-empty');
    empty.hidden = list.length > 0;
    empty.innerHTML = state.abilities.length
      ? 'No abilities match this filter.'
      : '<p>No abilities yet.</p><div class="btn-row" style="justify-content:center"><button type="button" class="btn primary" data-action="add-ability">+ Add your first ability</button><button type="button" class="btn" data-action="fill-paper">Fill in from paper sheet</button></div>';
    syncBound(grid); applyLock(grid);
  }

  function renderLists() {
    renderConditions(); renderProjects(); renderAbilities();
    ['traits', ...Object.keys(LISTS)].forEach(renderEntries);
    syncBound(); applyLock(); refreshDerived();
  }

  /* ---------- Sync & derived display ---------- */
  function syncBound(root = document) {
    for (const el of $$('[data-bind]', root)) {
      const v = get(el.dataset.bind);
      if (el.type === 'checkbox') el.checked = !!v;
      else if (document.activeElement !== el && el.value !== (v ?? '')) el.value = v ?? '';
    }
    for (const el of $$('[data-skill]', root)) el.checked = state.skills.includes(el.dataset.skill);
    autosizeAll(root);
  }

  // Grow text boxes to fit their content so long entries are readable without inner scrolling.
  function autosize(el) {
    if (!el.offsetParent) return; // hidden (inactive tab); sized when the tab opens
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 2 + 'px';
  }
  const autosizeAll = (root = document) => $$('textarea', root).forEach(autosize);

  function refreshDerived() {
    for (const el of $$('[data-show]')) el.textContent = (String(get(el.dataset.show) ?? '').trim()) || el.dataset.empty || '';
    // Stamina status
    const s = state.stamina, cur = num(s.current), max = num(s.max), temp = num(s.temp), w = num(s.winded);
    const winded = cur !== null && w !== null && cur <= w;
    const below = cur !== null && cur < 0;
    const badge = $('#stam-badge');
    if (badge) {
      badge.hidden = !(winded || below);
      badge.textContent = below ? 'Below zero' : 'Winded';
      badge.classList.toggle('dying', below);
    }
    const pill = $('#tb-stam');
    pill.textContent = `♥ ${s.current === '' ? '—' : s.current}${s.max !== '' ? ' / ' + s.max : ''}${temp ? ` · +${temp} temp` : ''}`;
    pill.classList.toggle('winded', winded && !below);
    pill.classList.toggle('dying', below);
    // Conditions
    const active = state.conditions.filter(c => c.eot || c.save);
    const chips = active.map(c => `<span class="chip cond">${esc(c.name || 'Custom')}<small>${[c.eot && 'EoT', c.save && 'Save'].filter(Boolean).join(' · ')}</small></span>`).join('');
    $('#tb-conds').innerHTML = chips;
    const ac = $('#active-conds'); if (ac) ac.innerHTML = chips;
    for (const tr of $$('#cond-body tr')) {
      const c = state.conditions.find(x => x.id === tr.dataset.cid);
      tr.classList.toggle('on', !!c && (c.eot || c.save));
    }
    // Skills
    const sc = $('#skill-chips');
    if (sc) sc.innerHTML = SKILL_KEYS.filter(k => state.skills.includes(k)).map(k => { const [g, n] = k.split(':'); return `<span class="chip">${esc(n)}<small>${g}</small></span>`; }).join('');
    // Treasures
    const tc = $('#treasure-count');
    if (tc) { const n = state.treasures.length; tc.textContent = n > 3 ? `You have ${n} recorded.` : ''; }
    // Kit modifier hints
    for (const el of $$('[data-modhint]')) { const m = state.equipment[el.dataset.modhint]; el.textContent = m ? `Kit modifier: ${m} (not added)` : ''; }
    // Recovery button
    const rb = $('[data-action="spend-recovery"]');
    if (rb) rb.textContent = num(state.recoveries.value) !== null ? `Spend a Recovery (+${num(state.recoveries.value)} Stamina)` : 'Spend a Recovery';
    document.title = `${state.name || 'Hero'} — Sheet`;
  }

  /* ---------- Lock ---------- */
  function applyLock(root = document) {
    const locked = ui.locked !== false;
    document.body.classList.toggle('locked', locked);
    const lb = $('#lock-btn');
    lb.setAttribute('aria-pressed', String(locked));
    lb.setAttribute('aria-label', locked ? 'Permanent details locked. Tap to unlock editing' : 'Editing unlocked. Tap to lock permanent details');
    for (const el of $$('[data-lock]', root)) {
      if (el.type === 'checkbox' || el.tagName === 'BUTTON' || el.tagName === 'SELECT') el.disabled = locked;
      else el.readOnly = locked;
    }
    const pf = $('#portrait-file'); if (pf) pf.disabled = false;
  }

  /* ---------- Portrait ---------- */
  function paintPortrait() {
    const initial = (state.name || 'H').trim()[0] || 'H';
    for (const el of $$('[data-portrait]')) {
      el.innerHTML = '';
      const img = new Image();
      img.alt = el.classList.contains('tb-portrait') ? '' : `Portrait of ${state.name || 'your hero'}`;
      img.onerror = () => { el.innerHTML = `<span class="mono" aria-hidden="true">${esc(initial)}</span>`; };
      img.src = portrait || 'portrait.jpg'; // a portrait.jpg next to index.html is used when none is uploaded
      el.appendChild(img);
    }
  }
  async function setPortrait(file) {
    try {
      const url = URL.createObjectURL(file);
      const img = new Image(); img.src = url; await img.decode();
      const max = 640, sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      portrait = c.toDataURL('image/jpeg', 0.85);
      paintPortrait();
      try { localStorage.setItem(PKEY, portrait); toast('Picture saved on this device'); }
      catch { toast('Picture shown but too large to save here. Export a backup to keep it.'); }
    } catch { toast('That picture could not be read.'); }
  }

  /* ---------- Export / import ---------- */
  const exportObj = () => ({ app: APP, version: VERSION, exportedAt: new Date().toISOString(), sheet: state, portrait: portrait || null });
  const slug = s => (s || 'hero').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) || 'hero';

  function exportFile() {
    const blob = new Blob([JSON.stringify(exportObj(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    a.download = `${slug(state.name)}-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Backup file created');
  }

  // Returns {ok, sheet, portrait, summary} or {ok:false, errors}
  function validateImport(text) {
    let data;
    try { data = JSON.parse(text); } catch { return { ok: false, errors: ['This is not valid backup text (JSON could not be read).'] }; }
    if (!isObj(data)) return { ok: false, errors: ['The backup must be a single object.'] };
    if (data.app !== APP) return { ok: false, errors: ['This file is not a backup from this character sheet.'] };
    if (typeof data.version !== 'number' || data.version > VERSION) return { ok: false, errors: ['This backup comes from an unknown or newer version of the sheet.'] };
    if (!isObj(data.sheet)) return { ok: false, errors: ['The backup has no character data.'] };
    const errs = typeErrors(defaults(), data.sheet, '', []);
    if (data.portrait != null && !(typeof data.portrait === 'string' && data.portrait.startsWith('data:image/'))) errs.push('portrait is not an image');
    if (errs.length) return { ok: false, errors: errs.slice(0, 6).concat(errs.length > 6 ? [`…and ${errs.length - 6} more`] : []) };
    const sheet = normalize(data.sheet);
    return { ok: true, sheet, portrait: data.portrait || null, summary: `${sheet.name || 'Unnamed hero'} · ${sheet.abilities.length} abilities · ${sheet.projects.length} projects${data.exportedAt ? ' · exported ' + new Date(data.exportedAt).toLocaleString() : ''}` };
  }

  let pendingImport = null;
  function showImportResult(res) {
    const box = $('#import-result');
    pendingImport = res.ok ? res : null;
    box.innerHTML = res.ok
      ? `<div class="ok"><p><strong>Backup looks good.</strong></p><p>${esc(res.summary)}</p><p class="note">Replacing will overwrite the character on this device. The current one is kept so you can restore it once.</p><button type="button" class="btn primary" id="import-confirm">Replace current character</button></div>`
      : `<div class="err"><strong>Import refused — your current character is unchanged.</strong><ul>${res.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>`;
  }
  function applyImport() {
    if (!pendingImport) return;
    try { localStorage.setItem(PREV, JSON.stringify(exportObj())); } catch { /* best effort */ }
    state = pendingImport.sheet; portrait = pendingImport.portrait;
    try { portrait ? localStorage.setItem(PKEY, portrait) : localStorage.removeItem(PKEY); } catch { }
    pendingImport = null; undoStack.length = 0; paintUndo();
    expanded.clear(); editing.clear();
    renderLists(); paintPortrait(); saveNow();
    $('#import-result').innerHTML = '<div class="ok">Character restored from backup.</div>';
    $('#import-text').value = ''; $('#import-file').value = '';
    paintRestorePrev();
    toast('Character imported');
  }
  function paintRestorePrev() { let has = false; try { has = !!localStorage.getItem(PREV); } catch { } $('#restore-prev').hidden = !has; }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  /* ---------- Tabs & scroll ---------- */
  const TABS = { play: playTab, abilities: abilitiesTab, hero: heroTab, story: storyTab, gear: gearTab };
  const scrollPos = {};
  function showTab(name, focus) {
    if (!TABS[name]) name = 'play';
    const cur = ui.tab;
    if (cur && cur !== name) scrollPos[cur] = scrollY;
    for (const s of $$('.tab')) s.hidden = s.dataset.tab !== name;
    $$('.tabbar button').forEach(b => b.dataset.tab === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    ui.tab = name; saveUI();
    autosizeAll($(`.tab[data-tab="${name}"]`));
    scrollTo(0, scrollPos[name] || 0);
    if (focus) $('#main').focus({ preventScroll: true });
  }

  /* ---------- Events ---------- */
  const undoStart = new Map(); // element -> value before typing

  document.addEventListener('focusin', e => {
    const t = e.target;
    if (t.dataset && t.dataset.undo && t.type !== 'checkbox') undoStart.set(t, get(t.dataset.bind));
  });
  document.addEventListener('input', e => {
    const t = e.target, p = t.dataset && t.dataset.bind;
    if (!p || t.type === 'checkbox') return;
    if (t.readOnly) return;
    set(p, t.value);
    const card = t.closest('.ability'); if (card) paintAbility(card);
    if (t.tagName === 'TEXTAREA') autosize(t);
    refreshDerived(); scheduleSave();
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'portrait-file' && t.files[0]) { setPortrait(t.files[0]); t.value = ''; return; }
    if (t.id === 'import-file' && t.files[0]) { const r = new FileReader(); r.onload = () => showImportResult(validateImport(r.result)); r.readAsText(t.files[0]); return; }
    if (t.name === 'theme') { ui.theme = t.value; saveUI(); applyTheme(); return; }
    if (t.dataset.skill) {
      const k = t.dataset.skill;
      state.skills = t.checked ? [...new Set([...state.skills, k])] : state.skills.filter(x => x !== k);
      refreshDerived(); scheduleSave(); return;
    }
    const p = t.dataset.bind; if (!p) return;
    if (t.type === 'checkbox') {
      const old = !t.checked; set(p, t.checked);
      if (t.dataset.undo) pushUndo({ label: `${t.dataset.undo} ${t.checked ? 'marked' : 'cleared'}`, undo: () => set(p, old) });
      refreshDerived(); scheduleSave(); return;
    }
    if (t.tagName === 'SELECT') { set(p, t.value); const card = t.closest('.ability'); if (card) paintAbility(card); scheduleSave(); return; }
    if (t.dataset.undo && undoStart.has(t)) {
      const old = undoStart.get(t), now = t.value;
      if (old !== now) pushUndo({ label: `${t.dataset.undo} set to ${now || 'blank'}`, undo: () => set(p, old) });
      undoStart.set(t, now);
    }
  });

  document.addEventListener('click', e => {
    const t = e.target.closest('button, [data-goto]'); if (!t) return;
    if (t.dataset.tab) return showTab(t.dataset.tab, true);
    if (t.dataset.goto) return showTab(t.dataset.goto);
    if (t.dataset.step) {
      const p = t.dataset.step, v = (num(get(p)) ?? 0) + Number(t.dataset.delta);
      return change(`${t.dataset.label} ${t.dataset.delta > 0 ? '+1' : '−1'}`, [[p, String(v)]]);
    }
    if (t.dataset.filter) { filter = t.dataset.filter; $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === t))); return renderAbilities(); }
    if (t.classList.contains('ab-toggle')) {
      const card = t.closest('.ability'), id = card.dataset.id;
      const open = !expanded.has(id); open ? expanded.add(id) : expanded.delete(id);
      t.setAttribute('aria-expanded', String(open)); $('.ab-details', card).hidden = !open; paintAbility(card);
      return;
    }
    const act = t.dataset.action; if (!act) return;
    const card = t.closest('.ability'), aid = card && card.dataset.id;
    const amt = () => num($('#amt').value);
    const s = state.stamina;
    switch (act) {
      case 'toggle-lock': ui.locked = ui.locked === false; saveUI(); applyLock(); toast(ui.locked ? 'Permanent details locked' : 'Editing unlocked'); break;
      case 'flip-sign': { const c = num(s.current); if (c !== null) change('Stamina sign flipped', [['stamina.current', String(-c)]]); break; }
      case 'damage': {
        const n = amt(); if (n === null || n < 0) return toast('Enter an amount first');
        const tmp = num(s.temp) ?? 0, fromTemp = Math.min(tmp, n);
        const muts = [['stamina.current', String((num(s.current) ?? 0) - (n - fromTemp))]];
        if (fromTemp) muts.push(['stamina.temp', String(tmp - fromTemp)]);
        change(`${n} damage`, muts); $('#amt').value = ''; break;
      }
      case 'heal': {
        const n = amt(); if (n === null || n < 0) return toast('Enter an amount first');
        let v = (num(s.current) ?? 0) + n; const mx = num(s.max); if (mx !== null) v = Math.min(v, mx);
        change(`Healed ${n}`, [['stamina.current', String(v)]]); $('#amt').value = ''; break;
      }
      case 'addtemp': {
        const n = amt(); if (n === null || n < 0) return toast('Enter an amount first');
        change(`+${n} temporary Stamina`, [['stamina.temp', String((num(s.temp) ?? 0) + n)]]); $('#amt').value = ''; break;
      }
      case 'spend-recovery': {
        const r = state.recoveries, left = num(r.current), val = num(r.value);
        if (val === null) return toast('Enter your Recovery value first (unlock editing)');
        if (left === null || left <= 0) return toast('No Recoveries remaining');
        let v = (num(s.current) ?? 0) + val; const mx = num(s.max); if (mx !== null) v = Math.min(v, mx);
        change('Spent a Recovery', [['recoveries.current', String(left - 1)], ['stamina.current', String(v)]]); break;
      }
      case 'clear-conds': {
        const on = state.conditions.filter(c => c.eot || c.save); if (!on.length) return;
        if (!confirm(`Clear all ${on.length} marked condition(s)?`)) return;
        change('Cleared conditions', on.flatMap(c => [[`conditions.#${c.id}.eot`, false], [`conditions.#${c.id}.save`, false]])); break;
      }
      case 'add-ability': {
        const a = blankAbility(); state.abilities.push(a); editing.add(a.id); expanded.add(a.id);
        filter = 'All'; query = ''; const se = $('#ab-search'); if (se) se.value = '';
        $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === 'All')));
        if (ui.tab !== 'abilities') showTab('abilities');
        renderAbilities(); scheduleSave();
        const el = $(`.ability[data-id="${a.id}"] input`); if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); }
        break;
      }
      case 'edit-ability': {
        editing.has(aid) ? editing.delete(aid) : (editing.add(aid), expanded.add(aid));
        const fresh = document.createElement('div'); fresh.innerHTML = abilityCard(state.abilities.find(x => x.id === aid));
        const nc = fresh.firstElementChild; card.replaceWith(nc); paintAbility(nc); syncBound(nc);
        if (editing.has(aid)) { const f = $('input', nc); if (f) f.focus(); } else $('.ab-edit-btn', nc).focus();
        break;
      }
      case 'move-ability': {
        const arr = state.abilities, i = arr.findIndex(x => x.id === aid), j = i + Number(t.dataset.dir);
        if (j < 0 || j >= arr.length) return;
        [arr[i], arr[j]] = [arr[j], arr[i]]; renderAbilities(); scheduleSave();
        const b = $(`.ability[data-id="${aid}"] [data-action="move-ability"][data-dir="${t.dataset.dir}"]`); if (b) b.focus();
        break;
      }
      case 'del-ability': {
        const arr = state.abilities, i = arr.findIndex(x => x.id === aid), a = arr[i];
        if (!confirm(`Delete "${a.name || 'Unnamed ability'}"? You can undo this.`)) return;
        arr.splice(i, 1); editing.delete(aid);
        pushUndo({ label: `Delete ${a.name || 'ability'}`, undo: () => { state.abilities.splice(i, 0, a); renderAbilities(); } });
        renderAbilities(); scheduleSave(); break;
      }
      case 'add-entry': {
        const k = t.dataset.key; if (k === 'traits' && ui.locked !== false) return toast('Unlock editing to add traits');
        const en = blankEntry(); state[k].push(en); renderEntries(k); syncBound(); applyLock(); refreshDerived(); scheduleSave();
        const ta = $(`[data-bind="${k}.#${en.id}.text"]`); if (ta) ta.focus();
        break;
      }
      case 'del-entry': {
        const k = t.dataset.key, i = state[k].findIndex(x => x.id === t.dataset.id), en = state[k][i];
        if (en.text && !confirm('Delete this entry? You can undo this.')) return;
        state[k].splice(i, 1);
        pushUndo({ label: `Delete ${LISTS[k] || 'trait'} entry`, undo: () => { state[k].splice(i, 0, en); renderEntries(k); applyLock(); } });
        renderEntries(k); syncBound(); applyLock(); refreshDerived(); scheduleSave(); break;
      }
      case 'add-project': {
        const pr = blankProject(); state.projects.push(pr); renderProjects(); syncBound(); scheduleSave();
        const f = $(`[data-bind="projects.#${pr.id}.name"]`); if (f) f.focus(); break;
      }
      case 'del-project': {
        const i = state.projects.findIndex(x => x.id === t.dataset.id), pr = state.projects[i];
        if (!confirm(`Delete project "${pr.name || i + 1}"? You can undo this.`)) return;
        state.projects.splice(i, 1);
        pushUndo({ label: 'Delete project', undo: () => { state.projects.splice(i, 0, pr); renderProjects(); } });
        renderProjects(); syncBound(); scheduleSave(); break;
      }
      case 'collapse-all': expanded.clear(); renderAbilities(); break;
      case 'fill-paper': {
        const before = JSON.stringify(state);
        const n = applyPaper(state);
        if (!n) return toast('Everything from the paper sheet is already here');
        pushUndo({ label: 'Fill from paper sheet', undo: () => { state = JSON.parse(before); renderLists(); paintPortrait(); } });
        renderLists(); paintPortrait(); scheduleSave(); toast(`Filled ${n} empty field${n > 1 ? 's' : ''} and entries from paper`);
        if (dataDlg.open) dataDlg.close();
        break;
      }
      case 'remove-portrait':
        if (!portrait) return toast('No uploaded picture');
        if (!confirm('Remove the picture?')) return;
        portrait = null; try { localStorage.removeItem(PKEY); } catch { } paintPortrait(); break;
    }
  });

  $('#undo-btn').addEventListener('click', undo);
  $('#lock-btn').addEventListener('click', () => { ui.locked = ui.locked === false; saveUI(); applyLock(); toast(ui.locked ? 'Permanent details locked' : 'Editing unlocked'); });

  // Dialogs (modal; page scroll and open cards are untouched)
  const refDlg = $('#ref-dlg'), dataDlg = $('#data-dlg');
  $('#ref-btn').addEventListener('click', () => refDlg.showModal());
  $('#data-btn').addEventListener('click', () => { paintRestorePrev(); paintThemes(); dataDlg.showModal(); });
  for (const d of [refDlg, dataDlg]) {
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  }
  $$('#ref-dlg [role=tab]').forEach(tab => tab.addEventListener('click', () => {
    $$('#ref-dlg [role=tab]').forEach(t => { const on = t === tab; t.setAttribute('aria-selected', String(on)); $('#' + t.getAttribute('aria-controls')).hidden = !on; });
    ui.refTab = tab.id; saveUI();
  }));
  $('#export-btn').addEventListener('click', exportFile);
  $('#copy-btn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(exportObj())); toast('Backup copied. Paste it somewhere safe.'); }
    catch { toast('Copy failed. Use Download instead.'); }
  });
  $('#import-check').addEventListener('click', () => showImportResult(validateImport($('#import-text').value)));
  $('#import-result').addEventListener('click', e => { if (e.target.id === 'import-confirm') applyImport(); });
  $('#restore-prev').addEventListener('click', () => {
    let raw; try { raw = localStorage.getItem(PREV); } catch { }
    if (!raw) return;
    const res = validateImport(raw); showImportResult(res);
  });

  // id '' follows the device's light/dark setting. Swatches: background, surface, two accents.
  const THEMES = [
    { id: '', name: 'Match device', sw: ['#150b06', '#fffaf1', '#e9a93a', '#c2410c'] },
    { id: 'dark', name: 'Ember', sw: ['#150b06', '#331c0f', '#e9a93a', '#ff7d3f'] },
    { id: 'light', name: 'Parchment', sw: ['#f6ead6', '#fffaf1', '#c58f1c', '#c2410c'] },
    { id: 'mocha', name: 'Mocha Pastel', sw: ['#181825', '#313244', '#f5c2e7', '#cba6f7'] },
    { id: 'ristretto', name: 'Ristretto', sw: ['#211c1c', '#403838', '#f9cc6c', '#fd6883'] },
    { id: 'tokyo', name: 'Tokyo Nights', sw: ['#16161e', '#24283b', '#7dcfff', '#bb9af7'] },
    { id: 'rose', name: 'Moonlit Rose', sw: ['#170d15', '#331c2c', '#ffa6d2', '#c48bff'] },
  ];
  function paintThemes() {
    const cur = THEMES.some(t => t.id === (ui.theme || '')) ? (ui.theme || '') : '';
    $('#theme-picker').innerHTML = THEMES.map(t => `<label class="theme-opt">
      <input type="radio" name="theme" value="${t.id}" ${t.id === cur ? 'checked' : ''}>
      <span class="sw" style="background:${t.sw[0]}" aria-hidden="true">${t.sw.slice(1).map(c => `<i style="background:${c}"></i>`).join("")}</span>
      <span class="nm">${t.name}</span><span class="check" aria-hidden="true">✓</span></label>`).join('');
  }
  function applyTheme() {
    if (ui.theme && THEMES.some(t => t.id === ui.theme)) document.documentElement.dataset.theme = ui.theme;
    else delete document.documentElement.dataset.theme;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || '#1c0f08';
  }

  /* ---------- Boot ---------- */
  load();
  applyTheme();
  const main = $('#main');
  main.innerHTML = Object.entries(TABS).map(([k, fn]) => `<div class="tab" data-tab="${k}" hidden>${fn()}</div>`).join('');
  $('#ab-search').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); renderAbilities(); });
  renderLists();
  paintPortrait(); paintUndo();
  if (ui.refTab && $('#' + ui.refTab)) $('#' + ui.refTab).click();
  showTab(ui.tab || 'play');
  if (loadedFromStorage) setStatus('saved'); else saveNow();
  $('#mac-load').addEventListener('click', () => {
    if (!macCopy) return;
    const res = validateImport(JSON.stringify(macCopy));
    if (!res.ok) { hideMacBanner(); return toast('The Mac copy could not be read. Kept this one.'); }
    ui.macBase = String(macCopy.sheet.updatedAt || ''); saveUI();
    pendingImport = res; applyImport(); hideMacBanner(); macKind = 'ok'; paintStatus();
    toast('Loaded the newest copy from your Mac');
  });
  $('#mac-keep').addEventListener('click', () => {
    if (!confirm('Replace the copy on your Mac with this one? The Mac keeps the replaced copy in its saves folder.')) return;
    if (!state.updatedAt) state.updatedAt = new Date().toISOString();
    hideMacBanner(); saveNow(); syncNow(true);
  });
  checkMacCopy();
  // Check again when you come back to the app (e.g. after playing on the other device).
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkMacCopy(); });
  // Old portrait upload input must stay usable even when locked (it's not a play-time risk).
})();
