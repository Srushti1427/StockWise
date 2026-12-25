import mongoose from 'mongoose';

const projectLikeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
    },
    visitorHash: {
      type: String,
      trim: true,
      default: undefined,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

projectLikeSchema.index({ user: 1 }, { unique: true, sparse: true });
projectLikeSchema.index({ visitorHash: 1 }, { unique: true, sparse: true });

const ProjectLike = mongoose.model('ProjectLike', projectLikeSchema);

export default ProjectLike;

