// Reusable seasonal story content. The event engine owns progression and persistence.
export const NARRATIVE_EVENT_STORIES = {

  valentine: {
    title: 'Hearts in Sync', character: 'Mira', role: 'Keeper of the Signal Garden',
    currency: 'Heart Bits', currencyIcon: '💗',
    badge: 'Signal Sweetheart', shop: [
      { id: 'valentine-badge', title: 'Heart Antenna', description: 'A little signal with a lot of heart.', icon: '💗', cost: 20 },
      { id: 'valentine-companion', title: 'Lovebug', description: 'A tiny friend for the signal garden.', icon: '🐞', cost: 30 }
    ],
    chapters: [
      { title: 'Reconnect the Heartline', dialogue: [
        'The Signal Garden has gone quiet. Every heart-shaped antenna has lost its glow.',
        'The garden runs on little signals sent between its lights. Could you help reconnect them?'
      ], quest: { title: 'Signal Boost', description: 'Purchase 3 generator upgrades.', metric: 'generatorUpgrades', target: 3, reward: 20 } },
      { title: 'Broadcast a Little Kindness', dialogue: [
        'There it is! The whole garden is glowing again, and the signals are reaching everyone.',
        'One last thing: a garden works best when its crew grows together. Let us strengthen the team!'
      ], quest: { title: 'Stronger Together', description: 'Reach 5 combined team levels.', metric: 'teamLevels', target: 5, reward: 35 } }
    ]
  },
  easter: {
    title: 'Egg Hunt at Dawn', character: 'Pipkin', role: 'Courier of the Spring Garden',
    currency: 'Egg Tokens', currencyIcon: '🥚',
    badge: 'Golden Egg Finder', shop: [
      { id: 'easter-badge', title: 'Golden Basket', description: 'A keepsake from the spring garden hunt.', icon: '🧺', cost: 20 },
      { id: 'easter-companion', title: 'Chick Buddy', description: 'A cheerful little garden companion.', icon: '🐥', cost: 30 }
    ],
    chapters: [
      { title: 'The Missing Map', dialogue: [
        'The spring egg hunt is ready, but the garden map has blown away!',
        'The trail markers are still here. Help me power the garden so we can find the path.'
      ], quest: { title: 'Build the Trail', description: 'Own 5 generators in total.', metric: 'generators', target: 5, reward: 20 } },
      { title: 'The Last Golden Egg', dialogue: [
        'We found the map! The golden egg is tucked beside the oldest bloom.',
        'The garden is almost ready for its visitors. Give it one final burst of power!'
      ], quest: { title: 'Power the Nest', description: 'Earn 5,000 lifetime Tech Points.', metric: 'lifetimePoints', target: 5000, reward: 35 } }
    ]
  },
  anniversary: {
    title: 'The First Signal', character: 'Byte', role: 'Curator of the Game Archive',
    currency: 'Memory Chips', currencyIcon: '💾',
    badge: 'Founding Technician', shop: [
      { id: 'anniversary-badge', title: 'First Build Badge', description: 'A keepsake from the very first release.', icon: '🏅', cost: 20 },
      { id: 'anniversary-companion', title: 'Pixel Pal', description: 'A tiny friend from the archive.', icon: '👾', cost: 30 }
    ],
    chapters: [
      { title: 'The Archive Wakes', dialogue: [
        'Welcome to the archive! The first Techy Clicker build is waiting, but its signal is fading.',
        'Every tap leaves a little history behind. Help me bring the old signal back to life!'
      ], quest: { title: 'Leave Your Mark', description: 'Tap the core 100 times.', metric: 'totalClicks', target: 100, reward: 20 } },
      { title: 'A Future Worth Building', dialogue: [
        'The archive is glowing again. Look at how far this little project has come!',
        'The next chapter belongs to everyone still building. Let us make one more lasting upgrade.'
      ], quest: { title: 'Build the Next Chapter', description: 'Purchase a Core upgrade.', metric: 'coreUpgrades', target: 1, reward: 35 } }
    ]
  },
  winter: {
    title: 'Christmas Wonderland', character: 'Santa Claus', role: 'Keeper of the Christmas Core',
    currency: 'Snowflakes', currencyIcon: '❄️',
    badge: 'Winter Helper', shop: [
      { id: 'winter-badge', title: "Santa's Workshop Badge", description: 'A little hat for a big helper.', icon: '🎅', cost: 20 },
      { id: 'winter-companion', title: 'Snow Buddy', description: 'A tiny friend for the snowy season.', icon: '☃️', cost: 30 }
    ],
    chapters: [
      { title: 'A Broken Christmas', dialogue: [
        'Ho ho ho! Wait... why is my Christmas Core offline?!',
        'The workshop has gone quiet and the delivery map is covered in errors.',
        'Could you help me restart the Core, little technician?'
      ], quest: { title: 'Small Data Center', description: 'Own 10 generators in total.', metric: 'generators', target: 10, reward: 20 } },
      { title: 'The Missing Presents', dialogue: [
        'The Core is glowing again! But the presents are still missing.',
        'The elves found gift tags scattered around the workshop. We can follow them!',
        'One last push and Christmas delivery can begin. Thank you for helping!'
      ], quest: { title: 'Five Digits', description: 'Earn 10,000 lifetime Tech Points.', metric: 'lifetimePoints', target: 10000, reward: 35 } }
    ]
  },
  halloween: {
    title: 'The Lantern Mystery', character: 'Marlow the Lantern Keeper', role: 'Keeper of Hollow Street',
    currency: 'Candies', currencyIcon: '🍬',
    badge: 'Lantern Keeper', shop: [
      { id: 'halloween-badge', title: 'Hollow Street Badge', description: 'A badge for solving the lantern mystery.', icon: '🏮', cost: 20 },
      { id: 'halloween-companion', title: 'Pumpkin Pal', description: 'A pocket-sized pumpkin companion.', icon: '🎃', cost: 30 }
    ],
    chapters: [
      { title: 'Lights Out on Hollow Street', dialogue: ['The lanterns have gone dark across Hollow Street.', 'Something has scattered their little ember stones.', 'Will you help me bring the glow back?'], quest: { title: 'Beyond the Reset', description: 'Prestige for the first time.', metric: 'prestige', target: 1, reward: 20 } },
      { title: 'The Friendly Phantom', dialogue: ['There you are! The lanterns are glowing again.', 'The phantom was only trying to find its way home.', 'Let us light the final lantern and welcome it back.'], quest: { title: 'Permanent Upgrade', description: 'Purchase a Core upgrade.', metric: 'coreUpgrades', target: 1, reward: 35 } }
    ]
  },
  summer: {
    title: 'The Great Summer Splash', character: 'Sunny', role: 'Festival Lifeguard',
    currency: 'Sun Tokens', currencyIcon: '☀️',
    badge: 'Wave Rider', shop: [
      { id: 'summer-badge', title: 'Sunny Beach Badge', description: 'A badge for powering the summer festival.', icon: '🌊', cost: 20 },
      { id: 'summer-companion', title: 'Beach Ball', description: 'A bright beach companion.', icon: '🏖️', cost: 30 }
    ],
    chapters: [
      { title: 'A Festival Without Power', dialogue: ['The beach festival is ready, but the power is out!', 'The wave machine needs a little extra energy.', 'Can you help us get the summer party started?'], quest: { title: 'Automation Online', description: 'Buy your first generator.', metric: 'generators', target: 1, reward: 20 } },
      { title: 'The Big Wave', dialogue: ['The wave machine is back! The beach is cheering.', 'One final wave will make this festival unforgettable.', 'Ready? Let us bring on the splash!'], quest: { title: 'Small Data Center', description: 'Own 10 generators in total.', metric: 'generators', target: 10, reward: 35 } }
    ]
  },
  newyear: {
    title: 'Countdown to Tomorrow', character: 'Pip the Firework Maker', role: 'New Year Celebration Crew',
    currency: 'Spark Tokens', currencyIcon: '✨',
    badge: 'Star Starter', shop: [
      { id: 'newyear-badge', title: 'Midnight Sky Badge', description: 'A badge for saving the countdown.', icon: '✨', cost: 20 },
      { id: 'newyear-companion', title: 'Sparkler', description: 'A tiny celebration to carry around.', icon: '🎇', cost: 30 }
    ],
    chapters: [
      { title: 'A Countdown Glitch', dialogue: ['The countdown clock is stuck!', 'Its star batteries have run completely flat.', 'Help me recharge them before midnight arrives.'], quest: { title: 'First Signal', description: 'Make your first Wish.', metric: 'wishes', target: 1, reward: 20 } },
      { title: 'A Sky Full of Stars', dialogue: ['The clock is ticking again. We made it!', 'The fireworks are ready, but the launch sequence needs power.', 'Let us send the new year off with a brilliant sky.'], quest: { title: 'Constellation Search', description: 'Make 10 Wishes.', metric: 'wishes', target: 10, reward: 35 } }
    ]
  },
  spring: {
    title: 'The Bloomlight Garden', character: 'Petal the Gardener', role: 'Guardian of the Bloomlight Garden',
    currency: 'Petals', currencyIcon: '🌸',
    badge: 'Bloom Keeper', shop: [
      { id: 'spring-badge', title: 'Bloomlight Garden Badge', description: 'A badge for bringing the garden back to life.', icon: '🌸', cost: 20 },
      { id: 'spring-companion', title: 'Petal Friend', description: 'A little flower companion.', icon: '🌼', cost: 30 }
    ],
    chapters: [
      { title: 'The Sleeping Garden', dialogue: ['The garden has not bloomed this spring.', 'Its Bloomlight crystal has lost its sparkle.', 'Could you help me wake the flowers?'], quest: { title: 'Permanent Upgrade', description: 'Purchase a Core upgrade.', metric: 'coreUpgrades', target: 1, reward: 20 } },
      { title: 'A Garden in Color', dialogue: ['Look! The first flowers are opening.', 'The old tree still needs one burst of Bloomlight.', 'Let us make the whole garden bloom together.'], quest: { title: 'Five Digits', description: 'Earn 10,000 lifetime Tech Points.', metric: 'lifetimePoints', target: 10000, reward: 35 } }
    ]
  },
  autumn: {
    title: 'The Golden Harvest', character: 'Rowan the Orchard Keeper', role: 'Keeper of the Golden Orchard',
    currency: 'Acorns', currencyIcon: '🍂',
    badge: 'Golden Gatherer', shop: [
      { id: 'autumn-badge', title: 'Golden Orchard Badge', description: 'A badge for saving the harvest.', icon: '🍂', cost: 20 },
      { id: 'autumn-companion', title: 'Acorn Friend', description: 'A tiny orchard companion.', icon: '🌰', cost: 30 }
    ],
    chapters: [
      { title: 'The Missing Harvest', dialogue: ['The orchard baskets are empty. What happened?', 'A gust scattered the golden harvest seeds.', 'Help me gather enough energy to find them.'], quest: { title: 'Small Data Center', description: 'Own 10 generators in total.', metric: 'generators', target: 10, reward: 20 } },
      { title: 'The Lantern Feast', dialogue: ['The harvest is safe and the orchard is glowing.', 'Now we can prepare the lantern feast.', 'One final burst of energy will light the celebration.'], quest: { title: 'Beyond the Reset', description: 'Prestige for the first time.', metric: 'prestige', target: 1, reward: 35 } }
    ]
  },
  lunarnewyear: { title:'Lanterns of Fortune', character:'Mei', role:'Keeper of the Lantern Gate', currency:'Lucky Coins', currencyIcon:'🧧', badge:'Lantern Keeper', shop:[{id:'lunarnewyear-badge',title:'Red Lantern',description:'A bright keepsake for a fresh beginning.',icon:'🏮',cost:20},{id:'lunarnewyear-companion',title:'Little Dragon',description:'A tiny festival companion.',icon:'🐉',cost:30}], chapters:[{title:'Light the First Lantern',dialogue:['The lantern path has gone dark. Can you help me light it again?','Every little spark brings the festival closer.'],quest:{title:'First Signal',description:'Make your first Wish.',metric:'wishes',target:1,reward:20}},{title:'A Lucky New Beginning',dialogue:['The lanterns are glowing from gate to gate!','Let us send the new year off with a brilliant wish.'],quest:{title:'Constellation Search',description:'Make 10 Wishes.',metric:'wishes',target:10,reward:35}}] },
  earthday: { title:'The Greener Circuit', character:'Terra', role:'Guardian of the Living Grid', currency:'Leaf Tokens', currencyIcon:'🍃', badge:'Green Grid Guardian', shop:[{id:'earthday-badge',title:'Living Grid Badge',description:'A keepsake for helping the planet bloom.',icon:'🌱',cost:20},{id:'earthday-companion',title:'Sprout Buddy',description:'A tiny friend for the greener circuit.',icon:'🌿',cost:30}], chapters:[{title:'Restore the Garden Grid',dialogue:['The garden grid has lost its power. The seedlings need our help.','A little energy can help this place grow again.'],quest:{title:'Small Data Center',description:'Own 10 generators in total.',metric:'generators',target:10,reward:20}},{title:'A World in Bloom',dialogue:['Look at the new growth! The garden is alive again.','One final boost will light the whole green grid.'],quest:{title:'Five Digits',description:'Earn 10,000 lifetime Tech Points.',metric:'lifetimePoints',target:10000,reward:35}}] },
  worldmusic: { title:'The Rhythm Relay', character:'Echo', role:'Conductor of the Sound Garden', currency:'Beat Notes', currencyIcon:'🎵', badge:'Rhythm Keeper', shop:[{id:'worldmusic-badge',title:'Soundwave Badge',description:'A keepsake from the great rhythm relay.',icon:'🎼',cost:20},{id:'worldmusic-companion',title:'Note Sprite',description:'A tiny musical companion.',icon:'🎶',cost:30}], chapters:[{title:'Find the First Beat',dialogue:['The Sound Garden has fallen silent. Its rhythm relay needs power.','Can you help us bring the beat back?'],quest:{title:'Signal Boost',description:'Purchase 3 generator upgrades.',metric:'generatorUpgrades',target:3,reward:20}},{title:'A World in Harmony',dialogue:['The rhythm is back, and every corner is singing!','Let us finish with one more powerful note.'],quest:{title:'Stronger Together',description:'Reach 5 combined team levels.',metric:'teamLevels',target:5,reward:35}}] },
  friendship: { title:'The Together Trail', character:'Pip & Poppy', role:'Hosts of the Friendship Festival', currency:'Friendship Pins', currencyIcon:'🧡', badge:'Forever Connected', shop:[{id:'friendship-badge',title:'Friendship Knot',description:'A keepsake from the Together Trail.',icon:'🧡',cost:20},{id:'friendship-companion',title:'Buddy Bot',description:'A little pal for every adventure.',icon:'🤖',cost:30}], chapters:[{title:'Reconnect the Trail',dialogue:['The festival trail has split into tiny paths. Nobody can find their friends.','Let us power the trail markers and bring everyone together.'],quest:{title:'Build the Trail',description:'Own 5 generators in total.',metric:'generators',target:5,reward:20}},{title:'Better Together',dialogue:['Everyone has found their way back! The festival is full of laughter.','One last team effort will light the friendship lantern.'],quest:{title:'Stronger Together',description:'Reach 5 combined team levels.',metric:'teamLevels',target:5,reward:35}}] }
};
