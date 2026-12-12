import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Document } from '../../server/dist/models/index.js';
import { safeVersionIds } from '../../server/dist/services/rag.service.js';

await mongoose.connect(process.env.MONGODB_URI);
const owner = new mongoose.Types.ObjectId(),
  other = new mongoose.Types.ObjectId(),
  active = new mongoose.Types.ObjectId();
let doc;
try {
  doc = await Document.create({
    userId: owner,
    title: 'Synthetic processing replacement',
    status: 'processing',
    activeVersionId: active
  });
  assert.deepEqual(await safeVersionIds(String(owner), [String(doc._id)]), [String(active)]);
  assert.deepEqual(await safeVersionIds(String(other), [String(doc._id)]), []);
  await Document.updateOne({ _id: doc._id }, { $set: { status: 'deleted', activeVersionId: null } });
  assert.deepEqual(await safeVersionIds(String(owner), [String(doc._id)]), []);
  console.log('active-version-during-replacement-ownership-deletion:ok');
} finally {
  if (doc) await Document.deleteOne({ _id: doc._id });
  await mongoose.disconnect();
}
