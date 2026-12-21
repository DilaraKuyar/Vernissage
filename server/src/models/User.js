// User model: username, email, hashed password, role (user or admin), short bio, avatar,
// privacy/notification settings, and account activation status.
import mongoose from 'mongoose';

export const PROFILE_VISIBILITIES = ['public', 'followers', 'private'];
export const COMMENT_PERMISSIONS = ['everyone', 'followers', 'none'];

export const DEFAULT_USER_SETTINGS = {
  profileVisibility: 'public',
  defaultCollectionVisibility: 'private',
  defaultExhibitionVisibility: 'public',
  allowFollows: true,
  showFollowLists: true,
  allowComments: 'everyone',
  notifications: {
    follow: true,
    comment: true,
    exhibitionLike: true,
    collectionLike: true,
    newExhibition: true,
    privateInvite: true,
  },
};

export function normalizeSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const n = s.notifications && typeof s.notifications === 'object' ? s.notifications : {};
  return {
    profileVisibility: PROFILE_VISIBILITIES.includes(s.profileVisibility)
      ? s.profileVisibility
      : DEFAULT_USER_SETTINGS.profileVisibility,
    defaultCollectionVisibility:
      s.defaultCollectionVisibility === 'public' || s.defaultCollectionVisibility === 'private'
        ? s.defaultCollectionVisibility
        : DEFAULT_USER_SETTINGS.defaultCollectionVisibility,
    defaultExhibitionVisibility: ['public', 'unlisted', 'private'].includes(
      s.defaultExhibitionVisibility
    )
      ? s.defaultExhibitionVisibility
      : DEFAULT_USER_SETTINGS.defaultExhibitionVisibility,
    allowFollows: typeof s.allowFollows === 'boolean' ? s.allowFollows : true,
    showFollowLists: typeof s.showFollowLists === 'boolean' ? s.showFollowLists : true,
    allowComments: COMMENT_PERMISSIONS.includes(s.allowComments)
      ? s.allowComments
      : DEFAULT_USER_SETTINGS.allowComments,
    notifications: {
      follow: typeof n.follow === 'boolean' ? n.follow : true,
      comment: typeof n.comment === 'boolean' ? n.comment : true,
      exhibitionLike: typeof n.exhibitionLike === 'boolean' ? n.exhibitionLike : true,
      collectionLike: typeof n.collectionLike === 'boolean' ? n.collectionLike : true,
      newExhibition: typeof n.newExhibition === 'boolean' ? n.newExhibition : true,
      privateInvite: typeof n.privateInvite === 'boolean' ? n.privateInvite : true,
    },
  };
}

const settingsSchema = new mongoose.Schema(
  {
    profileVisibility: { type: String, enum: PROFILE_VISIBILITIES, default: 'public' },
    defaultCollectionVisibility: { type: String, enum: ['public', 'private'], default: 'private' },
    defaultExhibitionVisibility: {
      type: String,
      enum: ['public', 'unlisted', 'private'],
      default: 'public',
    },
    allowFollows: { type: Boolean, default: true },
    showFollowLists: { type: Boolean, default: true },
    allowComments: { type: String, enum: COMMENT_PERMISSIONS, default: 'everyone' },
    notifications: {
      follow: { type: Boolean, default: true },
      comment: { type: Boolean, default: true },
      exhibitionLike: { type: Boolean, default: true },
      collectionLike: { type: Boolean, default: true },
      newExhibition: { type: Boolean, default: true },
      privateInvite: { type: Boolean, default: true },
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    bio: { type: String, maxlength: 200, default: '' },
    // Defaults to true so pre-existing accounts stay verified; new sign-ups explicitly set false.
    emailVerified: { type: Boolean, default: true },
    emailVerificationCodeHash: { type: String, default: null, select: false },
    emailVerificationExpiresAt: { type: Date, default: null, select: false },
    emailVerificationSentAt: { type: Date, default: null, select: false },
    emailVerificationAttempts: { type: Number, default: 0, select: false },
    passwordResetCodeHash: { type: String, default: null, select: false },
    passwordResetExpiresAt: { type: Date, default: null, select: false },
    passwordResetSentAt: { type: Date, default: null, select: false },
    passwordResetAttempts: { type: Number, default: 0, select: false },
    isActive: { type: Boolean, default: true, index: true },
    deactivatedAt: { type: Date, default: null },
    settings: { type: settingsSchema, default: () => ({}) },
    avatar: {
      data: { type: Buffer, select: false },
      contentType: { type: String, select: false },
      updatedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

// Public cache-busted URL for a user's avatar, or null when they haven't uploaded one.
export function avatarUrlOf(user) {
  const stamp = user?.avatar?.updatedAt;
  if (!stamp || !user?._id) return null;
  const ms = stamp instanceof Date ? stamp.getTime() : new Date(stamp).getTime();
  return Number.isNaN(ms) ? null : `/api/users/${user._id}/avatar?v=${ms}`;
}

// Never send passwordHash or raw avatar bytes in JSON answers
userSchema.set('toJSON', {
  transform(doc, ret) {
    ret.avatarUrl = avatarUrlOf(doc);
    delete ret.avatar;
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
