import mongoose, { Schema, Types } from 'mongoose';

const userSchema = new Schema(
  {
    email: { type: String, unique: true, lowercase: true, index: true },
    passwordHash: String
  },
  { timestamps: true }
);

// Stored separately from Document/Version so large PDFs never risk MongoDB's 16 MB BSON limit.
const chunkSchema = new Schema(
  {
    userId: { type: Types.ObjectId, index: true },
    documentId: { type: Types.ObjectId, index: true },
    versionId: { type: Types.ObjectId, index: true },
    page: Number,
    text: String,
    embedding: [Number],
    status: { type: String, enum: ['active', 'retired'], default: 'active' }
  },
  { timestamps: true }
);

const versionSchema = new Schema(
  {
    documentId: { type: Types.ObjectId, index: true },
    userId: { type: Types.ObjectId, index: true },
    version: Number,
    status: { type: String, enum: ['processing', 'active', 'failed', 'retired'], default: 'processing' },
    originalName: String,
    sha256: String,
    pageCount: Number,
    error: String
  },
  { timestamps: true }
);

const documentSchema = new Schema(
  {
    userId: { type: Types.ObjectId, index: true },
    title: String,
    activeVersionId: Types.ObjectId,
    status: { type: String, enum: ['processing', 'ready', 'failed', 'deleted'], default: 'processing' },
    versionCount: { type: Number, default: 0 }
  },
  { timestamps: true }
);

const messageSchema = new Schema(
  {
    userId: { type: Types.ObjectId, index: true },
    conversationId: { type: Types.ObjectId, index: true },
    role: { type: String, enum: ['user', 'assistant'] },
    content: String,
    citations: [
      {
        index: Number,
        chunkId: Types.ObjectId,
        documentId: Types.ObjectId,
        documentName: String,
        page: Number,
        excerpt: String
      }
    ]
  },
  { timestamps: true }
);

const conversationSchema = new Schema(
  {
    userId: { type: Types.ObjectId, index: true },
    title: String,
    documentIds: [{ type: Types.ObjectId }]
  },
  { timestamps: true }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);
export const Chunk = mongoose.models.Chunk || mongoose.model('Chunk', chunkSchema);
export const Version = mongoose.models.Version || mongoose.model('Version', versionSchema);
export const Document = mongoose.models.Document || mongoose.model('Document', documentSchema);
export const Message = mongoose.models.Message || mongoose.model('Message', messageSchema);
export const Conversation = mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema);
