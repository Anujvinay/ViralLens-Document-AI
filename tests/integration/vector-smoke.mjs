import mongoose from 'mongoose';
import { GoogleGenerativeAI } from '@google/generative-ai';
await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
const db = mongoose.connection.db,
  userId = new mongoose.Types.ObjectId(),
  documentId = new mongoose.Types.ObjectId(),
  versionId = new mongoose.Types.ObjectId();
try {
  const ai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = ai.getGenerativeModel({ model: 'gemini-embedding-001' });
  const embedding = (await model.embedContent('synthetic contract renewal date is June 30')).embedding.values;
  await db.collection('chunks').insertOne({
    _id: new mongoose.Types.ObjectId(),
    userId,
    documentId,
    versionId,
    status: 'active',
    page: 2,
    text: 'synthetic contract renewal date is June 30',
    embedding
  });
  await new Promise(r => setTimeout(r, 10000));
  const query = (await model.embedContent('when is the contract renewal date?')).embedding.values;
  const rows = await db
    .collection('chunks')
    .aggregate([
      {
        $vectorSearch: {
          index: 'chunk_vector_index',
          path: 'embedding',
          queryVector: query,
          numCandidates: 20,
          limit: 1,
          filter: { userId, versionId, status: 'active' }
        }
      },
      { $project: { text: 1, score: { $meta: 'vectorSearchScore' } } }
    ])
    .toArray();
  console.log(
    'vector-results',
    rows.length,
    rows[0]?.text === 'synthetic contract renewal date is June 30',
    rows[0]?.score > 0
  );
} finally {
  await db.collection('chunks').deleteMany({ userId });
  await mongoose.disconnect();
}
