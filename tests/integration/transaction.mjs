import mongoose from 'mongoose';
import { Conversation, Message } from '../../server/dist/models/index.js';
await mongoose.connect(process.env.MONGODB_URI);
const userId = new mongoose.Types.ObjectId();
let id;
const session = await mongoose.startSession();
try {
  await session.withTransaction(async () => {
    const c = (
      await Conversation.create([{ userId, title: 'Synthetic transaction', documentIds: [] }], { session })
    )[0];
    id = c._id;
    await Message.create(
      [
        { userId, conversationId: c._id, role: 'user', content: 'Synthetic question' },
        { userId, conversationId: c._id, role: 'assistant', content: 'Synthetic answer', citations: [] }
      ],
      { session, ordered: true }
    );
  });
  console.log('chat-message-transaction:ok');
} catch (e) {
  console.log(
    'transaction-error',
    e.name,
    e.message.replaceAll(process.env.MONGODB_URI, '[redacted]').replaceAll(process.env.GEMINI_API_KEY, '[redacted]')
  );
  process.exitCode = 1;
} finally {
  await session.endSession();
  await Message.deleteMany({ userId });
  await Conversation.deleteMany({ userId });
  await mongoose.disconnect();
}
