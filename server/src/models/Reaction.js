// Reaction model: a reaction to one artwork inside an exhibition.
// itemKey is 'met:<id>' or 'user:<id>', voterKey is 'u:<userId>' for users or 'v:<visitorId>' for guests.
// The unique index makes sure one person has only one reaction per artwork.
import mongoose from 'mongoose';

export const REACTION_TYPES = ['moving', 'surprising', 'thoughtful'];

const reactionSchema = new mongoose.Schema(
  {
    exhibition: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exhibition',
      required: true,
      index: true,
    },
    itemKey: { type: String, required: true },
    voterKey: { type: String, required: true },
    type: { type: String, enum: REACTION_TYPES, required: true },
  },
  { timestamps: true }
);

reactionSchema.index({ exhibition: 1, itemKey: 1, voterKey: 1 }, { unique: true });

export const Reaction = mongoose.model('Reaction', reactionSchema);
