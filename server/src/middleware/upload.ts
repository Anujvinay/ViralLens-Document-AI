import Busboy from 'busboy';
import type { Request } from 'express';
import { env } from '../config/env.js';
import { HttpError } from './security.js';
import type { UploadedPdf } from '../types/domain.js';

export function parsePdfUpload(req: Request): Promise<UploadedPdf> {
  return new Promise((resolve, reject) => {
    if (!req.is('multipart/form-data')) {
      reject(new HttpError(415, 'Expected multipart PDF upload'));
      return;
    }

    let bb: ReturnType<typeof Busboy>;
    try {
      bb = Busboy({
        headers: req.headers,
        limits: {
          fileSize: env.MAX_UPLOAD_MB * 1024 * 1024,
          files: 1,
          fields: 1,
          fieldSize: 1024,
          parts: 2
        }
      });
    } catch {
      reject(new HttpError(400, 'Malformed multipart request'));
      return;
    }

    const data: Buffer[] = [];
    let name = 'upload.pdf';
    let title: string | undefined;
    let received = false;
    let failed = false;

    const fail = (error: Error) => {
      failed = true;
      reject(error);
    };

    bb.on('field', (key: string, value: string) => {
      if (key === 'title') title = value;
    });

    bb.on('file', (_field: string, file: NodeJS.ReadableStream, info: { filename: string; mimeType: string }) => {
      received = true;
      name = info.filename || name;
      if (info.mimeType !== 'application/pdf') {
        file.resume();
        fail(new HttpError(415, 'Only PDF uploads are accepted'));
        return;
      }
      file.on('data', (part: Buffer) => data.push(part));
      file.on('limit', () => fail(new HttpError(413, 'File exceeds configured size limit')));
    });

    bb.on('filesLimit', () => fail(new HttpError(400, 'Only one PDF is allowed')));
    bb.on('partsLimit', () => fail(new HttpError(400, 'Too many multipart parts')));
    bb.on('finish', () => {
      if (failed) return;
      if (!received) {
        reject(new HttpError(400, 'PDF file is required'));
        return;
      }
      resolve({ buffer: Buffer.concat(data), name, title });
    });
    bb.on('error', () => fail(new HttpError(400, 'Malformed multipart request')));
    req.on('aborted', () => fail(new HttpError(400, 'Upload aborted')));

    req.pipe(bb);
  });
}
