// Reusable seasonal story content. The event engine owns progression and persistence.
export const NARRATIVE_EVENT_STORIES = {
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
  }
};
