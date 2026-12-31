import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
export const DOCUMENT_TYPES = {
  pdf: 'application/pdf',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
export const UPLOAD_TYPES = { ...IMAGE_TYPES, ...DOCUMENT_TYPES };

// Turns a link from a tool call into what OpenAI takes. Files stored here are read from disk,
// so OpenAI never has to fetch them from us. Other links are passed on, never fetched by this server.
export function linkInput(link, types, { publicUrl, imagesDir, uploadsDir }) {
  if (!link.startsWith(`${publicUrl}/`)) {
    if (!link.startsWith('https://')) throw new Error(`Only https links are accepted: ${link}`);
    return { url: link };
  }
  const match = link.slice(publicUrl.length).match(/^\/(images|files)\/([0-9a-f-]{36})\.([a-z]+)$/);
  const [, folder, id, ext] = match ?? [];
  if (!match || !Object.hasOwn(types, ext)) {
    throw new Error(`This tool needs a ${Object.keys(types).join(', ')} file link, got: ${link}`);
  }
  const path = join(folder === 'images' ? imagesDir : uploadsDir, `${id}.${ext}`);
  if (!existsSync(path)) throw new Error(`File not found, it may have been deleted: ${link}`);
  return { name: `file.${ext}`, dataUrl: `data:${types[ext]};base64,${readFileSync(path).toString('base64')}` };
}

// For tools that need the pixels here: images stored on this server only, as it never fetches other links.
export function ownImage(link, files) {
  const { dataUrl } = linkInput(link, IMAGE_TYPES, files);
  if (!dataUrl) throw new Error(`This tool needs a link from this server. Upload the image with create_upload_url first: ${link}`);
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
}
