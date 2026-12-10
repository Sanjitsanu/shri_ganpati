import { CustomerDetails, Product } from '../types/catalog';

export interface OrderLineItem {
  product: Product;
  quantity: number;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function normalizeWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '919631641077';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppOrderMessage(
  items: OrderLineItem[],
  customer: CustomerDetails,
  shopName = 'SHRI GANPATI CAKE PALACE (श्री गणपति केक पैलेश)'
): string {
  const lines: string[] = [];
  lines.push(`*New Order — ${shopName}*`);
  lines.push('');
  lines.push(`*Customer Name:* ${customer.name.trim() || 'Not provided'}`);
  lines.push(`*Phone Number:* ${customer.phone.trim() || 'Not provided'}`);
  if (customer.note.trim()) {
    lines.push(`*Order / Occasion Note:* ${customer.note.trim()}`);
  }
  lines.push('');
  lines.push('*Selected Items:*');

  let grandTotal = 0;
  items.forEach((item, index) => {
    const subtotal = item.product.price * item.quantity;
    grandTotal += subtotal;
    lines.push(
      `${index + 1}. ${item.product.name} (${item.product.category})`
    );
    lines.push(
      `   Qty: ${item.quantity} × ${formatINR(item.product.price)} = ${formatINR(subtotal)}`
    );
  });

  lines.push('');
  lines.push(`*Total Amount: ${formatINR(grandTotal)}*`);
  lines.push('');
  lines.push('Please confirm availability and preparation time.');

  return lines.join('\n');
}

export function buildPrivateSpaceInquiryUrl(
  whatsappNumber: string,
  customerName?: string,
  customerPhone?: string,
  occasionNote?: string
): string {
  const digits = normalizeWhatsAppDigits(whatsappNumber);
  const lines = [
    '*Private Space Booking Inquiry — SHRI GANPATI CAKE PALACE (श्री गणपति केक पैलेश)*',
    '',
    customerName ? `*Name:* ${customerName}` : '*Name:* ',
    customerPhone ? `*Phone:* ${customerPhone}` : '*Phone:* ',
    occasionNote
      ? `*Occasion / Preferred Date:* ${occasionNote}`
      : '*Occasion / Preferred Date:* ',
    '',
    'Please share available slots and celebration packages.',
  ];
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildGoogleMapsSearchUrl(locationQuery: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationQuery)}`;
}

export function buildWhatsAppOrderUrl(
  whatsappNumber: string,
  items: OrderLineItem[],
  customer: CustomerDetails,
  shopName?: string
): string {
  const digits = normalizeWhatsAppDigits(whatsappNumber);
  const message = buildWhatsAppOrderMessage(items, customer, shopName);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
