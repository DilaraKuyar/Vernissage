// Comment model: a comment written by a user on an exhibition.
import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
  {
    exhibition: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exhibition',
      required: true,
      index: true,
    },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
    edited: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Comment = mongoose.model('Comment', commentSchema);
