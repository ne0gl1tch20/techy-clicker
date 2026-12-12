# Techy Clicker 0.3.0 · Major Web Update

## Included

- Team management with six recruitable employees, individual perks and promotions up to level 20.
- Hiring capacity expands from two to eight slots.
- Employees, employee levels and expanded capacity persist through Prestige.
- Legacy saves receive safe defaults, while existing expanded capacity is preserved during save normalization.
- Statistics moves under More and Team receives its own primary navigation destination.
- Production breakdown includes generator production and automated employee tapping, and reconciles to the live production rate.
- Six seasonal presentations: Winter snow, Halloween bats and haunted glow, Summer bubbles and sun shimmer, New Year fireworks, Spring petals and Autumn leaves.
- Seasonal production bonus and visual effects remain independently configurable.
- Browser release version is 0.3.0. No APK rebuild is required for this web-only update.

## Validation

Automated validation covers hiring, costs, capacity expansion, employee upgrades, employee synergy, production calculations, Prestige retention, save normalization, seasonal selection and the production build.

## Post-deployment smoke checklist

- [ ] Open the published Web Play URL on a narrow mobile viewport.
- [ ] Confirm the Team tab is visible and Statistics is available from More.
- [ ] Hire an employee, promote them and expand hiring capacity.
- [ ] Reload and confirm the roster, employee levels and capacity remain.
- [ ] Trigger Prestige and confirm the team remains intact.
- [ ] Open Statistics and confirm the production rows add up to the displayed per-second rate.
- [ ] Switch through each seasonal event and confirm its distinct visual treatment.
- [ ] Confirm reduced-motion settings suppress continuous particle animations.
- [ ] Confirm the game remains usable offline after the initial page load.

The checklist is intentionally separate from automated CI results. A passing build does not claim that a physical-device smoke test was performed.
