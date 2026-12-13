// Owns player-profile preview, avatar/banner selection and profile editing.
export function createProfileInteractions({ $, document, FileReader, alert, getLauncherProfile, updateLauncherProfile, toast }) {
  const renderProfileEditor = () => {
    const profile = getLauncherProfile(); if (!profile) return;
      const name = $('#profile-display-name'), bio = $('#profile-bio'), avatar = $('#profile-preview-avatar'), previewName = $('#profile-preview-name'), id = $('#profile-account-id'), preview = $('#profile-preview'), photo = $('#profile-photo-preview');
      if (!name || !avatar || !previewName || !id || !preview) return;
      name.value = profile.displayName || '';
      if (bio) bio.value = profile.bio || '';
      avatar.textContent = profile.avatar || '◈';
      previewName.textContent = profile.displayName || 'Player';
      id.textContent = profile.accountId || '';
      preview.dataset.banner = profile.banner || 'aurora';
      if (photo) {
        photo.dataset.profilePicture = profile.profilePicture || '';
        photo.dataset.removed = 'false';
        photo.src = profile.profilePicture || '';
        photo.classList.toggle('hidden', !profile.profilePicture);
        avatar.classList.toggle('hidden', !!profile.profilePicture);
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
