import { Router } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { validateObjectIdParam } from '../middleware/security.js';
import { Conversation, Document, Message } from '../models/index.js';
import {
  answer,
  buildRetrievalQuery,
  embed,
  filterRelevantHistory,
  groqFallbackAvailable,
  localQuickReply,
  safeVersionIds,
  vectorSearch
} from '../services/rag.service.js';
import type { Evidence } from '../types/domain.js';
import { chatRequestSchema, renameConversationSchema } from '../validators/schemas.js';

export const chatRouter = Router();
chatRouter.param('id', validateObjectIdParam);
chatRouter.use(requireAuth);

function versionsMatch(before: string[], after: string[]): boolean {
  return before.length === after.length && before.every(id => after.includes(id));
}

chatRouter.get('/ai-config', (_req, res) => {
  res.json({ provider: env.AI_PROVIDER, fallbackAvailable: groqFallbackAvailable() });
});

chatRouter.post('/chat', async (req, res, next) => {
  try {
    const q = chatRequestSchema.parse(req.body);
    if (q.provider && q.provider !== env.AI_PROVIDER && !(q.provider === 'groq' && groqFallbackAvailable())) {
      res.status(400).json({ error: 'Requested AI provider is not enabled' });
      return;
    }

    const conversation = q.conversationId
      ? await Conversation.findOne({ _id: q.conversationId, userId: req.userId })
      : null;
    if (q.conversationId && !conversation) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    const requested = q.documentIds || conversation?.documentIds?.map(String) || [];
    if (!requested.length) {
      res.status(400).json({ error: 'Select at least one document' });
      return;
    }

    const owned = await Document.find({
      _id: { $in: requested },
      userId: req.userId,
      status: { $in: ['ready', 'processing'] },
      activeVersionId: { $ne: null }
    }).select('_id');

    if (owned.length !== new Set(requested).size) {
      res.status(400).json({ error: 'Selected documents must have an active version and be owned by you' });
      return;
    }

    const allMessages = conversation
      ? await Message.find({ conversationId: conversation._id, userId: req.userId })
          .sort({ createdAt: 1, _id: 1 })
          .lean()
      : [];
    if (q.truncateFrom !== undefined && q.truncateFrom > allMessages.length) {
      res.status(400).json({ error: 'Invalid message index for edit or regeneration' });
      return;
    }

    const prior = q.truncateFrom !== undefined ? allMessages.slice(0, q.truncateFrom) : allMessages;
    const previous = filterRelevantHistory(
      prior.map(m => ({ role: String(m.role), content: String(m.content) }))
    ).slice(-6);
    const searchText = buildRetrievalQuery(q.question, previous);

    // Pin active version IDs before retrieval and verify they remain unchanged through persistence.
    const initialVersions = await safeVersionIds(req.userId!, requested);
    const quick = localQuickReply(q.question);
    let result: { answer: string; citations: Evidence[]; providerUsed: string; fallbackUsed: boolean };

    if (quick !== null) {
      result = { answer: quick, citations: [], providerUsed: 'local', fallbackUsed: false };
    } else {
      const evidence = await vectorSearch(req.userId!, initialVersions, await embed(searchText), 8, q.question);
      result = await answer(q.question, evidence, previous, { provider: q.provider, allowFallback: q.allowFallback });
    }

    const preCommitVersions = await safeVersionIds(req.userId!, requested);
    if (!versionsMatch(initialVersions, preCommitVersions)) {
      res.status(409).json({ error: 'Documents changed while answering. Please retry.' });
      return;
    }

    const deterministicTitle = quick !== null ? 'New conversation' : q.question.trim().slice(0, 80);
    const shouldSetTitle =
      !conversation || (quick === null && (conversation.title === 'New conversation' || q.truncateFrom === 0));
    const effectiveTitle = shouldSetTitle ? deterministicTitle : conversation?.title || deterministicTitle;
    const dropIds = q.truncateFrom !== undefined ? allMessages.slice(q.truncateFrom).map(m => m._id) : [];

    const session = await mongoose.startSession();
    let savedId = '';
    try {
      await session.withTransaction(async () => {
        const c =
          conversation ||
          (
            await Conversation.create([{ userId: req.userId, title: deterministicTitle, documentIds: requested }], {
              session
            })
          )[0];
        savedId = String(c._id);
        if (dropIds.length) {
          await Message.deleteMany({ _id: { $in: dropIds }, userId: req.userId, conversationId: c._id }, { session });
        }
        if (conversation && (q.documentIds || shouldSetTitle)) {
          await Conversation.updateOne(
            { _id: c._id, userId: req.userId },
            {
              $set: {
                ...(q.documentIds ? { documentIds: requested } : {}),
                ...(shouldSetTitle ? { title: effectiveTitle } : {})
              }
            },
            { session }
          );
        }
        await Message.create(
          [
            { userId: req.userId, conversationId: c._id, role: 'user', content: q.question },
            {
              userId: req.userId,
              conversationId: c._id,
              role: 'assistant',
              content: result.answer,
              citations: result.citations
            }
          ],
          { session, ordered: true }
        );
      });
    } finally {
      await session.endSession();
    }

    const postCommitVersions = await safeVersionIds(req.userId!, requested);
    if (!versionsMatch(initialVersions, postCommitVersions)) {
      await Message.updateMany(
        { userId: req.userId, conversationId: savedId, role: 'assistant', 'citations.documentId': { $in: requested } },
        { $set: { content: 'This answer was invalidated because a document changed.', citations: [] } }
      );
      res.status(409).json({ error: 'Documents changed while answering. Please retry.' });
      return;
    }

    res.json({ ...result, conversationId: savedId, title: effectiveTitle, documentIds: requested });
  } catch (e) {
    next(e);
  }
});

chatRouter.get('/conversations', async (req, res) => {
  res.json(await Conversation.find({ userId: req.userId }).sort({ updatedAt: -1 }).lean());
});

chatRouter.patch('/conversations/:id', async (req, res, next) => {
  try {
    const body = renameConversationSchema.parse(req.body);
    const updated = await Conversation.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: { title: body.title } },
      { new: true }
    ).lean();
    if (!updated) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    res.json(updated);
  } catch (e) {
    next(e);
  }
});

chatRouter.get('/conversations/:id/messages', async (req, res) => {
  if (!(await Conversation.exists({ _id: req.params.id, userId: req.userId }))) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }
  res.json(
    await Message.find({ conversationId: req.params.id, userId: req.userId }).sort({ createdAt: 1, _id: 1 }).lean()
  );
});

chatRouter.delete('/conversations/:id', async (req, res) => {
  const deleted = await Conversation.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!deleted) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }
  await Message.deleteMany({ conversationId: deleted._id, userId: req.userId });
  res.status(204).end();
});
