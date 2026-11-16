/**
 * Mock data for development and demonstrations (SRS 5.2: fictional records only).
 * Replaces all existing users, classes and enrolments. Every account's password is
 * DEMO_PASSWORD; see the README for the sign-in list.
 */
import { campusIdsByCode, insertUser, truncateAll } from '../fixtures.js';
import { hashPassword } from '../../lib/password.js';

export const DEMO_PASSWORD = 'Demo#2026';
const DOMAIN = 'camilles.test';
const PERIOD = '2026-2027 Term 1';

const CAMPUSES = [
  { code: 'SOE', slug: 'soesdyke' },
  { code: 'DIA', slug: 'diamond' },
  { code: 'CRA', slug: 'crane' },
  { code: 'LUS', slug: 'lusignan' },
];

const TEACHERS = {
  SOE: ['Andrea Fraser', 'Kevin Ramnauth'],
  DIA: ['Shondell Williams', 'Rajesh Persaud'],
  CRA: ['Natasha Gomes', 'Damian Khan'],
  LUS: ['Melissa Hinds', 'Ravi Singh'],
};

const STUDENTS = {
  SOE: ['Aaliyah Benn', 'Jaden Charles', 'Priya Doobay', 'Tyrese Edwards'],
  DIA: ['Kezia Franklin', 'Marcus Griffith', 'Anjali Harripersaud', 'Devon Isaacs'],
  CRA: ['Shania James', 'Omari King', 'Leela Lall', 'Nathan Mohabir'],
  LUS: ['Renee Narine', 'Joshua Ogle', 'Sasha Prashad', 'Kareem Quintin'],
};

const PARENTS = {
  SOE: 'Gail Benn',
  DIA: 'Winston Franklin',
  CRA: 'Lorna James',
  LUS: 'Patrick Narine',
};

const CLASSES = [
  { suffix: 'F4-MATH', name: 'Form 4 Mathematics', subject: 'Mathematics' },
  { suffix: 'F4-ENG', name: 'Form 4 English A', subject: 'English' },
];

function emailFor(name) {
  return `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@${DOMAIN}`;
}

export async function seed(knex) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to load demo data into a production database.');
  }
  await truncateAll(knex);

  const campusIds = await campusIdsByCode(knex);
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const add = (campusCode, role, name, extra = {}) =>
    insertUser(knex, {
      campusId: campusIds[campusCode],
      campusCode,
      role,
      name,
      email: extra.email ?? emailFor(name),
      passwordHash,
      ...extra,
    });

  const principal = await add('DIA', 'admin', 'Camille Persaud', {
    email: `principal@${DOMAIN}`,
    academyWide: true,
  });

  for (const { code, slug } of CAMPUSES) {
    await add(code, 'admin', `${slug[0].toUpperCase()}${slug.slice(1)} Campus Administrator`, {
      email: `admin.${slug}@${DOMAIN}`,
    });

    const teachers = [];
    for (const name of TEACHERS[code]) teachers.push(await add(code, 'teacher', name));

    const students = [];
    for (const name of STUDENTS[code]) students.push(await add(code, 'student', name));

    const parent = await add(code, 'parent', PARENTS[code]);
    await knex('guardian_links').insert({
      guardian_id: parent.id,
      student_id: students[0].id,
      verified_by: principal.id,
    });

    for (const [index, definition] of CLASSES.entries()) {
      const [classId] = await knex('subject_classes').insert({
        campus_id: campusIds[code],
        teacher_id: teachers[index].id,
        code: `${code}-${definition.suffix}`,
        name: definition.name,
        subject: definition.subject,
        academic_period: PERIOD,
        created_by: principal.id,
      });
      await knex('enrollments').insert(
        students.map((student) => ({ student_id: student.id, class_id: classId, enrolled_by: principal.id })),
      );
    }
  }

  // Cross-campus example: a Diamond teacher explicitly authorised to also teach at Crane.
  const crossCampusTeacher = await knex('users').where({ email: emailFor('Rajesh Persaud') }).first('id');
  await knex('campus_access').insert({
    user_id: crossCampusTeacher.id,
    campus_id: campusIds.CRA,
    access_role: 'teacher',
    granted_by: principal.id,
  });
  const [physicsId] = await knex('subject_classes').insert({
    campus_id: campusIds.CRA,
    teacher_id: crossCampusTeacher.id,
    code: 'CRA-F5-PHYS',
    name: 'Form 5 Physics',
    subject: 'Physics',
    academic_period: PERIOD,
    created_by: principal.id,
  });
  const craneStudents = await knex('users')
    .whereIn('email', STUDENTS.CRA.slice(0, 2).map(emailFor))
    .pluck('id');
  await knex('enrollments').insert(
    craneStudents.map((studentId) => ({ student_id: studentId, class_id: physicsId, enrolled_by: principal.id })),
  );
}
