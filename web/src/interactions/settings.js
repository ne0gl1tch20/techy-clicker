// Owns preference form initialization and settings change handlers.
export function setupSettingsInteractions({
  $, document, settings, getLanguages, t, setLanguage, saveSettings,
  setupProfileEditor, deleteDownloadedResources, setTapPulse,
  getCoreVisual, getPixi, renderLive, drawStage, playSoundTest
}) {
  setupProfileEditor();
    const languageSelect = $('#language-select');
    if (languageSelect) {
      languageSelect.innerHTML = '<option value="auto">' + t('Default') + '</option>' +
        getLanguages().map(({ code, nativeName }) => '<option value="' + code + '">' + nativeName + '</option>').join('');
      languageSelect.value = settings.language || 'auto';
      languageSelect.addEventListener('change', async () => {
        settings.language = languageSelect.value;
        setLanguage(settings.language);
        await saveSettings(settings);
      });
    }
    const soundTestValue = $('#sound-test-value');
    const updateSoundTestValue = value => {
      const normalized = ((Number(value) % 256) + 256) % 256;
      if (soundTestValue) soundTestValue.textContent = normalized.toString(16).toUpperCase().padStart(2, '0');
      return normalized;
    };
    let soundTestCode = 0;
    $('#sound-test-prev')?.addEventListener('click', () => { soundTestCode = updateSoundTestValue(soundTestCode - 1); });
    $('#sound-test-next')?.addEventListener('click', () => { soundTestCode = updateSoundTestValue(soundTestCode + 1); });
    $('#sound-test-play')?.addEventListener('click', () => playSoundTest?.(soundTestCode));
    $('#delete-game-resources')?.addEventListener('click', deleteDownloadedResources);
    document.documentElement.classList.toggle('amoled-mode', !!settings.amoled);
    for(const [key,id] of [['reducedMotion','reduced-motion'],['particles','particles'],['haptics','haptics'],['compact','compact'],['amoled','amoled']]){
      const input=$('#'+id);input.checked=!!settings[key];
      if(key==='reducedMotion')document.documentElement.classList.toggle('reduced-motion',!!settings.reducedMotion);
      input.addEventListener('change',async()=>{
        settings[key]=input.checked;
        await saveSettings(settings);
        if(key==='amoled') document.documentElement.classList.toggle('amoled-mode', !!settings.amoled);
        if(key==='reducedMotion'){
          document.documentElement.classList.toggle('reduced-motion',!!settings.reducedMotion);
          setTapPulse(0);
          getCoreVisual()?.scale.set(1);
          $('#tap-feedback-layer')?.replaceChildren();
          if(settings.reducedMotion) getPixi()?.ticker.stop();
          else getPixi()?.ticker.start();
        }
        renderLive();
        // Never rebuild Pixi while its parent screen is display:none.
        if((key==='reducedMotion'||key==='particles')&&!$('.home-screen')?.classList.contains('hidden')) drawStage();
      });
    }
}
