# Wish 3D Cinematic Improvements

> Planning notes for tomorrow. No implementation changes are included in this document.

Repository: `ne0gl1tch20/techy-clicker`  
Primary file: `web/src/ui/wish-cinematic.js`

## Keep the current architecture

- Keep the existing Three.js renderer and 3D observation chamber.
- Keep Wish mechanics, rates, pity, character collection, rewards, and save data unchanged.
- Keep the CSS fallback and reduced-motion support.
- Do not replace the cinematic with a video or a CSS-only animation.

## Reliability fixes

1. **Preserve the fallback during initialization.** The current code removes the CSS fallback elements after WebGL renderer creation. If a later scene setup step fails, the fallback class is enabled but its elements may already be gone. Remove fallback elements only after the 3D scene has initialized successfully, or restore them on failure.
2. **Clean up partial initialization.** If scene setup throws before `sceneCleanup` is assigned, dispose of any renderer, geometries, materials, observers, and animation frames already created.
3. **Handle page visibility.** Pause or reduce rendering while the app is backgrounded, then resume safely when it becomes visible again.

## Mobile performance

- Review the 1.5 device-pixel-ratio cap and antialiasing on mobile GPUs.
- Avoid unnecessary per-frame allocations and geometry updates where practical.
- Keep particle and trail effects efficient.
- Ensure cleanup runs when the reveal is skipped, closed, or transitions to the summary.

## Cinematic improvements

Make the transition from the incoming star to the character reveal feel more impactful:

1. A controlled flash at the moment the star reaches the Tech Core.
2. A short, restrained camera shake.
3. A radial energy burst or particle pulse from the Core.
4. A brief transition into the character card reveal.

Keep effects readable and avoid excessive brightness or motion. Respect the reduced-motion setting.

## Suggested implementation order

1. Fix initialization fallback and partial-failure cleanup.
2. Add visibility-aware rendering and verify all exit paths clean up correctly.
3. Tune mobile rendering performance.
4. Add the Core impact and character-transition effects.
5. Test normal WebGL, WebGL failure fallback, reduced motion, single wishes, ten-pulls, skip, close, and summary flows.

## Acceptance checks

- A WebGL initialization failure still shows a complete CSS fallback.
- No animation loop or WebGL resources remain after closing or skipping.
- Backgrounding the app does not wastefully render continuously.
- Existing Wish results, pity, rewards, and collection data behave exactly as before.
- The cinematic remains usable on mobile devices and with reduced motion enabled.
