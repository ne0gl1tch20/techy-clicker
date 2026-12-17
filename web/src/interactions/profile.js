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
export function createProfileInteractions({ document, FileReader, alert, getLauncherProfile, getLauncherProfilePicture, updateLauncherProfile, toast, onModel }) {
  const renderProfileEditor = async () => {
    const profile = getLauncherProfile();
    if (!profile) return;
    const picture = await getLauncherProfilePicture();
    onModel?.({ profile: { ...profile }, picture: picture || '' });
  };
  const setupProfileEditor = () => {};
  const saveProfile = async values => {
    try {
      await updateLauncherProfile({
        displayName: values.displayName,
        bio: values.bio || '',
        avatar: values.avatar || '◈',
        banner: values.banner || 'aurora',
        profilePicture: values.profilePicture || ''
      });
      toast('Profile updated');
      await renderProfileEditor();
    } catch (error) { alert(error.message || String(error)); }
  };
  const setProfilePicture = async (file, values) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { alert('Choose an image file.'); return; }
    if (file.size > MAX_PROFILE_UPLOAD_BYTES) { alert('Choose an image no larger than 10 MB.'); return; }
    compressProfileImage(file, document, FileReader, async dataUrl => {
      try {
        await updateLauncherProfile({
          displayName: values.displayName,
          bio: values.bio || '',
          avatar: values.avatar || '◈',
          banner: values.banner || 'aurora',
          profilePicture: dataUrl
        });
        toast('Profile picture saved');
        await renderProfileEditor();
      } catch (error) { alert('Profile picture could not be saved: ' + (error.message || String(error))); }
    }, error => alert(error.message || 'Could not read that image. Try another file.'));
  };
  const copyAccountId = async () => {
    const id = getLauncherProfile()?.accountId || '';
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(id);
      else {
        const field = document.createElement('textarea');
        field.value = id; field.setAttribute('readonly', '');
        document.body.append(field); field.select();
        const copied = document.execCommand('copy'); field.remove();
        if (!copied) throw new Error('Clipboard access is unavailable.');
      }
      toast('Account ID copied');
    } catch (error) { alert('Could not copy account ID: ' + (error.message || String(error))); }
  };
  return { renderProfileEditor, setupProfileEditor, saveProfile, setProfilePicture, copyAccountId };
}
