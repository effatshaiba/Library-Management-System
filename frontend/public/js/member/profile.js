if (!requireAuth(['member'])) throw new Error('Unauthorized');

let profileData = null;
let pendingPreviewUrl = null;

const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];

function getInitials(name) {
  return (name || 'M')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function getMediaUrl(relativePath) {
  if (!relativePath) return '';
  if (relativePath.startsWith('http://') || relativePath.startsWith('https://')) {
    return relativePath;
  }
  return `${SERVER_BASE_URL}${relativePath.startsWith('/') ? '' : '/'}${relativePath}`;
}

function renderProfilePhoto(profilePic, name) {
  const wrap = document.getElementById('profileAvatarWrap');
  const img = document.getElementById('profileImage');
  const initials = document.getElementById('profileInitials');
  const removeBtn = document.getElementById('removePhotoBtn');

  if (pendingPreviewUrl) {
    URL.revokeObjectURL(pendingPreviewUrl);
    pendingPreviewUrl = null;
  }

  if (profilePic) {
    img.src = getMediaUrl(profilePic);
    img.classList.remove('d-none');
    wrap.classList.add('has-photo');
    initials.textContent = getInitials(name);
    removeBtn.disabled = false;
  } else {
    img.src = '';
    img.classList.add('d-none');
    wrap.classList.remove('has-photo');
    initials.textContent = getInitials(name);
    removeBtn.disabled = true;
  }
}

function showUploadProgress(percent) {
  const wrap = document.getElementById('uploadProgressWrap');
  const bar = document.getElementById('uploadProgressBar');
  wrap.classList.remove('d-none');
  bar.style.width = `${percent}%`;
  bar.setAttribute('aria-valuenow', percent);
}

function hideUploadProgress() {
  document.getElementById('uploadProgressWrap').classList.add('d-none');
  document.getElementById('uploadProgressBar').style.width = '0%';
}

function setPhotoButtonsLoading(isLoading) {
  document.getElementById('changePhotoBtn').disabled = isLoading;
  const hasPhoto = profileData?.profile?.profilePic || pendingPreviewUrl;
  document.getElementById('removePhotoBtn').disabled = isLoading || !hasPhoto;
}

async function loadProfile() {
  try {
    const res = await apiRequest(API_ENDPOINTS.membersProfileMe);
    profileData = res.data;
    renderProfile(profileData);
  } catch (error) {
    console.error('Failed to load profile:', error);
    showMemberToast('Failed to load profile', 'danger');
  }
}

function renderProfile(data) {
  const { profile, stats } = data;

  document.getElementById('profileName').textContent = profile.name;
  document.getElementById('profileEmail').textContent = profile.email;
  document.getElementById('profileRole').textContent = profile.role;

  renderProfilePhoto(profile.profilePic, profile.name);

  document.getElementById('detailName').textContent = profile.name;
  document.getElementById('detailEmail').textContent = profile.email;
  document.getElementById('detailPhone').textContent = profile.phone || 'Not provided';
  document.getElementById('detailJoined').textContent = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString()
    : '—';
  document.getElementById('detailRole').textContent = profile.role;

  document.getElementById('statActiveBorrows').textContent = stats.activeBorrows ?? 0;
  document.getElementById('statTotalReturned').textContent =
    stats.totalBorrows - stats.activeBorrows >= 0
      ? stats.totalBorrows - stats.activeBorrows
      : stats.totalBorrows ?? 0;
  document.getElementById('statPendingFines').textContent = `$${Number(stats.totalFinesAmount || 0).toFixed(2)}`;

  document.getElementById('editName').value = profile.name;
  document.getElementById('editPhone').value = profile.phone || '';
}

function showLocalPreview(file, name) {
  if (pendingPreviewUrl) {
    URL.revokeObjectURL(pendingPreviewUrl);
  }

  pendingPreviewUrl = URL.createObjectURL(file);
  const img = document.getElementById('profileImage');
  const wrap = document.getElementById('profileAvatarWrap');

  img.src = pendingPreviewUrl;
  img.classList.remove('d-none');
  wrap.classList.add('has-photo');
  document.getElementById('profileInitials').textContent = getInitials(name);
  document.getElementById('removePhotoBtn').disabled = false;
}

async function handlePhotoSelect(event) {
  const file = event.target.files?.[0];
  event.target.value = '';

  if (!file) return;

  if (!ALLOWED_TYPES.includes(file.type)) {
    showMemberToast('Please select a JPG, PNG, or GIF image', 'danger');
    return;
  }

  if (file.size > MAX_PHOTO_SIZE) {
    showMemberToast('Image must be 5MB or smaller', 'danger');
    return;
  }

  showLocalPreview(file, profileData?.profile?.name || getUser()?.name);

  try {
    const res = await uploadProfilePhoto(file);
    if (pendingPreviewUrl) {
      URL.revokeObjectURL(pendingPreviewUrl);
      pendingPreviewUrl = null;
    }

    setUser({ ...getUser(), profilePic: res.data.profilePic || null });
    showMemberToast(res.message || 'Profile photo updated');
    await loadProfile();
  } catch (error) {
    showMemberToast(error.message || 'Failed to upload photo', 'danger');
    await loadProfile();
  }
}

function uploadProfilePhoto(file) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('profilePic', file);

    setPhotoButtonsLoading(true);
    showUploadProgress(0);

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        showUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    xhr.addEventListener('load', () => {
      hideUploadProgress();
      setPhotoButtonsLoading(false);

      let data;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error('Invalid server response'));
        return;
      }

      if (xhr.status === 401) {
        logout();
        reject(new Error('Session expired'));
        return;
      }

      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(data.message || 'Upload failed'));
        return;
      }

      resolve(data);
    });

    xhr.addEventListener('error', () => {
      hideUploadProgress();
      setPhotoButtonsLoading(false);
      reject(new Error('Network error during upload'));
    });

    xhr.open('PUT', API_ENDPOINTS.membersProfileMe);
    xhr.setRequestHeader('Authorization', `Bearer ${getToken()}`);
    xhr.send(formData);
  });
}

async function removeProfilePhoto() {
  if (!profileData?.profile?.profilePic && !pendingPreviewUrl) return;

  if (!confirm('Remove your profile photo?')) return;

  setPhotoButtonsLoading(true);

  try {
    const res = await apiRequest(API_ENDPOINTS.membersProfileMe, {
      method: 'PUT',
      body: JSON.stringify({ removeProfilePic: true }),
    });

    if (pendingPreviewUrl) {
      URL.revokeObjectURL(pendingPreviewUrl);
      pendingPreviewUrl = null;
    }

    setUser({ ...getUser(), profilePic: null });
    showMemberToast(res.message || 'Profile photo removed');
    await loadProfile();
  } catch (error) {
    showMemberToast(error.message || 'Failed to remove photo', 'danger');
  } finally {
    setPhotoButtonsLoading(false);
  }
}

async function updateProfile(event) {
  event.preventDefault();

  try {
    const res = await apiRequest(API_ENDPOINTS.membersProfileMe, {
      method: 'PUT',
      body: JSON.stringify({
        name: document.getElementById('editName').value.trim(),
        phone: document.getElementById('editPhone').value.trim(),
      }),
    });

    setUser({ ...getUser(), name: res.data.name, phone: res.data.phone });
    populateMemberUserChip();
    showMemberToast('Profile updated successfully');

    bootstrap.Modal.getInstance(document.getElementById('editProfileModal'))?.hide();
    await loadProfile();
  } catch (error) {
    showMemberToast(error.message || 'Failed to update profile', 'danger');
  }
}

async function changePassword(event) {
  event.preventDefault();

  const currentPassword = document.getElementById('currentPassword').value;
  const newPassword = document.getElementById('newPassword').value;

  if (newPassword.length < 6) {
    showMemberToast('New password must be at least 6 characters', 'danger');
    return;
  }

  try {
    const res = await apiRequest(API_ENDPOINTS.auth.changePassword, {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    showMemberToast(res.message || 'Password changed successfully');
    document.getElementById('changePasswordForm').reset();
  } catch (error) {
    showMemberToast(error.message || 'Failed to change password', 'danger');
  }
}

function initProfilePage() {
  document.getElementById('changePhotoBtn')?.addEventListener('click', () => {
    document.getElementById('profilePicInput')?.click();
  });
  document.getElementById('profilePicInput')?.addEventListener('change', handlePhotoSelect);
  document.getElementById('removePhotoBtn')?.addEventListener('click', removeProfilePhoto);
  document.getElementById('editProfileForm')?.addEventListener('submit', updateProfile);
  document.getElementById('changePasswordForm')?.addEventListener('submit', changePassword);

  loadProfile();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initProfilePage);
} else {
  initProfilePage();
}
