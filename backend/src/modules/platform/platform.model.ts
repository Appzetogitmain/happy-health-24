import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const platformSettingSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    value: {
      type: Schema.Types.Mixed,
      required: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
    collection: 'platform_settings',
  },
);

export type PlatformSettingDocument = InferSchemaType<typeof platformSettingSchema>;

export const PlatformSetting: Model<PlatformSettingDocument> =
  (mongoose.models.PlatformSetting as Model<PlatformSettingDocument> | undefined) ??
  mongoose.model<PlatformSettingDocument>('PlatformSetting', platformSettingSchema);
