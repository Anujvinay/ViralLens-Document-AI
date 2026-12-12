import mongoose from 'mongoose';
import pdf from 'pdf-parse';
import { Chunk, Document, Message, Version } from '../models/index.js';
import type { PdfPageData } from '../types/domain.js';
import { chunkPages, extractPdfPageText } from './pdf.service.js';
import { embed, toObjectId } from './rag.service.js';

/** Polls Atlas Vector Search briefly so newly ready PDFs are immediately queryable without delaying UI activation past 15s. */
async function waitForVectorIndex(
  userId: string,
  versionId: string,
  probeVector: number[],
  expectedCount: number
): Promise<void> {
  const target = Math.min(expectedCount, 200);
  const limit = Math.max(target, 1);
  const numCandidates = Math.min(Math.max(limit * 4, 100), 1000);
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    try {
      const hits = await Chunk.aggregate<{ n: number }>([
        {
          $vectorSearch: {
            index: 'chunk_vector_index',
            path: 'embedding',
            queryVector: probeVector,
            numCandidates,
            limit,
            filter: { userId: toObjectId(userId), versionId: toObjectId(versionId), status: 'active' }
          }
        },
        { $count: 'n' }
      ]);
      if ((hits[0]?.n || 0) >= target) return;
    } catch {
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 1500));
  }
}

export async function processPdf(documentId: string, versionId: string, userId: string, buffer: Buffer): Promise<void> {
  try {
    const pages: Array<{ page: number; text: string }> = [];
    let current = 0;

    const parsed = await pdf(buffer, {
      pagerender: async (pageData: PdfPageData) => {
        current += 1;
        const content = await pageData.getTextContent({ normalizeWhitespace: true });
        const text = extractPdfPageText(content.items);
        pages.push({ page: current, text });
        return text;
      }
    });

    if (!pages.length && parsed.text) pages.push({ page: 1, text: parsed.text });
    const pieces = chunkPages(pages);
    if (!pieces.length) throw new Error('The PDF contains no extractable text');

    const docs = [];
    for (const piece of pieces) {
      docs.push({
        ...piece,
        embedding: await embed(piece.text),
        userId,
        documentId,
        versionId,
        status: 'active' as const
      });
    }

    await Chunk.insertMany(docs);
    await waitForVectorIndex(userId, versionId, docs[0].embedding, docs.length);

    // Swap activeVersionId atomically while keeping prior versions queryable until replacement completes.
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const activated = await Version.updateOne(
          { _id: versionId, userId, status: 'processing' },
          { $set: { status: 'active', pageCount: parsed.numpages } }
        ).session(session);
        if (!activated.modifiedCount) throw new Error('Version is no longer processable');

        const doc = await Document.findOne({ _id: documentId, userId, status: 'processing' }).session(session);
        if (!doc) throw new Error('Document was deleted or replaced');

        await Version.updateMany(
          { documentId, userId, _id: { $ne: versionId }, status: 'active' },
          { $set: { status: 'retired' } }
        ).session(session);
        await Document.updateOne(
          { _id: documentId, userId, status: 'processing' },
          { $set: { status: 'ready', activeVersionId: versionId } }
        ).session(session);
      });
    } finally {
      await session.endSession();
    }

    await Chunk.deleteMany({ documentId, userId, versionId: { $ne: versionId } });
    await Message.updateMany(
      { userId, 'citations.documentId': documentId },
      { $set: { citations: [], content: 'This answer was invalidated because a cited document was replaced.' } }
    );
  } catch (error) {
    await Version.updateOne(
      { _id: versionId, userId, status: 'processing' },
      { $set: { status: 'failed', error: 'PDF processing failed' } }
    );
    await Chunk.deleteMany({ versionId, userId });
    await Document.updateOne({ _id: documentId, userId, status: 'processing' }, [
      { $set: { status: { $cond: [{ $ifNull: ['$activeVersionId', false] }, 'ready', 'failed'] } } }
    ]);
    throw error;
  }
}
