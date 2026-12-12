import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { User, Document, Conversation, Message } from '../../server/dist/models/index.js';

const api = process.env.API_URL || 'http://localhost:5000';
const email = `provider-failure-${Date.now()}@example.test`;
const register = await fetch(`${api}/api/auth/register`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email, password: 'ProviderFailureTest123!' })
});
assert.equal(register.status, 201);
const cookie = register.headers.get('set-cookie').split(';')[0];
await mongoose.connect(process.env.MONGODB_URI);
let doc, conversation;
try {
  const user = await User.findOne({ email });
  assert(user);
  doc = await Document.create({
    userId: user._id,
    title: 'Failure fixture',
    status: 'ready',
    activeVersionId: new mongoose.Types.ObjectId()
  });
  conversation = await Conversation.create({ userId: user._id, title: 'Existing chat', documentIds: [doc._id] });
  const send = async body =>
    fetch(`${api}/api/chat`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
  assert.equal((await send({ question: 'What happened?', documentIds: [String(doc._id)] })).status, 500);
  assert.equal(
    await Conversation.countDocuments({ userId: user._id }),
    1,
    'Provider error created an orphan conversation'
  );
  assert.equal(await Message.countDocuments({ userId: user._id }), 0, 'Provider error wrote a partial turn');
  assert.equal(
    (
      await send({
        question: 'What happened next?',
        conversationId: String(conversation._id),
        documentIds: [String(doc._id)]
      })
    ).status,
    500
  );
  assert.equal(await Message.countDocuments({ userId: user._id }), 0, 'Failed follow-up wrote a partial turn');
  console.log('provider-failure-no-orphan-or-partial-message:ok');
} finally {
  await Document.deleteOne({ _id: doc?._id });
  await Conversation.deleteOne({ _id: conversation?._id });
  await User.deleteOne({ email });
  await mongoose.disconnect();
}
