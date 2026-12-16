import { Quotation } from '../models/Quotation';

export async function generateQuotationNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `MGD-QUO-${year}-`;
  const last = await Quotation.findOne({ quotationNumber: { $regex: `^${prefix}` } })
    .sort({ quotationNumber: -1 })
    .select('quotationNumber')
    .lean();

  let nextSeq = 1;
  if (last?.quotationNumber) {
    const parts = last.quotationNumber.split('-');
    const num = parseInt(parts[parts.length - 1], 10);
    if (!Number.isNaN(num)) {
      nextSeq = num + 1;
    }
  }
  return `${prefix}${String(nextSeq).padStart(5, '0')}`;
}

export interface WhatsAppQuotationPayload {
  quotationNumber: string;
  customer: {
    fullName: string;
    phone: string;
    companyName?: string;
    email?: string;
    governorate?: string;
    address?: string;
  };
  items: Array<{
    nameAr: string;
    nameEn?: string;
    sku: string;
    quantity: number;
    packagingOption: string;
    unit: string;
    productNotes?: string;
  }>;
  generalNotes?: string;
}

export function formatWhatsAppQuotationMessage(payload: WhatsAppQuotationPayload): string {
  const lines: string[] = [
    'السلام عليكم،',
    '',
    `أرغب في طلب عرض سعر من MGD Chemicals & Solvents.`,
    `رقم المرجع: ${payload.quotationNumber}`,
    '',
    'بيانات العميل:',
    `الاسم: ${payload.customer.fullName}`,
    `رقم الهاتف: ${payload.customer.phone}`,
  ];

  if (payload.customer.companyName) {
    lines.push(`الشركة: ${payload.customer.companyName}`);
  }
  if (payload.customer.email) {
    lines.push(`البريد الإلكتروني: ${payload.customer.email}`);
  }
  if (payload.customer.governorate) {
    lines.push(`المحافظة: ${payload.customer.governorate}`);
  }
  if (payload.customer.address) {
    lines.push(`العنوان: ${payload.customer.address}`);
  }

  lines.push('', 'المنتجات المطلوبة:', '');

  payload.items.forEach((item, index) => {
    const displayName = item.nameEn ? `${item.nameAr} (${item.nameEn})` : item.nameAr;
    lines.push(`${index + 1}. المنتج: ${displayName}`);
    lines.push(`   الكود: ${item.sku}`);
    lines.push(`   الكمية: ${item.quantity}`);
    lines.push(`   العبوة / الوحدة: ${item.packagingOption || item.unit}`);
    if (item.productNotes) {
      lines.push(`   ملاحظات المنتج: ${item.productNotes}`);
    }
    lines.push('');
  });

  if (payload.generalNotes) {
    lines.push('ملاحظات:', payload.generalNotes, '');
  }

  lines.push('يرجى إرسال عرض السعر والتأكد من توافر الكميات.', '', 'شكراً لكم.');
  return lines.join('\n');
}

export function buildWhatsAppUrl(whatsappNumber: string, message: string): string {
  const cleanNumber = whatsappNumber.replace(/\D/g, '');
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}
