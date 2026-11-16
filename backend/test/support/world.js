/**
 * A small, fixed school used by the integration tests. It spans two campuses (Diamond and
 * Crane) so every test can probe cross-campus isolation, and includes every role.
 */
import { campusIdsByCode, insertUser } from '../../src/db/fixtures.js';
import { hashPassword } from '../../src/lib/password.js';
import { db } from './db.js';

export const PASSWORD = 'Correct-Horse-9';
const PERIOD = '2026-2027 Term 1';

let passwordHashPromise;

export async function buildWorld() {
  passwordHashPromise ??= hashPassword(PASSWORD);
  const passwordHash = await passwordHashPromise;
  const campus = await campusIdsByCode(db);

  const user = async (key, campusCode, role, extra = {}) => {
    const email = `${key.toLowerCase()}@school.test`;
    const created = await insertUser(db, {
      campusId: campus[campusCode],
      campusCode,
      role,
      name: key,
      email,
      passwordHash,
      ...extra,
    });
    return { ...created, email, campusId: campus[campusCode], role };
  };

  const users = {
    academyAdmin: await user('AcademyAdmin', 'DIA', 'admin', { academyWide: true }),
    diamondAdmin: await user('DiamondAdmin', 'DIA', 'admin'),
    craneAdmin: await user('CraneAdmin', 'CRA', 'admin'),
    diamondTeacher: await user('DiamondTeacher', 'DIA', 'teacher'),
    diamondTeacher2: await user('DiamondTeacherTwo', 'DIA', 'teacher'),
    craneTeacher: await user('CraneTeacher', 'CRA', 'teacher'),
    diamondStudent: await user('DiamondStudent', 'DIA', 'student'),
    diamondStudent2: await user('DiamondStudentTwo', 'DIA', 'student'),
    diamondStudent3: await user('DiamondStudentThree', 'DIA', 'student'),
    craneStudent: await user('CraneStudent', 'CRA', 'student'),
    diamondParent: await user('DiamondParent', 'DIA', 'parent'),
    craneParent: await user('CraneParent', 'CRA', 'parent'),
  };

  const addClass = async (code, campusCode, teacher) => {
    const [id] = await db('subject_classes').insert({
      campus_id: campus[campusCode],
      teacher_id: teacher.id,
      code,
      name: `${code} class`,
      subject: 'Mathematics',
      academic_period: PERIOD,
    });
    return { id, code, campusId: campus[campusCode] };
  };
  const classes = {
    diamondMath: await addClass('DIA-MATH', 'DIA', users.diamondTeacher),
    craneMath: await addClass('CRA-MATH', 'CRA', users.craneTeacher),
  };

  const enroll = async (student, cls) => {
    const [id] = await db('enrollments').insert({ student_id: student.id, class_id: cls.id });
    return id;
  };
  const enrollments = {
    diamondStudentInDiamondMath: await enroll(users.diamondStudent, classes.diamondMath),
    diamondStudent2InDiamondMath: await enroll(users.diamondStudent2, classes.diamondMath),
    craneStudentInCraneMath: await enroll(users.craneStudent, classes.craneMath),
  };

  const [diamondParentLink] = await db('guardian_links').insert({
    guardian_id: users.diamondParent.id,
    student_id: users.diamondStudent.id,
    verified_by: users.academyAdmin.id,
  });
  const [craneParentLink] = await db('guardian_links').insert({
    guardian_id: users.craneParent.id,
    student_id: users.craneStudent.id,
    verified_by: users.academyAdmin.id,
  });

  return {
    campus,
    period: PERIOD,
    users,
    classes,
    enrollments,
    links: { diamondParentLink, craneParentLink },
  };
}
