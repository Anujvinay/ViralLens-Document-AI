import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateObjectIdParam } from '../middleware/security.js';
import { parsePdfUpload } from '../middleware/upload.js';
import { Chunk, Conversation, Document, Message, Version } from '../models/index.js';
import { processPdf } from '../services/ingest.service.js';
import { sha256 } from '../services/pdf.service.js';

export const documentsRouter = Router();
documentsRouter.param('id', validateObjectIdParam);
documentsRouter.use(requireAuth);

documentsRouter.get('/', async (req, res) => {
  res.json(
    await Document.find({ userId: req.userId, status: { $ne: 'deleted' } })
      .sort({ updatedAt: -1 })
      .lean()
  );
});

documentsRouter.get('/:id', async (req, res) => {
  const doc = await Document.findOne({ _id: req.params.id, userId: req.userId, status: { $ne: 'deleted' } }).lean();
  if (!doc) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  res.json(doc);
});

documentsRouter.post('/', async (req, res, next) => {
  try {
    const file = await parsePdfUpload(req);
    if (file.buffer.length < 5 || file.buffer.subarray(0, 5).toString() !== '%PDF-') {
      res.status(400).json({ error: 'Invalid PDF signature' });
      return;
    }
    const title = String(file.title || file.name).slice(0, 180);
    const doc = await Document.create({ userId: req.userId, title, status: 'processing' });
    const version = await Version.create({
      documentId: doc.id,
      userId: req.userId,
      version: 1,
      originalName: file.name,
      sha256: sha256(file.buffer)
    });
    processPdf(doc.id, version.id, req.userId!, file.buffer).catch(() => {});
    res.status(202).json({ id: doc.id, status: 'processing' });
  } catch (e) {
    next(e);
  }
});

documentsRouter.post('/:id/versions', async (req, res, next) => {
  try {
    const file = await parsePdfUpload(req);
    if (file.buffer.length < 5 || file.buffer.subarray(0, 5).toString() !== '%PDF-') {
      res.status(400).json({ error: 'Invalid PDF signature' });
      return;
    }
    const doc = await Document.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId, status: { $in: ['ready', 'failed'] } },
      { $set: { status: 'processing' } },
      { new: true }
    );
    if (!doc) {
      res.status(409).json({ error: 'Document is unavailable or already processing' });
      return;
    }
    const previous = await Version.findOne({ documentId: doc._id, userId: req.userId })
      .sort({ version: -1 })
      .select('version');
    const version = await Version.create({
      documentId: doc.id,
      userId: req.userId,
      version: (previous?.version || 0) + 1,
      originalName: file.name,
      sha256: sha256(file.buffer)
    });
    processPdf(doc.id, version.id, req.userId!, file.buffer).catch(() => {});
    res.status(202).json({ id: doc.id, version: version.version, status: 'processing' });
  } catch (e) {
    next(e);
  }
});

documentsRouter.delete('/:id', async (req, res) => {
  const doc = await Document.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId, status: { $ne: 'deleted' } },
    { $set: { status: 'deleted', activeVersionId: null } },
    { new: true }
  );
  if (!doc) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  await Chunk.deleteMany({ documentId: doc._id, userId: req.userId });
  await Version.updateMany({ documentId: doc._id, userId: req.userId }, { $set: { status: 'retired' } });
  await Message.updateMany(
    { userId: req.userId, 'citations.documentId': doc._id },
    { $set: { citations: [], content: 'This answer was invalidated because a cited document was deleted.' } }
  );
  await Conversation.updateMany({ userId: req.userId, documentIds: doc._id }, { $pull: { documentIds: doc._id } });
  res.status(204).end();
});
