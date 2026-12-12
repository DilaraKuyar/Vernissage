// Like model: one user likes one exhibition. The unique index stops double likes.
import mongoose from 'mongoose';

const likeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    exhibition: { type: mongoose.Schema.Types.ObjectId, ref: 'Exhibition', required: true },
  },
  { timestamps: true }
);

likeSchema.index({ user: 1, exhibition: 1 }, { unique: true });

export const Like = mongoose.model('Like', likeSchema);
