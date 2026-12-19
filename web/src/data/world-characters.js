// Dedicated world-exclusive Wish pools. Character names remain proper names; descriptions use shared localized copy.
const roles = ['Tap', 'Production', 'Efficiency', 'Automation'];
const perks = ['tap', 'income', 'discount', 'auto'];
const descriptions = [
  'A focused signal that strengthens every tap.',
  'A resonant core that improves passive production.',
  'A precise orbit that reduces generator costs.',
  'A stellar engine that adds automatic tapping.'
];
const candyNames = ["Bonbon","Toffee","Lollipop","Gumdrop","Marzipan","Truffle","Caramel","Peaches","Jellybean","Sundae","Cupcake","Macaron","Taffy","Cookie","Crumble","Praline","Sugarplum","Cherry","Vanilla","Cocoa","Butterscotch","Licorice","Marshmallow","Fudge","Churro","Donut","Pudding","Shortcake","Melody","Sprinkle","Glaze","Whimsy","Peppermint","Blossom","Bubblegum","Apricot","Plum","Kiwi","Mango","Strawberry","Blueberry","Raspberry","Lemon","Lime","Melon","Cotton","Candyfloss","Starfruit","Honeycomb","Maple","Waffle","Pancake","Creampuff","Bonbonette","Velvet","Sherbet","Parfait","Confetti","Twinkle","Poprock","Pixie","Snickerdoodle","Marble","Sweetpea","Caraway", "Nougatine", "Gumdropper", "Bonbonio", "Sugarbell", "Frosting", "Cinnabun", "Pocky", "Mochi", "Panna", "Dulcetta", "Caramella", "Jellydrop", "Choclette", "Saffron", "Meringue", "Biskit", "Truffletta", "Fizzpop", "Lolly", "Pipsqueak", "Sweetroll", "Crumblet", "Creamsicle", "Sorbet", "Gelato", "Tiramisu", "Cannoli", "Biscotti", "Eclair", "Beignet", "Baklava", "Dango", "Taiyaki", "Yuzu", "Lychee", "Guava", "Papaya", "Dragonfruit", "Tangerine", "Clementine", "Mulberry", "Elderberry", "Cranberry", "Gooseberry", "Persimmon", "Figgy", "Date", "Almond", "Pistachio", "Hazelnut"];
const cosmicNames = ["Andromeda","Quasar","Nebula","Pulsar","Stellar","Galatea","Callisto","Europa","Titania","Miranda","Io","Elara","Hyperion","Atlas","Janus","Theia","Aether","Zenon","Altair","Vega","Sirius","Deneb","Arcturus","Capella","Regulus","Spica","Antares","Proxima","Kepler","Tycho","Cassini","Hubble","Chandra","Curie","Einstein","Newton","Galileo","Copernicus","Celeste","Solara","Lunara","Astoria","Novaris","Orionis","Seren","Polaris","Equinox","Zenith","Aurora","Stardust","Comet","Orbit","Gravity","Photon","Plasma","Helix","Corona","Eventide","Darkstar","Voidling","Starling","Cosmica","Astrid","Lyric","Noctis", "Aquila", "Bellatrix", "Betelgeuse", "Rigel", "Denebola", "Alcyone", "Maia", "Electra", "Taygeta", "Celaeno", "Merope", "Pleione", "Zosma", "Alhena", "Markab", "Mirach", "Alpheratz", "Scheat", "Rasalhague", "Izar", "Mizar", "Alcor", "Dubhe", "Merak", "Phecda", "Megrez", "Alioth", "Muphrid", "Hadar", "Acrux", "Gacrux", "Mimosa", "Shaula", "Lesath", "Sargas", "Kaus", "Nunki", "Ascella", "Albireo", "Sadr", "Gienah", "Ruchbah", "Caph", "Alderamin", "Errai", "Kochab", "Pherkad", "Thuban", "Rastaban", "Eltanin"];
const candyIcons = ["🍬","🍭","🍫","🍩","🍪","🧁","🍰","🎂","🍡","🍥","🍦","🍨","🍧","🍮","🍯","🥞","🧇","🍓","🍒","🍑","🍊","🍋","🍍","🥝","🫐","🍇","🍉","🍈","🍎","🍏","🍐","🥥","🥛","🍿","🧋","🍵","🥧","🥮","🍘","🍙","🍚","🍛","🍠","🥨","🥐","🥯","🥖","🧀","🍞","🧇","🧁","🍭","🍬","🍫","🍪","🍮","🍯","🍓","🍒","🍑","🍊","🍋","🍍","🍈"];
const cosmicIcons = ["🌌","🌠","🌟","⭐","✨","☄️","🪐","🌙","🌑","🌒","🌓","🌔","🌕","🌖","🌗","🌘","🌚","🌛","🌜","🌝","🌞","🌍","🌎","🌏","🌐","💫","🔭","🛰️","🚀","🛸","🌃","🪄","⚛️","☀️","🌤️","🌫️","🌈","🔮","🧿","🌀","💠","🔷","🔹","🌌","🌠","🌟","⭐","✨","☄️","🪐","🌙","🛰️","🚀","🛸","⚛️","🔭","💫","🌀","💠","🌍","🌎","🌏","🌑","🌕","🌠"];
function buildPool(world, names, icons) {
  return names.map((name, index) => {
    const rarity = index % 13 === 0 ? 5 : index % 4 === 0 ? 4 : 3;
    const roleIndex = index % 4;
    const bonus = (rarity === 5 ? 0.12 : rarity === 4 ? 0.075 : 0.035) + (index % 5) * 0.005;
    return {
      id: world + '-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name, world, rarity, role: roles[roleIndex],
      description: descriptions[roleIndex],
      perk: perks[roleIndex], bonus: Number(bonus.toFixed(3)), portrait: icons[index % icons.length]
    };
  });
}
export const WORLD_CHARACTER_DATABASE = Object.freeze([
  ...buildPool('candy', candyNames, candyIcons),
  ...buildPool('cosmic', cosmicNames, cosmicIcons)
]);
