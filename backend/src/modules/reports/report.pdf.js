/**
 * Renders a report (see report.service.js) as a PDF (REQ-105). One section per student, starting
 * on a new page, with a table per class and the summaries. Uses the PDF standard fonts, so no
 * font files are needed.
 */
import PDFDocument from 'pdfkit';

const INK = '#1b2433';
const MUTED = '#5b6575';
const RULE = '#d8dee6';
const GREEN = '#23664f';
const MARGIN = 50;
const STATUS = { final: 'Final', not_final: 'Not final', missing: 'Missing' };
const KIND = { test: 'Test', assignment: 'Assignment', manual: 'Class work' };

const fmtDate = (date) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtPercent = (value) => (value == null ? 'None yet' : `${value}%`);

/** Streams the PDF to `res`. */
export function writeReportPdf(report, res) {
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN, info: { Title: "Academic performance report, Camille's Academy" } });
  doc.pipe(res);
  report.students.forEach((entry, index) => {
    if (index > 0) doc.addPage();
    header(doc, report);
    student(doc, entry, report);
  });
  doc.end();
}

function header(doc, report) {
  doc.fillColor(GREEN).font('Helvetica-Bold').fontSize(16).text("Camille's Academy", MARGIN, MARGIN);
  doc.fillColor(INK).fontSize(12).text('Academic performance report');
  doc.fillColor(MUTED).font('Helvetica').fontSize(9).text(`Generated ${fmtDate(report.generatedAt)} by ${report.generatedBy}`);
  rule(doc);
}

function student(doc, entry, report) {
  doc.moveDown(0.6).fillColor(INK).font('Helvetica-Bold').fontSize(14).text(entry.student.name);
  doc.font('Helvetica').fontSize(10).fillColor(MUTED).text(`${entry.student.userCode}, ${entry.student.campus} campus`);
  doc.moveDown(0.4).fillColor(INK).font('Helvetica-Bold').fontSize(11).text(`Overall: ${fmtPercent(entry.overall.percent)}`, { continued: true });
  doc.font('Helvetica').fillColor(MUTED).text(`   from ${entry.overall.final} released ${entry.overall.final === 1 ? 'result' : 'results'}`);

  for (const item of entry.classes) {
    ensureSpace(doc, 90);
    doc.moveDown(0.8).fillColor(INK).font('Helvetica-Bold').fontSize(11).text(`${item.class.name} (${item.class.code})`);
    doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(`${item.class.academicPeriod}, teacher ${item.class.teacher}`);
    table(doc, item.items);
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(INK).text(`Class score: ${fmtPercent(item.summary.percent)}`, MARGIN);
    const open = [];
    if (item.summary.notFinal) open.push(`${item.summary.notFinal} not final`);
    if (item.summary.missing) open.push(`${item.summary.missing} missing`);
    if (open.length) doc.font('Helvetica').fillColor(MUTED).text(open.join(', '));
  }

  ensureSpace(doc, 60);
  doc.moveDown(1);
  rule(doc);
  doc.moveDown(0.4).font('Helvetica').fontSize(8).fillColor(MUTED);
  if (report.includesUnreleased && (entry.overall.notFinal || entry.overall.missing)) {
    doc.text('This report includes work that is not final: still being marked, marked but not released, or missing. Only released marks count towards the scores, so it may not represent final performance.');
    doc.moveDown(0.3);
  }
  doc.text('Scores reflect assessment information entered and released by authorised staff. This report does not by itself determine promotion or certification.');
}

const COLS = [
  { label: 'Work', width: 230 },
  { label: 'Type', width: 80 },
  { label: 'Marks', width: 70, align: 'right' },
  { label: 'Score', width: 55, align: 'right' },
  { label: 'Status', width: 60 },
];

function table(doc, items) {
  doc.moveDown(0.3);
  if (items.length === 0) {
    doc.font('Helvetica').fontSize(9).fillColor(MUTED).text('No results yet.', MARGIN);
    doc.moveDown(0.3);
    return;
  }
  row(doc, COLS.map((col) => col.label), { bold: true });
  for (const item of items) {
    ensureSpace(doc, 20);
    row(doc, [
      item.title,
      KIND[item.kind] ?? item.kind,
      item.marks == null ? '' : `${item.marks} / ${item.maxMarks}`,
      item.percent == null ? '' : `${item.percent}%`,
      STATUS[item.status],
    ]);
  }
  doc.moveDown(0.3);
}

function row(doc, cells, { bold = false } = {}) {
  const y = doc.y;
  let x = MARGIN;
  let height = 0;
  doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(bold ? MUTED : INK);
  COLS.forEach((col, index) => {
    const text = String(cells[index] ?? '');
    doc.text(text, x + 4, y + 4, { width: col.width - 8, align: col.align ?? 'left' });
    height = Math.max(height, doc.heightOfString(text, { width: col.width - 8 }));
    x += col.width;
  });
  const bottom = y + height + 8;
  doc.moveTo(MARGIN, bottom).lineTo(MARGIN + COLS.reduce((sum, col) => sum + col.width, 0), bottom).strokeColor(RULE).lineWidth(0.5).stroke();
  doc.x = MARGIN;
  doc.y = bottom;
}

function rule(doc) {
  doc.moveDown(0.4);
  doc.moveTo(MARGIN, doc.y).lineTo(doc.page.width - MARGIN, doc.y).strokeColor(RULE).lineWidth(1).stroke();
}

function ensureSpace(doc, needed) {
  if (doc.y + needed > doc.page.height - MARGIN) doc.addPage();
}
