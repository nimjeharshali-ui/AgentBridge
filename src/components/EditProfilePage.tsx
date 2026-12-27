import { Check, Lock, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { USER_AVATAR_URL } from '../data/seedData';
import type { NavPage, UserProfile } from '../types/agentBridge';
import { UserAvatar } from './UserAvatar';

interface EditProfilePageProps {
  user: UserProfile;
  onSaveProfile: (updated: UserProfile) => void;
  onNavigate: (page: NavPage) => void;
}

const MAX_AVATAR_BYTES = 1.5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX_BIO_LENGTH = 200;

function isSafeImageSrc(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/') || url.startsWith('https://')) return true;
  return /^data:image\/(png|jpeg|webp|gif);base64,/i.test(url);
}

export function EditProfilePage({
  user,
  onSaveProfile,
  onNavigate,
}: EditProfilePageProps) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);

  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(user.name);
    setUsername(user.username);
    setBio(user.bio);
    setAvatarUrl(user.avatarUrl);
  }, [user.name, user.username, user.bio, user.avatarUrl]);

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    setAvatarError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setAvatarError('Please select a PNG, JPG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Please choose an image smaller than 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (isSafeImageSrc(result)) {
        setAvatarUrl(result);
        setSavedNotice(false);
      } else {
        setAvatarError('Could not load that image file.');
      }
    };
    reader.onerror = () => setAvatarError('Could not load that image file.');
    reader.readAsDataURL(file);
  };

  const handleCancel = () => {
    setName(user.name);
    setUsername(user.username);
    setBio(user.bio);
    setAvatarUrl(user.avatarUrl);
    setAvatarError(null);
    setFormError(null);
    setSavedNotice(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSavedNotice(false);

    const cleanedName = name.trim();
    const cleanedUsername = username.trim().replace(/^@+/, '').toLowerCase();
    const cleanedBio = bio.trim().slice(0, MAX_BIO_LENGTH);

    if (cleanedName.length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (cleanedUsername && !/^[a-z0-9._-]{3,30}$/.test(cleanedUsername)) {
      setFormError(
        'Username should be 3–30 characters using letters, numbers, dots, hyphens, or underscores.'
      );
      return;
    }

    onSaveProfile({
      ...user,
      name: cleanedName,
      username: cleanedUsername || user.username,
      bio: cleanedBio,
      avatarUrl: isSafeImageSrc(avatarUrl) ? avatarUrl : USER_AVATAR_URL,
    });
    setSavedNotice(true);
  };

  const previewAvatar = isSafeImageSrc(avatarUrl) ? avatarUrl : USER_AVATAR_URL;
  const hasChanges =
    name !== user.name ||
    username !== user.username ||
    bio !== user.bio ||
    avatarUrl !== user.avatarUrl;

  return (
    <div className="mx-auto max-w-[760px] pb-20 space-y-8">
      <header className="border-b border-[#E3EAE0] pb-6 pt-2">
        <h1 className="font-display text-[30px] sm:text-[34px] font-semibold tracking-[-0.025em] text-[#172B22]">
          Edit Profile
        </h1>
        <p className="mt-2 max-w-[580px] text-[15px] leading-[1.6] text-[#496054]">
          Update your display details. Changes save locally in this browser.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* Profile picture */}
        <section className="calm-card rounded-xl p-6 sm:p-7">
          <h2 className="font-display text-[16px] font-semibold text-[#172B22]">
            Profile picture
          </h2>
          <p className="mt-1 text-[13px] text-[#687D72]">
            Shown in the navigation bar and workspace account menu.
          </p>

          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
            <UserAvatar name={name || user.name} avatarUrl={previewAvatar} size="lg" />
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13.5px] font-medium text-[#172B22] transition-colors hover:bg-[#F4F7F1]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {avatarUrl ? 'Change picture' : 'Upload picture'}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarUrl(USER_AVATAR_URL);
                      setAvatarError(null);
                      setSavedNotice(false);
                    }}
                    className="h-9 rounded-lg px-3 text-[13px] font-medium text-[#687D72] transition-colors hover:bg-[#F4F7F1] hover:text-[#172B22]"
                  >
                    Remove picture
                  </button>
                )}
              </div>
              <p className="text-[12px] text-[#687D72]">
                PNG, JPG, WebP, or GIF up to 1.5 MB.
              </p>
              {avatarError && (
                <p role="alert" className="text-[12.5px] font-medium text-[#6B3A3A]">
                  {avatarError}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Personal details */}
        <section className="calm-card rounded-xl p-6 sm:p-7 space-y-5">
          <div className="border-b border-[#EFF3ED] pb-4">
            <h2 className="font-display text-[16px] font-semibold text-[#172B22]">
              Personal information
            </h2>
            <p className="mt-1 text-[13px] text-[#687D72]">
              Manage how your profile appears across your workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-fullname"
                className="block text-[13px] font-medium text-[#172B22]"
              >
                Full Name
              </label>
              <input
                id="profile-fullname"
                type="text"
                required
                aria-invalid={Boolean(formError && name.trim().length < 2)}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setFormError(null);
                  setSavedNotice(false);
                }}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3.5 text-[14px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-username"
                className="block text-[13px] font-medium text-[#172B22]"
              >
                Username
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] text-[#687D72]">
                  @
                </span>
                <input
                  id="profile-username"
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setSavedNotice(false);
                  }}
                  placeholder="yourname"
                  className="h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] pl-8 pr-3.5 text-[14px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="profile-email"
                  className="block text-[13px] font-medium text-[#172B22]"
                >
                  Email Address
                </label>
                <span className="inline-flex items-center gap-1 text-[12px] text-[#687D72]">
                  <Lock className="h-3 w-3" />
                  Read-only
                </span>
              </div>
              <input
                id="profile-email"
                type="email"
                readOnly
                value={user.email}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E3EAE0] bg-[#F4F7F1] px-3.5 text-[14px] text-[#687D72] cursor-not-allowed"
              />
              <p className="mt-1.5 text-[12px] text-[#687D72]">
                Email updates require a connected authentication backend.
              </p>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="profile-bio"
                  className="block text-[13px] font-medium text-[#172B22]"
                >
                  Short Bio
                </label>
                <span className="text-[12px] text-[#687D72] tabular-nums">
                  {bio.length}/{MAX_BIO_LENGTH}
                </span>
              </div>
              <textarea
                id="profile-bio"
                rows={4}
                maxLength={MAX_BIO_LENGTH}
                value={bio}
                onChange={(e) => {
                  setBio(e.target.value);
                  setSavedNotice(false);
                }}
                placeholder="Write a brief line about how you use AgentBridge..."
                className="mt-1.5 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3.5 py-2.5 text-[14px] leading-relaxed text-[#172B22] placeholder:text-[#7D9186] focus:border-[#244D3A] focus:bg-white focus:outline-none resize-none"
              />
            </div>
          </div>
        </section>

        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-[#E6D5D5] bg-[#FBF6F6] px-4 py-3 text-[13.5px] text-[#5E3333]"
          >
            {formError}
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-[#CFDACA] bg-[#E9F0E6] px-4 py-3 text-[13.5px] font-medium text-[#1C3D2E]"
          >
            <Check className="h-4 w-4 shrink-0" />
            <span>Profile updated and saved in this browser.</span>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="text-left text-[13.5px] font-medium text-[#496054] hover:text-[#172B22] hover:underline"
          >
            Go to account Settings
          </button>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleCancel}
              disabled={!hasChanges && !savedNotice}
              className="h-10 rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13.5px] font-medium text-[#496054] transition-colors hover:bg-[#F4F7F1] hover:text-[#172B22] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-[#244D3A] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#1B3B2C]"
            >
              Save Changes
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
