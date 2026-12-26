// PDF storage for the Current Affairs section.
//   GET    /api/pdfs         public list, newest first
//   GET    /pdfs/:file       public download
//   POST   /api/pdfs/:file   admin upload, sent in parts (?part=0&parts=3)
//   DELETE /api/pdfs/:file   admin delete
// Admin requests must carry the ADMIN_UPLOAD_KEY environment variable in the x-admin-key header.
import { createHash, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';

// Netlify limits: about 4.5 MB per binary request and 20 MB per streamed download.
const MAX_PART_BYTES = 4 * 1024 * 1024;
const MAX_BYTES = 19 * 1024 * 1024;
const MAX_PARTS = Math.ceil(MAX_BYTES / MAX_PART_BYTES);
// SSC_ or RRB_ prefix, then letters, numbers, spaces, _ - ( ). No other dots, so no double extensions or paths.
const NAME_PATTERN = /^(SSC|RRB)_[A-Za-z0-9][A-Za-z0-9 _()-]{0,119}\.pdf$/;

const reply = (status, message) => Response.json({ message }, { status });
const sha256 = text => createHash('sha256').update(text).digest();

function keyIsValid(req) {
  const expected = process.env.ADMIN_UPLOAD_KEY;
  return Boolean(expected) && timingSafeEqual(sha256(req.headers.get('x-admin-key') ?? ''), sha256(expected));
}

async function listPdfs(store) {
  const { blobs } = await store.list();
  const files = await Promise.all(blobs.map(async ({ key }) => ({ file: key, ...(await store.getMetadata(key))?.metadata })));
  return files.filter(f => f.size).sort((a, b) => b.uploaded - a.uploaded).map(({ file, size }) => ({ file, size }));
}

async function download(store, file) {
  const pdf = await store.get(file, { type: 'stream' });
  if (!pdf) return new Response('PDF not found', { status: 404 });
  return new Response(pdf, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${file}"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

async function upload(req, store, file) {
  const query = new URL(req.url).searchParams;
  const part = Number(query.get('part') ?? NaN);
  const parts = Number(query.get('parts') ?? NaN);
  if (!Number.isInteger(part) || !Number.isInteger(parts) || part < 0 || part >= parts) return reply(400, 'The upload request is not valid.');
  if (parts > MAX_PARTS) return reply(413, 'The file is larger than 19 MB.');
  if (await store.getMetadata(file)) return reply(409, 'A PDF with this name already exists. Rename the new file, or delete the old one first.');

  const body = Buffer.from(await req.arrayBuffer());
  if (!body.length || body.length > MAX_PART_BYTES) return reply(400, 'The upload request is not valid.');
  if (part === 0 && body.toString('latin1', 0, 5) !== '%PDF-') return reply(422, 'This file is not a valid PDF.');

  const partStore = getStore({ name: 'pdf-parts', consistency: 'strong' });
  const partKeys = Array.from({ length: parts }, (_, i) => `${file}/${i}`);
  if (part < parts - 1) {
    await partStore.set(partKeys[part], body);
    return reply(202, 'Part received.');
  }

  // Last part: join everything, check the whole file, then publish it.
  const earlier = await Promise.all(partKeys.slice(0, -1).map(key => partStore.get(key, { type: 'arrayBuffer' })));
  await Promise.all(partKeys.slice(0, -1).map(key => partStore.delete(key)));
  if (earlier.some(data => !data)) return reply(400, 'Part of the file is missing. Please upload it again.');
  const pdf = Buffer.concat([...earlier.map(data => Buffer.from(data)), body]);
  if (pdf.length > MAX_BYTES) return reply(413, 'The file is larger than 19 MB.');
  if (!pdf.subarray(-1024).includes('%%EOF')) return reply(422, 'This file is not a valid PDF.');

  await store.set(file, pdf, { metadata: { size: pdf.length, uploaded: Date.now() } });
  return reply(201, `${file} was uploaded and is now public.`);
}

export default async req => {
  const store = getStore({ name: 'pdfs', consistency: 'strong' });
  const isAdminRequest = req.method !== 'GET';
  if (isAdminRequest && !keyIsValid(req)) return reply(403, 'The admin key is not correct, or no key has been set up yet.');

  let file = new URL(req.url).pathname.split('pdfs/')[1];
  if (file === undefined) return isAdminRequest ? reply(405, 'Not allowed.') : Response.json(await listPdfs(store), { headers: { 'Cache-Control': 'no-store' } });
  try { file = decodeURIComponent(file); } catch { file = ''; }
  if (!NAME_PATTERN.test(file)) return isAdminRequest ? reply(422, 'The filename must start with SSC_ or RRB_, end in .pdf, and use only letters, numbers, spaces, _ - ( ).') : new Response('PDF not found', { status: 404 });

  if (req.method === 'GET') return download(store, file);
  if (req.method === 'POST') return upload(req, store, file);
  await store.delete(file);
  return reply(200, `${file} was deleted.`);
};

export const config = { path: ['/api/pdfs', '/api/pdfs/:file', '/pdfs/:file'], method: ['GET', 'POST', 'DELETE'] };
