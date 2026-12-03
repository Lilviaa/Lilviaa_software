import { UserCircle, Heart, Mail, Globe, Phone } from "lucide-react";
import defaultLogo from "../../assets/Picsart_26-07-04_12-26-26-700.png";

// We'll define a local formatINR function
function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amount);
}

interface PrintSheetA4Props {
  bills: any[];
  companyDetails?: any;
  is4Up?: boolean;
  isA5?: boolean;
}

export function PrintSheetA4({ bills, companyDetails, isA5 = false }: PrintSheetA4Props) {
  if (bills.length === 0) return null;

  const InvoiceContent = ({ order, isSmall }: { order: any, isSmall: boolean }) => {
    // Format Order ID and Invoice Number based on UUID
    const rawOrderId = order.id;
    const numericHash = parseInt(rawOrderId.replace(/-/g, "").substring(0, 6), 16)
      .toString()
      .padStart(6, "0");
    const invoiceNumber = `INV-LV-${numericHash}`;
    const formattedOrderId = order.display_id || `ORD-LV-${numericHash}`;
    const orderDate = new Date(order.created_at).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const isOnline = order.order_source === "online";
    const addressDetails = order.shipping_address || order.addresses || {};
    
    // Fallback for offline customer
    const customerName = addressDetails.full_name || order.offline_customer_name || "Customer";
    const customerPhone = addressDetails.phone || order.offline_customer_phone || "";
    const paymentStatus = "Paid";

    let paymentMethodLabel = order.payment_method || "Offline";
    if (order.payment_method === "cod") paymentMethodLabel = "Cash on Delivery";
    else if (order.payment_method === "upi") paymentMethodLabel = "UPI";
    else if (order.payment_method === "card") paymentMethodLabel = "Card";
    else if (order.payment_method === "cash") paymentMethodLabel = "Cash";
    else if (order.payment_method === "netbanking") paymentMethodLabel = "Net Banking";
    else if (order.payment_method === "razorpay") paymentMethodLabel = "Razorpay (Online)";

    // Backward-compatible: preserves existing courier_name (including legacy orders) and defaults online orders to DTDC.
    const shippingMethod = order.courier_name || (isOnline ? "DTDC" : "");
    const trackingNumber = order.tracking_number || order.awb_code || "";
    const showShipping = isOnline || Boolean(shippingMethod) || Boolean(trackingNumber);
    const items = order.order_items || [];

    const subtotal = order.subtotal || 0;
    const discount = order.discount_amount || 0;
    const gstAmount = order.gst_amount || 0;
    const gstPercentage = order.gst_percentage || 0;
    const shipping = order.shipping_amount || 0;
    const grandTotal = order.grand_total !== undefined ? order.grand_total : order.total_amount;

    return (
      <div className={`flex flex-col flex-1 bg-[#FFFDF8] text-black relative overflow-hidden ${isSmall ? 'w-[148.5mm] p-6' : 'w-[210mm] p-8'} border-r border-gray-400 last:border-r-0`}>
        {/* HEADER */}
        <div className="flex justify-between items-start print:break-inside-avoid">
          <div className="flex flex-col items-start gap-3">
            {/* Logo */}
            <img src={defaultLogo} alt="Logo" className={`${isSmall ? 'h-16' : 'h-24'} w-auto object-contain`} />

            {/* Address */}
            <div className={`text-black ${isSmall ? 'text-[10px]' : 'text-xs'} leading-tight`}>
              <div className="font-bold text-sm mb-1">{companyDetails?.company_name || "Lil Viaaa"}</div>
              {companyDetails?.address_line && <div>{companyDetails.address_line}</div>}
              {(companyDetails?.city || companyDetails?.state) && (
                <div>
                  {[companyDetails?.city, companyDetails?.state].filter(Boolean).join(", ")}
                  {companyDetails?.pincode ? ` - ${companyDetails.pincode}` : ""}
                </div>
              )}
              {companyDetails?.phone_primary && <div className="mt-0.5">Phone: {companyDetails.phone_primary}</div>}
              {companyDetails?.business_email && <div>Email: {companyDetails.business_email}</div>}
              {companyDetails?.website && <div>{companyDetails.website}</div>}
              {companyDetails?.enable_gst && companyDetails?.gst_number && <div className="mt-1 font-bold">GST: {companyDetails.gst_number}</div>}
            </div>
          </div>
          <div className="text-right">
            <h1 className={`${isSmall ? 'text-2xl' : 'text-3xl'} font-[900] tracking-wider text-black mb-1`}>INVOICE</h1>
            <span className="inline-block bg-[#FF8FA3] text-white px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest shadow-sm mb-3">
              {isOnline ? "Online Order" : "Offline Billing"}
            </span>
            <div className={`grid grid-cols-[auto_auto] gap-x-3 gap-y-1 ${isSmall ? 'text-[10px]' : 'text-xs'} text-left w-max ml-auto items-center`}>
              <span className="text-gray-800">Invoice No.</span>
              <span className="font-bold text-red-500">: {invoiceNumber}</span>

              <span className="text-gray-800">Order ID</span>
              <span className="font-bold">: {formattedOrderId}</span>

              <span className="text-gray-800">Order Date</span>
              <span className="font-bold">: {orderDate}</span>

              {!isOnline && (
                <>
                  <span className="text-gray-800">Cashier</span>
                  <span className="font-bold">: {order.cashier_id || 'Staff'}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="w-full h-px bg-[#F4EBE1] my-4 print:break-inside-avoid" />

        {/* ADDRESSES */}
        <div className="grid grid-cols-2 gap-4 print:break-inside-avoid mb-4">
          <div>
            <div className="flex items-center gap-1.5 text-black mb-2">
              <div className="bg-[#FF8FA3] text-white p-1 rounded-full flex items-center justify-center">
                <UserCircle className="h-3 w-3" />
              </div>
              <h2 className="font-extrabold text-[10px] uppercase tracking-wider text-black">
                {isOnline ? "BILL TO" : "CUSTOMER DETAILS"}
              </h2>
            </div>
            <div className="font-extrabold text-xs mb-1">{customerName}</div>
            <div className="text-black leading-tight text-[10px]">
              {customerPhone}
              <br />
              {addressDetails.address && (
                <>{addressDetails.address},<br /></>
              )}
              {addressDetails.city && (
                <>{addressDetails.city}, {addressDetails.state} - {addressDetails.zip}</>
              )}
            </div>
          </div>

          {isOnline && (
            <div>
              <div className="flex items-center gap-1.5 text-black mb-2">
                <div className="bg-[#FF8FA3] text-white p-1 rounded-full flex items-center justify-center">
                  <UserCircle className="h-3 w-3" />
                </div>
                <h2 className="font-extrabold text-[10px] uppercase tracking-wider text-black">SHIP TO</h2>
              </div>
              <div className="font-extrabold text-xs mb-1">{customerName}</div>
              <div className="text-black leading-tight text-[10px]">
                {customerPhone}
                <br />
                {addressDetails.address && (
                  <>{addressDetails.address},<br /></>
                )}
                {addressDetails.city && (
                  <>{addressDetails.city}, {addressDetails.state} - {addressDetails.zip}</>
                )}
              </div>
            </div>
          )}
        </div>

        {/* COMPACT STATUS ROW */}
        <div className={`bg-[#FCF8F2] border border-gray-400 rounded-lg p-3 grid ${showShipping ? (isOnline ? 'grid-cols-3' : 'grid-cols-3') : 'grid-cols-2'} gap-2 text-center print:break-inside-avoid`}>
          <div>
            <strong className="text-gray-800 uppercase tracking-wide text-[9px] block mb-0.5">Payment Method</strong>
            <span className={`font-bold ${isSmall ? 'text-[10px]' : 'text-xs'}`}>{paymentMethodLabel}</span>
          </div>
          {isOnline ? (
            <>
              <div>
                <strong className="text-gray-800 uppercase tracking-wide text-[9px] block mb-0.5">Payment Status</strong>
                <span className={`font-bold text-green-600 ${isSmall ? 'text-[10px]' : 'text-xs'}`}>{paymentStatus}</span>
              </div>
              <div>
                <strong className="text-gray-800 uppercase tracking-wide text-[9px] block mb-0.5">Shipping Partner</strong>
                <span className={`font-bold ${isSmall ? 'text-[10px]' : 'text-xs'}`}>{shippingMethod}</span>
                {trackingNumber && (
                  <span className="block text-[9px] text-gray-700 mt-0.5">Track: {trackingNumber}</span>
                )}
              </div>
            </>
          ) : (
            <>
              <div>
                <strong className="text-gray-800 uppercase tracking-wide text-[9px] block mb-0.5">Payment Type</strong>
                <span className={`font-bold ${isSmall ? 'text-[10px]' : 'text-xs'}`}>Retail POS</span>
              </div>
              {showShipping && (
                <div>
                  <strong className="text-gray-800 uppercase tracking-wide text-[9px] block mb-0.5">Shipping Partner</strong>
                  <span className={`font-bold ${isSmall ? 'text-[10px]' : 'text-xs'}`}>{shippingMethod || "-"}</span>
                  {trackingNumber && (
                    <span className="block text-[9px] text-gray-700 mt-0.5">Track: {trackingNumber}</span>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* ITEMS TABLE */}
        <div className="mt-4 border-t border-gray-500 pt-3 flex-1">
          <table className={`w-full text-left text-black ${isSmall ? 'text-[10px]' : 'text-xs'} rounded-xl overflow-hidden border border-gray-400`}>
            <thead className="bg-[#FCEAE8] font-extrabold uppercase tracking-wider">
              <tr>
                <th className="py-2 px-2 text-black w-6">#</th>
                <th className="py-2 px-2 text-black">PRODUCT</th>
                <th className="py-2 px-2 text-black text-center w-12">SIZE</th>
                <th className="py-2 px-2 text-black text-center w-12">QTY</th>
                <th className="py-2 px-2 text-black text-right w-20">PRICE</th>
                <th className="py-2 px-2 text-black text-right w-20">TOTAL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-[#F4EBE1]">
              {items.map((item: any, idx: number) => {
                const product = item.product_variants?.products || {};
                const variant = item.product_variants || {};
                return (
                  <tr key={item.id} className="bg-[#FCF8F2] print:break-inside-avoid">
                    <td className="py-2 px-2 font-semibold">{idx + 1}</td>
                    <td className="py-2 px-2">
                      <div className="font-bold">{product.name || item.name || "Unknown Product"}</div>
                      <div className="text-gray-800 text-[8px] mt-0.5">SKU: {variant.sku || "N/A"}</div>
                    </td>
                    <td className="py-2 px-2 text-center font-medium">{variant.size || "N/A"}</td>
                    <td className="py-2 px-2 text-center font-medium">{item.quantity || item.qty}</td>
                    <td className="py-2 px-2 text-right font-medium">{formatINR(item.unit_price || item.price)}</td>
                    <td className="py-2 px-2 text-right font-bold">
                      {formatINR(item.total_price || (item.qty * item.price))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* SUMMARY SECTION */}
        <div className="flex gap-4 mt-4 print:break-inside-avoid">
          {!isSmall && (
            <div className="flex-1 bg-[#FCF8F2] border border-gray-400 rounded-xl p-3 flex flex-col items-center justify-center text-center">
              <h3 className="font-bold mb-1 text-gray-800 text-[10px]">NOTES</h3>
              <p className="text-[10px] text-black leading-relaxed">
                Thank you for shopping with Lil Viaaa!
                <br />
                We truly appreciate your support.
              </p>
            </div>
          )}

          <div className={`${isSmall ? 'w-full' : 'w-[220px] ml-auto'} bg-[#FCF8F2] border border-gray-400 rounded-xl p-3 ${isSmall ? 'text-[10px]' : 'text-xs'}`}>
            <div className="space-y-1.5 mb-2">
              <div className="flex justify-between">
                <span className="text-gray-800">Subtotal</span>
                <span className="font-semibold">{formatINR(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-black">
                  <span>Discount</span>
                  <span className="font-semibold">- {formatINR(discount)}</span>
                </div>
              )}
              {shipping > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-800">Shipping</span>
                  <span className="font-semibold">{formatINR(shipping)}</span>
                </div>
              )}
              {companyDetails?.enable_gst && (
                <div className="flex justify-between">
                  <span className="text-gray-800">GST ({gstPercentage}%)</span>
                  <span className="font-semibold">{formatINR(gstAmount)}</span>
                </div>
              )}
            </div>
            <div className="pt-2 border-t border-gray-400 flex justify-between items-center">
              <span className="font-extrabold uppercase text-black text-xs">Grand Total</span>
              <span className="font-extrabold text-black text-sm">{formatINR(grandTotal)}</span>
            </div>
          </div>
        </div>

        {/* THANK YOU / FOOTER */}
        <div className="mt-auto pt-4 border-t border-gray-400 text-center print:break-inside-avoid flex flex-col gap-2">
          <div>
            <div className="text-lg font-['Fraunces',serif] italic text-black mb-0.5">
              Thank You!
            </div>
            <p className="text-gray-800 text-[10px]">We hope you love your purchase.</p>
          </div>

          {/* BRAND FOOTER */}
          <div className="flex justify-between items-center text-gray-800 text-[8px] mt-4 pt-2 border-t border-gray-400">
            <div className="flex items-center gap-1 font-bold text-black">
              <Heart className="w-2.5 h-2.5 fill-current" />
              <span className="text-black">{companyDetails?.company_name || "Lil Viaaa"}</span>
            </div>
            
            <div className="flex items-center gap-2">
              {companyDetails?.business_email && (
                <div className="flex items-center gap-1">
                  <Mail className="w-2.5 h-2.5 text-gray-800" />
                  <span>{companyDetails.business_email}</span>
                </div>
              )}
              {companyDetails?.website && (
                <div className="flex items-center gap-1">
                  <Globe className="w-2.5 h-2.5 text-gray-800" />
                  <span>{companyDetails.website.replace(/^https?:\/\//, '')}</span>
                </div>
              )}
            </div>

            <div className="flex flex-col items-end gap-0.5 font-medium">
              {companyDetails?.phone_primary && (
                <div className="flex items-center gap-1">
                  <Phone className="w-2.5 h-2.5 text-gray-800 fill-current" />
                  <span>{companyDetails.phone_primary}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Group bills into pairs for A5 printing
  const chunkedBills = [];
  if (isA5) {
    for (let i = 0; i < bills.length; i += 2) {
      chunkedBills.push(bills.slice(i, i + 2));
    }
  }

  return (
    <div className="print-area font-['Nunito',sans-serif]">

      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 0;
          }
          .print-a4-page {
            height: 297mm !important;
            max-height: 297mm !important;
            overflow: hidden !important;
            page-break-after: always;
            page-break-inside: avoid;
          }
        }
      `}</style>
      {isA5 ? (

        chunkedBills.map((pair, index) => (
          <div
            key={pair[0].id}
            className="w-[297mm] min-h-[210mm] flex flex-row bg-white" 
            style={{ pageBreakInside: "avoid", pageBreakAfter: index === chunkedBills.length - 1 ? "auto" : "always" }}
          >
            <InvoiceContent order={pair[0]} isSmall={true} />
            {pair[1] ? (
              <InvoiceContent order={pair[1]} isSmall={true} />
            ) : (
              <div className="flex flex-col flex-1 bg-[#FFFDF8] border-l border-gray-400" />
            )}
          </div>
        ))
      ) : (
        bills.map((order, index) => (
          <div
            key={order.id}
            className="w-[210mm] h-[297mm] max-h-[297mm] flex flex-col bg-white overflow-hidden print-a4-page"
            style={{ pageBreakInside: "avoid", pageBreakAfter: index === bills.length - 1 ? "auto" : "always" }}
          >
            <InvoiceContent order={order} isSmall={false} />
          </div>
        ))
      )}
    </div>
  );
}


