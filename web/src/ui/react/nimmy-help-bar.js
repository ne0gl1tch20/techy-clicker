import { createElement as h, useState } from 'react';
import { useTranslation } from 'react-i18next';

const TOPICS = [
  ['Home', 'home'],
  ['Upgrades', 'shop'],
  ['Daily objectives', 'objectives'],
  ['Wish', 'wishes'],
  ['Teams', 'team'],
  ['Worlds', 'worlds'],
  ['Events', 'events'],
  ['Achievements', 'achievements'],
  ['Production', 'production'],
  ['Settings', 'settings']
];

const SCREEN_HELP = {
  home: 'Your Home base is where you tap, buy generators, and grow production.',
  shop: 'Upgrades strengthen generators, tap power, and production.',
  wishes: 'Spend Gems on Wishes to discover characters and grow your collection.',
  team: 'Hire and train teammates to earn production bonuses.',
  worlds: 'Explore unlocked worlds and use prestige to grow stronger.',
  events: 'Explore event stories, activities, rewards, and seasonal shops.'
};

export const NIMMY_FAQS = [
  ['How generators produce points over time.', ['For each generator: owned count × base rate × 1.5^generator upgrade level × Prestige multiplier × Core income multiplier × Gem income multiplier × team income multiplier × Save Rank income multiplier. Core income is 1 + (Core income level × 0.20); Gem income is 1 + (Quantum Relay level × 0.08). Team automation is calculated separately as the fully boosted tap rate × the team’s automatic-tapping rate, then added to generator output.']],
  ['Why each next generator costs more and how MAX works.', ['Next price = base cost × growth factor^owned count × combined discounts. Discounts come from permanent Core efficiency, Market Lens, team bonuses and Save Rank. The final discount multiplier cannot fall below 0.5.']],
  ['The currencies and where they are used.', ['Gems are shared across worlds. They are used for Wishes, Gem Shop upgrades and the Objectives paid pass.']],
  ['Spend Gems to discover characters. Rates and pity are shown before every pull.', ['A single Wish costs 160 Gems. Ten Wishes cost 1,600 Gems. Base rates are 1% for 5-star, 9% for 4-star and 90% for 3-star characters.', 'Every 10th Wish guarantees a 4★ or higher character. A 5★ character is guaranteed by the 50th Wish.']],
  ['What happens when a Wish gives you a character you own.', ['The first copy adds the character to your collection. A duplicate grants fragments instead: 5 for a 3-star, 15 for a 4-star and 40 for a 5-star.']],
  ['How employees, characters, levels and slots work.', ['Expanding slots costs floor(2,500 × 2.15^(current slots − 2)). Promoting a member costs floor(500 × (next level)^2 × (1 + member base cost / 12,000)). Returning a member from Chill is free. You can store up to 12 presets per world. Presets save a roster arrangement. Teams are stored per world, so travelling also changes the active team.', 'Character levels are capped at 10. Each level costs 50 fragments. An active character’s base perk is multiplied by 1 + (character level × 0.10), so each level adds 10% of that character’s original perk. Owned characters can join the team only in their assigned world, and active character selection is saved separately for each world.']],
  ['What one tap is worth and which bonuses affect it.', ['A tap grants at least 1 point. The saved perClick value is multiplied by the Prestige multiplier, permanent Core tap upgrades, Gem tap upgrades, active team and character tap bonuses, and earned Save Rank tap perks. The result is rounded down.']],
  ['Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.', ['A season lasts 28 days. The reward track has 12 levels, each requiring 100 Objective EXP. Free level rewards are 5, 5, 10, 10, 15, 15, 20, 20, 25, 25, 30 and 40 Gems. The paid pass costs 1,000,000 Gems and unlocks rewards worth twice the free reward. Daily tasks cover check-in, 25 taps and 3 generator purchases. Weekly tasks cover 150 taps and 15 generator purchases.']],
  ['Daily objectives are: check in for 10 Gems and 20 EXP, tap 25 times for 5 Gems and 15 EXP, and buy 3 generators for 10 Gems and 20 EXP. Weekly objectives are: tap 150 times for 15 Gems and 60 EXP, and buy 15 generators for 25 Gems and 80 EXP. Completing a task makes its reward claimable. Daily check-in also updates the login streak.', ['Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.']],
  ['Prestige', ['Prestige also grants 1 Core and Save Rank EXP equal to 50 + (current Prestige count × 25). Cores are spent on permanent Core upgrades. Review the in-game confirmation before using Prestige because the active world economy is reset.']],
  ['Save Rank increases only when your EXP reaches the next threshold. Prestige does not directly set your rank.', ['EXP sources include tapping, active playtime, generator purchases, upgrades, team actions, minigames, daily rewards, event rewards, Wishes, achievements and Prestige. Every 25 taps can award 1 EXP, and each 5 minutes of active play can award 1 EXP. Daily caps include 10 EXP from tapping, 5 from active time, 15 from generator purchases, 10 each from tap and Gem upgrades, 20 from Core upgrades, 15 from team actions, 15 from minigames, 2 from daily rewards, 15 from event rewards and 10 from Wishes. Prestige and achievement rewards use their own claim rules. At Rank 120, each 1,000 excess EXP converts into 1 Gem.']],
  ['Offline earnings', ['Offline progress is capped at 8 hours.']]
];

export function NimmyHelpBarView({ page = 'home', onNavigate = () => {}, onClose = () => {} }) {
  const { t: translate } = useTranslation();
  const [showContext, setShowContext] = useState(false);
  const context = SCREEN_HELP[page] || 'I wonder what we will unlock next...';
  return h('section', { className: 'nimmy-help-bar', 'aria-label': translate('Help topics') },
    h('header', { className: 'nimmy-help-heading' },
      h('div', { className: 'nimmy-help-heading-copy' },
        h('strong', null, translate('Your little helper is on patrol!')),
        h('small', null, translate('I wonder what we will unlock next...'))
      ),
      h('button', { type: 'button', className: 'nimmy-help-close', onClick: onClose, 'aria-label': translate('Close help') }, translate('Close'))
    ),
    h('button', { type: 'button', className: 'nimmy-help-context-toggle', onClick: () => setShowContext(value => !value), 'aria-expanded': showContext }, translate('Help for this screen')),
    showContext ? h('p', { className: 'nimmy-help-context', role: 'status' }, translate(context)) : null,
    h('div', { className: 'nimmy-help-scroll', role: 'group', 'aria-label': translate('Help topics') },
      ...TOPICS.map(([label, destination]) => h('button', {
        type: 'button', className: 'nimmy-help-topic', key: destination,
        onClick: () => onNavigate(destination)
      }, h('span', null, translate(label)), h('span', { 'aria-hidden': 'true' }, '›'))),
      h('h4', { className: 'nimmy-help-faq-heading' }, translate('How this works')),
      ...NIMMY_FAQS.map(([question, answers], index) => h('details', { className: 'nimmy-help-faq', key: 'faq-' + index },
        h('summary', null, translate(question)),
        h('div', { className: 'nimmy-help-faq-answer' }, ...answers.map((answer, answerIndex) => h('p', { key: answerIndex }, translate(answer))))
      ))
    )
  );
}
