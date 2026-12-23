import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  BUCKET_LABELS,
  FUND_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  RECEIPT_STATUS_LABELS,
  Receipt,
  ZisSettings,
} from '../types/zis';
import { formatKg, formatRupiah, formatTanggalIndo } from './format';

export function downloadReceiptPdf(receipt: Receipt, settings: ZisSettings): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

  // Emerald top header bar
  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, 148, 28, 'F');
  // Gold accent strip
  doc.setFillColor(197, 155, 39);
  doc.rect(0, 28, 148, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.institutionName, 12, 12);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(settings.institutionAddress, 12, 18);
  doc.text(`Telp/WA: ${settings.institutionPhone}`, 12, 23);

  doc.setTextColor(17, 24, 39);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('BUKTI PENERIMAAN ZIS (KUITANSI RESMI)', 12, 40);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`No. Kuitansi : ${receipt.receiptNumber}`, 12, 48);
  doc.text(`Tanggal      : ${formatTanggalIndo(receipt.txDate)}`, 12, 54);
  doc.text(`Status       : ${RECEIPT_STATUS_LABELS[receipt.status]}`, 12, 60);

  autoTable(doc, {
    startY: 66,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [31, 41, 55] },
    head: [['Keterangan', 'Rincian']],
    body: [
      ['Nama Muzaki / Donatur', receipt.muzakiName],
      ['Jenis Dana ZIS', FUND_CATEGORY_LABELS[receipt.fundCategory]],
      ['Pos Pembukuan', BUCKET_LABELS[receipt.ledgerBucket]],
      ['Program Tujuan', receipt.programTitle || 'Dana Umum ZIS'],
      ['Metode Pembayaran', PAYMENT_METHOD_LABELS[receipt.paymentMethod]],
      [
        'Nominal / Takaran',
        receipt.paymentMethod === 'beras'
          ? formatKg(receipt.riceKg)
          : formatRupiah(receipt.amountIdr),
      ],
      ['Alokasi Hak Amil', formatRupiah(receipt.amilAllocationIdr)],
      ['Dana Bersih Disalurkan', formatRupiah(receipt.netFundIdr)],
      ['Catatan', receipt.notes || '-'],
    ],
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 150;

  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  doc.text(
    'Semoga Allah SWT menerima amal ibadah Anda dan memberkahi harta yang tersisa.',
    12,
    finalY + 10
  );

  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.text(`Petugas Amil (${receipt.verifiedBy || 'UPZ SDIT Al-Ikhlas'})`, 86, finalY + 24);
  doc.setFont('helvetica', 'normal');
  doc.text('Dokumen sah dicetak secara elektronik.', 12, finalY + 32);

  doc.save(`${receipt.receiptNumber}.pdf`);
}

export function exportReportPdf(params: {
  title: string;
  periodLabel: string;
  settings: ZisSettings;
  columns: string[];
  rows: (string | number)[][];
  summaryLines: string[];
  fileName: string;
}): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, 297, 22, 'F');
  doc.setFillColor(197, 155, 39);
  doc.rect(0, 22, 297, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(`${params.settings.institutionName} — ${params.title}`, 14, 10);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Periode: ${params.periodLabel} · Dicetak pada ${formatTanggalIndo(new Date().toISOString())}`, 14, 17);

  doc.setTextColor(17, 24, 39);
  doc.setFontSize(9);
  let yPos = 31;
  params.summaryLines.forEach((line) => {
    doc.text(line, 14, yPos);
    yPos += 5;
  });

  autoTable(doc, {
    startY: yPos + 3,
    margin: { left: 14, right: 14 },
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [31, 41, 55] },
    head: [params.columns],
    body: params.rows,
  });

  doc.save(`${params.fileName}.pdf`);
}

export function exportReportExcel(
  fileName: string,
  sheets: { name: string; rows: Record<string, string | number>[] }[]
): void {
  const wb = XLSX.utils.book_new();
  sheets.forEach((sheet) => {
    const ws = XLSX.utils.json_to_sheet(sheet.rows.length > 0 ? sheet.rows : [{ Info: 'Tidak ada data' }]);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  });
  XLSX.writeFile(wb, `${fileName}.xlsx`);
}
