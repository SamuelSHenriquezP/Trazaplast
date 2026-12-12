import { allocateShares } from '@/domain/economics/allocation';
import { jsPDF } from 'jspdf';
import type { BuyerRequest, DeliveryRecord, LotConsolidation, MaterialLot } from '@/types/domain';
import { formatCop, formatKg } from './format';
import { buildPublicPassportUrl, generateQrDataUrl } from './qrCode';
import { sectorPublicName } from '@/domain/passport/publicPassport';

/**
 * Constancia digital de entrega y trazabilidad del material (SPEC Sección 14).
 * - Fondo blanco, encabezado Verde profundo #102F2E, acentos Arena #E8E5DB.
 * - Titulada exactamente "Constancia digital de entrega y trazabilidad del material".
 * - Jamás se denomina certificado legal de aprovechamiento o disposición final.
 */
export async function generateDeliveryReceiptPdf(params: {
  delivery: DeliveryRecord;
  lot?: MaterialLot | null;
  consolidation?: LotConsolidation | null;
  buyerRequest?: BuyerRequest | null;
  fallbackPublicToken?: string;
}): Promise<void> {
  const { delivery, lot, consolidation, buyerRequest, fallbackPublicToken } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const publicToken = lot?.publicToken ?? fallbackPublicToken ?? delivery.code;
  const passportUrl = buildPublicPassportUrl(publicToken);
  const qrDataUrl = await generateQrDataUrl(passportUrl);

  // Encabezado Verde profundo (#102F2E)
  doc.setFillColor(16, 47, 46);
  doc.rect(0, 0, 210, 34, 'F');

  doc.setTextColor(245, 246, 240);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('TRAZAPLASTIC · CARTAGENA DE INDIAS', 16, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text('Constancia digital de entrega y trazabilidad del material', 16, 22);

  doc.setFontSize(8.5);
  doc.setTextColor(213, 232, 181);
  doc.text(
    `Código de constancia: ${delivery.code}   ·   Fecha: ${new Date(delivery.date).toLocaleString('es-CO')}`,
    16,
    29,
  );

  // Bloque Arena (#E8E5DB) de aviso legal honesto
  doc.setFillColor(232, 229, 219);
  doc.roundedRect(16, 40, 178, 16, 2, 2, 'F');
  doc.setTextColor(23, 43, 41);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('ALCANCE DOCUMENTAL:', 20, 46.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'Este documento acredita el registro digital de entrega y trazabilidad en Trazaplastic. No sustituye ni constituye',
    20,
    51.5,
  );
  doc.text(
    'un certificado legal de aprovechamiento o disposición final sin los soportes normativos del gestor autorizado.',
    20,
    55,
  );

  // Datos principales de entrega + QR
  let y = 66;
  doc.setTextColor(23, 43, 41);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Datos autorizados de la entrega', 16, y);

  // QR a la derecha
  doc.addImage(qrDataUrl, 'PNG', 154, 62, 38, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 115, 111);
  doc.text('Escanea para consultar', 156, 104);
  doc.text('el Pasaporte Digital QR', 156, 108);

  y += 7;
  doc.setFontSize(9.5);
  doc.setTextColor(23, 43, 41);
  const rows: Array<[string, string]> = [
    [
      'Lote / Consolidado:',
      consolidation
        ? `${consolidation.code} (${consolidation.lotIds.length} lotes)`
        : (lot?.code ?? delivery.lotId ?? '—'),
    ],
    [
      'Material:',
      lot?.verifiedMaterial ?? lot?.declaredMaterial ?? buyerRequest?.materialLabel ?? 'PET',
    ],
    ['Sector de origen:', lot ? sectorPublicName(lot.sectorId) : 'Cartagena de Indias'],
    ['Responsable entrega:', delivery.deliveryResponsible],
    ['Receptor / Gestor:', `${delivery.receiverName} (${delivery.receiverOrganization})`],
    [
      'Documentación gestor:',
      delivery.receiverDocsVerified
        ? 'Documentación revisada'
        : 'Gestor registrado (revisión pendiente)',
    ],
    ['Peso despachado:', formatKg(delivery.dispatchedKg)],
    ['Peso recibido (báscula):', formatKg(delivery.receivedKg)],
    ['Estado del material:', delivery.materialState],
    ['Estado de entrega:', delivery.status.replace(/_/g, ' ')],
  ];

  for (const [k, v] of rows) {
    doc.setFont('helvetica', 'bold');
    doc.text(k, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.text(v, 64, y);
    y += 6;
  }

  // Desglose proporcional si es consolidado
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Desglose económico referencial', 16, y);
  y += 6;

  const unitPrice = buyerRequest?.pricePerKgCop ?? 1500;
  const totalGross = Math.round(delivery.receivedKg * unitPrice);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Tarifa de referencia${buyerRequest?.isPriceDemoReference ? ' (demostrativa)' : ''}: ${formatCop(unitPrice)} / kg   ·   Ingreso bruto estimado total: ${formatCop(totalGross)}`,
    16,
    y,
  );
  y += 7;

  if (consolidation && consolidation.shares.length > 0) {
    doc.setFillColor(245, 246, 240);
    doc.rect(16, y - 4, 178, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('Lote', 19, y);
    doc.text('Responsable', 55, y);
    doc.text('Participación', 115, y);
    doc.text('Peso prop.', 143, y);
    doc.text('Bruto est.', 168, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    for (const share of allocateShares(consolidation.shares, delivery.receivedKg, totalGross)) {
      if (y > 267) {
        doc.addPage();
        y = 20;
      }
      doc.text(share.lotCode, 19, y);
      doc.text(share.responsibleName.slice(0, 28), 55, y);
      doc.text(`${share.sharePercent} %`, 115, y);
      doc.text(formatKg(share.kg), 143, y);
      doc.text(formatCop(share.grossCop), 168, y);
      y += 5.5;
    }
  }

  if (y > 245) {
    doc.addPage();
    y = 18;
  }
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('3. Observaciones y evidencias', 16, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Evidencias adjuntas: ${delivery.evidence.length} archivo(s) de recepción · ${delivery.utilizationEvidence?.length ?? 0} de aprovechamiento.`,
    16,
    y,
  );
  y += 5.5;
  if (delivery.observations) {
    const lines = doc.splitTextToSize(`Observaciones: ${delivery.observations}`, 176) as string[];
    for (const line of lines) {
      if (y > 270) {
        doc.addPage();
        y = 18;
      }
      doc.text(line, 16, y);
      y += 5;
    }
  }

  // Pie
  doc.setDrawColor(221, 227, 224);
  doc.line(16, 278, 194, 278);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 115, 111);
  doc.text(`URL pública de verificación: ${passportUrl}`, 16, 284);
  doc.text('Generado por Trazaplastic · Economía circular trazable', 16, 289);

  doc.save(`Constancia-${delivery.code}.pdf`);
}
