import test from 'node:test';
import assert from 'node:assert/strict';
import { NIMMY_FAQS } from '../src/ui/react/nimmy-help-bar.js';
import { createNimmyDialoguePicker, NIMMY_DIALOGUE_POOLS } from '../src/ui/nimmy-pet.js';
import { readFile } from 'node:fs/promises';

const pet = await readFile(new URL('../src/ui/nimmy-pet.js', import.meta.url), 'utf8');
const tutorial = await readFile(new URL('../src/ui/nimmy-tutorial.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const gameplay = await readFile(new URL('../src/interactions/gameplay.js', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles/18-nimmy-pet.css', import.meta.url), 'utf8');
const helpBar = await readFile(new URL('../src/ui/react/nimmy-help-bar.js', import.meta.url), 'utf8');
const homeStyles = await readFile(new URL('../src/styles/05-home-gameplay.css', import.meta.url), 'utf8');

test('Nimmy tutorial and Home pet share one detailed SVG character asset', () => {
  assert.match(pet, /export const NIMMY_SVG/);
  assert.match(pet, /#69d9c0/, 'the dynamic mascot body must have a direct mint fill');
  assert.doesNotMatch(pet, /url\(#nimmy|id="nimmy/, 'dynamic SVG instances must not depend on duplicate document-wide paint IDs');
  assert.match(tutorial, /import \{ NIMMY_SVG \} from '\.\/nimmy-pet\.js'/);
  assert.match(tutorial, /nimmy-tutorial-mascot.*\+ NIMMY_SVG/s);
  assert.match(html, /tutorial-library-mascot[^>]*>\s*<svg[^>]*nimmy-svg/s);
});

test('Nimmy becomes a Home-only pet after tutorial completion and is hidden during the walkthrough', () => {
  assert.match(html, /id="nimmy-pet-habitat"/);
  assert.match(main, /createNimmyPet/);
  assert.match(main, /nimmyPet\.mount\(\)/);
  assert.match(pet, /completedTutorial\(\)/);
  assert.match(pet, /isInitialSetupComplete\(\)/, 'a completed launcher profile should unlock Nimmy for existing saves');
  assert.match(pet, /localStorage\.setItem\(UNLOCK_KEY, 'true'\)/, 'existing players should keep the unlock after the first visit');
  assert.match(pet, /nimmy-tutorial-started/);
  assert.match(pet, /nimmy-tutorial-closed/);
  assert.match(pet, /pageIsHome\(\)/);
  assert.match(styles, /#nimmy-pet-habitat\{position:absolute[^}]*bottom:100%/);
});

test('Nimmy wanders, reacts to taps, and offers contextual helper bubbles', () => {
  assert.match(pet, /const move = \(\) =>/);
  assert.match(pet, /is-walking/);
  assert.match(pet, /const onPetTap/);
  assert.match(pet, /createNimmyDialoguePicker/);
  assert.match(pet, /pickFromPool\('tap', TAP_LINES\)/);
  assert.match(pet, /pickFromPool\('event:' \+ pool/);
  assert.doesNotMatch(pet, /ALL_DIALOGUE_LINES|usedDialogueLines/);
  assert.match(pet, /EVENT_LINES/);
  assert.ok(pet.includes("message !== 'Need something? I am all ears!'"));
  assert.match(pet, /objective-claimed/);
  assert.match(pet, /achievement-unlocked/);
  assert.match(pet, /generator-purchased/);
  assert.match(gameplay, /new CustomEvent\(action\.type === 'generator-buy' \? 'generator-purchased' : 'upgrade-purchased'/);
  assert.match(gameplay, /new CustomEvent\('objective-claimed'/);
  assert.match(gameplay, /new CustomEvent\('wish-completed'/);
  assert.match(main, /new CustomEvent\('achievement-unlocked'/);
  assert.match(styles, /@keyframes nimmy-waddle/);
  assert.match(styles, /@keyframes nimmy-boop/);
});

test('Nimmy keeps idle, tap and each game-event dialogue pool completely separate', () => {
  const pick = createNimmyDialoguePicker(() => 0);
  const taps = ['Boop!', 'Hehe!'];
  const purchases = ['Upgrade one!', 'Upgrade two!'];
  const idle = ['Just wandering!'];
  assert.equal(pick('tap', taps), 'Boop!');
  assert.equal(pick('tap', taps), 'Hehe!');
  assert.equal(pick('tap', taps), 'Boop!', 'a pool may cycle only through its own lines');
  assert.equal(pick('event:purchase', purchases), 'Upgrade one!');
  assert.equal(pick('event:purchase', purchases), 'Upgrade two!');
  assert.equal(pick('idle', idle), 'Just wandering!');
  assert.equal(pick('tap', taps), 'Hehe!', 'using another pool must not reset or consume tap lines');
  assert.equal(pick('event:objective', ['Goal complete!']), 'Goal complete!');
  assert.equal(pick('event:purchase', purchases), 'Upgrade one!', 'purchase chatter must not borrow objective or tap lines');
});


test('Nimmy production dialogue pools contain 5–10 unique lines and do not repeat before cycling', () => {
  for (const [name, lines] of Object.entries(NIMMY_DIALOGUE_POOLS)) {
    assert.ok(lines.length >= 5 && lines.length <= 10, name + ' must contain 5–10 lines');
    assert.equal(new Set(lines).size, lines.length, name + ' must not contain duplicate lines');
    const pick = createNimmyDialoguePicker(() => 0);
    const firstCycle = lines.map(() => pick(name, lines));
    assert.equal(new Set(firstCycle).size, lines.length, name + ' repeated before exhausting its pool');
  }
});

test('Nimmy animation respects reduced motion and cleans up timers/listeners', () => {
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.match(pet, /const destroy = \(\) =>/);
  assert.match(pet, /observer\?\.disconnect\(\)/);
});

test('Nimmy SVG hosts size the inline character instead of clipping it to text metrics', () => {
  assert.match(styles, /\.nimmy-tutorial-mascot \.nimmy-svg,\.tutorial-library-mascot \.nimmy-svg\{display:block;flex:0 0 auto;width:100%;height:100%/);
});

const nimmyDialogue = [
  'Psst! I live here now. Tap me!',
  'Your little helper is on patrol!',
  'The machines are doing great. Keep growing!',
  'I like this spot. Great view of the upgrades!',
  'Need a tiny reminder? I am right here!',
  'You can tap me whenever you need a boost.',
  'A little progress is still progress!',
  'I wonder what we will unlock next...',
  'Stretch break! Even tiny pets need one.',
  'Your generators never sleep. I sometimes do.',
  'New machinery! I love shiny upgrades.',
  'You finished a goal! That deserves a tiny celebration!',
  'A new milestone! I saw that!',
  'A new friend? Tell me who you found!',
  'A whole new world to explore. Let us go!',
  'Fresh start, bigger dreams. You have got this!',
  'Welcome back! Your machines kept working.',
  'Hehe! That tickles!',
  'Boop! I am listening!',
  'You found my happy spot!',
  'Need something? I am all ears!',
  'Tiny high-five!',
  'Need a hand?',
  "Choose a topic and I'll help you out.",
  'Help for this screen',
  'Your Home base is where you tap, buy generators, and grow production.',
  'Upgrades strengthen generators, tap power, and production.',
  'Spend Gems on Wishes to discover characters and grow your collection.',
  'Hire and train teammates to earn production bonuses.',
  'Explore unlocked worlds and use prestige to grow stronger.',
  'Explore event stories, activities, rewards, and seasonal shops.',
  'Close help',
  'Help topics',
 
  "Nice. You made your first Tech Points.",
  "Buy your first generator.",
  "Browse generator tiers, ownership and live production",
  "A reliable stream of tech points.",
  "Generators owned",
  "Gem upgrade purchased",
  "Permanent upgrade installed",
  "Character upgraded",
  "Core upgrades",
  "Permanent Upgrade",
  "Tap power +15%",
  "Tap power +5%",
  "+10% manual tap power per level.",
  "+25% manual tap power per level.",
  "Manual tapping",
  "A new daily check-in reward is ready. Open Objectives to claim it.",
  "Daily reward ready",
  "Complete milestones, then claim both rewards when you are ready.",
  "Reward added to your Gem wallet.",
  "Claim your reward today and keep your streak alive.",
  "Achievements completed",
  "Achievement categories and milestones",
  "Milestones, claimable rewards and Save Rank EXP.",
  "Achievements claimed",
  "Achievements, reward ready to claim",
  "Add a new character to your collection.",
  "New character",
  "Make your first Wish.",
  "Collection and wishes",
  "Spend Gems on Wishes to discover characters and grow your collection.",
  "A bright world of sweets, colorful production and new discoveries.",
  "Explore planets, unlock new worlds and travel between their independent economies",
  "Candy World",
  "Cosmic World",
  "New worlds become available as this save reaches higher Save Ranks.",
  "Prestige complete · +1 Core",
  "Prestige for the first time.",
  "Grow production, then reset for Cores and permanent upgrades.",
  "Confirm Prestige?",
  "Prestige resets your current production run. Review the effects before confirming.",
  "Offline earnings",
  "Offline progress is capped at 8 hours.",
  "Offline production and saving",
  "offline TP",];
const nimmyMenuLabels = ['Home', 'Upgrades', 'Daily objectives', 'Wish', 'Teams', 'Worlds', 'Events', 'Achievements', 'Production', 'Settings', 'Close'];
const localeCodes = ['en', 'id', 'pl', 'ms', 'nl', 'tr', 'de', 'es', 'it', 'ko', 'fr', 'ja', 'vi', 'ar', 'fil', 'uk', 'ru', 'hi', 'th', 'bn', 'zh-TW', 'zh-CN', 'pt-BR'];

test('all Nimmy pet bubbles are localized in every supported locale', async () => {
  assert.match(pet, /bubble\.textContent = t\(message\)/);
  for (const locale of localeCodes) {
    const dictionary = JSON.parse(await readFile(new URL('../src/locales/' + locale + '.json', import.meta.url), 'utf8'));
    for (const phrase of nimmyDialogue) {
      assert.ok(Object.hasOwn(dictionary, phrase), locale + ' is missing Nimmy dialogue: ' + phrase);
      if (locale !== 'en') assert.notEqual(dictionary[phrase], phrase, locale + ' still uses English for: ' + phrase);
    }
  }
});


test('five Nimmy taps open the React help dock and closing it restores wandering', () => {
  assert.match(pet, /tapCount >= 5/);
  assert.match(pet, /helpOpen = true/);
  assert.match(pet, /window\.dispatchEvent\(new CustomEvent\('nimmy-help-open'/);
  assert.match(pet, /window\.addEventListener\('nimmy-help-closed'/);
  assert.match(pet, /if \(active && pageIsHome\(\)\) \{ move\(\); scheduleChatter\(\); \}/);
  assert.match(main, /NimmyHelpBarView/);
  assert.match(main, /setNimmyHelpDock\(true\)/);
  assert.match(main, /setNimmyHelpDock\(false\)/);
  assert.match(helpBar, /nimmy-help-scroll/);
  assert.match(helpBar, /onNavigate\(destination\)/);
});

test('Nimmy help exposes scrollable contextual destinations without replacing the React quick-bar root', () => {
  assert.match(helpBar, /SCREEN_HELP/);
  assert.match(helpBar, /useTranslation/);
  assert.match(styles, /\.nimmy-pet\.is-help-open/);
  assert.match(styles, /transition:left 1\.15s/);
  assert.match(pet, /const leftSpace/);
  assert.match(pet, /const rightSpace/);
  assert.match(pet, /const onLeft = leftSpace > rightSpace/);
});


test('Nimmy help navigation labels are registered in every supported locale', async () => {
  for (const locale of localeCodes) {
    const dictionary = JSON.parse(await readFile(new URL('../src/locales/' + locale + '.json', import.meta.url), 'utf8'));
    for (const label of nimmyMenuLabels) {
      assert.ok(Object.hasOwn(dictionary, label), locale + ' is missing Nimmy help topic label: ' + label);
    }
  }
});


test('Nimmy help speaks in her own voice and includes a broad, scrollable FAQ', () => {
  assert.doesNotMatch(helpBar, /Need a hand\?/);
  assert.match(helpBar, /Your little helper is on patrol!/);
  assert.match(helpBar, /I wonder what we will unlock next/);
  assert.match(helpBar, /export const NIMMY_FAQS = \[/);
  assert.ok((helpBar.match(/\['(?:How|What|Why|The|Spend|Daily|Save|Offline)/g) || []).length >= 10, 'Nimmy should offer at least ten common player questions');
  assert.match(helpBar, /nimmy-help-faq-answer/);
  assert.match(helpBar, /translate\(question\)/);
  assert.match(homeStyles, /\.nimmy-help-faq\{/);
});


test('Nimmy FAQ questions and answers are translated in every supported locale', async () => {
  assert.equal(NIMMY_FAQS.length, 12);
  for (const locale of localeCodes) {
    const dictionary = JSON.parse(await readFile(new URL('../src/locales/' + locale + '.json', import.meta.url), 'utf8'));
    for (const [question, answers] of NIMMY_FAQS) {
      assert.ok(Object.hasOwn(dictionary, question), locale + ' is missing Nimmy FAQ question: ' + question);
      if (locale !== 'en' && question !== 'Prestige') assert.notEqual(dictionary[question], question, locale + ' has an untranslated FAQ question: ' + question);
      for (const answer of answers) {
        assert.ok(Object.hasOwn(dictionary, answer), locale + ' is missing Nimmy FAQ answer: ' + answer);
        if (locale !== 'en') assert.notEqual(dictionary[answer], answer, locale + ' has an untranslated FAQ answer: ' + answer);
      }
    }
  }
});
