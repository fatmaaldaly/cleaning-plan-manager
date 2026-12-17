import PDFDocument from "pdfkit";
import { dateTimeInZone } from "../../lib/time.js";
import type { ProofReport } from "./service.js";

const COLORS = {
  ink: "#111827",
  muted: "#6b7280",
  line: "#e5e7eb",
  headerFill: "#f3f4f6",
  ok: "#047857",
  bad: "#b91c1c",
} as const;

const MARGIN = 40;
const ROW_HEIGHT = 18;

interface Column {
  label: string;
  width: number;
}

const SCAN_COLUMNS: readonly Column[] = [
  { label: "Scanned", width: 92 },
  { label: "Synced", width: 92 },
  { label: "Staff", width: 90 },
  { label: "In window", width: 52 },
  { label: "Photo", width: 36 },
  { label: "Checklist", width: 62 },
  { label: "Audit hash", width: 91 },
];

const MISSED_COLUMNS: readonly Column[] = [
  { label: "Date", width: 90 },
  { label: "Window", width: 90 },
  { label: "Assigned to", width: 160 },
  { label: "Status", width: 175 },
];

/** Renders the proof report as an A4 PDF. */
export function proofToPdf(report: ProofReport): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    margin: MARGIN,
    info: {
      Title: `Cleaning proof: ${report.room.name}`,
      Subject: `${report.range.from} to ${report.range.to}`,
      Creator: "Cleaning Plan Manager",
    },
  });

  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const pageBottom = (): number => doc.page.height - MARGIN;
  const contentWidth = doc.page.width - MARGIN * 2;
  const tz = report.timeZone;

  // ---- Header -------------------------------------------------------------
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(20).text("Cleaning proof");
  doc.moveDown(0.2);
  doc.font("Helvetica").fontSize(12).text(`${report.room.name} · Floor ${report.room.floor}`);
  doc.moveDown(0.4);
  doc
    .fillColor(COLORS.muted)
    .fontSize(9)
    .text(`Period: ${report.range.from} to ${report.range.to} (${tz})`)
    .text(`Generated: ${dateTimeInZone(new Date(report.generatedAt), tz)} by ${report.generatedBy}`);
  doc.moveDown(0.8);

  // ---- Integrity ------------------------------------------------------------
  const chainColor = report.chain.valid ? COLORS.ok : COLORS.bad;
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(chainColor)
    .text(
      report.chain.valid
        ? `Audit chain verified: all ${report.chain.totalEntries} entries are intact.`
        : "Audit chain verification FAILED: records may have been altered.",
    );
  if (report.chain.lastHash !== null) {
    doc.font("Courier").fontSize(7).fillColor(COLORS.muted).text(`Chain head: ${report.chain.lastHash}`);
  }
  doc.moveDown(0.8);

  // ---- Summary ----------------------------------------------------------------
  const { summary } = report;
  doc
    .font("Helvetica")
    .fontSize(10)
    .fillColor(COLORS.ink)
    .text(
      `Expected cleanings: ${summary.expected}    Done: ${summary.done}    ` +
        `Missed: ${summary.missed + summary.overdue}    QR scans: ${summary.scans}`,
    );
  doc.moveDown(1);

  // ---- Tables -----------------------------------------------------------------
  const drawRow = (columns: readonly Column[], cells: readonly string[], header: boolean): void => {
    if (doc.y + ROW_HEIGHT > pageBottom()) doc.addPage();
    const y = doc.y;
    if (header) doc.rect(MARGIN, y, contentWidth, ROW_HEIGHT).fill(COLORS.headerFill);
    doc.fillColor(COLORS.ink).font(header ? "Helvetica-Bold" : "Helvetica").fontSize(8);

    let x = MARGIN + 4;
    columns.forEach((column, index) => {
      doc.text(cells[index] ?? "", x, y + 5, { width: column.width - 8, lineBreak: false, ellipsis: true });
      x += column.width;
    });

    doc
      .moveTo(MARGIN, y + ROW_HEIGHT)
      .lineTo(MARGIN + contentWidth, y + ROW_HEIGHT)
      .strokeColor(COLORS.line)
      .lineWidth(0.5)
      .stroke();
    doc.x = MARGIN;
    doc.y = y + ROW_HEIGHT;
  };

  const sectionTitle = (title: string): void => {
    if (doc.y + ROW_HEIGHT * 3 > pageBottom()) doc.addPage();
    doc.font("Helvetica-Bold").fontSize(12).fillColor(COLORS.ink).text(title, MARGIN, doc.y);
    doc.moveDown(0.4);
  };

  sectionTitle(`Confirmed cleanings (${report.scans.length})`);
  if (report.scans.length === 0) {
    doc.font("Helvetica").fontSize(9).fillColor(COLORS.muted).text("No QR scans in this period.");
  } else {
    drawRow(SCAN_COLUMNS, SCAN_COLUMNS.map((column) => column.label), true);
    for (const scan of report.scans) {
      drawRow(
        SCAN_COLUMNS,
        [
          dateTimeInZone(new Date(scan.scannedAt), tz),
          dateTimeInZone(new Date(scan.syncedAt), tz),
          scan.staff,
          scan.withinSchedule ? "Yes" : "No",
          scan.hasPhoto ? "Yes" : "No",
          `${scan.checklist.length} items`,
          scan.auditHash === null ? "-" : `${scan.auditHash.slice(0, 16)}…`,
        ],
        false,
      );
    }
  }
  doc.moveDown(1.2);

  sectionTitle(`Missed cleanings (${report.missed.length})`);
  if (report.missed.length === 0) {
    doc.font("Helvetica").fontSize(9).fillColor(COLORS.muted).text("None: every scheduled cleaning was confirmed.");
  } else {
    drawRow(MISSED_COLUMNS, MISSED_COLUMNS.map((column) => column.label), true);
    for (const slot of report.missed) {
      drawRow(
        MISSED_COLUMNS,
        [slot.date, `${slot.window.start}–${slot.window.end}`, slot.assignee.name, slot.status === "missed" ? "Missed" : "Overdue (today)"],
        false,
      );
    }
  }

  doc.end();
  return done;
}
