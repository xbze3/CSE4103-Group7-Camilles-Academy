/**
 * Educational resources and categories (REQ-37 to REQ-49).
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { clearSettingsCache } from '../../src/modules/admin/settings.service.js';
import { db, resetDatabase } from '../support/db.js';
import { expectError, signIn, teardown } from '../support/http.js';
import { buildWorld } from '../support/world.js';

let world;
let teacher;
let student;
let classId;

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
const PROGRAM = Buffer.from('MZ\x90\x00 this is not a PDF');

beforeEach(async () => {
  await resetDatabase();
  world = await buildWorld();
  classId = world.classes.diamondMath.id;
  teacher = await signIn(world.users.diamondTeacher);
  student = await signIn(world.users.diamondStudent);
});

after(teardown);

function upload(agent, fields, file = PDF, name = 'notes.pdf') {
  const req = agent.post(`/api/classes/${classId}/resources`);
  for (const [key, value] of Object.entries({ kind: 'file', published: 'true', ...fields })) req.field(key, String(value));
  if (file) req.attach('file', file, name);
  return req;
}

describe('uploading and sharing (REQ-37 to REQ-43)', () => {
  test('the class teacher uploads a file and shares a link', async () => {
    const file = await upload(teacher, { title: 'Week 1 notes', description: 'Linear equations', week: 1 });
    assert.equal(file.status, 201, JSON.stringify(file.body));
    assert.equal(file.body.data.kind, 'file');
    assert.equal(file.body.data.fileName, 'notes.pdf');
    assert.equal(file.body.data.fileSize, PDF.length);
    assert.equal(file.body.data.week, 1);
    assert.equal(file.body.data.version, 1);

    const link = await teacher
      .post(`/api/classes/${classId}/resources`)
      .field('title', 'Khan Academy video')
      .field('kind', 'link')
      .field('url', 'https://www.youtube.com/watch?v=abc')
      .field('published', 'true');
    assert.equal(link.status, 201, JSON.stringify(link.body));
    assert.equal(link.body.data.url, 'https://www.youtube.com/watch?v=abc');
  });

  test('only PDF, DOCX, PPTX, JPG and PNG are accepted, checked by content', async () => {
    expectError(await upload(teacher, { title: 'Program' }, PROGRAM, 'setup.exe'), 400, 'UNSUPPORTED_FILE');
    expectError(await upload(teacher, { title: 'Disguised' }, PROGRAM, 'notes.pdf'), 400, 'UNSUPPORTED_FILE');
    expectError(await upload(teacher, { title: 'Wrong type' }, PNG, 'photo.pdf'), 400, 'UNSUPPORTED_FILE');
    assert.equal((await upload(teacher, { title: 'Photo' }, PNG, 'board.png')).status, 201);
  });

  test('files over the configured size limit are refused (REQ-42)', async () => {
    await db('settings').insert({ setting_key: 'uploadMaxSizeMb', value: '1' });
    clearSettingsCache();
    const big = Buffer.concat([PDF, Buffer.alloc(1024 * 1024 + 10)]);
    expectError(await upload(teacher, { title: 'Big' }, big, 'big.pdf'), 413, 'FILE_TOO_LARGE');
  });

  test('links must be web addresses, and a file resource needs a file', async () => {
    const res = await teacher
      .post(`/api/classes/${classId}/resources`)
      .field('title', 'Bad link')
      .field('kind', 'link')
      .field('url', 'javascript:alert(1)');
    expectError(res, 400, 'VALIDATION_ERROR');
    expectError(await upload(teacher, { title: 'No file' }, null), 400, 'FILE_REQUIRED');
  });

  test('only the class teacher can upload', async () => {
    const other = await signIn(world.users.diamondTeacher2);
    expectError(await upload(other, { title: 'Notes' }), 404, 'NOT_FOUND');
    expectError(await upload(student, { title: 'Notes' }), 403, 'FORBIDDEN');
  });
});

describe('what students see (REQ-36, REQ-41, REQ-47, REQ-48)', () => {
  test('students see published resources only, and can search', async () => {
    await upload(teacher, { title: 'Algebra notes', description: 'Equations' });
    await upload(teacher, { title: 'Draft worksheet', published: 'false' });
    await upload(teacher, { title: 'Geometry notes' });

    const all = (await teacher.get(`/api/classes/${classId}/resources`)).body.data;
    assert.equal(all.length, 3);
    const visible = (await student.get(`/api/classes/${classId}/resources`)).body.data;
    assert.deepEqual(visible.map((item) => item.title).sort(), ['Algebra notes', 'Geometry notes']);
    const found = (await student.get(`/api/classes/${classId}/resources?q=equat`)).body.data;
    assert.deepEqual(found.map((item) => item.title), ['Algebra notes']);
  });

  test('enrolled students download published files; the download is recorded as platform usage', async () => {
    const created = (await upload(teacher, { title: 'Notes' })).body.data;
    const res = await student.get(`/api/resources/${created.id}/download`).buffer(true).parse((r, done) => {
      const chunks = [];
      r.on('data', (chunk) => chunks.push(chunk));
      r.on('end', () => done(null, Buffer.concat(chunks)));
    });
    assert.equal(res.status, 200);
    assert.match(res.headers['content-disposition'], /notes\.pdf/);
    assert.equal(res.headers['content-type'], 'application/pdf');
    assert.ok(Buffer.compare(res.body, PDF) === 0, 'the same bytes come back');

    const event = await db('activity_events').where({ record_type: 'resource', record_id: created.id }).first();
    assert.equal(event.category, 'platform_usage');
    assert.equal(event.event_type, 'RESOURCE_OPENED');
  });

  test('students outside the class, and unpublished files, are not found', async () => {
    const draft = (await upload(teacher, { title: 'Draft', published: 'false' })).body.data;
    expectError(await student.get(`/api/resources/${draft.id}/download`), 404, 'NOT_FOUND');
    const published = (await upload(teacher, { title: 'Notes' })).body.data;
    const outsider = await signIn(world.users.diamondStudent3);
    expectError(await outsider.get(`/api/resources/${published.id}/download`), 404, 'NOT_FOUND');
    expectError(await outsider.get(`/api/classes/${classId}/resources`), 404, 'NOT_FOUND');
  });
});

describe('editing, replacing and removing (REQ-40, REQ-49)', () => {
  test('the teacher edits details, replaces the file and removes a resource', async () => {
    const created = (await upload(teacher, { title: 'Notes', published: 'false' })).body.data;
    const edited = await teacher.patch(`/api/resources/${created.id}`).send({ title: 'Week 2 notes', week: 2, published: true });
    assert.equal(edited.status, 200, JSON.stringify(edited.body));
    assert.equal(edited.body.data.title, 'Week 2 notes');
    assert.equal(edited.body.data.published, true);

    const replaced = await teacher.put(`/api/resources/${created.id}/file`).attach('file', PNG, 'board.png');
    assert.equal(replaced.status, 200, JSON.stringify(replaced.body));
    assert.equal(replaced.body.data.version, 2);
    assert.equal(replaced.body.data.fileName, 'board.png');

    assert.equal((await teacher.delete(`/api/resources/${created.id}`)).status, 204);
    assert.deepEqual((await student.get(`/api/classes/${classId}/resources`)).body.data, []);
    const row = await db('resources').where({ id: created.id }).first();
    assert.equal(row.status, 'removed', 'kept, only hidden');
  });
});

describe('categories (REQ-44 to REQ-46, REQ-49)', () => {
  test('categories are created, renamed and deleted; resources move without re-uploading', async () => {
    const created = await teacher.post(`/api/classes/${classId}/categories`).send({ name: 'Week 1' });
    assert.equal(created.status, 201);
    const categoryId = created.body.data.id;
    expectError(await teacher.post(`/api/classes/${classId}/categories`).send({ name: 'week 1' }), 400, 'DUPLICATE_CATEGORY');

    const resource = (await upload(teacher, { title: 'Notes', categoryId })).body.data;
    assert.equal(resource.categoryId, categoryId);
    const filtered = (await student.get(`/api/classes/${classId}/resources?categoryId=${categoryId}`)).body.data;
    assert.equal(filtered.length, 1);

    const renamed = await teacher.patch(`/api/classes/${classId}/categories/${categoryId}`).send({ name: 'Linear equations' });
    assert.equal(renamed.body.data.name, 'Linear equations');

    assert.equal((await teacher.delete(`/api/classes/${classId}/categories/${categoryId}`)).status, 204);
    const after = (await teacher.get(`/api/classes/${classId}/resources`)).body.data;
    assert.equal(after[0].categoryId, null, 'its resources become uncategorised');
  });

  test('a category from another class cannot be used', async () => {
    const crane = await signIn(world.users.craneTeacher);
    const other = (await crane.post(`/api/classes/${world.classes.craneMath.id}/categories`).send({ name: 'Theirs' })).body.data;
    expectError(await upload(teacher, { title: 'Notes', categoryId: other.id }), 400, 'INVALID_RESOURCE');
  });
});
