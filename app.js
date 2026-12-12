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
  // Corrected rules texts (Heroes: Talent abilities p.187–192, High Elf p.50, perks p.245).
  // Saves holding the exact old wording get these instead; anything you edited yourself is left alone.
  const AWE_DETAILS = 'Effect: If you target an ally, they gain temporary Stamina equal to 3 × your Presence, and they can end one effect that is ended by a saving throw or that ends at the end of their turn.\nIf you target an enemy, make a power roll.\n\nPower Roll + Presence:\n≤11: 3 + P psychic damage; I < WEAK, frightened (save ends)\n12–16: 6 + P psychic damage; I < AVERAGE, frightened (save ends)\n17+: 9 + P psychic damage; I < STRONG, frightened (save ends)';
  const ENTROPIC_DETAILS = 'Power Roll + Presence:\n≤11: 2 + P corruption damage; P < WEAK, slowed (save ends)\n12–16: 3 + P corruption damage; P < AVERAGE, slowed (save ends)\n17+: 5 + P corruption damage; P < STRONG, slowed (save ends)\n\nEffect: The target takes 1 extra corruption damage for each additional time they are targeted by this ability during the encounter.\n\nStrained: You gain 1 Clarity when you obtain a tier 2 or tier 3 outcome on the power roll.';
  const GLAMOUR_TERROR = 'Glamour of Terror: When a foe strikes you, you reverse the magic of your glamour to instill fear into their heart. Whenever you take damage from a creature, you can use a triggered action to make that creature frightened of you until the end of their next turn.';
  const READ_ABOUT = 'I\'ve Read About This Place (perk): Each time you enter a settlement you\'ve never been to before, you can ask the Director one of these (if they can\'t or won\'t answer, ask a different question):\n• Who is the most influential public figure in this settlement?\n• Who in this settlement would be the friendliest to us right now?\n• What does this settlement need most from outsiders?';
  const ABILITY_TEXT_UPDATES = { ['Effect: If you target an ally, they gain temporary Stamina equal to 3 × your Presence, and they can end one effect that is ended by a saving throw or that ends at the end of their turn.\nIf you target an enemy, make a power roll.\n\nPower Roll + Presence:\n≤11: 3 + P psychic damage; I < WEAK, frightened\n12–16: 5 + P psychic damage; I < AVERAGE, frightened\n17+: 9 + P psychic damage; I < STRONG, frightened']: AWE_DETAILS, ['Power Roll + Presence:\n≤11: 2 + P corruption damage; P < WEAK, slowed\n12–16: 3 + P corruption damage; P < AVERAGE, slowed\n17+: 5 + P corruption damage; P < STRONG, slowed\n\nEffect: The target takes 1 extra damage for each additional time they are targeted by this ability during the encounter.\n\nStrained: You gain 1 Clarity when you obtain a tier 2 or tier 3 outcome on the power roll.']: ENTROPIC_DETAILS };
  const SEED_ABILITIES = [
    { name: 'Mind Spike', summary: '2 / 4 / 6 + R psychic damage', action: 'Main action', cost: '', category: 'Free Strike', target: 'One creature', distance: 'Ranged 10', keywords: 'Psionic, Ranged, Strike, Telepathy',
      details: 'Power Roll + Reason:\n≤11: 2 + R psychic damage\n12–16: 4 + R psychic damage\n17+: 6 + R psychic damage\n\nStrained: The target takes an extra 2 psychic damage. You also take 2 psychic damage that can\'t be reduced in any way.' },
    { name: 'Accelerate', summary: 'Target shifts up to Reason squares; 2 Clarity: +1 maneuver', action: 'Maneuver', cost: '', category: 'Other', target: 'Self or one creature', distance: 'Ranged 10', keywords: 'Psionic, Ranged',
      details: 'Effect: The target shifts up to a number of squares equal to your Reason score.\n\nSpend 2 Clarity: The target can use a maneuver.' },
    { name: 'Again', summary: 'A creature rolls: it must reroll', action: 'Triggered action', cost: '', category: 'Other', target: 'Self or one creature', distance: 'Ranged 10', keywords: 'Psionic, Ranged',
      details: 'Trigger: The target makes an ability roll.\n\nEffect: You can use this ability after seeing the result of the triggering roll. The target must reroll the power roll and use the new roll.' },
    { name: 'Awe', summary: 'Ally: temp Stamina 3×P · Enemy: 3 / 6 / 9 + P psychic, frightened', action: 'Main action', cost: '3', category: 'Heroic', target: 'One creature', distance: 'Ranged 10', keywords: 'Psionic, Ranged, Strike, Telepathy',
      details: AWE_DETAILS },
    { name: 'Flashback', summary: 'Ally reuses an ability (cost 7 or less) for free', action: 'Maneuver', cost: '5', category: 'Heroic', target: 'Self or one ally', distance: 'Ranged 10', keywords: 'Chronopathy, Psionic, Ranged',
      details: 'Effect: The target uses an ability with a base Heroic Resource cost of 7 or lower that they\'ve previously used this round, without needing to spend the base cost. Augmentations to the ability can be paid for as usual.\n\nStrained: You take 1d6 damage and are slowed (save ends).' },
    { name: 'Applied Chronometrics', summary: '2–4 targets: +5 speed, extra maneuver', action: 'Maneuver', cost: '5', category: 'Other', target: 'Creatures × roll', distance: 'Ranged 10', keywords: 'Chronopathy, Psionic, Ranged',
      details: 'Power Roll + Presence:\n≤11: You target 2 creatures, one of which can be you\n12–16: 3 creatures (can include you)\n17+: 4 creatures (can include you)\n\nEffect: Until the start of your next turn, each target gains a +5 bonus to speed, they can\'t be made dazed, and they can use an additional maneuver on their turn. If a target is already dazed, that condition ends.\n\nStrained: Your speed is halved until the end of the encounter.' },
    { name: 'Entropic Bolt', summary: '2 / 3 / 5 + P corruption, slowed; +1 per repeat', action: 'Main action', cost: '', category: 'Signature', target: 'One creature or object', distance: 'Ranged 10', keywords: 'Chronopathy, Psionic, Ranged, Strike',
      details: ENTROPIC_DETAILS },
    { name: 'Kinetic Pulse', summary: '1 burst: 2 / 5 / 7 psychic, push', action: 'Main action', cost: '', category: 'Signature', target: 'Each enemy in the area', distance: '1 burst', keywords: 'Area, Psionic, Telepathy',
      details: 'Power Roll + Reason:\n≤11: 2 psychic damage\n12–16: 5 psychic damage; push 1\n17+: 7 psychic damage; push 2\n\nStrained: The size of the burst increases by 2, and you are bleeding until the start of your next turn.' },
  ];

  const blankAbility = () => ({ id: uid(), name: '', summary: '', action: '', cost: '', category: '', target: '', distance: '', keywords: '', details: '' });
  const blankProject = () => ({ id: uid(), name: '', assigned: '', characteristic: '', goal: '', points: '', about: '' });
  // when: where an entry shows up in the play views (see WHEN). skills: skills it gives an edge on. count: for consumables.
  const blankEntry = () => ({ id: uid(), text: '', when: '', skills: [], count: '' });
  const blankPartyItem = () => ({ id: uid(), name: '', count: '', note: '', about: '' });
  // What party items do, in your own words, from Draw Steel Heroes (Rewards and Downtime Projects) and your Delian Tomb handout. Items in neither are left for you to fill in.
  const PARTY_ABOUT = {
    'healing potion': 'Drink it as a maneuver: regain Stamina equal to your Recovery value without spending a Recovery.\nNeeds: an ounce of costmary leaves. Source: lore in Caelian. Reason or Intuition, goal 45.',
    'foesense lenses': 'Psionic implement (leveled treasure). 1st level: your magic and psionic abilities that deal rolled damage get +1 damage. When you damage a creature with one, you can use its senses until the end of your next turn and use abilities as if you stood in its space.\nNeeds: two clear lenses carved from volcanic glass. Source: lore in Caelian. Reason or Intuition, goal 450.',
    'variac language mirror tokens': 'Mirror Token: when you are targeted by a ranged strike, crush it as a triggered action to ignore the strike. The attacker takes half the damage and any effects of the strike instead.\nNeeds: three sheets of glass and sunbaked gold dust. Source: lore in Variac. Reason or Intuition, goal 45.',
    'adaptive second skin of toxins': 'Light armor (leveled treasure). 1st level: +6 Stamina, and immunity to acid and poison damage equal to your highest characteristic. 5th level: +12 Stamina, and a creature next to you that damages you takes 3 acid or poison damage. Armor treasures only help a hero whose kit uses that armor.\nNeeds: five rabid honey badger pelts and hedgehog quills. Source: lore in Yllyric. Agility or Intuition, goal 450.',
    'growth potion': 'As a maneuver, drink it or pour it on an object of size 2 or smaller: it grows by 1 size (to at least size 2). If you drink it, for 3 rounds your Stamina maximum and Stability double, you have an edge on Might tests, and weapon abilities that deal rolled damage add your highest characteristic as bonus damage. Objects stay big.\nNeeds: half a pound of seagrass. Source: lore in Caelian. Reason or Intuition, goal 45.',
    'portable cloud': 'Throw it up to 5 squares as a maneuver: makes a 4 cube of fog for 10 minutes, or until a strong wind blows through.\nVariants (goal 45, one extra ingredient): Noxious Cloud deals 5 poison damage and weakens (an ounce of undead flesh); Thunderhead Cloud is a 3 cube that deals 5 lightning damage and slows (a spool of copper wire).\nNeeds: a cup of rainwater from a sacred fey grove. Source: lore in Caelian. Reason or Intuition, goal 30.',
    'quantum satchel': 'Trinket. Take the brooch off the bag and leave it in a container or room. Anything put in the bag ends up there, and you can pull it back out of the bag by reaching in and picturing it. The bag holds as much as that container or room. Things taken out of that place can\'t be fetched through the bag.\nNeeds: one uncut opal. Source: lore in Caelian. Reason or Intuition, goal 150.',
    "giant's-blood flame": 'As a maneuver, coat a weapon and light it: weapon abilities with it that deal rolled damage deal +2 fire damage, until you put it out (a maneuver). Or throw the pot up to 5 squares to coat a square in oil; if the oil takes fire damage it burns, dealing 5 fire damage to whatever it coats at the end of each of your turns, until someone puts it out (a main action). The fire goes out after 1 hour.\nNeeds: one vial of fire giant blood. Source: lore in Caelian. Reason or Intuition, goal 45.',
    'find cure': 'Find a Cure project: research a cure for a disease, curse or affliction that says it can be ended this way. If a creature caused it, you need the remains of a creature of that kind (for example, any werewolf corpse for a werewolf\'s bite). Goal: 50 × that creature\'s level, and later doses take half. No project source needed. Reason or Intuition.',
    'costmary leaves': 'Ingredient: the Healing Potion recipe needs an ounce of costmary leaves.',
    'glass': 'Glass: the Mirror Token recipe needs three sheets of glass.',
    'gold dust': 'The Mirror Token recipe needs sunbaked gold dust.',
    'imp tongue': 'Ingredient for the Imp\'s Tongue consumable (lore in Caelian, Reason or Intuition, goal 45). Once made: as a maneuver, put it on your tongue, and for 1 hour you can speak and understand any language.',
    'snapdragon': 'As a maneuver, sniff it: your next damage-dealing ability deals +5 damage and +2 to any forced movement. If it has no forced movement, you can push each target up to 2 squares.',
    'lachomp tooth': 'Lachomp Tooth: as a maneuver, attach it to a weapon. Your next strike with that weapon can hit extra targets (in a line for ranged, around you for melee): 1 / 3 / 7 more by tier.',
    'vial of fire giant blood': 'Ingredient: each Giant\'s-Blood Flame needs one vial.',
    "revenger's wrap": 'Cloak, worn at the neck (leveled treasure). 1st level: a creature that damages you is marked for revenge until the end of your next turn, or until someone else damages you. Your strikes against a marked creature deal extra damage equal to your highest characteristic, and make it bleed until the end of its next turn.\n5th level: everyone who damages you is marked, and the bleeding lasts until they save.\n9th level: with three or more marked, an ability that targets one creature hits all of them, at any distance.',
    'unblinking candles': 'Unblinking Candle: gives off no heat and drips no wax, and keeps burning where a normal candle would go out, even underwater.\nRecipe: an ember from Quintessence. Source: texts in Kalliak. Roll: Reason or Intuition, goal 45.',
    'sun amulet': 'Amulet of the Delian Order (brass, shaped like a shining sun; magic): while you wear it, +1 to saving throws. While wearing it, you can also dispel the ward on the first level of the Delian Tomb as a main action when you are next to it.',
    'heelcutter': 'Heelcutter (heavy weapon, magic; a chipped double-sided axe that stays sharp): damage-dealing weapon abilities with it get +1 rolled damage. Against a giant, a tier 3 result also knocks it prone if its Agility is lower than 2. When a giant grabs you, you escape automatically at the start of your turn (no action).',
    'cup of iulius': 'Cup of Iulius (magic; a silver chalice that never tarnishes): fill it and drink all of it as a maneuver. A full cup of:\n- Caelian wine over 1,000 years old, or the blood of an innocent humanoid: your level goes up by 1 for 10 days. Then roll a d10: on 6 or higher you die and can\'t be brought back. Drinking again while it lasts restarts the 10 days.\n- Mead 100 years old or more: at the start of your next combat, gain surges equal to your highest characteristic plus your Victories.\n- Water: regain 1 Recovery. Only once until you finish a respite.',
    'broadhurst library': 'Project source: the library in Broadhurst, where the party can look things up for projects.',
    '12-string lute brooch': 'The Coursers\' secret sign: a brooch shaped like a 12-string lute that Coursers use to recognize each other.',
    'werewolf carcass': 'Werewolf remains: what the Find a Cure project needs to make a cure for a werewolf\'s bite.',
  };
  const PARTY_RENAMES = {
    'broadhurstin kirjasto': 'Broadhurst library', 'lasia': 'Glass', 'aurinkoamuletti': 'Sun amulet', 'lachompin hammas': 'Lachomp tooth',
    'koristeellinen avain': 'Ornate key', '12 string lure brooch': '12-string lute brooch', 'luutturintaneula': '12-string lute brooch', 'juliuksen malja': 'Cup of Iulius', "julius's goblet": 'Cup of Iulius', 'ihmissuden ruho': 'Werewolf carcass',
  };
  const PARTY_NOTE_RENAMES = { 'messinkinen': 'Brass', 'hopeinen': 'Silver', 'viitta, magic': 'Cloak, magic' };
  const partyAbout = name => PARTY_ABOUT[String(name).trim().toLowerCase()] || '';
  const PARTY_KEYS = ['recipes', 'sources', 'inventory'];
  // What the party has, from the paper list (names kept as written there).
  function partySeed() {
    const it = (name, count = '', note = '') => ({ ...blankPartyItem(), name, count, note, about: partyAbout(name) });
    return {
      recipes: [
        it('Healing Potion', '', 'Hetki is making these'),
        it('Foesense Lenses', '', 'Hetki is making these during respites'),
        it('Variac language mirror tokens'),
        it('Adaptive Second Skin of Toxins', '', 'Plus the materials for it'),
        it('Growth Potion'),
        it('Portable Cloud'),
        it('Quantum Satchel'),
        it("Giant's-Blood Flame"),
        it('Find cure'),
      ],
      sources: [it('Broadhurst library'), it('Unblinking candles')],
      inventory: [
        it('Costmary leaves', '6'), it('Glass', '6'), it('Gold dust', '2'),
        it('Sun amulet', '', 'Brass'), it('12-string lute brooch'), it('Imp tongue'),
        it('Snapdragon', '4'), it('Lachomp tooth'), it('Heelcutter', '', 'Magical'),
        it('Vial of fire giant blood', '2'), it('Ornate key'),
        it("Revenger's wrap", '', 'Cloak, magic'), it('Cup of Iulius', '', 'Silver'), it('Werewolf carcass'),
      ],
      notes: '',
    };
  }
  // What each condition does, in your own words (Draw Steel Heroes, Chapter 5: Conditions).
  const COND_ABOUT = {
    Bleeding: st => `After you use a main action or a triggered action, or make a test or ability roll with Might or Agility, you lose 1d6 + your level${num(st.level) !== null ? ` (1d6 + ${num(st.level)})` : ''} Stamina. Nothing can prevent it, and it happens once per action. While you're dying you're always bleeding.`,
    Dazed: () => 'On your turn you get only one thing: a main action, a maneuver or a move action. No triggered actions, free triggered actions or free maneuvers.',
    Frightened: () => 'Your ability rolls against whatever scares you take a bane, and if it is a creature, its rolls against you get an edge. You can\'t willingly move closer to it while you know where it is. A new fear replaces the old one.',
    Grabbed: () => 'Speed 0. Only whoever grabbed you can force move you, and they drag you along when they move. Bane on abilities that don\'t target them. You can\'t use Knockback. Get out with Escape Grab, or by teleporting or being moved apart.',
    Prone: () => 'Your strikes take a bane and melee abilities against you get an edge. Crawling costs 1 extra square per square, and you can\'t climb, jump, swim or fly. Stand Up is a maneuver (an adjacent ally can help).',
    Restrained: () => 'Speed 0, you can\'t Stand Up and can\'t be force moved. Bane on ability rolls and on Might and Agility tests, and abilities against you get an edge. Teleporting ends it.',
    Slowed: () => 'Your speed is 2 (unless it is already lower), and you can\'t shift (so Disengage doesn\'t help).',
    Taunted: () => 'Double bane on abilities that don\'t target whoever taunted you, while you have line of effect to them. A new taunt replaces the old one.',
    Weakened: () => 'You take a bane on every power roll: −2 to the roll. If something else also gives you a bane, that is a double bane: no −2, but the result drops one tier (tier 3 → 2, tier 2 → 1). An edge cancels one bane.',
  };
  const blankCond = (name = '', custom = false) => ({ id: uid(), name, custom, eot: false, save: false, sot: false });

  // Class Features as first transcribed (one text box). Saves holding exactly this get the structured entries instead.
  const OLD_CLASS_FEATURES = [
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
      ].join('\n');

  // Talent Clarity rules in your own words (checked against Draw Steel Heroes, "Clarity and Strain").
  const CLARITY_RULES = [
    'Clarity rules (Heroic Resource):',
    'In combat',
    '- Start of combat: gain Clarity equal to your Victories.',
    '- Start of each of your turns: gain 1d3 Clarity.',
    '- The first time each round that any creature is force moved: gain 1 Clarity.',
    '- You can spend Clarity you don\'t have, down to −(1 + Reason). With Reason 2 that is −3.',
    '- While your Clarity is below 0, you are Strained. Some abilities have extra effects if you are Strained or become Strained by using them, and those effects can last after you stop being Strained.',
    '- End of each of your turns: take 1 damage for each point of Clarity below 0.',
    '- End of the encounter: leftover Clarity is lost, and negative Clarity resets to 0.',
    '',
    'Outside combat',
    '- You can\'t gain Clarity, but you can use abilities that cost Clarity without paying. After that, you can\'t use the same ability outside combat again until you earn a Victory or finish a respite.',
    '- Using a Clarity ability within 1 minute of another one: take 1d6 damage and suffer the new ability\'s strain effect.',
    '- Abilities with a strain effect: you can choose to take 1d6 damage to get the strain effect.',
    '- Abilities that let you spend any amount of Clarity: count it as spending Clarity equal to your Victories.',
  ].join('\n');
  const BLOODBOUND_BAND = 'Bloodbound Band (leveled treasure, ring, 1st level): +6 Stamina while worn (already counted in your max Stamina).\nBond: during a respite, touch rings with other willing wearers of a Bloodbound Band (blood relatives can\'t bond). Bonded creatures can use the highest Recovery value among them and spend each other\'s Recoveries. Whenever another bonded creature takes damage, you take 1 damage that can\'t be reduced. The bond ends if you remove the ring, bond with someone new, or die.\n5th level: +12 Stamina and damage immunity 2.';
  // Draw Steel Heroes p.321 (trinkets), in my own words.
  const COLOR_CLOAK_RED = 'Color Cloak (red) (trinket, magic, neck): While worn, you have fire immunity equal to your level.\nWhen an effect that deals fire damage targets you, you can use a triggered action to reduce that damage to 0. The cloak\'s fire immunity then becomes fire weakness of the same value until the end of the next round, and you can\'t use this triggered action again until that weakness ends.';
  // Items added to existing sheets once (by key), so deleting one later keeps it gone.
  const ADD_ONCE = [['color-cloak-red', 'trinkets', COLOR_CLOAK_RED, /color cloak/i]];
  // Exact texts written earlier by this app, swapped for the updated versions. Anything you edited yourself is left alone.
  // Consumables and projects described in your own words from Draw Steel Heroes (treasures chapter).
  const HEALING_POTION = 'Healing potion: Drink it as a maneuver to regain Stamina equal to your Recovery value, without spending a Recovery.';
  const SNAPDRAGON = 'Snapdragon: As a maneuver, sniff the blossom (it withers). Your next damage-dealing ability deals 5 extra damage and +2 distance on any forced movement it causes. If it causes none, you can push each target up to 2 squares.';
  const FOESENSE_ABOUT = 'Makes Foesense Lenses: a psionic implement (leveled treasure).\n1st level: your magic or psionic abilities that deal rolled damage get +1 damage. When you deal rolled damage to a creature with one, you can use that creature\'s senses until the end of your next turn, and use your abilities as if you were in its space.\nNeeds: two clear lenses carved from volcanic glass. Source: texts or lore in Caelian. Roll: Reason or Intuition.';
  const POTION_ABOUT = 'Makes one Healing Potion: drink it as a maneuver to regain Stamina equal to your Recovery value without spending a Recovery.\nNeeds: an ounce of costmary leaves. Source: texts or lore in Caelian. Roll: Reason or Intuition.';
  // Your own title notes, written in English (title texts are kept as you wrote them).
  // Talent: 18 at 1st level, +6 per level after that (Heroes p.186); Bloodbound Band +6.
  const STAMINA_NOTE = 'Stamina: 24 (Talent, level 2) + 6 (Bloodbound Band) = 30. +6 Stamina per level.';
  // Heroes p.50, in my own words.
  const HIGH_ELF_GLAMOUR = 'High Elf Glamour (signature trait): A magical glamour makes others find you interesting and engaging, so you have an edge on Presence tests that use Flirt or Persuade.\nEach creature you meet sees and hears you a little differently, because what one finds engaging another might not. You always still look like yourself, never like someone else.';
  const VIOLETS_SAVIOUR = 'Violet\'s Saviour: You have an edge on tests made to influence people from Broadhurst.';
  const COURSER = 'Courser (Chanterelle): One with the Wilderness — while you are outdoors and not in a settlement, you can\'t be surprised.';
  // Trinkets from your Delian Tomb handout, in my own words.
  const KNIGHT_RING = 'Delian Knight-commander\'s ring (magic; gold band with a shield-cut emerald): while you wear it, ranged abilities that target only you or your allies get +2 distance.';
  const BLACK_ASH = 'Black Ash Dart (magic): as a maneuver, make a ranged free strike by throwing a dart. It deals 1 extra damage, and you can teleport the target up to 2 squares (tier 1), 4 squares (tier 2) or 6 squares (tier 3).\nRecipe: three vials of black ash from the College of Black Ash. Source: texts or lore in Szetch. Roll: Agility or Intuition, goal 45 (makes 1d3 darts).';
  const FINNISH_CLARITY = [
    'Clarity rules (Heroic Resource):',
    '- Combatin alussa saa yhtä paljon claritya kuin on victoryja.',
    '- Joka vuoro 1d3 claritya.',
    '- Ensimmäisen kerran joka vuoro, kun creaturea force movetaan, saa yhden (1) clarityn.',
    '- Voit käyttää claritya, jota sulla ei ole, ja pistää heroic resourcen negatiiviseksi, yhteensä R+1 negatiivisiksi.',
    '- Kun menet alle 0 clarityn, olet strained. Huomaa että jossain abilityssa reason scorea.',
    '- Tämä vaikuttaa!',
    '- Menetät jäljelläolevan clarityn/clarityvelan tappelun loputtua.',
  ].join('\n');
  const TEXT_UPDATES = {
    [FINNISH_CLARITY]: CLARITY_RULES,
    [OLD_CLASS_FEATURES.split(/\n\s*\n/).pop().trim()]: CLARITY_RULES,
    'Bloodbound Band: +6 Stamina': BLOODBOUND_BAND,
    'High Elf Glamour: Makes others see you as interesting and engaging, granting you an edge on Presence tests using the Flirt or Persuade skills. You appear and sound to each creature you meet …': HIGH_ELF_GLAMOUR,
    'Stamina: 21 + 6 (Bloodbound Band). +6 Stamina per level.': STAMINA_NOTE,
    ['Glamour of Terror: When a foe strikes you, you reverse the magic of your glamour to instill fear into their heart. Whenever you take damage from a creature, you can use a triggered action to make that creature frightened of you until the end of the next turn.']: GLAMOUR_TERROR,
    ['I\'ve Read About This (perk):\n• Who is the most influential public figure in this settlement?\n• Who in this settlement would be the friendliest to us right now?\n• What does this settlement need most from outsiders?']: READ_ABOUT,
    'Healing potion': HEALING_POTION,
    'Snapdragon': SNAPDRAGON,
    'Violet\'s Saviour: edge testeihin Broadhurstin asukkaiden kanssa vuorovaikutukseen.': VIOLETS_SAVIOUR,
    'Courser: Chantarelle: One with the wilderness — when in nature, can be surprised.': COURSER,
    'Courser (Chantarelle): One with the wilderness — when in nature, can be surprised.': COURSER,
    'Violet\'s Saviour: You have an edge on tests when interacting with the residents of Broadhurst.': VIOLETS_SAVIOUR,
    'Delian Knight-commander\'s ring': KNIGHT_RING,
    'Black Ash Strike': BLACK_ASH,
  };

  // Where an entry (trait, title, feature) shows up in the play views.
  const WHEN = [['', 'Only on the sheet'], ['combat-passive', 'Combat · always on'], ['combat-trigger', 'Combat · when something happens'],
    ['tests', 'Tests and edges'], ['arrival', 'Arriving somewhere'], ['montage', 'Montages'], ['downtime', 'Downtime']];
  const WHEN_IDS = WHEN.map(w => w[0]);

  // Everything else transcribed from the paper sheet (photos, Nov 2026).
  const PAPER = {
    fields: {
      name: 'Hetki hetkien välissä', ancestry: 'High Elf', cls: 'Talent', career: 'Aristocrat', subclass: 'Chronomancer',
      wealth: '2', renown: '2', xp: '17',
      might: '-1', agility: '1', reason: '2', intuition: '1', presence: '2',
      size: '1M', speed: '5', disengage: '1', stability: '0',
      'stamina.current': '17', 'stamina.max': '30', 'stamina.winded': '15', 'stamina.dying': '0 to −15',
      'recoveries.current': '4', 'recoveries.max': '8', 'recoveries.value': '10',
      'resource.name': 'Clarity',
      'potency.0.label': 'Weak', 'potency.0.value': 'R−2',
      'potency.1.label': 'Average', 'potency.1.value': 'R−1',
      'potency.2.label': 'Strong', 'potency.2.value': 'R',
      'equipment.tierLabels.0': '≤11', 'equipment.tierLabels.2': '17+',
      'culture.environment': 'Secluded', 'culture.organization': 'Bureaucratic', 'culture.upbringing': 'Academic',
      'culture.languages': 'Hyrallic, Caelian, the first language, Mindspeech (range 10?)',
      incident: 'The guardians who instilled in you the virtues of doing the right thing were murdered in a senseless, petty robbery. Though their wealth was bequeathed to you, it did little to assuage the guilt you felt for being unable to stop the crime. You decided to use your riches to fund your life as a hero, whether publicly or using an alter ego.',
      'complication.name': 'Bereaved',
      'complication.details': 'Whenever you don\'t know what to do, you can appeal to your loved one\'s spirit for help. Spend a hero token to have the Director determine the next best thing to do. If the Director can\'t think what to do, don\'t spend the hero token.\n\nDrawback: Weakness — Corruption 5.',
    },
    skills: ['Interpersonal:Empathize', 'Interpersonal:Flirt', 'Interpersonal:Lie', 'Interpersonal:Persuade', 'Interpersonal:Read Person',
      'Intrigue:Alertness', 'Lore:Psionics', 'Lore:Society', 'Lore:Timescape'],
    lists: {
      features: [
        { text: 'Force Augmentation (Augmentation): Your damage-dealing psionic abilities gain a +1 bonus to rolled damage.', when: 'combat-passive' },
        { text: 'Steel Ward (Talent Ward): Whenever you take damage, after the damage resolves, you gain damage immunity equal to your Reason score until the end of your next turn.', when: 'combat-passive' },
        { text: CLARITY_RULES, when: 'combat-passive' },
        { text: STAMINA_NOTE, when: '' },
      ],
      traits: [
        { text: HIGH_ELF_GLAMOUR, when: 'tests', skills: ['Interpersonal:Flirt', 'Interpersonal:Persuade'] },
        { text: GLAMOUR_TERROR, when: 'combat-trigger' },
        { text: 'High Senses: You gain an edge on tests to notice threats.', when: 'tests' },
        { text: READ_ABOUT, when: 'arrival' },
        { text: 'Ease the Hours (perk): You can increase the number of rounds in a montage test by 1 if the test would end before the heroes hit the success limit.', when: 'montage' },
      ],
      titles: [
        { text: VIOLETS_SAVIOUR, when: 'tests' },
        { text: COURSER, when: 'tests' },
      ],
      trinkets: [{ text: BLOODBOUND_BAND }, { text: 'Steel brooch — Courser symbol' }, { text: KNIGHT_RING }, { text: BLACK_ASH }, { text: COLOR_CLOAK_RED }],
      consumables: [{ text: HEALING_POTION, count: '1' }, { text: SNAPDRAGON, count: '2' }],
    },
    projects: [
      { name: 'Foesense Lenses', assigned: 'Ashley', characteristic: 'R/I', goal: '450', points: '56', about: FOESENSE_ABOUT },
      { name: 'Healing Potion', assigned: '', characteristic: 'R/I', goal: '45', points: '6', about: POTION_ABOUT },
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
      for (const it of arr) if (!have.has(norm(it.text))) { s[k].push({ ...blankEntry(), ...it, skills: [...(it.skills || [])] }); n++; }
    }
    const pn = new Set(s.projects.map(p => norm(p.name)));
    for (const p of PAPER.projects) if (!pn.has(norm(p.name))) { s.projects.push({ ...blankProject(), ...p }); n++; }
    const an = new Set(s.abilities.map(a => norm(a.name)));
    for (const a of SEED_ABILITIES) if (!an.has(norm(a.name))) { s.abilities.push({ ...blankAbility(), ...a }); n++; }
    for (const a of s.abilities) { const seed = SEED_ABILITIES.find(x => norm(x.name) === norm(a.name)); if (seed && !a.summary) { a.summary = seed.summary; n++; } }
    return n;
  }

  // A brand-new sheet = empty sheet + everything from paper.
  function defaults() { const s = baseSheet(); applyPaper(s); s.party = partySeed(); return s; }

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
      classFeatures: '', // older saves only; moved into features
      features: [],
      culture: { environment: '', organization: '', upbringing: '', languages: '' },
      careerBenefits: '', incident: '',
      complication: { name: '', details: '' },
      traits: [],
      skills: [],
      titles: [], trinkets: [], treasures: [], consumables: [],
      projects: [],
      party: { recipes: [], sources: [], inventory: [], notes: '' },
      seedsAdded: [],
      // ward: how many of your turn ends Steel Ward still lasts ('' = off). main: what your main action went on ('' = free);
      // man / moves: maneuvers and move actions used; extraMan: extra maneuvers (Applied Chronometrics); trig: triggered action used this round.
      // done: basic actions ticked this turn, with the slot each one used (so unticking gives it back).
      // active: a fight is on (Start combat → End combat). turns: how many of your turns so far, shown as the round.
      // The negotiation you're in (Heroes ch.11). motives: [{ name, kind: 'm' (motivation) | 'p' (pitfall), used }].
      nego: { npc: '', attitude: '', interest: '', patience: '', motives: [], notes: '' },
      // tally: hits per enemy for abilities that grow each time the same target is hit (Entropic Bolt): [{ id, ab, name, n }].
      combat: { tally: [], active: false, turns: '', ward: '', myTurn: false, main: '', man: '', moves: '', extraMan: '', trig: false, done: [] },
    };
  }

  /* ---------- Validation / normalisation ---------- */
  const RECORDS = {
    abilities: blankAbility, projects: blankProject, traits: blankEntry, features: blankEntry,
    titles: blankEntry, trinkets: blankEntry, treasures: blankEntry, consumables: blankEntry,
  };
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

  // Collect type problems in incoming data (missing keys are fine; wrong types are not).
  function typeErrors(def, val, path, out) {
    if (val === undefined) return out;
    if (Array.isArray(def)) {
      if (!Array.isArray(val)) { out.push(`${path} should be a list`); return out; }
      const key = path.split('.').pop();
      const partyList = path.startsWith('party.') && PARTY_KEYS.includes(key);
      if (RECORDS[key] || key === 'conditions' || partyList) {
        const tmpl = key === 'conditions' ? blankCond() : partyList ? blankPartyItem() : RECORDS[key]();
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
    for (const k of PARTY_KEYS) s.party[k] = recs(s.party[k], blankPartyItem);
    migrate(s, raw || {});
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

  // Older saves: label entries, split Class Features into entries, add consumable counts and ability summaries.
  // Only touches things the old save didn't have, so nothing you set yourself is changed.
  function migrate(s, raw) {
    const rawList = k => (Array.isArray(raw[k]) ? raw[k].filter(isObj) : []);
    for (const k of ['traits', 'titles', 'features', 'trinkets', 'treasures', 'consumables']) {
      rawList(k).forEach((x, i) => {
        const e = s[k][i]; if (!e) return;
        if (!('when' in x)) Object.assign(e, autoLabel(e.text));
        if (k === 'consumables' && !('count' in x)) {
          const m = e.text.match(/\s*(?:[×x]\s*(\d+)|(\d+)\s*[×x])\s*$/i);
          if (m) { e.count = m[1] || m[2]; e.text = e.text.slice(0, m.index).trim(); }
        }
      });
    }
    if (!Array.isArray(raw.features) && 'classFeatures' in raw) {
      const old = s.classFeatures.trim();
      s.features = old === OLD_CLASS_FEATURES.trim() ? defaults().features
        : old ? old.split(/\n\s*\n/).map(t => ({ ...blankEntry(), text: t.trim(), ...autoLabel(t) })) : [];
    }
    s.classFeatures = '';
    s.seedsAdded = Array.isArray(raw.seedsAdded) ? raw.seedsAdded.filter(x => typeof x === 'string') : [];
    if (Array.isArray(raw.trinkets) && !s.seedsAdded.includes('stamina-30')) {
      if (s.stamina.max.trim() === '27') s.stamina.max = '30';
      s.seedsAdded.push('stamina-30');
    }
    if (Array.isArray(raw.trinkets)) {
      for (const [key, list, text, re] of ADD_ONCE) {
        if (s.seedsAdded.includes(key)) continue;
        if (!s[list].some(e => re.test(e.text))) s[list].push({ ...blankEntry(), text, ...autoLabel(text) });
        s.seedsAdded.push(key);
      }
    }
    for (const k of PARTY_KEYS) {
      const src = isObj(raw.party) && Array.isArray(raw.party[k]) ? raw.party[k].filter(isObj) : [];
      for (const it of s.party[k]) {
        const n = PARTY_RENAMES[it.name.trim().toLowerCase()]; if (n) it.name = n;
        const m = PARTY_NOTE_RENAMES[it.note.trim().toLowerCase()]; if (m) it.note = m;
      }
      src.forEach((x, i) => { const it = s.party[k][i]; if (it && !('about' in x)) it.about = partyAbout(it.name); });
      for (const it of s.party[k]) if (!it.about.trim()) it.about = partyAbout(it.name);
    }
    rawList('projects').forEach((x, i) => {
      const pr = s.projects[i];
      if (pr && !('about' in x)) { const seed = PAPER.projects.find(y => y.name.toLowerCase() === pr.name.trim().toLowerCase()); if (seed) pr.about = seed.about; }
    });
    rawList('abilities').forEach((x, i) => {
      const a = s.abilities[i];
      if (a && !('summary' in x)) { const seed = SEED_ABILITIES.find(y => y.name.toLowerCase() === a.name.trim().toLowerCase()); if (seed) a.summary = seed.summary; }
    });
    for (const a of s.abilities) if (Object.prototype.hasOwnProperty.call(ABILITY_TEXT_UPDATES, a.details.trim())) a.details = ABILITY_TEXT_UPDATES[a.details.trim()];
    for (const k of ['traits', 'titles', 'features', 'trinkets', 'treasures', 'consumables']) for (const e of s[k]) {
      if (Object.prototype.hasOwnProperty.call(TEXT_UPDATES, e.text.trim())) { e.text = TEXT_UPDATES[e.text.trim()]; if (!e.when) Object.assign(e, autoLabel(e.text)); }
      e.skills = Array.isArray(e.skills) ? [...new Set(e.skills.filter(x => SKILL_KEYS.includes(x)))] : [];
      if (!WHEN_IDS.includes(e.when)) e.when = '';
    }
  }
  // Best guess for entries from before labels existed (matches the paper sheet's names).
  function autoLabel(text) {
    const t = String(text).trim().toLowerCase();
    if (/^glamour of terror|^color cloak/.test(t)) return { when: 'combat-trigger' };
    if (/^black ash dart|^delian knight/.test(t)) return { when: 'combat-passive' };
    if (/^high elf glamou?r/.test(t)) return { when: 'tests', skills: ['Interpersonal:Flirt', 'Interpersonal:Persuade'] };
    if (/^high senses|^violet|^courser/.test(t)) return { when: 'tests' };
    if (/^i.ve read about this/.test(t)) return { when: 'arrival' };
    if (/^ease the hours/.test(t)) return { when: 'montage' };
    if (/augmentation|talent ward|steel ward|heroic resource|clarity/.test(t)) return { when: 'combat-passive' };
    return {};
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

    <div id="slot-play" class="slot"><div id="trk-block" class="trk-block">
    <section class="vgroup" id="sec-trk" data-foldbox="sec-trk"><div class="vsec"><h3 id="trk-title">Turn &amp; trackers</h3><span class="fold-slot"></span></div><div class="vgroup-body trk-body">
    <section class="card turn-card" aria-labelledby="h-turn">
      <div class="card-h"><h2 id="h-turn">Turn</h2><span id="turn-badge" class="badge" hidden>Your turn</span></div>
      <div class="turn-btns">
        <button type="button" class="btn sm primary turn-main turn-toggle" id="turn-btn" data-action="start-turn">Start my turn</button>
        <button type="button" class="btn sm" data-action="start-combat">Start combat</button>
        <button type="button" class="btn sm" data-action="end-combat">End combat</button>
      </div>
      <div class="act-slots" id="act-slots" aria-live="polite"></div>
      <p class="pot-line" id="turn-pot" hidden></p>
      <details class="turn-help"><summary>What Start and End my turn do</summary><p class="note" id="turn-note"></p></details>
    </section>
    <section class="card stam-card" aria-labelledby="h-stam">
      <div class="card-h"><h2 id="h-stam">Stamina</h2><span id="stam-badge" class="badge" hidden></span></div>
      <div class="stam-row">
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
      </div>
      <div class="ward-row" id="ward-row" hidden>
        <p class="ward-line" id="ward-line"></p>
        <div class="ward-ctl"><label class="raw-chk"><input type="checkbox" id="amt-raw"> Next damage can't be reduced</label><button type="button" class="btn sm ghost" data-action="ward-off" id="ward-off">Turn ward off</button></div>
      </div>
      <details class="stam-more" data-open-key="stam-more"><summary>Temporary Stamina, Winded and Dying</summary>
      <p class="note">Damage takes Temporary Stamina first. Heal stops at your maximum.</p>
      <div class="trk-grid">
        ${tracker('Temporary Stamina', 'stamina.temp', { undo: 'Temporary Stamina' })}
        ${fld('Winded at or below', 'stamina.winded', { num: true, lock: true, undo: 'Winded threshold' })}
        ${fld('Dying range', 'stamina.dying', { lock: true, ph: 'e.g. 0 to −10' })}
      </div></details>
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
    </div></section>

    <section class="card" aria-labelledby="h-cond">
      <div class="card-h"><h2 id="h-cond">Conditions</h2><button type="button" class="btn sm ghost" data-action="clear-conds">Clear all marks</button></div>
      <div class="active-conds" id="active-conds" aria-live="polite"></div>
      <table class="conds"><thead><tr><th scope="col">Condition</th><th scope="col">End of Turn</th><th scope="col">Save Ends</th></tr></thead><tbody id="cond-body"></tbody></table>
      <div class="trk-grid">
        ${fld('Save threshold', 'saveThreshold', { lock: true, ph: '—' })}
      </div>
      <p class="reminder">Saving throw: roll a d10 at the end of your turn.</p>
      <details class="cond-info cond-help"><summary>What End of Turn and Save Ends mean</summary>
        <p><b>End of Turn (EoT):</b> lasts until the end of your next turn, or the end of this turn if it happened on your turn.</p>
        <p><b>Save Ends:</b> at the end of each of your turns roll a d10. On 6 or higher it ends.</p>
        <p><b>Till your turn:</b> lasts until the start of your next turn (like Kinetic Pulse's Bleeding).</p>
        <p>The same condition from two sources doesn't stack. End combat clears your conditions (Undo brings them back if one should last). Tap a condition's name to see what it does.</p>
      </details>
    </section>
    </div></div>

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
      <div class="skill-view" id="skill-view"></div>
      <div class="skill-groups">${Object.entries(SKILLS).map(([g, list]) => `<fieldset><legend>${g}</legend>${list.map(s => `<label class="skill"><input type="checkbox" data-skill="${esc(g + ':' + s)}" data-lock> ${s === 'Criminal Underworld' ? 'Criminal Underworld <small class="note">(Criminal Und.)</small>' : s}<span class="edge-mark" data-edge-for="${esc(g + ':' + s)}" hidden>Edge</span></label>`).join('')}</fieldset>`).join('')}</div>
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
    ${listCard('features', 'Class Features', '<p class="note">Each feature is its own entry. "Show in" decides where it appears in the Combat, Out of combat and Downtime views.</p>')}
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

  const PARTY_LISTS = {
    recipes: ['Recipes', 'Project recipes the party has. Note who is making what.', 'Who is making it, materials…'],
    sources: ['Project sources', 'Places and things that give project points or lore.', 'What it is good for'],
    inventory: ['Inventory', 'Shared loot and materials. Tap − and + to count.', 'Note (who has it…)'],
  };
  function partyTab() {
    return `
    <section class="card vstrip"><p class="note" style="margin:0">Everything the group has found or can make. It is saved with your character.</p></section>
    <nav class="jumpbar" aria-label="Jump to a section">${[...Object.entries(PARTY_LISTS).map(([k, [t]]) => [k, t]), ['notes', 'Notes']].map(([k, t]) => `<button type="button" data-action="jump" data-target="pt-${k}">${t}</button>`).join('')}</nav>
    ${Object.entries(PARTY_LISTS).map(([k, [title, hint]]) => `<section class="card" id="pt-${k}" aria-labelledby="h-pt-${k}">
      <div class="card-h"><h2 id="h-pt-${k}">${title} <small class="note" data-party-count="${k}"></small></h2><button type="button" class="btn sm primary" data-action="add-party" data-key="${k}">+ Add</button></div>
      <p class="note" style="margin-top:0">${hint}</p>
      <div class="plist" data-party="${k}"></div></section>`).join('')}
    <section class="card" id="pt-notes" aria-labelledby="h-pt-notes"><div class="card-h"><h2 id="h-pt-notes">Notes</h2></div>
      ${input('party.notes', 'Party notes', { area: true, rows: 4, ph: 'Quests, debts, who owes what…' })}</section>`;
  }
  function renderParty() {
    for (const k of PARTY_KEYS) {
      const box = $(`[data-party="${k}"]`); if (!box) continue;
      const [title, , ph] = PARTY_LISTS[k];
      box.innerHTML = state.party[k].map((x, i) => {
        const b = `party.${k}.#${x.id}`, lab = `${title} ${i + 1}`;
        const counter = k === 'inventory' ? `<span class="pcount"><button type="button" class="step sm minus" data-action="pcount" data-id="${x.id}" data-delta="-1" aria-label="One less">−</button><input type="text" inputmode="numeric" data-bind="${b}.count" data-undo="${esc(lab)} count" placeholder="?" aria-label="${esc(lab)} count" autocomplete="off"><button type="button" class="step sm" data-action="pcount" data-id="${x.id}" data-delta="1" aria-label="One more">+</button></span>` : '';
        return `<div class="pitem${counter ? ' inv' : ''}">
          <input type="text" class="pname" data-bind="${b}.name" placeholder="Name" aria-label="${esc(lab)} name" autocomplete="off">
          ${counter}
          <button type="button" class="del" data-action="del-party" data-key="${k}" data-id="${x.id}" aria-label="Delete ${esc(lab)}">✕</button>
          <input type="text" class="pnote" data-bind="${b}.note" placeholder="${esc(ph)}" aria-label="${esc(lab)} note" autocomplete="off">
          <textarea class="pabout" data-bind="${b}.about" rows="1" placeholder="What it does (tap to write)" aria-label="${esc(lab)}: what it does"></textarea>
        </div>`;
      }).join('') || '<p class="note">Nothing here yet.</p>';
      const c = $(`[data-party-count="${k}"]`); if (c) c.textContent = `(${state.party[k].length})`;
    }
    syncBound($('.tab[data-tab="party"]') || document);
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
        : COND_ABOUT[c.name] ? `<button type="button" class="cond-name" data-action="cond-about" data-cid="${c.id}" aria-expanded="false" aria-controls="ca-${c.id}">${esc(c.name)}<span class="cond-tip" aria-hidden="true">${esc(COND_ABOUT[c.name](state))}</span></button>` : esc(c.name);
      const nm = esc(c.name || 'custom condition');
      return `<tr data-cid="${c.id}"><td>${name}</td>
        <td class="mark"><label><input type="checkbox" data-bind="${p}.eot" data-undo="${nm}: End of Turn" aria-label="${nm}: End of Turn"></label></td>
        <td class="mark"><label><input type="checkbox" data-bind="${p}.save" data-undo="${nm}: Save Ends" aria-label="${nm}: Save Ends"></label></td></tr>${!c.custom && COND_ABOUT[c.name] ? `
        <tr class="cond-about" id="ca-${c.id}" hidden><td colspan="3">${esc(COND_ABOUT[c.name](state))}</td></tr>` : ''}`;
    }).join('');
  }

  const ENTRY_TITLES = { ...LISTS, traits: 'Ancestry Traits & Perks', features: 'Class Features' };
  const LOCKED_LISTS = ['traits', 'features'], LABELLED_LISTS = ['features', 'traits', 'titles'];
  // Which of your traits, features and titles give an edge on a skill.
  const edgeFrom = k => LABELLED_LISTS.flatMap(l => state[l].filter(e => e.skills.includes(k)).map(e => entryParts(e.text).name));
  const edgeMark = k => { const src = edgeFrom(k); return src.length ? `<span class="edge-mark" title="Edge from ${esc(src.join(', '))}">Edge</span>` : ''; };
  const edgeOpen = new Set(); // entries where you ticked "Gives an edge on skills" (until you pick one)
  function renderEntries(key) {
    const box = $(`[data-list="${key}"]`); if (!box) return;
    const title = ENTRY_TITLES[key], lk = LOCKED_LISTS.includes(key) ? 'data-lock' : '';
    box.innerHTML = state[key].map((e, i) => {
      const b = `${key}.#${e.id}`, label = `${esc(title)} entry ${i + 1}`, extra = [];
      if (key === 'consumables') extra.push(`<label class="mini-fld"><span>Count</span><input type="text" inputmode="numeric" data-bind="${b}.count" autocomplete="off" aria-label="${label} count"></label>`);
      if (LABELLED_LISTS.includes(key)) {
        extra.push(`<label class="mini-fld"><span>Show in</span><select data-bind="${b}.when" aria-label="${label}: show in" ${lk}>${WHEN.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>`);
        const pick = SKILL_KEYS.filter(k => state.skills.includes(k) || e.skills.includes(k));
        // Locked (playing): only entries that give an edge show it, as one short line.
        // Unlocked (editing): a tick to add edges, and the skill list once ticked or when it already has some.
        const showEdge = e.skills.length || edgeOpen.has(e.id);
        if (ui.locked !== false) { if (e.skills.length) extra.push(`<div class="edge-line"><span class="edge-mark">Edge</span><span class="edge-on">on</span>${e.skills.map(k => `<span class="chip">${esc(k.split(':')[1])}</span>`).join('')}</div>`); }
        else if (pick.length && !showEdge) extra.push(`<label class="edge-tick"><input type="checkbox" data-edge-open="${e.id}" data-key="${key}" ${lk}> Gives an edge on skills</label>`);
        else if (pick.length) extra.push(`<div class="edge-pick">${e.skills.length ? '<span class="edge-h">Gives an edge on</span>' : `<label class="edge-tick edge-h"><input type="checkbox" checked data-edge-open="${e.id}" data-key="${key}" ${lk}> Gives an edge on</label>`}<div class="edge-list">${pick.map(k => `<label class="skill"><input type="checkbox" data-entry-skill="${esc(k)}" data-key="${key}" data-id="${e.id}" ${e.skills.includes(k) ? 'checked' : ''} ${lk}> ${esc(k.split(':')[1])}</label>`).join('')}</div></div>`);
      }
      return `<div class="entry">
        <textarea data-bind="${b}.text" rows="2" aria-label="${label}" ${lk}></textarea>
        <button type="button" class="del" data-action="del-entry" data-key="${key}" data-id="${e.id}" aria-label="Delete ${label}" ${lk}>✕</button>
        ${extra.length ? `<div class="entry-extra">${extra.join('')}</div>` : ''}</div>`;
    }).join('');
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
        ${fld('What it makes or does', b + '.about', { area: true, rows: 3, cls: 'full' })}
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
          ${fld('Short summary (shown in the Combat view)', p + '.summary', { cls: 'full', ph: 'One line, e.g. 2 / 4 / 6 + R psychic damage' })}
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
    if (a.details) t.innerHTML = plainPotency(a.details); else t.textContent = 'No details yet. Tap the pencil to add them.';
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
    renderConditions(); renderProjects(); renderAbilities(); renderParty();
    ['features', 'traits', ...Object.keys(LISTS)].forEach(renderEntries);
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
    { const ll = $('#lvl-line'); if (ll) ll.textContent = levelLine(); }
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
    // Status bar (HUD): Stamina with a bar, the Heroic Resource, Recoveries, and whose turn it is.
    const hud = $('#tb-stam'), rn = state.resource.name.trim() || 'Resource', rv = state.resource.current, rnum = num(rv);
    const strainedNow = isClarity() && rnum !== null && rnum < 0, R = num(state.reason), ward = wardOn();
    const pct = cur !== null && max ? Math.max(0, Math.min(100, Math.round(cur / max * 100))) : 0;
    const rc = state.recoveries, cell = (cls, v, l, extra = '', tip = '') => `<span class="hud-cell ${cls}"${tip ? ` data-tip="${esc(tip)}"` : ''}><span class="hud-v">${v}</span><span class="hud-l">${l}</span>${extra}</span>`;
    const roundN = Math.max(1, num(state.combat.turns) ?? 0), rv1 = num(rc.value);
    const tips = {
      hp: [`Stamina ${s.current || '—'}${s.max ? ' of ' + s.max : ''}.`, temp ? `Plus ${temp} temporary Stamina, which goes first.` : '',
        w !== null ? `Winded at ${w} or less; dying at 0 or less.` : '',
        ward ? `Steel Ward is on: damage is reduced by ${R ?? '?'} until the end of your next turn.` : (hasSteelWard() ? 'Steel Ward turns on when you take damage.' : '')].filter(Boolean).join(' '),
      res: isClarity()
        ? (strainedNow ? `Clarity ${rv}: you're Strained. At the end of your turn you take ${-rnum} damage (1 per point below 0). Lowest you can go: −${1 + (R ?? 0)}.`
          : `Clarity ${rv || '—'}. You gain 1d3 at the start of each of your turns. Spending below 0 makes you Strained.`)
        : `${rn} ${rv || '—'}.`,
      rec: `${rc.current || '—'}${rc.max ? ' of ' + rc.max : ''} Recoveries.${rv1 !== null ? ` Each one restores ${rv1} Stamina (Catch Breath, or Recovery in the quick controls).` : ''} All come back after a respite.`,
      turn: state.combat.myTurn ? `Your turn${state.combat.active ? ', round ' + roundN : ''}. End my turn handles strain damage, Steel Ward and saving throws.`
        : state.combat.active ? `In combat, round ${roundN}. Tap for quick controls.` : 'Not in combat. Tap for quick controls.',
    };
    hud.innerHTML = cell(`hp${below ? ' dying' : winded ? ' winded' : ''}`,
        `${esc(s.current === '' ? '—' : s.current)}${s.max !== '' ? `<small>/${esc(s.max)}</small>` : ''}${temp ? `<small class="hud-temp">+${temp}</small>` : ''}`,
        `Stamina${ward ? ` <span class="hud-ward" title="Steel Ward on">🛡${R ?? ''}</span>` : ''}`,
        `<span class="hud-bar"><i style="width:${pct}%"></i></span>`, tips.hp)
      + cell(`res${strainedNow ? ' strained' : ''}`, esc(rv === '' ? '—' : rv), strainedNow ? 'Strained' : esc(rn), '', tips.res)
      + cell('rec', `${esc(rc.current || '—')}${rc.max ? `<small>/${esc(rc.max)}</small>` : ''}`, '<span class="l-wide">Recoveries</span><span class="l-short">Recov.</span>', '', tips.rec)
      + (state.combat.myTurn ? cell('turn on', '▶', 'My turn', '', tips.turn)
        : state.combat.active ? cell('turn fight', '⚔\uFE0F', `Round ${roundN}`, '', tips.turn)
        : cell('turn', '⋯', 'Controls', '', tips.turn));
    hud.classList.toggle('in-combat', state.combat.active);
    hud.setAttribute('aria-label', `Stamina ${s.current || 'not set'}${s.max ? ' of ' + s.max : ''}${ward ? ', Steel Ward on' : ''}. ${rn} ${rv || 'not set'}${strainedNow ? ', Strained' : ''}. Recoveries ${rc.current || 'not set'}. ${state.combat.active ? `In combat, round ${Math.max(1, num(state.combat.turns) ?? 0)}. ` : ''}${state.combat.myTurn ? 'Your turn. ' : ''}Tap for quick controls.`);
    // Quick controls sheet
    const set$ = (id, v) => { const el = $('#' + id); if (el) el.textContent = v; };
    set$('qs-stam', s.current === '' ? '—' : s.current); set$('qs-stam-max', s.max !== '' ? `/ ${s.max}${temp ? ` · +${temp} temp` : ''}` : '');
    const qb = $('#qs-stam-bar'); if (qb) { qb.style.width = pct + '%'; qb.parentElement.className = `bs-bar${below ? ' dying' : winded ? ' winded' : ''}`; }
    const qsb = $('#qs-stam-badge'); if (qsb) { qsb.hidden = !(winded || below); qsb.textContent = below ? 'Dying' : 'Winded'; qsb.classList.toggle('dying', below); }
    set$('qs-res-l', rn); set$('qs-res', rv === '' ? '—' : rv);
    const qrb = $('#qs-res-badge'); if (qrb) qrb.hidden = !strainedNow;
    const qr = $('#qs-res'); if (qr) qr.classList.toggle('strained', strainedNow);
    const qw = $('#qs-ward'); if (qw) { qw.hidden = !ward; qw.textContent = `🛡 Steel Ward: damage is reduced by ${R ?? '?'} until the end of your next turn.`; }
    // Conditions
    const active = state.conditions.filter(condOn);
    const chips = active.map(condChip).join('');
    $('#tb-conds').innerHTML = chips;
    const ac = $('#active-conds'); if (ac) ac.innerHTML = chips;
    for (const tr of $$('#cond-body tr')) {
      const c = state.conditions.find(x => x.id === tr.dataset.cid);
      tr.classList.toggle('on', !!c && condOn(c));
    }
    // Skills
    const sc = $('#skill-chips');
    const chipsHtml = SKILL_KEYS.filter(k => state.skills.includes(k)).map(k => { const [g, n] = k.split(':'); return `<span class="chip${edgeFrom(k).length ? ' has-edge' : ''}">${esc(n)}<small>${g}</small>${edgeMark(k)}</span>`; }).join('');
    if (sc) sc.innerHTML = chipsHtml;
    const sv = $('#skill-view'); if (sv) sv.innerHTML = chipsHtml || '<p class="note">No skills yet. Unlock editing to choose them.</p>';
    for (const m of $$('[data-edge-for]')) { const src = edgeFrom(m.dataset.edgeFor); m.hidden = !src.length; m.title = src.length ? 'Edge from ' + src.join(', ') : ''; }
    // Treasures
    const tc = $('#treasure-count');
    if (tc) { const n = state.treasures.length; tc.textContent = n > 3 ? `You have ${n} recorded.` : ''; }
    // Kit modifier hints
    for (const el of $$('[data-modhint]')) { const m = state.equipment[el.dataset.modhint]; el.textContent = m ? `Kit modifier: ${m} (not added)` : ''; }
    // Steel Ward and turn
    const wr = $('#ward-row');
    if (wr) {
      const has = hasSteelWard(), on = wardOn(), R = num(state.reason);
      wr.hidden = !has; wr.classList.toggle('on', on);
      $('#ward-line').textContent = on ? `🛡 Steel Ward is on: damage immunity ${R ?? '?'}. Damage is reduced by ${R ?? '?'} until the end of your next turn.`
        : `Steel Ward: turns on by itself when you take damage (immunity ${R ?? '?'}).`;
      $('#ward-off').hidden = !on;
    }
    const tbd = $('#turn-badge');
    if (tbd) {
      tbd.hidden = !state.combat.active && !state.combat.myTurn;
      tbd.textContent = state.combat.myTurn ? 'Your turn' : `In combat · Round ${Math.max(1, num(state.combat.turns) ?? 0)}`;
    }
    for (const b of $$('[data-action="start-combat"]')) b.hidden = state.combat.active;
    for (const b of $$('[data-action="end-combat"]')) b.hidden = !state.combat.active;
    const tp = $('#turn-pot');
    if (tp) {
      const pot = state.potency.filter(x => x.value.trim()).map(x => `${x.label.trim() || '?'} ${x.value.trim()}`);
      tp.hidden = !pot.length; tp.textContent = `Potency: ${pot.join(' · ')}`;
    }
    paintActSlots();
    // One button: it starts your turn, then becomes End my turn until you press it again.
    for (const tbtn of $$('.turn-toggle')) { tbtn.dataset.action = state.combat.myTurn ? 'end-turn' : 'start-turn'; tbtn.textContent = state.combat.myTurn ? 'End my turn' : 'Start my turn'; }
    const tn = $('#turn-note');
    if (tn) tn.textContent = isClarity()
      ? 'Start: roll 1d3 Clarity and end "until the start of your turn" effects. End: strain damage, Steel Ward countdown, end-of-turn conditions and saving throws.'
      : 'Start: end "until the start of your turn" effects. End: Steel Ward countdown, end-of-turn conditions and saving throws.';
    // Recovery button
    for (const rb of $$('[data-action="spend-recovery"]')) rb.textContent = num(state.recoveries.value) !== null ? `${rb.closest('#quick-dlg') ? 'Recovery' : 'Spend a Recovery'} (+${num(state.recoveries.value)})` : (rb.closest('#quick-dlg') ? 'Recovery' : 'Spend a Recovery');
    document.title = `${state.name || 'Hero'} — Sheet`;
    renderViews();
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
      // No uploaded picture: use portrait.png (or portrait.jpg) next to index.html, else the initial.
      const files = portrait ? [portrait] : ['portrait.png', 'portrait.jpg'];
      img.onerror = () => { files.shift(); if (files.length) img.src = files[0]; else el.innerHTML = `<span class="mono" aria-hidden="true">${esc(initial)}</span>`; };
      img.src = files[0];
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
  function toast(msg, ms = 2600) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms);
  }

  /* ---------- Play views: Combat · Out of combat · Downtime ---------- */
  // These only arrange existing data; nothing is stored twice.
  // Basic actions everyone has (Draw Steel Heroes, Combat: Move Actions, Maneuvers, Main Actions, Free Strikes), in your own words.
  const TURN = [
    ['move', 'Move actions', 'pick one', [
      ['Advance', st => `Move up to your speed (${st.speed || '?'} squares). You can split the movement around your maneuver and main action.`],
      ['Disengage', st => `Shift ${st.disengage || 1} square${String(st.disengage) === '1' ? '' : 's'}. Shifting doesn't give enemies an opportunity attack. You can split it around your maneuver and main action.`],
      ['Ride', () => 'Only while mounted. Your mount moves up to its speed and carries you along, or it uses Disengage as a free triggered action. Once per round, and a mount can only be ridden this way once per round. You can split it around your other actions.'],
    ]],
    ['maneuver', 'Maneuvers', 'pick one', [
      ['Aid Attack', () => 'Choose an enemy next to you. The next ability roll an ally makes against that enemy before the start of your next turn gets an edge.'],
      ['Catch Breath', () => 'Spend a Recovery and regain Stamina equal to your Recovery value. You can\'t do this while dying.'],
      ['Escape Grab', () => 'Power roll + Might or Agility.\n≤11: nothing happens.\n12–16: you can break free, but whoever grabbed you gets a melee free strike against you first.\n17+: you\'re free.\nYou take a bane if you\'re smaller than whatever is grabbing you.'],
      ['Grab', () => 'Melee 1, one creature. Power roll + Might.\n≤11: nothing happens.\n12–16: you can grab them, but they get a melee free strike against you first.\n17+: they\'re grabbed.\nUsually only creatures your size or smaller (with Might 2 or higher: any size up to your Might score). You can hold one creature at a time.'],
      ['Hide', () => 'Try to hide from creatures who aren\'t watching you, while you have cover or concealment.'],
      ['Knockback', () => 'Melee 1, one creature. Power roll + Might: push 1 / push 2 / push 3. Same size limit as Grab.'],
      ['Make or Assist a Test', () => 'Most quick tests in combat (searching a chest, picking a lock, lifting a gate) take a maneuver, and so does helping someone else with one. Long tests may need a main action or can\'t be done in combat; instant ones like recalling lore are usually free. The Director decides.'],
      ['Search for Hidden Creatures', () => 'Try to find creatures that are hidden from you.'],
      ['Stand Up', () => 'Stand up if you\'re prone, or help a willing prone creature next to you stand up.'],
      ['Use Consumable', () => 'Use a consumable such as a potion, on yourself or on a willing creature next to you.'],
    ]],
    ['main', 'Main actions', 'pick one', [
      ['Charge', () => 'Move up to your speed in a straight line, then make a melee free strike at the end of the move (or use an ability with the Charge keyword instead). No jumping, no difficult terrain and no shifting while charging.'],
      ['Defend', () => 'Until the start of your next turn, ability rolls against you have a double bane, and you have a double edge on tests to resist environmental effects or creatures\' traits and abilities. It does nothing while someone is taunted by you.'],
      ['Free Strike', st => {
        const m = num(st.might), ag = num(st.agility), best = m === null && ag === null ? null : Math.max(m ?? -99, ag ?? -99);
        const sign = n => (n < 0 ? '−' + -n : String(n));
        const mine = best === null ? '' : `\nWith your ${ag !== null && ag >= (m ?? -99) ? 'Agility' : 'Might'} ${sign(best)}: melee ${[2, 5, 7].map(x => x + best).join(' / ')}, ranged ${[2, 4, 6].map(x => x + best).join(' / ')} damage (before any kit bonus).`;
        return 'Melee 1, one creature or object. Power roll + Might or Agility: 2 / 5 / 7 + M or A damage.\nRanged 5, one creature or object. Power roll + Might or Agility: 2 / 4 / 6 + M or A damage.' + mine;
      }],
      ['Heal', () => 'Help a creature next to you. They can spend a Recovery to regain Stamina, or make a saving throw against one effect that a save ends.'],
      ['Trade for a maneuver or move', () => 'Give up your main action to take a second maneuver or a second move action instead.'],
    ]],
    ['other', 'Outside your turn', '', [
      ['Triggered action', () => 'Can be used on anyone\'s turn, but only when its trigger happens. You get one per round.'],
      ['Free triggered action', () => 'Like a triggered action, but there\'s no limit on how many you use.'],
      ['Free maneuver', () => 'Doesn\'t use up your maneuver, but only works on your own turn.'],
      ['Opportunity attack', () => 'When an enemy next to you willingly moves to a square that isn\'t next to you without shifting, you can make a melee free strike against them as a free triggered action. Not possible if you have a bane or double bane against them.'],
    ]],
  ];
  const ENTRY_KEYS = ['features', 'traits', 'titles'];
  const viewOpen = new Set(); // which rows are expanded, so repainting keeps them open
  let cbQuery = '';

  function combatTab() {
    return `
    <div class="cb-layout">
    <div class="cb-main">
    <div id="slot-turn" class="slot"></div>
    <nav class="jumpbar" id="cb-jump" aria-label="Jump to a section"></nav>
    <label class="sr-only" for="cb-search">Find an action</label>
    <input type="search" id="cb-search" placeholder="Find an action, keyword or effect…" autocomplete="off">
    <div id="cb-body" class="vbody"></div>
    <div id="cb-turn" class="vbody"></div>
    </div>
    <aside id="slot-combat" class="slot cb-side" aria-label="Trackers"></aside>
    </div>`;
  }

  function outsideTab() {
    return `
    <section class="card vstrip" aria-label="Characteristics">
      <div class="vstats five">${CHARS.map(([k, l]) => `<div class="vstat"><span class="v" data-show="${k}" data-empty="—"></span><span class="l">${l}</span></div>`).join('')}</div>
    </section>
    <nav class="jumpbar" id="oc-jump" aria-label="Jump to a section"></nav>
    <div id="oc-body" class="vbody"></div>`;
  }

  /* ---------- Negotiation (Heroes chapter 11, in my own words) ---------- */
  const NG_ATTITUDES = [['hostile', 'Hostile', 'Openly against you. Barely willing to listen.', 1, 2], ['suspicious', 'Suspicious', 'Doubts your motives but will listen.', 2, 2],
    ['neutral', 'Neutral', "Doesn't care either way; would rather be elsewhere.", 2, 3], ['open', 'Open', "Willing to help if you don't ask too much.", 3, 3],
    ['friendly', 'Friendly', 'Sees you as their kind of people.', 3, 4], ['trusting', 'Trusting', "Takes you at your word; helps unless you blow it.", 3, 5]];
  const NG_MOTIVES = [['Benevolence', 'Sharing with others; the people they care about would benefit.'], ['Discovery', 'Lore, exploration, experiments, lost things.'],
    ['Freedom', 'No authority over them, and none over others.'], ['Greed', 'Wealth and resources.'], ['Higher Authority', 'Loyal to someone or something above them.'],
    ['Justice', 'The righteous rewarded, the wicked punished.'], ['Legacy', 'Fame now and remembrance later.'], ['Peace', 'Calm; to be left alone.'],
    ['Power', 'More influence and control.'], ['Protection', 'Keeping their land, people or things safe.'], ['Revelry', 'Fun, parties, thrills.'], ['Vengeance', 'Hurting whoever hurt them.']];
  const NG_OFFER = ['No, and … They refuse, end the talks and turn against you.', 'No. They reject the idea without a counteroffer.',
    "No, but … They can't give what you want, but offer something smaller for what you promised.", 'Yes, but … They agree for what you offered, plus a little extra (a favour or payment).',
    'Yes. You get what you asked for, on the terms you offered.', 'Yes, and … Everything you asked for, and they sweeten the deal.'];
  function talkTab() {
    return `
    <section class="card ng-card" aria-labelledby="h-ng">
      <div class="card-h"><h2 id="h-ng">Negotiation</h2><button type="button" class="btn sm ghost" data-action="ng-clear">New negotiation</button></div>
      <div class="fields ng-fields">
        ${fld('Who', 'nego.npc', { ph: 'NPC name' })}
        <label class="fld"><span>Starting attitude</span><select data-bind="nego.attitude" aria-label="Starting attitude"><option value="">—</option>${NG_ATTITUDES.map(([v, l, , i, pa]) => `<option value="${v}">${l} (interest ${i}, patience ${pa})</option>`).join('')}</select></label>
      </div>
      <div id="ng-live"></div>
      ${fld('Notes', 'nego.notes', { area: true, rows: 3, ph: 'What you asked for, what you offered, what they said…' })}
    </section>
    <div id="ng-body" class="vbody"></div>`;
  }
  const ngNum = k => num(state.nego[k]);
  function renderTalk() {
    const live = $('#ng-live'), box = $('#ng-body'); if (!live || !box) return;
    const ng = state.nego, I = ngNum('interest'), P = ngNum('patience'), att = NG_ATTITUDES.find(a => a[0] === ng.attitude);
    const pips = (k, v, label) => `<div class="ng-stat"><span class="ng-l">${label}</span>
      <button type="button" class="step sm minus" data-action="ng-step" data-f="${k}" data-d="-1" aria-label="Lower ${label}">−</button>
      <span class="ng-pips" aria-label="${label} ${v ?? 'not set'} of 5">${[1, 2, 3, 4, 5].map(n => `<i class="${v !== null && n <= v ? 'on' : ''}"></i>`).join('')}<b>${v ?? '—'}</b></span>
      <button type="button" class="step sm" data-action="ng-step" data-f="${k}" data-d="1" aria-label="Raise ${label}">+</button></div>`;
    const started = I !== null && P !== null;
    const ended = started && (I === 0 || I === 5 || P === 0);
    const offer = I === null ? '' : `<p class="ng-offer${I >= 3 ? ' good' : I === 0 ? ' bad' : ''}"><b>Interest ${I}:</b> ${esc(NG_OFFER[I])}${ended && I !== 0 ? ' <b>This is their final offer.</b>' : ''}${I === 0 ? ' <b>The negotiation is over.</b>' : ''}</p>`;
    const mot = ng.motives;
    const chip = m => { const x = mot.find(y => y.name === m); const k = x ? x.kind : ''; return `<button type="button" class="ng-mot${k ? ' ' + k : ''}${x && x.used ? ' used' : ''}" data-action="ng-mot" data-m="${esc(m)}" title="${esc(NG_MOTIVES.find(y => y[0] === m)[1])}">${esc(m)}${k === 'm' ? ' ✓' : k === 'p' ? ' ✗' : ''}${x && x.used ? ' · used' : ''}</button>`; };
    const openM = mot.filter(x => x.kind === 'm' && !x.used);
    live.innerHTML = `
      ${started ? '' : `<p class="note">${att ? `Press Start to set interest ${att[3]} and patience ${att[4]}.` : 'Pick their starting attitude, then press Start.'}</p>`}
      <div class="ng-start"><button type="button" class="btn sm${started ? '' : ' primary'}" data-action="ng-start">${started ? 'Restart from attitude' : 'Start'}</button>
        <label class="raw-chk"><input type="checkbox" id="ng-lang"> Someone speaks their native language (not Caelian): +1 patience</label></div>
      <div class="ng-stats">${pips('interest', I, 'Interest')}${pips('patience', P, 'Patience')}</div>
      ${offer}
      <div class="ng-sub"><h3>Motivations and pitfalls</h3><small>tap: ✓ motivation → ✗ pitfall → unknown</small></div>
      <div class="ng-mots">${NG_MOTIVES.map(([m]) => chip(m)).join('')}</div>
      ${started && !ended ? `<div class="ng-sub"><h3>Argument result</h3><small>after the roll</small></div>
      <div class="ng-args">
        <div class="ng-arg"><span class="ng-al">Appeals to a motivation${openM.length ? ` <select id="ng-which" aria-label="Which motivation">${openM.map(x => `<option>${esc(x.name)}</option>`).join('')}</select>` : ''}</span>
          ${[1, 2, 3].map(t => `<button type="button" class="btn sm" data-action="ng-arg" data-type="m" data-tier="${t}">${['≤11', '12–16', '17+'][t - 1]}</button>`).join('')}</div>
        <div class="ng-arg"><span class="ng-al">No motivation or pitfall</span>
          ${[1, 2, 3].map(t => `<button type="button" class="btn sm" data-action="ng-arg" data-type="n" data-tier="${t}">${['≤11', '12–16', '17+'][t - 1]}</button>`).join('')}</div>
        <div class="ng-arg"><span class="ng-al">Other</span>
          <button type="button" class="btn sm" data-action="ng-arg" data-type="p">Hit a pitfall</button>
          <button type="button" class="btn sm" data-action="ng-arg" data-type="lie">Caught in a lie</button>
          <button type="button" class="btn sm" data-action="ng-arg" data-type="read">Read them: ≤11</button></div>
      </div>` : ''}`;
    const lc = $('#ng-lang'); if (lc) lc.checked = !!ui.ngLang;

    // What on your sheet helps
    const sections = [], jumps = [];
    const R = num(state.reason), In = num(state.intuition), Pr = num(state.presence), sg = n => (n === null ? '—' : n < 0 ? '−' + -n : '+' + n);
    const help = [];
    help.push(`<div class="vrow flat"><span class="vr-main"><span class="vr-name">Your roll</span><span class="vr-sub wrap">Arguments and reading them use Reason ${sg(R)}, Intuition ${sg(In)} or Presence ${sg(Pr)}, with a fitting skill (usually Interpersonal).</span></span></div>`);
    const inter = SKILL_KEYS.filter(k => k.startsWith('Interpersonal:') && state.skills.includes(k));
    if (inter.length) help.push(`<div class="vrow flat"><span class="vr-main"><span class="vr-name">Your Interpersonal skills</span><span class="ng-skills">${inter.map(k => `<span class="chip${edgeFrom(k).length ? ' has-edge' : ''}">${esc(k.split(':')[1])}${edgeMark(k)}</span>`).join('')}</span></span></div>`);
    const relevant = LABELLED_LISTS.concat(['trinkets', 'treasures']).flatMap(l => state[l].filter(e => /negotiat|influenc|persuad|flirt|presence test|interpersonal/i.test(e.text)));
    relevant.forEach(e => { const { name, rest } = entryParts(e.text); help.push(`<div class="vrow flat"><span class="vr-main"><span class="vr-name">${esc(name)}</span><span class="vr-sub wrap">${esc(rest.split('\n')[0])}</span></span></div>`); });
    const ren = num(state.renown);
    if (ren !== null) help.push(`<div class="vrow flat"><span class="vr-main"><span class="vr-name">Renown ${ren}</span><span class="vr-sub wrap">If the NPC knows of you and their Impression is ${ren} or lower, your fame counts: famous to them gives an edge on Flirt, Lead or Persuade arguments; infamous gives an edge on Brag, Interrogate or Intimidate arguments (even without the skill). Impression is about 1 for a shop owner, 3 for a noble lord, 5 for a high priest.</span></span></div>`);
    const langs = String(state.culture.languages || '').trim();
    if (langs) help.push(`<div class="vrow flat"><span class="vr-main"><span class="vr-name">Languages</span><span class="vr-sub wrap">${esc(langs)}. If someone in the party speaks the NPC's native language (Caelian doesn't count), their patience starts 1 higher (2 if three of you do), up to 5.</span></span></div>`);
    if (/talent/i.test(state.cls)) help.push(`<div class="vrow flat"><span class="vr-main"><span class="vr-name">Telepathic Speech</span><span class="vr-sub wrap">You can speak mind to mind with creatures within your Mind Spike distance if you share a language and know of each other; they can answer the same way.</span></span></div>`);
    sections.push(group(jumps, 'ng-help', 'What helps you', 'from your sheet', vlist(help)));

    const rule = (key, title, body) => `<details class="vrow" data-open-key="${key}"${openAttr(key)}><summary><span class="vr-main"><span class="vr-name">${title}</span></span>${chev}</summary><div class="vr-body ng-rule">${body}</div></details>`;
    sections.push(group(jumps, 'ng-rules', 'How negotiation works', 'Heroes chapter 11', vlist([
      rule('ng-r-when', 'When it happens', `<p>For big requests from an important NPC who is torn: they want something from the deal but also have reasons to say no. A quick favour is just one test, not a negotiation. Threats end the negotiation; that's a fight.</p><p>To stop a fight and start talking: a maneuver and a hard Presence test, and only if the other side is willing.</p>`),
      rule('ng-r-stats', 'Interest and patience', `<p><b>Interest</b> (0–5) is how keen they are on a deal. At 5 they make a final offer; at 0 they walk away.</p><p><b>Patience</b> (0–5) is how much longer they'll listen. Most arguments cost 1. At 0 they make a final offer.</p><table class="ng-table"><tr><th>Attitude</th><th>Interest</th><th>Patience</th></tr>${NG_ATTITUDES.map(([, l, d, i, pa]) => `<tr><td><b>${l}</b><br><small>${esc(d)}</small></td><td>${i}</td><td>${pa}</td></tr>`).join('')}</table>`),
      rule('ng-r-read', 'Finding their motivations', `<p>Ask what they want; they may hint at a motivation. Or make a Reason, Intuition or Presence test:</p><ul><li><b>≤11:</b> nothing, and they notice you prying: patience −1.</li><li><b>12–16:</b> nothing learned.</li><li><b>17+:</b> learn one motivation or pitfall (your choice).</li></ul><p>You can't test again until someone makes an argument. Research beforehand works too.</p>`),
      rule('ng-r-arg', 'Making an argument', `<p>Say what you want and why it's good for them, with a reason. You can offer something in return.</p><p><b>Appeals to a motivation</b> (each works once; a medium test):</p><ul><li><b>≤11:</b> patience −1.</li><li><b>12–16:</b> interest +1, patience −1.</li><li><b>17+:</b> interest +1.</li></ul><p>A motivation already used: patience −1, nothing else. A great, well-played argument can count as 17+ without a roll.</p><p><b>No motivation or pitfall</b> (a harder test):</p><ul><li><b>≤11:</b> interest −1, patience −1.</li><li><b>12–16:</b> patience −1.</li><li><b>17+:</b> interest +1, patience −1. A natural 19–20 costs no patience.</li></ul><p>The same argument twice counts as ≤11.</p><p><b>Hits a pitfall:</b> fails; interest −1 and patience −1.</p><p><b>Caught in a lie</b> (when the argument didn't raise interest): interest −1 more.</p><p>Anyone can argue; Reason and Intuition work with a fitting skill.</p>`),
      rule('ng-r-offer', 'Their offer', `<ul>${NG_OFFER.map((o, i) => `<li><b>Interest ${i}:</b> ${esc(o)}</li>`).reverse().join('')}</ul><p>With interest 1–4 and patience left, you can argue again for a better deal, or accept. At patience 0 or interest 5 it's their final offer. You can always walk away.</p>`),
      rule('ng-r-mot', 'The twelve motivations', `<ul>${NG_MOTIVES.map(([m, d]) => `<li><b>${m}:</b> ${esc(d)}</li>`).join('')}</ul><p>Any of them can be a pitfall for someone else: the same thing that drives one NPC offends another.</p>`),
    ])));
    box.innerHTML = sections.join('');
  }

  function downtimeTab() {
    return `
    <section class="card vstrip" aria-label="Progression">
      <div class="vstats">${[['wealth', 'Wealth'], ['renown', 'Renown'], ['xp', 'XP'], ['victories', 'Victories']].map(([k, l]) => `<div class="vstat"><span class="v" data-show="${k}" data-empty="—"></span><span class="l">${l}</span></div>`).join('')}</div>
    </section>
    <nav class="jumpbar" id="dt-jump" aria-label="Jump to a section"></nav>
    <div id="dt-body" class="vbody"></div>`;
  }

  const vlist = rows => `<div class="vlist">${rows.join('')}</div>`;
  const openAttr = key => (viewOpen.has(key) ? ' open' : '');
  const chev = '<svg class="vchev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const isFolded = key => !!(ui.folded && ui.folded[key]);
  const foldBtn = (key, label) => `<button type="button" class="fold-btn" data-action="fold" data-fold="${key}" aria-expanded="${!isFolded(key)}" aria-label="${isFolded(key) ? 'Show' : 'Hide'} ${esc(label)}">${chev}</button>`;

  // A foldable section of a play view; also records a jump-bar entry.
  function group(jumps, id, title, hint, body, jumpLabel = title) {
    const key = 'sec-' + id;
    jumps.push([key, jumpLabel]);
    return `<section class="vgroup${isFolded(key) ? ' folded' : ''}" id="${key}" data-foldbox="${key}">
      <div class="vsec"><h3>${title}</h3>${hint ? `<small>${hint}</small>` : ''}${foldBtn(key, title)}</div>
      <div class="vgroup-body">${body}</div></section>`;
  }
  function paintJump(id, items) {
    const el = $('#' + id); if (!el) return;
    el.innerHTML = items.map(([target, label]) => `<button type="button" data-action="jump" data-target="${target}">${esc(label)}</button>`).join('');
    el.hidden = !items.length;
  }

  // "Name: rest of text" -> name + rest (first line, or before the first colon).
  function entryParts(text) {
    const t = String(text || '').trim(), nl = t.indexOf('\n'), first = nl >= 0 ? t.slice(0, nl) : t, ci = first.indexOf(':');
    if (ci > 0 && ci <= 60) return { name: first.slice(0, ci).trim(), rest: (first.slice(ci + 1) + (nl >= 0 ? t.slice(nl) : '')).trim() };
    if (nl >= 0) return { name: first.trim(), rest: t.slice(nl + 1).trim() };
    return t.length > 60 ? { name: t.slice(0, 57).trim() + '…', rest: t } : { name: t, rest: '' };
  }
  const SHORT_TEXT = 130; // about three lines on an iPhone
  const allEntries = () => ENTRY_KEYS.flatMap(k => state[k].map(e => ({ e, k })));
  const entriesFor = when => allEntries().filter(x => x.e.when === when && x.e.text.trim());

  const isShort = t => !t.includes('\n') && t.length <= SHORT_TEXT;
  const flatRow = (name, text) => `<div class="vrow flat"><span class="vr-main"><span class="vr-name">${esc(name)}</span>${text ? `<span class="vr-sub wrap">${esc(text)}</span>` : ''}</span></div>`;

  function entryRow({ e, k }) {
    const { name, rest } = entryParts(e.text), key = 'en-' + e.id;
    if (!rest || isShort(rest)) return flatRow(name, rest);
    return `<details class="vrow" data-open-key="${key}"${openAttr(key)}><summary><span class="vr-main"><span class="vr-name">${esc(name)}</span><span class="vr-sub">${esc(rest.split('\n')[0])}</span></span>${chev}</summary>
      <div class="vr-body"><p class="ab-text">${esc(rest)}</p><p class="note">From ${esc(ENTRY_TITLES[k])}</p></div></details>`;
  }

  function actionKind(a) {
    const t = (a.action || '').toLowerCase();
    if (/trigger/.test(t)) return 'trigger';
    if (/maneuver|manoeuvre/.test(t)) return 'maneuver';
    if (/main/.test(t)) return 'main';
    if (/move/.test(t)) return 'move';
    return 'other';
  }

  /* ---------- Combat automation: Steel Ward, turns, strain (Draw Steel Heroes, Talent) ---------- */
  const condOn = c => c.eot || c.save || c.sot;
  const condChip = c => `<span class="chip cond"${COND_ABOUT[c.name] ? ` data-tip="${esc(COND_ABOUT[c.name](state))}"` : ''}>${esc(c.name || 'Custom')}<small>${[c.eot && 'EoT', c.save && 'Save', c.sot && 'till your turn'].filter(Boolean).join(' · ')}</small></span>`;
  const hasSteelWard = () => state.features.some(e => /steel ward/i.test(e.text));
  const wardOn = () => hasSteelWard() && (num(state.combat.ward) ?? 0) > 0;
  const isClarity = () => /clarity/i.test(state.resource.name);
  // Potency in plain words, with your numbers: "I < WEAK, frightened" becomes
  // "if the target's Intuition is lower than 0, they are frightened" (Weak = Reason − 2 = 0 with Reason 2).
  // Uses the Potency boxes on your sheet, so it follows your characteristics as they go up.
  const CHAR_NAME = { M: 'Might', A: 'Agility', R: 'Reason', I: 'Intuition', P: 'Presence' };
  const CHAR_KEY = { M: 'might', A: 'agility', R: 'reason', I: 'intuition', P: 'presence' };
  function potencyValue(tier) {
    const i = { weak: 0, average: 1, strong: 2 }[tier];
    const box = state.potency.find(x => x.label.trim().toLowerCase() === tier) || state.potency[i];
    const v = String((box && box.value) || '').trim();
    const m = v.match(/^([MARIP])\s*(?:([+\-−])\s*(\d+))?$/i);
    if (!m) return { n: num(v), how: '' };
    const L = m[1].toUpperCase(), c = num(state[CHAR_KEY[L]]), off = m[2] ? (m[2] === '+' ? 1 : -1) * Number(m[3]) : 0;
    return { n: c === null ? null : c + off, how: `${CHAR_NAME[L]}${m[2] ? ` ${m[2] === '+' ? '+' : '−'} ${m[3]}` : ''}` };
  }
  // Returns safe HTML: the number is a small button; hover (Mac) or tap (phone) shows where it comes from.
  function plainPotency(text) {
    const re = /\b([MARIP])\s*<\s*(WEAK|AVERAGE|STRONG)\s*,\s*([^;\n]+)/g, src = String(text || '');
    let out = '', last = 0, m;
    while ((m = re.exec(src))) {
      const [all, ch, tier, effect] = m, t = tier.toLowerCase(), p = potencyValue(t), T = t[0].toUpperCase() + t.slice(1);
      const tip = `${ch} < ${tier}: the target's ${CHAR_NAME[ch]} against your ${T} potency${p.how ? ` (${p.how}${p.n !== null ? ' = ' + p.n : ''})` : ''}`;
      const n = p.n === null ? '?' : (p.n < 0 ? '−' + -p.n : String(p.n));
      out += esc(src.slice(last, m.index))
        + `if the target's ${CHAR_NAME[ch]} is lower than <button type="button" class="pot-n" data-action="pot-tip" data-tip="${esc(tip)}" aria-label="${esc(n + '. ' + tip)}">${n}</button>, they are ${esc(effect.trim())}`;
      last = m.index + all.length;
    }
    return out + esc(src.slice(last));
  }
  const strainText = a => { const m = String(a.details || '').match(/Strained:\s*([\s\S]*?)(?:\n\s*\n|$)/i); return m ? m[1].trim() : ''; };
  const CONDS_RE = CONDITIONS.map(c => c.toLowerCase()).join('|');
  // Ask for a die roll. The box starts with a random roll, so OK just uses it; type your own if you rolled real dice.
  function askRoll(q, sides) {
    const v = prompt(`${q}\nOK uses this roll, or type your own:`, String(1 + Math.floor(Math.random() * sides)));
    if (v === null) return null;
    const n = num(v); return n === null || n < 0 ? null : n;
  }
  // Damage is worked out on a copy so several hits (strain + ward) become one undo step.
  const work = (mine = state.combat.myTurn) => ({ cur: num(state.stamina.current) ?? 0, temp: num(state.stamina.temp) ?? 0, ward: state.combat.ward, mine, log: [] });
  function hurt(w, n, raw, why = '') {
    // Steel Ward: damage immunity equal to Reason (applied last), then after the damage resolves it (re)starts.
    const imm = !raw && hasSteelWard() && (num(w.ward) ?? 0) > 0 ? Math.max(0, num(state.reason) ?? 0) : 0;
    const taken = Math.max(0, n - imm), fromTemp = Math.min(w.temp, taken);
    w.temp -= fromTemp; w.cur -= taken - fromTemp;
    if (taken > 0 && hasSteelWard()) w.ward = String(Math.max(num(w.ward) ?? 0, w.mine ? 2 : 1));
    w.log.push(`${why}${imm && n ? `${n} − ${Math.min(imm, n)} Steel Ward = ${taken} damage` : `${taken} damage${raw ? " (can't be reduced)" : ''}`}`);
    return taken;
  }
  function workMuts(w) {
    const m = [['stamina.current', String(w.cur)], ['combat.ward', w.ward]];
    if (w.temp !== (num(state.stamina.temp) ?? 0)) m.push(['stamina.temp', String(w.temp)]);
    return m;
  }
  const condMut = (name, kind) => { const c = state.conditions.find(x => !x.custom && x.name.toLowerCase() === name); return c ? [`conditions.#${c.id}.${kind}`, true] : null; };
  // Applies the parts of a Strained effect that happen to you; returns the sentences left for you to handle.
  function strainSelf(text, w, muts, done) {
    const left = [];
    for (const sen of text.split(/(?<=\.)\s+/)) {
      const t = sen.toLowerCase(); let hit = false, m;
      if (/you take 1d6 damage/.test(t)) {
        hit = true;
        const r = askRoll('Strained: you take 1d6 damage.', 6);
        if (r === null) left.push('Take 1d6 damage.'); else hurt(w, r, false, '1d6: ');
      }
      if ((m = t.match(/you (?:also )?take (\d+) (?:\w+ )?damage that can.t be reduced/))) { hit = true; hurt(w, Number(m[1]), true); }
      for (const c of t.matchAll(new RegExp(`(?:you are|you're|and are|you become)\\s+(${CONDS_RE})(?:\\s*\\((save ends)\\)|\\s+until the (start|end) of your (?:next )?turn)?`, 'g'))) {
        const kind = c[2] ? 'save' : c[3] === 'start' ? 'sot' : 'eot', cm = condMut(c[1], kind);
        if (cm) { hit = true; muts.push(cm); done.push(`${c[1][0].toUpperCase() + c[1].slice(1)} (${kind === 'save' ? 'save ends' : kind === 'sot' ? 'until the start of your turn' : 'end of turn'})`); }
      }
      if (!hit) left.push(sen.trim());
    }
    return left;
  }
  // Actions on your turn (Draw Steel Heroes, Combat: Taking a Turn). One main action, one maneuver and one move action;
  // the main action can be turned into a second maneuver or move action. One triggered action per round. Dazed: only one of them, no triggered actions.
  const KIND_LABEL = { main: 'main action', maneuver: 'maneuver', move: 'move action', trigger: 'triggered action' };
  const isDazed = () => state.conditions.some(c => !c.custom && c.name === 'Dazed' && condOn(c));
  const cbn = k => num(state.combat[k]) ?? 0;
  const ACT_RESET = [['combat.main', ''], ['combat.man', ''], ['combat.moves', ''], ['combat.extraMan', ''], ['combat.trig', false], ['combat.done', []]];
  // Why you can't take this kind of action now ('' = you can). Main, maneuver and move are only tracked on your turn.
  function actionBlock(kind) {
    const cb = state.combat;
    if (kind === 'trigger') return isDazed() ? "You're dazed: no triggered actions." : cb.trig ? 'Triggered action already used this round.' : '';
    if (!KIND_LABEL[kind] || !cb.myTurn) return '';
    if (isDazed() && (cb.main || cbn('man') || cbn('moves'))) return "You're dazed: only one action this turn.";
    if (kind === 'main') return cb.main ? (cb.main === 'main' ? 'Main action already used.' : `Main action already used (as a ${KIND_LABEL[cb.main]}).`) : '';
    if (kind === 'maneuver') return cbn('man') < 1 + cbn('extraMan') || !cb.main ? '' : 'No maneuvers left this turn.';
    if (kind === 'move') return cbn('moves') < 1 || !cb.main ? '' : 'No move actions left this turn.';
    return '';
  }
  function actionMuts(kind, notes) {
    const cb = state.combat;
    if (kind === 'trigger') return [['combat.trig', true]];
    if (!cb.myTurn || !KIND_LABEL[kind]) return [];
    if (kind === 'main') return [['combat.main', 'main']];
    if (kind === 'maneuver') {
      if (cbn('man') < 1 + cbn('extraMan')) return [['combat.man', String(cbn('man') + 1)]];
      notes.push('your main action became a maneuver'); return [['combat.main', 'maneuver']];
    }
    if (cbn('moves') < 1) return [['combat.moves', '1']];
    notes.push('your main action became a move action'); return [['combat.main', 'move']];
  }
  function paintActSlots() {
    const box = $('#act-slots'); if (!box) return;
    const cb = state.combat, dz = isDazed();
    const pill = (label, state_, used) => `<span class="act-pill${used ? ' used' : ''}"><b>${label}</b><small>${state_}</small></span>`;
    const manLeft = Math.max(0, 1 + cbn('extraMan') - cbn('man'));
    const dzDone = dz && (cb.main || cbn('man') || cbn('moves'));
    const pills = !cb.myTurn ? [] : dzDone ? ['Main', 'Maneuver', 'Move'].map(n => pill(n, 'dazed', true)) : [
      pill('Main', cb.main ? (cb.main === 'main' ? 'used' : `→ ${cb.main}`) : 'ready', !!cb.main),
      pill('Maneuver', manLeft ? `${manLeft} left` : 'used', !manLeft),
      pill('Move', cbn('moves') ? 'used' : 'ready', !!cbn('moves')),
    ];
    pills.push(pill('Triggered', dz ? 'dazed' : cb.trig ? 'used' : 'ready', cb.trig || dz));
    box.innerHTML = pills.join('') + `<p class="note act-note">${cb.myTurn
      ? (dz ? "Dazed: you get only one of main, maneuver or move this turn, and no triggered actions." : 'Tap Use on an ability or a basic action. When maneuvers or moves run out, your main action is used for it instead.')
      : 'Press Start my turn and the sheet keeps track of your main action, maneuver and move.'}</p>`;
  }
  // A Use button for an action, disabled with the reason when it's already spent.
  function actBtn(kind, attrs, label, short) {
    const why = actionBlock(kind);
    return why ? `<button type="button" class="btn sm act-used" disabled title="${esc(why)}" aria-label="${esc(why)}">${esc(short ? (/dazed/i.test(why) ? 'Dazed' : 'Used') : why.replace(/\.$/, ''))}</button>`
      : `<button type="button" class="btn sm primary" ${attrs}>${esc(label)}</button>`;
  }

  // Other features that react to you taking damage (e.g. Glamour of Terror), as a reminder.
  const onDamageReminders = () => entriesFor('combat-trigger').filter(x => /whenever you take damage/i.test(x.e.text) && !/steel ward/i.test(x.e.text)).map(x => entryParts(x.e.text).name);

  // Entropic Bolt and the like: "1 extra damage for each additional time they are targeted by this ability during the encounter".
  const growsPerHit = a => /each additional time (?:they are|it is|the target is) targeted by this ability/i.test(a.details || '');
  function tallyBox(a) {
    if (!growsPerHit(a)) return '';
    const rows = state.combat.tally.filter(x => x.ab === a.id);
    const m = (a.details.match(/takes? (\d+) extra\s*(\w+)? damage/i) || []), per = Number(m[1] || 1), type = m[2] && !/^for$/i.test(m[2]) ? m[2] + ' ' : '';
    return `<div class="tally" aria-label="${esc(a.name)}: hits per enemy">
      <div class="tally-h"><b>Hits this encounter</b><small>the next hit deals the extra shown</small></div>
      ${rows.map(x => `<div class="tally-row"><span class="tally-name">${esc(x.name)}</span>
        <span class="tally-n">hit ${x.n}×</span><span class="tally-x">${x.n ? `next: +${x.n * per} ${type}damage` : 'first hit: no extra'}</span>
        <button type="button" class="step sm minus" data-action="tally" data-id="${x.id}" data-d="-1" aria-label="${esc(x.name)}: one hit fewer">−</button>
        <button type="button" class="step sm" data-action="tally" data-id="${x.id}" data-d="1" aria-label="${esc(x.name)}: hit again">+</button>
        <button type="button" class="del" data-action="tally-del" data-id="${x.id}" aria-label="Remove ${esc(x.name)}">✕</button></div>`).join('')}
      <div class="tally-add"><input type="text" id="tally-in-${a.id}" placeholder="Enemy name" aria-label="Enemy name" autocomplete="off" enterkeyhint="done">
        <button type="button" class="btn sm" data-action="tally-add" data-ab="${a.id}">Add enemy</button></div>
    </div>`;
  }
  function abilityRow(a) {
    const c = a.cost.trim(), cn = num(c), have = num(state.resource.current), key = 'ab-' + a.id;
    const st = strainText(a), already = isClarity() && have !== null && have < 0;
    const strained = (have !== null && cn !== null && cn > have) || (already && !!st);
    const sub = a.summary.trim() || [a.category, a.distance].filter(Boolean).join(' · ');
    const res = state.resource.name || 'your resource';
    return `<details class="vrow" data-open-key="${key}"${openAttr(key)}><summary>
      <span class="vr-main"><span class="vr-name">${esc(a.name.trim() || 'Unnamed ability')}</span>${sub ? `<span class="vr-sub">${esc(sub)}</span>` : ''}</span>
      ${strained ? `<span class="tag-strained" title="Costs more than your current ${esc(res)}">Strained</span>` : ''}
      <span class="cost${c ? '' : ' none'}" aria-label="${c ? 'Cost ' + esc(c) : 'No cost'}">${c ? esc(c) : '—'}</span>${chev}</summary>
      <div class="vr-body">
        ${strained ? `<p class="strained-note">${st
          ? `${already ? `You're Strained, so using this` : `Using this takes ${esc(res)} below zero: you'll be Strained, and it`} triggers its Strained effect. The Use button applies the parts that happen to you.`
          : already ? `You're already Strained. This ability has no extra Strained effect.` : `Using this takes ${esc(res)} below zero: you'll be Strained.`}</p>` : ''}
        <dl class="vr-dl"><dt>Action</dt><dd>${esc(a.action || '—')}</dd><dt>Target</dt><dd>${esc(a.target || '—')}</dd><dt>Distance</dt><dd>${esc(a.distance || '—')}</dd><dt>Keywords</dt><dd>${esc(a.keywords || '—')}</dd></dl>
        <p class="ab-text${a.details ? '' : ' empty'}">${a.details ? plainPotency(a.details) : 'No details yet.'}</p>
        ${tallyBox(a)}
        <div class="btn-row">${(() => {
          const kind = actionKind(a), tracked = !!KIND_LABEL[kind], spend = cn !== null && cn > 0;
          if (!tracked && !spend && !(already && st)) return '';
          const label = ['Use', tracked ? KIND_LABEL[kind] : '', spend ? `${cn} ${state.resource.name || 'resource'}` : '', already && st ? 'Strained' : ''].filter(Boolean).join(' · ');
          return actBtn(tracked ? kind : '', `data-action="use-ability" data-id="${a.id}"`, label);
        })()}<button type="button" class="btn sm" data-action="goto-ability" data-id="${a.id}">Edit card</button></div>
      </div></details>`;
  }


  function renderCombat() {
    const box = $('#cb-body'); if (!box) return;
    const q = cbQuery, jumps = [];
    const match = s => !q || s.toLowerCase().includes(q);
    const abil = state.abilities.filter(a => match([a.name, a.summary, a.action, a.keywords, a.details, a.target, a.distance].join(' ')));
    const ents = when => entriesFor(when).filter(x => match(x.e.text));
    const byKind = k => abil.filter(a => actionKind(a) === k).map(abilityRow);
    const sections = [];
    const add = (id, title, hint, rows, extra = '', jl) => {
      if (!rows.length && (q || !extra)) return;
      jumps.push(['sub-cb-' + id, jl]);
      sections.push(`<div class="vsub" id="sub-cb-${id}"><h4>${title}</h4>${hint ? `<small>${hint}</small>` : ''}</div>${vlist([...rows, ...(q ? [] : [extra])].filter(Boolean))}`);
    };
    add('main', 'Main action', 'pick one', byKind('main'), '', 'Main');
    add('maneuver', 'Maneuver', 'pick one', byKind('maneuver'), '', 'Maneuver');
    add('move', 'Move', 'pick one', byKind('move'), '', 'Move');
    add('trigger', 'When something happens', 'triggered', [...byKind('trigger'), ...ents('combat-trigger').map(entryRow)], '', 'Reactions');
    add('other', 'Other abilities', 'action not set', byKind('other'), '', 'Other');
    add('passive', 'Always on', 'passive', ents('combat-passive').map(entryRow), '', 'Always on');
    const turn = TURN.map(([kind, title, hint, items]) => {
      const rows = items.map(([name, fn]) => [name, fn(state)]).filter(([name, text]) => match(name + ' ' + text)).map(([name, text]) => {
        const key = 'turn-' + name.toLowerCase().replace(/\W+/g, '-');
        if (!KIND_LABEL[kind] || /^Trade /.test(name)) {
          if (isShort(text)) return flatRow(name, text);
          return `<details class="vrow turn" data-open-key="${key}"${openAttr(key)}><summary><span class="vr-main"><span class="vr-name">${esc(name)}</span><span class="vr-sub">${esc(text.split('\n')[0])}</span></span>${chev}</summary><div class="vr-body"><p class="ab-text">${esc(text)}</p></div></details>`;
        }
        // Tick: tap to use it, tap again to take it back. Greyed out when that kind of action is spent.
        const done = state.combat.done.some(d => d.name === name), why = done ? '' : actionBlock(kind);
        const act = `data-action="use-act" data-kind="${kind}" data-name="${esc(name)}" aria-pressed="${done}"${why ? ` disabled title="${esc(why)}"` : ''}`;
        const cls = `${done ? ' done' : ''}${why ? ' blocked' : ''}`, tick = `<span class="tick" aria-hidden="true"></span>`;
        if (isShort(text)) return `<button type="button" class="vrow flat act-row${cls}" ${act}>${tick}<span class="vr-main"><span class="vr-name">${esc(name)}</span><span class="vr-sub wrap">${esc(text)}</span></span></button>`;
        return `<details class="vrow turn act-det${cls}" data-open-key="${key}"${openAttr(key)}><summary><button type="button" class="tick-btn" ${act} aria-label="${esc(done ? 'Take back ' + name : 'Use ' + name)}">${tick}</button><span class="vr-main"><span class="vr-name">${esc(name)}</span><span class="vr-sub">${esc(text.split('\n')[0])}</span></span>${chev}</summary><div class="vr-body"><p class="ab-text">${esc(text)}</p></div></details>`;
      });
      return rows.length ? `<div class="vsub"><h4>${title}</h4>${hint ? `<small>${hint}</small>` : ''}</div>${vlist(rows)}` : '';
    }).join('');
    const turnJump = [];
    const turnBox = turn ? group(turnJump, 'cb-turn', 'Basic actions', 'anyone can take these', (q ? '' : '<p class="note">Each turn: one move action, one maneuver and one main action, in any order.</p>') + turn, 'Basic') : '';
    box.innerHTML = sections.length ? group([], 'cb-actions', 'Actions', 'what you can do', sections.join(''))
      : `<p class="empty-state card">${q ? (turnBox ? 'None of your abilities match. Basic actions that match are below.' : 'Nothing matches your search.') : 'No abilities yet. Add them on the Sheet.'}</p>`;
    const tb = $('#cb-turn'); if (tb) tb.innerHTML = turnBox;
    // Then the trackers (their own cards, below the basic actions)
    jumps.push(...turnJump, ['card-h-stam', 'Stamina'], ['card-h-res', state.resource.name || 'Resource'], ['card-h-cond', 'Conditions']);
    paintJump('cb-jump', jumps.filter(j => j[0] !== 'sub-cb-move' && j[0] !== 'sub-cb-other'));
  }

  function renderOutside() {
    const box = $('#oc-body'); if (!box) return;
    const sections = [], jumps = [];
    const mine = SKILL_KEYS.filter(k => state.skills.includes(k));
    const edgesOf = k => allEntries().filter(x => x.e.skills.includes(k));
    const withEdge = mine.filter(k => edgesOf(k).length), plain = mine.filter(k => !edgesOf(k).length);
    const skillRows = withEdge.map(k => { const [g, n] = k.split(':'); return `<div class="vrow flat"><span class="vr-main"><span class="vr-name">${esc(n)} <small>${esc(g.toLowerCase())}</small></span></span>${edgesOf(k).map(x => `<span class="tag-edge">edge: ${esc(entryParts(x.e.text).name)}</span>`).join('')}</div>`; });
    if (plain.length) skillRows.push(`<div class="vrow flat"><span class="vr-main"><span class="vr-sub wrap">${plain.map(k => esc(k.split(':')[1])).join(' · ')}</span></span></div>`);
    sections.push(group(jumps, 'oc-skills', 'Your skills', withEdge.length ? 'edges shown inline' : '', skillRows.length ? vlist(skillRows) : '<p class="note">No skills selected yet. Choose them on the Sheet (Hero).</p>', 'Skills'));
    // Titles get their own boxes, so they aren't repeated in the sections below.
    const titles = state.titles.filter(e => e.text.trim());
    if (titles.length) sections.push(group(jumps, 'oc-titles', 'Titles', '', `<div class="title-boxes">${titles.map(e => { const { name, rest } = entryParts(e.text); return `<div class="title-box"><div class="title-name">${esc(name)}</div>${rest ? `<p class="ab-text">${esc(rest)}</p>` : '<p class="note">No explanation yet. Add one on the Sheet (Gear → Titles), after a colon.</p>'}</div>`; }).join('')}</div>`));
    const part = (id, title, when, jl) => { const r = entriesFor(when).filter(x => x.k !== 'titles').map(entryRow); if (r.length) sections.push(group(jumps, 'oc-' + id, title, '', vlist(r), jl)); };
    part('edges', 'Edges by situation', 'tests', 'Edges');
    part('arrival', 'Arriving somewhere', 'arrival', 'Arriving');
    part('montage', 'Montages', 'montage', 'Montage');
    const c = state.complication;
    if (c.name || c.details) {
      const key = 'complication';
      sections.push(group(jumps, 'oc-stuck', 'When you\'re stuck', 'complication', vlist([`<details class="vrow" data-open-key="${key}"${openAttr(key)}><summary><span class="vr-main"><span class="vr-name">${esc(c.name || 'Complication')}</span><span class="vr-sub">${esc((c.details || '').split('\n')[0])}</span></span>${chev}</summary><div class="vr-body"><p class="ab-text">${esc(c.details)}</p></div></details>`]), 'Stuck'));
    }
    if (state.culture.languages.trim()) sections.push(group(jumps, 'oc-lang', 'Languages', '', vlist([`<div class="vrow flat"><span class="vr-main"><span class="vr-sub wrap">${esc(state.culture.languages)}</span></span></div>`])));
    box.innerHTML = sections.join('');
    paintJump('oc-jump', jumps);
  }

  // Heroic Advancement table (Heroes p.18): a new level every 16 XP, up to 10th at 144+.
  const levelForXp = xp => Math.min(10, Math.floor(xp / 16) + 1);
  const xpForLevel = lv => (lv - 1) * 16;
  function levelLine() {
    const xp = num(state.xp), lv = num(state.level);
    if (xp === null) return 'Enter your XP on the Sheet to see when you level up.';
    const by = levelForXp(xp);
    if (by >= 10) return `${xp} XP · that's 10th level, the highest.`;
    const next = (lv !== null && lv > by ? lv : by) + 1;
    const toGo = xpForLevel(next) - xp;
    const lvTxt = lv === null ? `Level not entered (XP says ${by})` : `Level ${lv}`;
    const v = num(state.victories);
    return `${lvTxt} · ${xp} XP · ${toGo} XP to level ${next}${v ? ` · ${v} Victor${v === 1 ? 'y' : 'ies'} waiting to turn into XP` : ''}`;
  }
  // Things on your sheet that mention respites (bonds, crafting, abilities that come back...).
  function respiteNotes() {
    const out = [], hit = t => /respite/i.test(t || '');
    for (const k of ['features', 'traits', 'treasures', 'trinkets', 'consumables']) {
      for (const e of state[k] || []) if (hit(e.text)) {
        const { name, rest } = entryParts(e.text);
        const line = (rest || e.text).split(/(?<=[.!?])\s+|\n/).find(hit) || '';
        out.push([name, line.trim()]);
      }
    }
    for (const k of ['recipes', 'sources', 'inventory']) {
      for (const it of state.party[k] || []) if (hit(it.note) || hit(it.about)) out.push([it.name, (hit(it.note) ? it.note : it.about).trim()]);
    }
    return out;
  }

  function renderDowntime() {
    const box = $('#dt-body'); if (!box) return;
    const sections = [], jumps = [];
    const rn = respiteNotes().map(([n, l]) => `<li><b>${esc(n)}</b>${l && l !== n ? ` — ${esc(l)}` : ''}</li>`).join('');
    sections.push(group(jumps, 'dt-respite', 'Respite', '24 hours of rest', `<div class="vrow respite">
      <p class="lvl-line" id="lvl-line">${esc(levelLine())}</p>
      <button type="button" class="btn primary" data-action="respite">Finish respite</button>
      <p class="note">Press it when 24 uninterrupted hours of rest are over. Victories turn into XP, and Stamina, Recoveries, Clarity and conditions reset. Undo puts it all back.</p>
      <details class="respite-more" data-open-key="respite-more"${openAttr('respite-more')}><summary>During a respite ${chev}</summary>
        <ul class="respite-list"><li><b>One respite activity</b> — for example a project roll or changing your kit.</li>${rn}</ul></details>
    </div>`));
    const proj = state.projects.map(p => {
      const pts = num(p.points), goal = num(p.goal), pct = pts !== null && goal ? Math.max(0, Math.min(100, Math.round(pts / goal * 100))) : null, key = 'pa-' + p.id;
      return `<div class="vrow proj">
        <div class="proj-top"><span class="vr-main"><span class="vr-name">${esc(p.name || 'Unnamed project')}</span><span class="vr-sub">${esc([p.assigned, p.characteristic].filter(Boolean).join(' · ') || '—')}</span></span>
          <span class="proj-pts">${esc(p.points || '—')} / ${esc(p.goal || '—')}</span></div>
        ${pct !== null ? `<div class="bar" role="progressbar" aria-label="${esc(p.name)} progress" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>` : ''}
        ${p.about.trim() ? `<details class="proj-about" data-open-key="${key}"${openAttr(key)}><summary>What it makes ${chev}</summary><p class="ab-text">${esc(p.about)}</p></details>` : ''}
        <div class="proj-add"><input type="text" inputmode="numeric" id="pp-${p.id}" placeholder="Points rolled" aria-label="Points to add to ${esc(p.name || 'project')}" autocomplete="off"><button type="button" class="btn sm" data-action="add-points" data-id="${p.id}">Add</button></div>
      </div>`;
    });
    sections.push(group(jumps, 'dt-projects', 'Projects', 'add what you rolled', proj.length ? vlist(proj) : '<p class="note">No projects yet.</p>'));
    const cons = state.consumables.filter(e => e.text.trim()).map(e => {
      const { name, rest } = entryParts(e.text);
      return `<div class="vrow cons"><div class="cons-top"><span class="vr-main"><span class="vr-name">${esc(name)}</span></span>
      <span class="counter"><button type="button" class="step sm minus" data-action="count" data-id="${e.id}" data-delta="-1" aria-label="Use one ${esc(name)}">−</button><span class="cnt" aria-label="${e.count === '' ? 'Count not set' : 'Count ' + esc(e.count)}">× ${e.count === '' ? '?' : esc(e.count)}</span><button type="button" class="step sm" data-action="count" data-id="${e.id}" data-delta="1" aria-label="Add one ${esc(name)}">+</button></span></div>
      ${rest ? `<p class="cons-about">${esc(rest)}</p>` : ''}</div>`;
    });
    sections.push(group(jumps, 'dt-consumables', 'Consumables', '', cons.length ? vlist(cons) : '<p class="note">None yet.</p>'));
    const tr = state.treasures.filter(e => e.text.trim());
    if (tr.length) sections.push(group(jumps, 'dt-treasures', 'Leveled treasures', '', vlist(tr.map(e => entryRow({ e, k: 'treasures' }))), 'Treasures'));
    const tk = state.trinkets.filter(e => e.text.trim());
    if (tk.length) sections.push(group(jumps, 'dt-trinkets', 'Trinkets', '', vlist(tk.map(e => entryRow({ e, k: 'trinkets' })))));
    const dn = entriesFor('downtime').map(entryRow);
    if (dn.length) sections.push(group(jumps, 'dt-notes', 'Downtime notes', '', vlist(dn), 'Notes'));
    sections.push('<button type="button" class="btn sm ghost" data-tab="gear">Edit gear and projects on the Sheet</button>');
    box.innerHTML = sections.join('');
    paintJump('dt-jump', jumps);
  }

  // Jump to a section (or tracker card), unfolding it first.
  function jumpTo(id) {
    const el = document.getElementById(id); if (!el) return;
    const fb = el.closest('[data-foldbox]');
    if (fb && fb.classList.contains('folded')) setFold(fb.dataset.foldbox, false);
    // Land just below the sticky top bar and this view's jump bar, whatever their current height.
    const tab = el.closest('.tab'), jb = tab && $('.jumpbar:not([hidden])', tab);
    const place = () => {
      const offset = $('.topbar').offsetHeight + (jb ? jb.offsetHeight : 0) + 8;
      scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY - offset) });
    };
    place();
    setTimeout(place, 400); // the top bar can change height right after (save status, chips)
  }
  function setFold(key, folded) {
    ui.folded = ui.folded || {};
    if (folded) ui.folded[key] = true; else delete ui.folded[key];
    saveUI();
    for (const box of $$(`[data-foldbox="${key}"]`)) {
      box.classList.toggle('folded', folded);
      const b = $(`[data-fold="${key}"]`, box);
      if (b) { b.setAttribute('aria-expanded', String(!folded)); b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/^(Show|Hide)/, folded ? 'Show' : 'Hide')); }
    }
  }
  // Stamina, Recoveries, Resource, Surges and Potency fold together; Conditions has its own arrow.
  function setupTrackerCards() {
    const grp = $('#sec-trk');
    if (isFolded('sec-trk')) grp.classList.add('folded');
    $('.fold-slot', grp).outerHTML = foldBtn('sec-trk', 'Trackers');
    for (const card of $$('#trk-block .card')) {
      const h = $('.card-h h2', card); if (!h) continue;
      const key = 'card-' + h.id;
      card.id = key;
      if (grp.contains(card)) continue;
      card.dataset.foldbox = key;
      if (isFolded(key)) card.classList.add('folded');
      $('.card-h', card).insertAdjacentHTML('beforeend', foldBtn(key, h.textContent));
    }
  }

  // Repaint the play views; skip one while you're typing inside it so focus isn't lost.
  function renderViews() {
    const a = document.activeElement, typing = id => a && a.closest && a.closest('#' + id) && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
    if (!typing('cb-body')) renderCombat();
    if (!typing('oc-body')) renderOutside();
    if (!typing('dt-body')) renderDowntime();
    renderTalk();
  }

  /* ---------- Layouts ---------- */
  const ICONS = {
    play: '<path d="M12 21s-7-4.4-9.3-9A5.3 5.3 0 0 1 12 6.6 5.3 5.3 0 0 1 21.3 12C19 16.6 12 21 12 21z"/>',
    abilities: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    hero: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    story: '<path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/>',
    gear: '<path d="M3 8h18v12H3z"/><path d="M8 8V5h8v3M3 13h18"/>',
    combat: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5 18 3h3v3l-3.5 3.5"/><path d="m5 14 4 4M7 17l-3 3M3 19l2 2"/>',
    outside: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
    downtime: '<path d="M12 3c.6 2.6 3.5 4.2 3.5 7.6a3.5 3.5 0 0 1-7 0c0-1.6.8-2.8 1.8-3.8.2 1.3.8 2.1 1.7 2.4-.3-2.2-.6-4.1 0-6.2z"/><path d="m4 21 16-4M4 17l16 4"/>',
    party: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.2A5.5 5.5 0 0 1 22 20"/>',
    sheet: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h6"/>',
    talk: '<path d="M3 4h12v9H8l-4 3v-3H3z"/><path d="M15 8h6v9h-1v3l-4-3h-5v-4"/>',
  };
  const LAYOUTS = {
    situational: { name: 'By situation', tabs: [['combat', 'Combat'], ['outside', 'Out of combat'], ['talk', 'Negotiation'], ['downtime', 'Downtime'], ['party', 'Party'], ['sheet', 'Sheet']], home: 'combat' },
    classic: { name: 'Classic', tabs: [['play', 'Play'], ['abilities', 'Abilities'], ['hero', 'Hero'], ['story', 'Story'], ['gear', 'Gear'], ['talk', 'Negotiation'], ['party', 'Party']], home: 'play' },
  };
  const SHEET_TABS = ['abilities', 'hero', 'story', 'gear'];
  const layout = () => (ui.layout === 'classic' ? 'classic' : 'situational');

  function applyLayout() {
    const L = LAYOUTS[layout()], nav = $('.tabbar');
    nav.style.gridTemplateColumns = `repeat(${L.tabs.length}, 1fr)`;
    nav.innerHTML = L.tabs.map(([id, label]) => `<button type="button" data-tab="${id}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg><span>${label}</span></button>`).join('');
    // By situation (Combat): Turn on top, then abilities and basic actions, then the trackers.
    // Classic (Play): Turn stays first inside the trackers.
    const sit = layout() !== 'classic', tc = $('.turn-card');
    $(sit ? '#slot-combat' : '#slot-play').appendChild($('#trk-block'));
    if (sit) $('#slot-turn').appendChild(tc); else $('#sec-trk .trk-body').prepend(tc);
    $('#trk-title').textContent = sit ? 'Trackers' : 'Turn & trackers';
    showTab(ui['tab_' + layout()] || L.home);
  }

  function paintLayouts() {
    $('#layout-picker').innerHTML = Object.entries(LAYOUTS).map(([id, L]) => `<label class="theme-opt">
      <input type="radio" name="layout" value="${id}" ${id === layout() ? 'checked' : ''}>
      <span class="nm">${L.name}<small class="note" style="display:block;font-weight:400">${L.tabs.map(t => t[1]).join(' · ')}</small></span><span class="check" aria-hidden="true">✓</span></label>`).join('');
  }

  /* ---------- Tabs & scroll ---------- */
  const TABS = { talk: talkTab, party: partyTab, play: playTab, abilities: abilitiesTab, hero: heroTab, story: storyTab, gear: gearTab, combat: combatTab, outside: outsideTab, downtime: downtimeTab };
  const scrollPos = {};
  function showTab(name, focus) {
    const sit = layout() === 'situational';
    if (name === 'sheet') name = ui.sheetTab || 'abilities';
    if (name === 'play' && sit) name = 'combat';
    if (!sit && ['combat', 'outside', 'downtime'].includes(name)) name = 'play';
    if (!TABS[name]) name = LAYOUTS[layout()].home;
    const cur = ui.tab;
    if (cur && cur !== name) scrollPos[cur] = scrollY;
    for (const s of $$('.tab')) s.hidden = s.dataset.tab !== name;
    const inSheet = SHEET_TABS.includes(name);
    if (inSheet) ui.sheetTab = name;
    $$('.tabbar button').forEach(b => (b.dataset.tab === name || (sit && inSheet && b.dataset.tab === 'sheet')) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    const seg = $('#sheet-seg');
    seg.hidden = !(sit && inSheet);
    $$('button', seg).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === name)));
    ui.tab = name; ui['tab_' + layout()] = name; saveUI();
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
    if (t.name === 'layout') { ui.layout = t.value; saveUI(); applyLayout(); toast(`Layout: ${LAYOUTS[layout()].name}`); return; }
    if (t.dataset.edgeOpen) {
      t.checked ? edgeOpen.add(t.dataset.edgeOpen) : edgeOpen.delete(t.dataset.edgeOpen);
      renderEntries(t.dataset.key); syncBound(); applyLock(); return;
    }
    if (t.dataset.entrySkill) {
      const e = state[t.dataset.key].find(x => x.id === t.dataset.id); if (!e) return;
      e.skills = t.checked ? [...new Set([...e.skills, t.dataset.entrySkill])] : e.skills.filter(x => x !== t.dataset.entrySkill);
      refreshDerived(); scheduleSave(); return;
    }
    if (t.dataset.skill) {
      const k = t.dataset.skill;
      state.skills = t.checked ? [...new Set([...state.skills, k])] : state.skills.filter(x => x !== k);
      LABELLED_LISTS.forEach(renderEntries); syncBound(); applyLock();
      refreshDerived(); scheduleSave(); return;
    }
    const p = t.dataset.bind; if (!p) return;
    if (t.type === 'checkbox') {
      const old = !t.checked; set(p, t.checked);
      if (t.dataset.undo) pushUndo({ label: `${t.dataset.undo} ${t.checked ? 'marked' : 'cleared'}`, undo: () => set(p, old) });
      refreshDerived(); scheduleSave(); return;
    }
    if (t.tagName === 'SELECT') { set(p, t.value); const card = t.closest('.ability'); if (card) paintAbility(card); refreshDerived(); scheduleSave(); return; }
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
    const amtEl = () => $('#' + (t.dataset.amt || 'amt')), amt = () => num(amtEl().value);
    const s = state.stamina;
    switch (act) {
      case 'ng-start': {
        const att = NG_ATTITUDES.find(a => a[0] === state.nego.attitude);
        if (!att) return toast('Pick their starting attitude first.');
        const lang = $('#ng-lang') && $('#ng-lang').checked; ui.ngLang = lang; saveUI();
        const pa = Math.min(5, att[4] + (lang ? 1 : 0));
        change('Negotiation started', [['nego.interest', String(att[3])], ['nego.patience', String(pa)], ['nego.motives', state.nego.motives.map(x => ({ ...x, used: false }))]]);
        toast(`${state.nego.npc || 'They'}: interest ${att[3]}, patience ${pa}${lang ? ' (+1 for language)' : ''}.`); break;
      }
      case 'ng-step': {
        const k = t.dataset.f, v = Math.max(0, Math.min(5, (ngNum(k) ?? 0) + Number(t.dataset.d)));
        change(`${k} ${v}`, [[`nego.${k}`, String(v)]]); break;
      }
      case 'ng-mot': {
        const m = t.dataset.m, list = state.nego.motives.map(x => ({ ...x })), x = list.find(y => y.name === m);
        if (!x) list.push({ name: m, kind: 'm', used: false });
        else if (x.kind === 'm') x.kind = 'p';
        else list.splice(list.indexOf(x), 1);
        change(`${m} marked`, [['nego.motives', list]]); break;
      }
      case 'ng-arg': {
        const type = t.dataset.type, tier = Number(t.dataset.tier || 0);
        let dI = 0, dP = 0, note = '';
        if (type === 'm') [dI, dP] = [[0, -1], [1, -1], [1, 0]][tier - 1];
        else if (type === 'n') [dI, dP] = [[-1, -1], [0, -1], [1, -1]][tier - 1];
        else if (type === 'p') [dI, dP, note] = [-1, -1, 'Pitfall: the argument fails.'];
        else if (type === 'lie') [dI, dP, note] = [-1, 0, 'Caught in a lie.'];
        else if (type === 'read') [dI, dP, note] = [0, -1, 'They noticed you trying to read them.'];
        const I = Math.max(0, Math.min(5, (ngNum('interest') ?? 0) + dI)), P = Math.max(0, Math.min(5, (ngNum('patience') ?? 0) + dP));
        const muts = [['nego.interest', String(I)], ['nego.patience', String(P)]];
        const which = type === 'm' && $('#ng-which') ? $('#ng-which').value : '';
        if (which) muts.push(['nego.motives', state.nego.motives.map(x => x.name === which ? { ...x, used: true } : x)]);
        change('Argument', muts);
        const ch = [dI && `interest ${dI > 0 ? '+' : '−'}${Math.abs(dI)}`, dP && `patience ${dP > 0 ? '+' : '−'}${Math.abs(dP)}`].filter(Boolean).join(', ') || 'no change';
        toast(`${note ? note + ' ' : ''}${which ? which + ' used. ' : ''}${ch[0].toUpperCase() + ch.slice(1)}.
Interest ${I}, patience ${P}: “${NG_OFFER[I].includes(' … ') ? NG_OFFER[I].split(' … ')[0] + ' …' : NG_OFFER[I].split('. ')[0] + '.'}”${(P === 0 || I === 5) && I !== 0 ? ' (final offer)' : ''}.`, 6000); break;
      }
      case 'ng-clear': {
        if (!confirm('Start a new negotiation? This clears the name, numbers, motivations and notes. (Undo brings them back.)')) return;
        change('New negotiation', [['nego.npc', ''], ['nego.attitude', ''], ['nego.interest', ''], ['nego.patience', ''], ['nego.motives', []], ['nego.notes', '']]); break;
      }
      case 'tally-add': {
        const inp = $('#tally-in-' + t.dataset.ab), name = inp ? inp.value.trim() : '';
        if (!name) return toast('Type the enemy name first.');
        change(`Tracking ${name}`, [['combat.tally', [...state.combat.tally, { id: uid(), ab: t.dataset.ab, name, n: 1 }]]]);
        toast(`${name}: hit once. The next hit on them deals extra damage.`); break;
      }
      case 'tally': {
        const x = state.combat.tally.find(y => y.id === t.dataset.id); if (!x) return;
        const n = Math.max(0, x.n + Number(t.dataset.d));
        change(`${x.name} hits ${n}`, [['combat.tally', state.combat.tally.map(y => y.id === x.id ? { ...y, n } : y)]]); break;
      }
      case 'tally-del': {
        change('Removed enemy', [['combat.tally', state.combat.tally.filter(y => y.id !== t.dataset.id)]]); break;
      }
      case 'pot-tip': toast(t.dataset.tip, 5000); break;
      case 'quick': { const d = $('#quick-dlg'); d.open ? d.close() : d.showModal(); break; }
      case 'toggle-lock': ui.locked = ui.locked === false; saveUI(); LABELLED_LISTS.forEach(renderEntries); syncBound(); applyLock(); toast(ui.locked ? 'Permanent details locked' : 'Editing unlocked'); break;
      case 'flip-sign': { const c = num(s.current); if (c !== null) change('Stamina sign flipped', [['stamina.current', String(-c)]]); break; }
      case 'damage': {
        const n = amt(); if (n === null || n < 0) return toast('Enter an amount first');
        const rawBox = $('#amt-raw'), w = work(), taken = hurt(w, n, !!(rawBox && rawBox.checked));
        change(`${n} damage`, workMuts(w)); amtEl().value = ''; if (rawBox) rawBox.checked = false;
        const msg = [];
        if (hasSteelWard()) msg.push(`Took ${w.log[0]}.`, taken > 0 ? `Steel Ward on: immunity ${num(state.reason) ?? '?'} until the end of your next turn.` : '');
        const rem = taken > 0 ? onDamageReminders() : [];
        if (rem.length) msg.push(`You can also use: ${rem.join(', ')}.`);
        if (msg.filter(Boolean).length) toast(msg.filter(Boolean).join(' '), 6000);
        break;
      }
      case 'cond-about': {
        const row = $('#ca-' + t.dataset.cid); if (!row) return;
        row.hidden = !row.hidden; t.setAttribute('aria-expanded', String(!row.hidden)); break;
      }
      case 'use-act': {
        if (t.closest('summary')) e.preventDefault();
        const kind = t.dataset.kind, name = t.dataset.name, cb = state.combat;
        const had = cb.done.find(d => d.name === name);
        if (had) {
          // Untick: give the action back (and the Recovery, for Catch Breath).
          const muts = [['combat.done', cb.done.filter(d => d !== had)]];
          if (had.slot === 'main') muts.push(['combat.main', '']);
          else if (had.slot === 'trig') muts.push(['combat.trig', false]);
          else muts.push([`combat.${had.slot}`, String(Math.max(0, cbn(had.slot) - 1))]);
          if (had.rec !== undefined) muts.push(['recoveries.current', had.rec], ['stamina.current', had.stam]);
          change(`Took back ${name}`, muts); toast(`${name} taken back.`); break;
        }
        const why = actionBlock(kind);
        if (why) return toast(why, 4000);
        if (!state.combat.myTurn) return toast('Press Start my turn first, so the sheet can keep track of your actions.', 4000);
        const notes = [], muts = actionMuts(kind, notes);
        if (name === 'Catch Breath') {
          const r = state.recoveries, left = num(r.current), val = num(r.value), cur = num(s.current);
          if (val === null) return toast('Enter your Recovery value first (unlock editing)');
          if (left === null || left <= 0) return toast('No Recoveries remaining');
          if (cur !== null && cur <= 0) return toast("You can't Catch Breath while dying");
          let v = (cur ?? 0) + val; const mx = num(s.max); if (mx !== null) v = Math.min(v, mx);
          muts.push(['recoveries.current', String(left - 1)], ['stamina.current', String(v)]);
          notes.push(`spent a Recovery, Stamina ${v}`);
        }
        const [slotPath] = muts[0] || [], entry = { name, slot: slotPath ? slotPath.split('.')[1] : '' };
        if (name === 'Catch Breath') Object.assign(entry, { rec: state.recoveries.current, stam: s.current });
        muts.push(['combat.done', [...cb.done, entry]]);
        change(name, muts);
        toast(`${name}: ${KIND_LABEL[kind]} used${notes.length ? ` (${notes.join(', ')})` : ''}.`, 4000); break;
      }
      case 'ward-off': change('Steel Ward off', [['combat.ward', '']]); toast('Steel Ward off'); break;
      case 'start-combat': {
        if (state.combat.active) return toast('You are already in combat. Press End combat when the fight is over.');
        const v = num(state.victories), muts = [['combat.active', true], ['combat.turns', '0'], ['combat.myTurn', false], ['combat.ward', ''], ...ACT_RESET], log = [];
        if (isClarity() && num(state.victories) === null) log.push('enter your Victories on the Sheet to gain Clarity from them');
        else if (isClarity()) { muts.push(['resource.current', String((num(state.resource.current) ?? 0) + v)]); log.push(`+${v} Clarity (your Victories)`); }
        change('Start of combat', muts); toast(`Combat started${log.length ? ': ' + log.join(', ') : ''}.`, 4000); break;
      }
      case 'respite': {
        const v = num(state.victories), xp = num(state.xp), lv = num(state.level), xpTxt = state.xp.trim();
        const noV = v === null;
        if (!confirm(`Finish the respite?\n\n${noV ? 'Your Victories are empty, so no XP is added (enter them on the Sheet first if you have some).' : `${v} Victories turn into XP.`}\nStamina and Recoveries go to full; temporary Stamina, Clarity and conditions go to 0.`)) return;
        const st = state.stamina, rc = state.recoveries, log = [];
        const muts = [['combat.tally', []], ['combat.active', false], ['combat.turns', ''], ['combat.myTurn', false], ['combat.ward', ''], ...ACT_RESET, ['resource.current', '0']];
        if (num(st.max) !== null) muts.push(['stamina.current', st.max]); else log.push('enter your max Stamina to heal to full');
        if (num(st.temp)) muts.push(['stamina.temp', '0']);
        if (num(rc.max) !== null) muts.push(['recoveries.current', rc.max]); else log.push('enter your max Recoveries to refill them');
        for (const c of state.conditions) for (const f of ['eot', 'save', 'sot']) if (c[f]) muts.push([`conditions.#${c.id}.${f}`, false]);
        let newXp = xp;
        if (!noV && v) {
          if (xp === null && xpTxt) log.push(`XP isn't a plain number, so add ${v} XP yourself`);
          else { newXp = (xp ?? 0) + v; muts.push(['xp', String(newXp)]); log.push(`+${v} XP (now ${newXp})`); }
        }
        if (!noV) muts.push(['victories', '0']);
        if (newXp !== null) {
          const by = levelForXp(newXp);
          if (lv !== null && by > lv) { muts.push(['level', String(by)]); log.push(`LEVEL UP to ${by}! Add your new class features and Stamina (Chapter 5)`); }
          else if (lv === null) log.push(`by XP you're level ${by}; enter your Level on the Sheet`);
        }
        change('Respite', muts);
        toast(`Respite finished: Stamina and Recoveries full, Clarity 0, conditions cleared.${log.length ? '\n' + log.join('\n') : ''}`, 9000);
        break;
      }
      case 'end-combat': {
        const sg = num(state.surges.current);
        const onConds = state.conditions.filter(condOn);
        if (!confirm(`End combat? ${isClarity() ? 'Clarity goes back to 0, ' : ''}${sg ? 'unspent surges are lost, ' : ''}Steel Ward turns off${onConds.length ? ' and your conditions end' : ''}.`)) return;
        const muts = [['combat.tally', []], ['combat.active', false], ['combat.turns', ''], ['combat.myTurn', false], ['combat.ward', ''], ...ACT_RESET], done = [];
        if (isClarity()) { muts.push(['resource.current', '0']); done.push('Clarity reset to 0'); }
        // Rules (Heroes p.75): you lose any surges you have left at the end of combat.
        if (sg) { muts.push(['surges.current', '0']); done.push(`${sg} unspent surge${sg === 1 ? '' : 's'} lost`); }
        // Conditions from the fight end with it (undo brings them back if one should last).
        if (onConds.length) { onConds.forEach(c => muts.push([`conditions.#${c.id}.eot`, false], [`conditions.#${c.id}.save`, false], [`conditions.#${c.id}.sot`, false])); done.push(`${onConds.map(c => c.name || 'Custom').join(', ')} ended`); }
        change('End of combat', muts); toast(`Combat over${done.length ? ': ' + done.join(', ') : ''}.`, 4000); break;
      }
      case 'start-turn': {
        const muts = [['combat.myTurn', true], ...ACT_RESET], log = [];
        if (state.combat.active) muts.push(['combat.turns', String((num(state.combat.turns) ?? 0) + 1)]);
        if (isClarity()) {
          const r = askRoll('Start of your turn: gain 1d3 Clarity.', 3);
          if (r !== null) { muts.push(['resource.current', String((num(state.resource.current) ?? 0) + r)]); log.push(`+${r} Clarity`); }
        }
        for (const c of state.conditions) if (c.sot) { muts.push([`conditions.#${c.id}.sot`, false]); if (!c.eot && !c.save) log.push(`${c.name || 'Custom'} ended`); }
        change('Start of turn', muts); toast(`Your turn${log.length ? ': ' + log.join(', ') : ''}.`, 4000); break;
      }
      case 'end-turn': {
        // End of your turn: strain damage, then Steel Ward counts down, end-of-turn conditions end, saving throws.
        const w = work(true), muts = [], log = [], cl = num(state.resource.current), R = num(state.reason) ?? '?';
        const wasOn = (num(w.ward) ?? 0) > 0;
        let renewed = false;
        if (isClarity() && cl !== null && cl < 0) {
          const n = -cl, taken = hurt(w, n, false);
          renewed = taken > 0 && hasSteelWard();
          log.push(taken === 0 ? `Strain: ${n} damage, all absorbed by Steel Ward`
            : taken < n ? `Strain: ${n} damage, Steel Ward absorbed ${n - taken}, you took ${taken}`
            : `Strain: ${taken} damage`);
        }
        const left = (num(w.ward) ?? 0) - 1;
        if ((num(w.ward) ?? 0) > 0) w.ward = left > 0 ? String(left) : '';
        if (renewed) log.push(wasOn ? `Steel Ward renewed until the end of your next turn` : `Steel Ward turned on (immunity ${R}) until the end of your next turn`);
        else if (wasOn && !w.ward) log.push('Steel Ward ended');
        else if (w.ward) log.push(`Steel Ward still on until the end of your next turn`);
        muts.push(...workMuts(w), ['combat.myTurn', false]);
        for (const c of state.conditions) if (c.eot) { muts.push([`conditions.#${c.id}.eot`, false]); if (!c.save && !c.sot) log.push(`${c.name || 'Custom'} ended`); }
        const th = String(state.saveThreshold || '').trim() || '6';
        for (const c of state.conditions) if (c.save && confirm(`Saving throw against ${c.name || 'custom condition'}: roll a d10. ${th} or higher ends it.

OK = you made it, Cancel = it stays.`)) {
          muts.push([`conditions.#${c.id}.save`, false]); log.push(`Saved against ${c.name || 'Custom'}`);
        }
        change('End of turn', muts);
        toast(`Turn over.${log.length ? '\n' + log.join('.\n') + '.' : ''}`, 7000); break;
      }
      case 'heal': {
        const n = amt(); if (n === null || n < 0) return toast('Enter an amount first');
        let v = (num(s.current) ?? 0) + n; const mx = num(s.max); if (mx !== null) v = Math.min(v, mx);
        change(`Healed ${n}`, [['stamina.current', String(v)]]); amtEl().value = ''; break;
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
        const on = state.conditions.filter(condOn); if (!on.length) return;
        if (!confirm(`Clear all ${on.length} marked condition(s)?`)) return;
        change('Cleared conditions', on.flatMap(c => [[`conditions.#${c.id}.eot`, false], [`conditions.#${c.id}.save`, false], [`conditions.#${c.id}.sot`, false]])); break;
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
      case 'add-party': {
        const k = t.dataset.key, it = blankPartyItem(); state.party[k].push(it); renderParty(); scheduleSave();
        const f = $(`[data-bind="party.${k}.#${it.id}.name"]`); if (f) f.focus(); break;
      }
      case 'del-party': {
        const k = t.dataset.key, arr = state.party[k], i = arr.findIndex(x => x.id === t.dataset.id), it = arr[i]; if (!it) return;
        if (it.name.trim() && !confirm(`Delete "${it.name}"? You can undo this.`)) return;
        arr.splice(i, 1);
        pushUndo({ label: `Delete ${it.name || 'item'}`, undo: () => { state.party[k].splice(i, 0, it); renderParty(); } });
        renderParty(); scheduleSave(); break;
      }
      case 'pcount': {
        const it = state.party.inventory.find(x => x.id === t.dataset.id), d = Number(t.dataset.delta); if (!it) return;
        const cur = num(it.count);
        if (cur === null && d < 0) return toast('Type how many there are first');
        if ((cur ?? 0) + d < 0) return;
        change(`${it.name || 'Item'} ${d > 0 ? '+1' : '−1'}`, [[`party.inventory.#${it.id}.count`, String((cur ?? 0) + d)]]);
        break;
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
      case 'fold': setFold(t.dataset.fold, !isFolded(t.dataset.fold)); break;
      case 'jump': jumpTo(t.dataset.target); break;
      case 'goto-conditions': showTab('play'); jumpTo('card-h-cond'); break;
      case 'jump-trackers': { const b = $('#trk-block'); if (b) b.scrollIntoView({ block: 'start' }); break; }
      case 'goto-ability': {
        const id = t.dataset.id; editing.add(id); expanded.add(id);
        filter = 'All'; query = ''; const se = $('#ab-search'); if (se) se.value = '';
        $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === 'All')));
        showTab('abilities'); renderAbilities();
        const el = $(`.ability[data-id="${id}"]`); if (el) el.scrollIntoView({ block: 'start' });
        break;
      }
      case 'use-ability': {
        const a = state.abilities.find(x => x.id === t.dataset.id); if (!a) return;
        const cost = num(a.cost) ?? 0, cur = num(state.resource.current), res = state.resource.name || 'resource', name = a.name.trim() || 'Ability';
        const st = strainText(a), kind = actionKind(a), tracked = !!KIND_LABEL[kind];
        if (!cost && !st && !tracked) return;
        const why = tracked ? actionBlock(kind) : '';
        if (why) return toast(why, 4000);
        if (cur === null && (cost || st)) return toast(`Enter your current ${res} first`);
        const next = cur - cost;
        // Talent Clarity can go down to −(1 + Reason) (Draw Steel Heroes, Clarity and Strain).
        const reason = num(state.reason);
        if (cost && isClarity() && reason !== null && next < -(1 + reason)) return toast(`Not enough ${res}: you can only go down to −${1 + reason}`);
        // Strained effect: if you're already strained or become strained by using it.
        const strained = isClarity() && !!st && cur !== null && (cur < 0 || next < 0);
        const notes = [], actM = tracked ? actionMuts(kind, notes) : [];
        if (!cost && !strained && !actM.length) return toast(tracked && !state.combat.myTurn ? 'Press Start my turn first, so the sheet can keep track of your actions.' : `${name}: you're not Strained, so nothing to track.`, 4000);
        const w = work(), muts = [...actM, ...(cost ? [['resource.current', String(next)]] : [])], done = [];
        const left = strained ? strainSelf(st, w, muts, done) : [];
        if (w.log.length) muts.push(...workMuts(w));
        // Applied Chronometrics and the like: an extra maneuver (and no more dazed) if you're one of the targets.
        if (/additional maneuver/i.test(a.details) && state.combat.myTurn && confirm(`${name}: are you one of the targets?\n\nOK = you get an extra maneuver this turn${isDazed() ? ' and Dazed ends' : ''}.`)) {
          muts.push(['combat.extraMan', String(cbn('extraMan') + 1)]); notes.push('+1 maneuver for you');
          if (isDazed()) for (const c of state.conditions) if (c.name === 'Dazed') muts.push([`conditions.#${c.id}.eot`, false], [`conditions.#${c.id}.save`, false], [`conditions.#${c.id}.sot`, false]);
        }
        change(`Used ${name}`, muts);
        const parts = [cost || strained ? `${name}: ${res} ${String(next).replace('-', '−')}${next < 0 ? ' · Strained' : ''}.` : `${name}:`];
        if (actM.length) parts.push(`${KIND_LABEL[kind][0].toUpperCase() + KIND_LABEL[kind].slice(1)} used${notes.length ? ` (${notes.join(', ')})` : ''}.`);
        else if (notes.length) parts.push(notes.join(', ') + '.');
        if (strained) parts.push(`Strained effect: ${[...w.log, ...done].join(', ') || 'nothing for you to track'}.`);
        if (left.length) parts.push(`Remember: ${left.join(' ')}`);
        toast(parts.join(' ') + ' (Undo takes it all back.)', strained ? 9000 : 3500);
        break;
      }
      case 'add-points': {
        const p = state.projects.find(x => x.id === t.dataset.id), inp = $('#pp-' + t.dataset.id), n = num(inp && inp.value);
        if (!p) return;
        if (n === null) { toast('Enter the points you rolled'); if (inp) inp.focus(); return; }
        if (inp) inp.value = '';
        change(`${p.name || 'Project'} ${n >= 0 ? '+' : ''}${n} points`, [[`projects.#${p.id}.points`, String((num(p.points) ?? 0) + n)]]);
        break;
      }
      case 'count': {
        const e = state.consumables.find(x => x.id === t.dataset.id), d = Number(t.dataset.delta); if (!e) return;
        const cur = num(e.count);
        if (cur === null && d < 0) return toast('Set how many you have first');
        if ((cur ?? 0) + d < 0) return;
        change(`${e.text} ${d > 0 ? '+1' : '−1'}`, [[`consumables.#${e.id}.count`, String((cur ?? 0) + d)]]);
        break;
      }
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
  $('#lock-btn').addEventListener('click', () => { ui.locked = ui.locked === false; saveUI(); LABELLED_LISTS.forEach(renderEntries); syncBound(); applyLock(); toast(ui.locked ? 'Permanent details locked' : 'Editing unlocked'); });

  // Dialogs (modal; page scroll and open cards are untouched)
  const refDlg = $('#ref-dlg'), dataDlg = $('#data-dlg');
  $('#ref-btn').addEventListener('click', () => refDlg.showModal());
  $('#data-btn').addEventListener('click', () => { paintRestorePrev(); paintThemes(); paintLayouts(); dataDlg.showModal(); });
  // Remember which rows are open in the play views (toggle doesn't bubble, so listen in capture).
  document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.openKey; if (k) e.target.open ? viewOpen.add(k) : viewOpen.delete(k); }, true);
  for (const d of [refDlg, dataDlg, $('#quick-dlg')]) {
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
  main.innerHTML = `<div class="seg sheet-seg" id="sheet-seg" role="group" aria-label="Sheet sections" hidden>${SHEET_TABS.map(id => `<button type="button" data-tab="${id}" aria-pressed="false">${id[0].toUpperCase() + id.slice(1)}</button>`).join('')}</div>`
    + Object.entries(TABS).map(([k, fn]) => `<div class="tab" data-tab="${k}" hidden>${fn()}</div>`).join('');
  $('#ab-search').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); renderAbilities(); });
  $('#cb-search').addEventListener('input', e => { cbQuery = e.target.value.trim().toLowerCase(); renderCombat(); });
  renderLists();
  paintPortrait(); paintUndo();
  if (ui.refTab && $('#' + ui.refTab)) $('#' + ui.refTab).click();
  setupTrackerCards();
  applyLayout();
  // Sticky jump bars sit just under the top bar, whose height changes (chips, banner).
  const tbObs = () => document.documentElement.style.setProperty('--tb-h', $('.topbar').offsetHeight + 'px');
  tbObs(); if (window.ResizeObserver) new ResizeObserver(tbObs).observe($('.topbar'));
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
