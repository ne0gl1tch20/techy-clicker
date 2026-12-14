// Owns player-profile preview, avatar/banner selection and profile editing.
const MAX_PROFILE_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_PROFILE_DATA_URL_CHARS = 4 * 1024 * 1024;

function compressProfileImage(file, document, FileReader, onload, onerror) {
  const reader = new FileReader();
  reader.onload = () => {
    const image = document.createElement('img');
    image.onload = () => {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) { onerror(new Error('Image compression is unavailable on this device.')); return; }
      let scale = Math.min(1, 1440 / Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height));
      let dataUrl = '';
      for (let attempt = 0; attempt < 5; attempt++) {
        canvas.width = Math.max(1, Math.round((image.naturalWidth || image.width) * scale));
        canvas.height = Math.max(1, Math.round((image.naturalHeight || image.height) * scale));
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const quality = Math.max(0.5, 0.84 - attempt * 0.08);
        dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length <= MAX_PROFILE_DATA_URL_CHARS) break;
        scale *= 0.78;
      }
      if (dataUrl.length > MAX_PROFILE_DATA_URL_CHARS) { onerror(new Error('This image could not be compressed enough to store safely. Try a smaller image.')); return; }
      onload(dataUrl);
    };
    image.onerror = () => onerror(new Error('Could not decode that image. Try another file.'));
    image.src = String(reader.result || '');
  };
  reader.onerror = () => onerror(new Error('Could not read that image. Try another file.'));
  reader.readAsDataURL(file);
}
export function createProfileInteractions({ $, document, FileReader, alert, getLauncherProfile, getLauncherProfilePicture, updateLauncherProfile, toast }) {
  const renderProfileEditor = async () => {
    const profile = getLauncherProfile(); if (!profile) return;
      const name = $('#profile-display-name'), bio = $('#profile-bio'), avatar = $('#profile-preview-avatar'), previewName = $('#profile-preview-name'), id = $('#profile-account-id'), preview = $('#profile-preview'), photo = $('#profile-photo-preview');
      if (!name || !avatar || !previewName || !id || !preview) return;
      name.value = profile.displayName || '';
      if (bio) bio.value = profile.bio || '';
      avatar.textContent = profile.avatar || '◈';
      previewName.textContent = profile.displayName || 'Player';
      id.textContent = profile.accountId || '';
      const copyButton = $('#profile-account-id-copy');
      if (copyButton && !copyButton.dataset.bound) {
        copyButton.dataset.bound = 'true';
        copyButton.addEventListener('click', async () => {
          try {
            if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(profile.accountId || '');
            else {
              const field = document.createElement('textarea');
              field.value = profile.accountId || ''; field.setAttribute('readonly', '');
              document.body.append(field); field.select();
              const copied = document.execCommand('copy'); field.remove();
              if (!copied) throw new Error('Clipboard access is unavailable.');
            }
            copyButton.textContent = '✓';
            copyButton.setAttribute('aria-label', 'Account ID copied');
            copyButton.title = 'Copied';
            toast('Account ID copied');
          } catch (error) { alert('Could not copy account ID: ' + (error.message || String(error))); }
        });
      }
      preview.dataset.banner = profile.banner || 'aurora';
      if (photo) {
        photo.dataset.profilePicture = '';
        photo.dataset.removed = 'false';
        photo.src = '';
        photo.classList.add('hidden');
        avatar.classList.remove('hidden');
        const picture = await getLauncherProfilePicture();
        // A late IndexedDB read must not overwrite a newer user selection.
        if (photo.dataset.removed !== 'true' && !photo.dataset.profilePicture) {
          photo.dataset.profilePicture = picture;
          photo.src = picture;
          photo.classList.toggle('hidden', !picture);
          avatar.classList.toggle('hidden', !!picture);
        }
      }
      document.querySelectorAll('[data-profile-avatar]').forEach(button => button.classList.toggle('selected', button.dataset.profileAvatar === (profile.avatar || '◈')));
      document.querySelectorAll('[data-profile-banner]').forEach(button => button.classList.toggle('selected', button.dataset.profileBanner === (profile.banner || 'aurora')));
  };
  const setupProfileEditor = () => {
    $('#profile-display-name')?.addEventListener('input', event => { $('#profile-preview-name').textContent = event.target.value.trim() || 'Player'; });
      document.querySelectorAll('[data-profile-avatar]').forEach(button => button.addEventListener('click', () => { document.querySelectorAll('[data-profile-avatar]').forEach(item => item.classList.toggle('selected', item === button)); const photo = $('#profile-photo-preview'); if (!photo?.dataset.profilePicture) $('#profile-preview-avatar').textContent = button.dataset.profileAvatar; }));
      document.querySelectorAll('[data-profile-banner]').forEach(button => button.addEventListener('click', () => { document.querySelectorAll('[data-profile-banner]').forEach(item => item.classList.toggle('selected', item === button)); $('#profile-preview').dataset.banner = button.dataset.profileBanner; }));
      $('#profile-picture-input')?.addEventListener('change', event => {
        const file = event.target.files?.[0]; if (!file) return;
        if (!file.type.startsWith('image/')) { alert('Choose an image file.'); event.target.value = ''; return; }
        if (file.size > MAX_PROFILE_UPLOAD_BYTES) { alert('Choose an image no larger than 10 MB.'); event.target.value = ''; return; }
        compressProfileImage(file, document, FileReader, dataUrl => {
          const photo = $('#profile-photo-preview');
          photo.dataset.profilePicture = dataUrl;
          photo.dataset.removed = 'false';
          photo.src = dataUrl;
          photo.classList.remove('hidden');
          $('#profile-preview-avatar').classList.add('hidden');
          // Choosing a picture saves it immediately; the form's Save button remains
          // available for name, bio, avatar and banner edits.
          const current = getLauncherProfile();
          updateLauncherProfile({
            displayName: $('#profile-display-name')?.value || current?.displayName,
            bio: $('#profile-bio')?.value ?? current?.bio ?? '',
            profilePicture: dataUrl,
            avatar: document.querySelector('[data-profile-avatar].selected')?.dataset.profileAvatar || current?.avatar,
            banner: document.querySelector('[data-profile-banner].selected')?.dataset.profileBanner || current?.banner
          }).then(() => toast('Profile picture saved')).catch(error => alert('Profile picture could not be saved: ' + (error.message || String(error))));
        }, error => { alert(error.message || 'Could not read that image. Try another file.'); event.target.value = ''; });
      });
      $('#profile-picture-remove')?.addEventListener('click', () => {
        const photo = $('#profile-photo-preview');
        photo.dataset.profilePicture = '';
        photo.dataset.removed = 'true';
        photo.removeAttribute('src');
        photo.classList.add('hidden');
        $('#profile-preview-avatar').classList.remove('hidden');
      });
      $('#profile-edit-form')?.addEventListener('submit', async event => {
        event.preventDefault();
        const profile = getLauncherProfile(), photo = $('#profile-photo-preview');
        try {
          await updateLauncherProfile({
            displayName: $('#profile-display-name').value,
            bio: $('#profile-bio')?.value || '',
            profilePicture: photo?.dataset.removed === 'true' ? '' : (photo?.dataset.profilePicture || profile?.profilePicture || ''),
            avatar: document.querySelector('[data-profile-avatar].selected')?.dataset.profileAvatar || profile?.avatar,
            banner: document.querySelector('[data-profile-banner].selected')?.dataset.profileBanner || profile?.banner
          });
          toast('Profile updated');
          renderProfileEditor();
        } catch (error) { alert(error.message); }
      });
      renderProfileEditor();
  };
  return { renderProfileEditor, setupProfileEditor };
}
