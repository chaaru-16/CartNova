import PDFDocument from 'pdfkit';

const SELLER_INFO = {
  name: 'CartNova Retail Pvt. Ltd.',
  address: '42 Commerce Park, Bengaluru, Karnataka 560001, India',
  gstin: '29AABCC1234D1Z5',
  email: 'support@cartnova.test',
};

export const isInvoiceAvailable = (order) =>
  Boolean(
    order &&
      order.paymentStatus === 'Success' &&
      order.orderStatus !== 'Cancelled' &&
      order.invoiceNumber
  );

/**
 * Generates a PDF invoice buffer for a qualifying order.
 */
export const generateInvoicePdfBuffer = (order) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 45 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc.fontSize(20).font('Helvetica-Bold').text('TAX INVOICE', { align: 'right' });
    doc.fontSize(10).font('Helvetica').text(`Invoice No: ${order.invoiceNumber}`, { align: 'right' });
    doc.text(
      `Invoice Date: ${new Date(order.invoiceGeneratedAt || order.createdAt).toLocaleDateString('en-IN')}`,
      { align: 'right' }
    );
    doc.text(`Order ID: ${order.orderNumber}`, { align: 'right' });

    doc.moveUp(4);
    doc.fontSize(16).font('Helvetica-Bold').text(SELLER_INFO.name);
    doc.fontSize(9).font('Helvetica').text(SELLER_INFO.address);
    doc.text(`Seller GSTIN: ${SELLER_INFO.gstin}`);
    doc.text(`Support: ${SELLER_INFO.email}`);

    doc.moveDown(1.5);
    doc.moveTo(45, doc.y).lineTo(550, doc.y).stroke('#CBD5E1');
    doc.moveDown(1);

    // Customer & Address Details
    const topY = doc.y;
    const bill = order.billingAddress;
    const ship = order.shippingAddress;

    doc.fontSize(10).font('Helvetica-Bold').text('Billed To:', 45, topY);
    doc.fontSize(9).font('Helvetica')
      .text(bill.fullName, 45)
      .text(`${bill.addressLine1}${bill.addressLine2 ? ', ' + bill.addressLine2 : ''}`, 45)
      .text(`${bill.city}, ${bill.state} - ${bill.postalCode}`, 45)
      .text(bill.country, 45)
      .text(`Phone: ${bill.phone}`, 45)
      .text(`Email: ${bill.email}`, 45);

    doc.fontSize(10).font('Helvetica-Bold').text('Shipped To:', 310, topY);
    doc.fontSize(9).font('Helvetica')
      .text(ship.fullName, 310)
      .text(`${ship.addressLine1}${ship.addressLine2 ? ', ' + ship.addressLine2 : ''}`, 310)
      .text(`${ship.city}, ${ship.state} - ${ship.postalCode}`, 310)
      .text(ship.country, 310)
      .text(`Phone: ${ship.phone}`, 310);

    doc.moveDown(1.5);

    if (order.gstDetails?.enabled) {
      doc.fontSize(10).font('Helvetica-Bold').text('Customer GST Details:', 45);
      doc.fontSize(9).font('Helvetica').text(
        `Business: ${order.gstDetails.businessName} | GSTIN: ${order.gstDetails.gstin} | State: ${order.gstDetails.state}`,
        45
      );
      doc.text(`Address: ${order.gstDetails.businessAddress}`, 45);
      doc.moveDown(1);
    }

    // Line items table header
    const tableTop = doc.y + 5;
    doc.fontSize(9).font('Helvetica-Bold');
    doc.text('Item', 45, tableTop);
    doc.text('Qty', 280, tableTop, { width: 40, align: 'right' });
    doc.text('MRP', 330, tableTop, { width: 65, align: 'right' });
    doc.text('Offer', 405, tableTop, { width: 65, align: 'right' });
    doc.text('Total', 480, tableTop, { width: 70, align: 'right' });

    doc.moveTo(45, tableTop + 14).lineTo(550, tableTop + 14).stroke('#94A3B8');

    let rowY = tableTop + 22;
    doc.font('Helvetica').fontSize(9);

    for (const item of order.items) {
      doc.text(`${item.productName} (${item.colour} / ${item.size})`, 45, rowY, {
        width: 225,
      });
      doc.text(String(item.quantity), 280, rowY, { width: 40, align: 'right' });
      doc.text(`INR ${item.mrp.toFixed(2)}`, 330, rowY, { width: 65, align: 'right' });
      doc.text(`INR ${item.unitPrice.toFixed(2)}`, 405, rowY, { width: 65, align: 'right' });
      doc.text(`INR ${item.totalPrice.toFixed(2)}`, 480, rowY, { width: 70, align: 'right' });
      rowY += 22;
    }

    doc.moveTo(45, rowY + 4).lineTo(550, rowY + 4).stroke('#CBD5E1');
    rowY += 14;

    // Totals
    doc.fontSize(9).font('Helvetica');
    doc.text(`Subtotal:`, 370, rowY, { width: 100, align: 'right' });
    doc.text(`INR ${order.subtotal.toFixed(2)}`, 480, rowY, { width: 70, align: 'right' });
    rowY += 16;

    doc.text(`GST / Tax (18%):`, 370, rowY, { width: 100, align: 'right' });
    doc.text(`INR ${order.taxAmount.toFixed(2)}`, 480, rowY, { width: 70, align: 'right' });
    rowY += 16;

    doc.text(`Shipping Charges:`, 370, rowY, { width: 100, align: 'right' });
    doc.text(`INR ${order.shippingFee.toFixed(2)}`, 480, rowY, { width: 70, align: 'right' });
    rowY += 18;

    doc.fontSize(11).font('Helvetica-Bold');
    doc.text(`Final Total:`, 370, rowY, { width: 100, align: 'right' });
    doc.text(`INR ${order.totalAmount.toFixed(2)}`, 480, rowY, { width: 70, align: 'right' });

    doc.end();
  });
