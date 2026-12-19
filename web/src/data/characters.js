import { WORLD_CHARACTER_DATABASE } from './world-characters.js';

const CORE_CHARACTER_DATABASE = [
{ id:'bitling', name:'Bitling', rarity:3, role:'Tap', description:'A compact companion that boosts manual tapping.', perk:'tap', bonus:0.03, portrait:'◈' },
  { id:'pixel', name:'Pixel', rarity:3, role:'Production', description:'A tiny helper that improves passive production.', perk:'income', bonus:0.03, portrait:'▦' },
  { id:'nova', name:'Nova', rarity:4, role:'Tap', description:'A focused signal that strengthens every tap.', perk:'tap', bonus:0.08, portrait:'✦' },
  { id:'echo', name:'Echo', rarity:4, role:'Production', description:'A resonant core that improves passive production.', perk:'income', bonus:0.08, portrait:'◎' },
  { id:'orbit', name:'Orbit', rarity:4, role:'Efficiency', description:'A precise orbit that reduces generator costs.', perk:'discount', bonus:0.04, portrait:'◉' },
  { id:'astra', name:'Astra', rarity:5, role:'Automation', description:'A stellar engine that adds automatic tapping.', perk:'auto', bonus:0.12, portrait:'✧' },
  { id:'sol', name:'Sol', rarity:5, role:'Production', description:'A radiant core that greatly improves passive production.', perk:'income', bonus:0.15, portrait:'☼' },
  { id:'tiko', name:'Tiko', rarity:3, role:'Tap', description:'A bright little spark that boosts manual tapping.', perk:'tap', bonus:0.04, portrait:'🐣' },
  { id:'mallow', name:'Mallow', rarity:3, role:'Production', description:'A soft-hearted helper that improves passive production.', perk:'income', bonus:0.04, portrait:'☁️' },
  { id:'vee', name:'Vee', rarity:3, role:'Efficiency', description:'A clever planner who trims generator costs.', perk:'discount', bonus:0.025, portrait:'🪴' },
  { id:'circuit', name:'Circuit', rarity:3, role:'Automation', description:'Circuit channels automation energy into your company.', perk:'auto', bonus:0.06, portrait:'⌘' },
  { id:'byte', name:'Byte', rarity:3, role:'Tap', description:'Byte channels tap energy into your company.', perk:'tap', bonus:0.04, portrait:'▣' },
  { id:'lumen', name:'Lumen', rarity:3, role:'Production', description:'Lumen channels production energy into your company.', perk:'income', bonus:0.07, portrait:'☀' },
  { id:'cache', name:'Cache', rarity:3, role:'Efficiency', description:'Cache channels efficiency energy into your company.', perk:'discount', bonus:0.04, portrait:'▤' },
  { id:'glitch', name:'Glitch', rarity:3, role:'Tap', description:'Glitch channels tap energy into your company.', perk:'tap', bonus:0.05, portrait:'⌁' },
  { id:'kernel', name:'Kernel', rarity:3, role:'Production', description:'Kernel channels production energy into your company.', perk:'income', bonus:0.06, portrait:'◉' },
  { id:'vector', name:'Vector', rarity:3, role:'Automation', description:'Vector channels automation energy into your company.', perk:'auto', bonus:0.07, portrait:'➤' },
  { id:'cipher', name:'Cipher', rarity:3, role:'Efficiency', description:'Cipher channels efficiency energy into your company.', perk:'discount', bonus:0.05, portrait:'⌗' },
  { id:'pixelia', name:'Pixelia', rarity:3, role:'Tap', description:'Pixelia channels tap energy into your company.', perk:'tap', bonus:0.06, portrait:'▧' },
  { id:'sonnet', name:'Sonnet', rarity:3, role:'Production', description:'Sonnet channels production energy into your company.', perk:'income', bonus:0.07, portrait:'♫' },
  { id:'flux', name:'Flux', rarity:3, role:'Automation', description:'Flux channels automation energy into your company.', perk:'auto', bonus:0.08, portrait:'⟳' },
  { id:'prism', name:'Prism', rarity:3, role:'Efficiency', description:'Prism channels efficiency energy into your company.', perk:'discount', bonus:0.05, portrait:'◇' },
  { id:'rune', name:'Rune', rarity:3, role:'Tap', description:'Rune channels tap energy into your company.', perk:'tap', bonus:0.05, portrait:'ᚱ' },
  { id:'comet', name:'Comet', rarity:3, role:'Production', description:'Comet channels production energy into your company.', perk:'income', bonus:0.07, portrait:'☄' },
  { id:'vanta', name:'Vanta', rarity:3, role:'Automation', description:'Vanta channels automation energy into your company.', perk:'auto', bonus:0.08, portrait:'◐' },
  { id:'quartz', name:'Quartz', rarity:3, role:'Efficiency', description:'Quartz channels efficiency energy into your company.', perk:'discount', bonus:0.05, portrait:'◆' },
  { id:'helios', name:'Helios', rarity:3, role:'Production', description:'Helios channels production energy into your company.', perk:'income', bonus:0.1, portrait:'☼' },
  { id:'lyra', name:'Lyra', rarity:3, role:'Tap', description:'Lyra channels tap energy into your company.', perk:'tap', bonus:0.07, portrait:'♫' },
  { id:'mosaic', name:'Mosaic', rarity:3, role:'Efficiency', description:'Mosaic channels efficiency energy into your company.', perk:'discount', bonus:0.06, portrait:'▦' },
  { id:'zephyr', name:'Zephyr', rarity:3, role:'Automation', description:'Zephyr channels automation energy into your company.', perk:'auto', bonus:0.09, portrait:'〰' },
  { id:'ember', name:'Ember', rarity:3, role:'Tap', description:'Ember channels tap energy into your company.', perk:'tap', bonus:0.06, portrait:'✹' },
  { id:'ripple', name:'Ripple', rarity:3, role:'Production', description:'Ripple channels production energy into your company.', perk:'income', bonus:0.08, portrait:'≈' },
  { id:'onyx', name:'Onyx', rarity:3, role:'Efficiency', description:'Onyx channels efficiency energy into your company.', perk:'discount', bonus:0.06, portrait:'⬟' },
  { id:'aero', name:'Aero', rarity:3, role:'Automation', description:'Aero channels automation energy into your company.', perk:'auto', bonus:0.09, portrait:'➶' },
  { id:'sonar', name:'Sonar', rarity:3, role:'Tap', description:'Sonar channels tap energy into your company.', perk:'tap', bonus:0.07, portrait:'◉' },
  { id:'fable', name:'Fable', rarity:3, role:'Production', description:'Fable channels production energy into your company.', perk:'income', bonus:0.08, portrait:'❖' },
  { id:'novae', name:'Novae', rarity:3, role:'Automation', description:'Novae channels automation energy into your company.', perk:'auto', bonus:0.1, portrait:'✧' },
  { id:'ciphera', name:'Ciphera', rarity:3, role:'Efficiency', description:'Ciphera channels efficiency energy into your company.', perk:'discount', bonus:0.06, portrait:'⌘' },
  { id:'tess', name:'Tess', rarity:4, role:'Tap', description:'Tess channels tap energy into your company.', perk:'tap', bonus:0.08, portrait:'✦' },
  { id:'marble', name:'Marble', rarity:4, role:'Production', description:'Marble channels production energy into your company.', perk:'income', bonus:0.09, portrait:'◈' },
  { id:'kairo', name:'Kairo', rarity:4, role:'Automation', description:'Kairo channels automation energy into your company.', perk:'auto', bonus:0.1, portrait:'⟡' },
  { id:'sable', name:'Sable', rarity:4, role:'Efficiency', description:'Sable channels efficiency energy into your company.', perk:'discount', bonus:0.07, portrait:'◒' },
  { id:'aster', name:'Aster', rarity:4, role:'Tap', description:'Aster channels tap energy into your company.', perk:'tap', bonus:0.08, portrait:'✳' },
  { id:'solace', name:'Solace', rarity:4, role:'Production', description:'Solace channels production energy into your company.', perk:'income', bonus:0.09, portrait:'☾' },
  { id:'indigo', name:'Indigo', rarity:4, role:'Automation', description:'Indigo channels automation energy into your company.', perk:'auto', bonus:0.11, portrait:'◌' },
  { id:'coda', name:'Coda', rarity:4, role:'Efficiency', description:'Coda channels efficiency energy into your company.', perk:'discount', bonus:0.07, portrait:'♪' },
  { id:'riven', name:'Riven', rarity:4, role:'Tap', description:'Riven channels tap energy into your company.', perk:'tap', bonus:0.09, portrait:'⌁' },
  { id:'elara', name:'Elara', rarity:4, role:'Production', description:'Elara channels production energy into your company.', perk:'income', bonus:0.1, portrait:'✧' },
  { id:'orion', name:'Orion', rarity:4, role:'Automation', description:'Orion channels automation energy into your company.', perk:'auto', bonus:0.12, portrait:'✦' },
  { id:'vesper', name:'Vesper', rarity:4, role:'Efficiency', description:'Vesper channels efficiency energy into your company.', perk:'discount', bonus:0.08, portrait:'☽' },
  { id:'halcyon', name:'Halcyon', rarity:4, role:'Tap', description:'Halcyon channels tap energy into your company.', perk:'tap', bonus:0.1, portrait:'❋' },
  { id:'morrow', name:'Morrow', rarity:4, role:'Production', description:'Morrow channels production energy into your company.', perk:'income', bonus:0.11, portrait:'◉' },
  { id:'sylph', name:'Sylph', rarity:4, role:'Automation', description:'Sylph channels automation energy into your company.', perk:'auto', bonus:0.13, portrait:'〰' },
  { id:'topaz', name:'Topaz', rarity:4, role:'Efficiency', description:'Topaz channels efficiency energy into your company.', perk:'discount', bonus:0.09, portrait:'◆' },
  { id:'astraea', name:'Astraea', rarity:5, role:'Tap', description:'Astraea channels tap energy into your company.', perk:'tap', bonus:0.11, portrait:'✶' },
  { id:'caelum', name:'Caelum', rarity:5, role:'Production', description:'Caelum channels production energy into your company.', perk:'income', bonus:0.12, portrait:'☄' },
  { id:'equinox', name:'Equinox', rarity:5, role:'Automation', description:'Equinox channels automation energy into your company.', perk:'auto', bonus:0.14, portrait:'◐' },
  { id:'vestra', name:'Vestra', rarity:5, role:'Efficiency', description:'Vestra channels efficiency energy into your company.', perk:'discount', bonus:0.1, portrait:'◇' },
  { id:'seraph', name:'Seraph', rarity:5, role:'Tap', description:'Seraph channels tap energy into your company.', perk:'tap', bonus:0.12, portrait:'✧' },
  { id:'zenith', name:'Zenith', rarity:5, role:'Production', description:'Zenith channels production energy into your company.', perk:'income', bonus:0.13, portrait:'☼' },
  { id:'umbra', name:'Umbra', rarity:5, role:'Automation', description:'Umbra channels automation energy into your company.', perk:'auto', bonus:0.15, portrait:'◑' },
  { id:'solstice', name:'Solstice', rarity:5, role:'Efficiency', description:'Solstice channels efficiency energy into your company.', perk:'discount', bonus:0.11, portrait:'✹' },
  { id:'aurelia', name:'Aurelia', rarity:5, role:'Production', description:'Aurelia channels production energy into your company.', perk:'income', bonus:0.15, portrait:'✦' }
,
  { id:'sprout', name:'Sprout', rarity:3, role:'Tap', description:'A compact companion that boosts manual tapping.', perk:'tap', bonus:0.035, portrait:'❀' },
  { id:'pico', name:'Pico', rarity:3, role:'Production', description:'A tiny helper that improves passive production.', perk:'income', bonus:0.045, portrait:'●' },
  { id:'wicket', name:'Wicket', rarity:3, role:'Efficiency', description:'A precise orbit that reduces generator costs.', perk:'discount', bonus:0.03, portrait:'⌑' },
  { id:'relay', name:'Relay', rarity:3, role:'Automation', description:'A stellar engine that adds automatic tapping.', perk:'auto', bonus:0.055, portrait:'↗' },
  { id:'nibble', name:'Nibble', rarity:3, role:'Tap', description:'A compact companion that boosts manual tapping.', perk:'tap', bonus:0.045, portrait:'◍' },
  { id:'minti', name:'Minti', rarity:3, role:'Production', description:'A tiny helper that improves passive production.', perk:'income', bonus:0.05, portrait:'❋' },
  { id:'toggle', name:'Toggle', rarity:3, role:'Efficiency', description:'A precise orbit that reduces generator costs.', perk:'discount', bonus:0.035, portrait:'⊞' },
  { id:'patch', name:'Patch', rarity:3, role:'Automation', description:'A stellar engine that adds automatic tapping.', perk:'auto', bonus:0.06, portrait:'▧' },
  { id:'bloom', name:'Bloom', rarity:3, role:'Tap', description:'A compact companion that boosts manual tapping.', perk:'tap', bonus:0.05, portrait:'✿' },
  { id:'rivet', name:'Rivet', rarity:3, role:'Production', description:'A tiny helper that improves passive production.', perk:'income', bonus:0.055, portrait:'⚙' },
  { id:'dottie', name:'Dottie', rarity:3, role:'Efficiency', description:'A precise orbit that reduces generator costs.', perk:'discount', bonus:0.04, portrait:'✣' },
  { id:'widget', name:'Widget', rarity:3, role:'Automation', description:'A stellar engine that adds automatic tapping.', perk:'auto', bonus:0.065, portrait:'▣' },
  { id:'murmur', name:'Murmur', rarity:3, role:'Tap', description:'A compact companion that boosts manual tapping.', perk:'tap', bonus:0.055, portrait:'◖' },
  { id:'cobalt', name:'Cobalt', rarity:3, role:'Production', description:'A tiny helper that improves passive production.', perk:'income', bonus:0.06, portrait:'⬢' },
  { id:'sprig', name:'Sprig', rarity:3, role:'Efficiency', description:'A precise orbit that reduces generator costs.', perk:'discount', bonus:0.045, portrait:'♧' },
  { id:'whistle', name:'Whistle', rarity:3, role:'Automation', description:'A stellar engine that adds automatic tapping.', perk:'auto', bonus:0.07, portrait:'♫' },
  { id:'pebble', name:'Pebble', rarity:3, role:'Tap', description:'A compact companion that boosts manual tapping.', perk:'tap', bonus:0.06, portrait:'⬡' },
  { id:'tinsel', name:'Tinsel', rarity:3, role:'Production', description:'A tiny helper that improves passive production.', perk:'income', bonus:0.065, portrait:'✧' },
  { id:'flicker', name:'Flicker', rarity:3, role:'Efficiency', description:'A precise orbit that reduces generator costs.', perk:'discount', bonus:0.05, portrait:'✦' },
  { id:'pocket', name:'Pocket', rarity:3, role:'Automation', description:'A stellar engine that adds automatic tapping.', perk:'auto', bonus:0.075, portrait:'▤' },
  { id:'glimmer', name:'Glimmer', rarity:3, role:'Tap', description:'A compact companion that boosts manual tapping.', perk:'tap', bonus:0.065, portrait:'✧' },
  { id:'rondo', name:'Rondo', rarity:3, role:'Production', description:'A tiny helper that improves passive production.', perk:'income', bonus:0.07, portrait:'◉' },
  { id:'marina', name:'Marina', rarity:4, role:'Tap', description:'A focused signal that strengthens every tap.', perk:'tap', bonus:0.085, portrait:'❖' },
  { id:'tempest', name:'Tempest', rarity:4, role:'Production', description:'A resonant core that improves passive production.', perk:'income', bonus:0.095, portrait:'⛈' },
  { id:'kestrel', name:'Kestrel', rarity:4, role:'Efficiency', description:'A precise orbit that reduces generator costs.', perk:'discount', bonus:0.075, portrait:'➶' },
  { id:'sonata', name:'Sonata', rarity:4, role:'Automation', description:'A stellar engine that adds automatic tapping.', perk:'auto', bonus:0.105, portrait:'♫' },
  { id:'citrine', name:'Citrine', rarity:4, role:'Tap', description:'A focused signal that strengthens every tap.', perk:'tap', bonus:0.09, portrait:'◆' },
  { id:'frost', name:'Frost', rarity:4, role:'Production', description:'A resonant core that improves passive production.', perk:'income', bonus:0.1, portrait:'❄' },
  { id:'tandem', name:'Tandem', rarity:4, role:'Efficiency', description:'A precise orbit that reduces generator costs.', perk:'discount', bonus:0.08, portrait:'⟷' },
  { id:'monsoon', name:'Monsoon', rarity:4, role:'Automation', description:'A stellar engine that adds automatic tapping.', perk:'auto', bonus:0.11, portrait:'☂' },
  { id:'rhapsody', name:'Rhapsody', rarity:4, role:'Tap', description:'A focused signal that strengthens every tap.', perk:'tap', bonus:0.095, portrait:'♫' },
  { id:'boreal', name:'Boreal', rarity:4, role:'Production', description:'A resonant core that improves passive production.', perk:'income', bonus:0.105, portrait:'✧' },
  { id:'kepler', name:'Kepler', rarity:5, role:'Tap', description:'A focused signal that strengthens every tap.', perk:'tap', bonus:0.12, portrait:'✶' },
  { id:'solara', name:'Solara', rarity:5, role:'Production', description:'A radiant core that greatly improves passive production.', perk:'income', bonus:0.14, portrait:'☼' },
  { id:'tempora', name:'Tempora', rarity:5, role:'Efficiency', description:'A precise orbit that reduces generator costs.', perk:'discount', bonus:0.105, portrait:'⌛' },
  { id:'polaris', name:'Polaris', rarity:5, role:'Automation', description:'A stellar engine that adds automatic tapping.', perk:'auto', bonus:0.16, portrait:'✦' },
  { id:'everest', name:'Everest', rarity:5, role:'Production', description:'A radiant core that greatly improves passive production.', perk:'income', bonus:0.16, portrait:'♜' }
];


const HOME_EXPANSION_NAMES = ["Axiom","Beryl","Calico","Dynamo","Edison","Fablet","Gizmo","Hikari","Iris","Juno","Kinetic","Lattice","Mica","Nimble","Opal","Pipette","Quill","Rosette","Sprocket","Tinker","Umber","Vellum","Wisp","Xylo","Yarrow","Zippy","Acorn","Beacon","Clover","Doodle","Emberly","Flick","Gadget","Hush","Indie","Jasper","Kiko","Lilt","Moxie","Nori","Ollie","Puddle","Quincy","Rumi","Suki","Tavi","Uma","Vivi","Waldo","Zuzu"];
const HOME_ROLES = ['Tap', 'Production', 'Efficiency', 'Automation'];
const HOME_PERKS = ['tap', 'income', 'discount', 'auto'];
const HOME_DESCRIPTIONS = [
  'A focused signal that strengthens every tap.',
  'A resonant core that improves passive production.',
  'A precise orbit that reduces generator costs.',
  'A stellar engine that adds automatic tapping.'
];
const HOME_ICONS = ['✦', '◈', '⌘', '❖', '☼', '◇', '◎', '✧', '▣', '♫'];
const HOME_EXPANSION = HOME_EXPANSION_NAMES.map((name, index) => {
  const rarity = index % 13 === 0 ? 5 : index % 4 === 0 ? 4 : 3;
  const roleIndex = index % HOME_ROLES.length;
  const bonus = (rarity === 5 ? 0.12 : rarity === 4 ? 0.075 : 0.035) + (index % 5) * 0.005;
  return {
    id: 'home-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    name, rarity, role: HOME_ROLES[roleIndex], description: HOME_DESCRIPTIONS[roleIndex],
    perk: HOME_PERKS[roleIndex], bonus: Number(bonus.toFixed(3)),
    portrait: HOME_ICONS[index % HOME_ICONS.length]
  };
});

export const CHARACTER_DATABASE = Object.freeze([
  ...CORE_CHARACTER_DATABASE.map(item => ({ ...item, world: 'home' })),
  ...HOME_EXPANSION.map(item => ({ ...item, world: 'home' })),
  ...WORLD_CHARACTER_DATABASE
]);
