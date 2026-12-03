import { UserCircle, Heart, Mail, Globe, Phone, Truck } from "lucide-react";
import defaultLogo from "../../assets/Picsart_26-07-04_12-26-26-700.png";

function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amount);
}

interface PrintOnlineInvoiceProps {
  bills: any[];
  companyDetails?: any;
}

export function PrintOnlineInvoice({ bills, companyDetails }: PrintOnlineInvoiceProps) {
  if (bills.length === 0) return null;

  return (
    <div className="flex flex-col">
      {bills.map((order) => {
        // Format Order ID and Invoice Number based on UUID
        const rawOrderId = order.id;
        const numericHash = parseInt(rawOrderId.replace(/-/g, '').substring(0, 6), 16).toString().padStart(6, '0');
        const invoiceNumber = `INV-LV-${numericHash}`;
        const formattedOrderId = order.display_id || `ORD-LV-${numericHash}`;
        const orderDate = new Date(order.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        
        const shippingAddress = order.shipping_address || order.addresses || {};
        const billingAddress = shippingAddress;

        const paymentTransaction = order.payment_transactions?.[0] || {};
        
        let paymentStatus = 'Paid';
        
        let paymentMethodLabel = order.payment_method || 'Online';
        if (order.payment_method === 'razorpay' || paymentTransaction?.razorpay_payment_id) {
          paymentMethodLabel = "Razorpay (Online)";
        } else if (order.payment_method === 'cod') {
          paymentMethodLabel = "Cash on Delivery";
        }
        
        // Backward-compatible: preserves legacy courier_name (including old Shiprocket/Ekart orders);
        // defaults to DTDC instead of Shiprocket when unset.
        const shippingMethod = order.courier_name || "DTDC";
        const trackingNumber = order.tracking_number || order.awb_code || "";
        const items = order.order_items || [];
        
        const subtotal = order.subtotal !== undefined ? order.subtotal : items.reduce((sum: number, item: any) => sum + (item.quantity * item.unit_price), 0);
        const shipping = order.shipping_amount || 0;
        const discount = order.discount_amount || 0;
        const gstAmount = order.gst_amount || 0;

        return (
          <div key={order.id} className="w-[210mm] min-h-[297mm] flex flex-col bg-[#FFFDF8] p-8 text-[#5C3A21] relative overflow-hidden print:break-after-page border-b-2 border-dashed border-gray-300 print:border-none last:border-none font-['Nunito',sans-serif]">
            {/* HEADER */}
            <div className="flex justify-between items-start print:break-inside-avoid">
              <div className="flex flex-col items-start gap-4">
                {/* Logo */}
                {companyDetails?.logo_url ? (
                  <img src={companyDetails.logo_url} alt="Logo" className="w-[180px] h-auto object-contain" />
                ) : (
                  <img src={defaultLogo} alt="Logo" className="w-[180px] h-auto object-contain" />
                )}
                
                {/* Address */}
                <div className="text-[#5C3A21] text-xs leading-tight">
                  <div className="font-bold text-sm mb-1">{companyDetails?.company_name || 'Lil Viaaa'}</div>
                  {companyDetails?.address_line && <div>{companyDetails.address_line}</div>}
                  {(companyDetails?.city || companyDetails?.state) && (
                    <div>
                      {[companyDetails?.city, companyDetails?.state].filter(Boolean).join(', ')}
                      {companyDetails?.pincode ? ` - ${companyDetails.pincode}` : ''}
                    </div>
                  )}
                  {companyDetails?.phone_primary && <div className="mt-0.5">Phone: {companyDetails.phone_primary}</div>}
                  {companyDetails?.business_email && <div>Email: {companyDetails.business_email}</div>}
                  {companyDetails?.website && <div>{companyDetails.website}</div>}
                  {companyDetails?.enable_gst && companyDetails?.gst_number && (
                    <div className="mt-1 font-bold">GST: {companyDetails.gst_number}</div>
                  )}
                </div>
              </div>
              <div className="text-right">
                <h1 className="text-3xl font-[900] tracking-wider text-[#5C3A21] mb-1">INVOICE</h1>
                <span className="inline-block bg-[#FF8FA3] text-white px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-sm mb-3">
                  Online Order
                </span>
                <div className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-xs text-left w-max ml-auto items-center">
                  <span className="text-[#8C6D56]">Invoice No.</span>
                  <span className="font-bold text-red-500">: {invoiceNumber}</span>
                  
                  <span className="text-[#8C6D56]">Order ID</span>
                  <span className="font-bold">: {formattedOrderId}</span>
                  
                  <span className="text-[#8C6D56]">Order Date</span>
                  <span className="font-bold">: {orderDate}</span>
                  
                  <span className="text-[#8C6D56]">Invoice Date</span>
                  <span className="font-bold">: {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                </div>
              </div>
            </div>

            <div className="w-full h-px bg-[#F4EBE1] my-4 print:break-inside-avoid" />

            {/* ADDRESSES */}
            <div className="grid grid-cols-2 gap-8 print:break-inside-avoid">
              {/* Bill To */}
              <div>
                <div className="flex items-center gap-1.5 text-[#FF8FA3] mb-2">
                  <div className="bg-[#FF8FA3] text-white p-1 rounded-full flex items-center justify-center">
                    <UserCircle className="h-3 w-3" />
                  </div>
                  <h2 className="font-extrabold text-xs uppercase tracking-wider text-[#5C3A21]">BILL TO</h2>
                </div>
                <div className="font-extrabold text-sm mb-1">{billingAddress.full_name || order.offline_customer_name || 'Customer'}</div>
                <div className="text-[#5C3A21] leading-tight text-xs">
                  {billingAddress.phone || order.offline_customer_phone}<br/>
                  {billingAddress.address && <>{billingAddress.address},<br/></>}
                  {billingAddress.city && <>{billingAddress.city}, {billingAddress.state} - {billingAddress.zip}</>}
                </div>
              </div>
              
              {/* Ship To */}
              <div>
                <div className="flex items-center gap-1.5 text-[#FF8FA3] mb-2">
                  <div className="bg-[#FF8FA3] text-white p-1 rounded-full flex items-center justify-center">
                    <Truck className="h-3 w-3" />
                  </div>
                  <h2 className="font-extrabold text-xs uppercase tracking-wider text-[#5C3A21]">SHIP TO</h2>
                </div>
                <div className="font-extrabold text-sm mb-1">{shippingAddress.full_name || order.offline_customer_name || 'Customer'}</div>
                <div className="text-[#5C3A21] leading-tight text-xs">
                  {shippingAddress.phone || order.offline_customer_phone}<br/>
                  {shippingAddress.address && <>{shippingAddress.address},<br/></>}
                  {shippingAddress.city && <>{shippingAddress.city}, {shippingAddress.state} - {shippingAddress.zip}</>}
                </div>
              </div>
            </div>

            <div className="w-full h-px bg-[#F4EBE1] my-4 print:break-inside-avoid" />

            {/* PAYMENT AND SHIPPING DETAILS */}
            <div className="bg-[#FCF8F2] rounded-xl p-4 flex justify-between items-center print:break-inside-avoid border border-[#E8D9CE]">
              <div className="text-center flex-1 border-r border-[#E8D9CE]">
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#8C6D56] mb-1">Payment Method</div>
                <div className="font-bold text-sm text-[#5C3A21] uppercase">{paymentMethodLabel}</div>
              </div>
              <div className="text-center flex-1 border-r border-[#E8D9CE]">
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#8C6D56] mb-1">Payment Status</div>
                <div className={`font-bold text-sm ${paymentStatus === 'Paid' ? 'text-emerald-600' : 'text-amber-600'}`}>{paymentStatus}</div>
              </div>
              <div className="text-center flex-1">
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#8C6D56] mb-1">Shipping Partner</div>
                <div className="font-bold text-sm text-[#5C3A21]">{shippingMethod}</div>
                {trackingNumber && (
                  <div className="text-[10px] font-semibold text-[#8C6D56] mt-0.5">Track: {trackingNumber}</div>
                )}
              </div>
            </div>

            <div className="w-full h-px bg-[#F4EBE1] my-4 print:break-inside-avoid" />

            {/* ORDER ITEMS */}
            <div className="print:break-inside-avoid">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-[#F8EAE9] text-[#5C3A21]">
                    <th className="py-3 px-4 font-extrabold text-[10px] uppercase tracking-wider rounded-l-lg w-10">#</th>
                    <th className="py-3 px-4 font-extrabold text-[10px] uppercase tracking-wider">Product</th>
                    <th className="py-3 px-4 font-extrabold text-[10px] uppercase tracking-wider text-center">Size</th>
                    <th className="py-3 px-4 font-extrabold text-[10px] uppercase tracking-wider text-center">Qty</th>
                    <th className="py-3 px-4 font-extrabold text-[10px] uppercase tracking-wider text-right">Unit Price</th>
                    <th className="py-3 px-4 font-extrabold text-[10px] uppercase tracking-wider text-right rounded-r-lg">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4EBE1]">
                  {items.map((item: any, i: number) => (
                    <tr key={item.id} className="text-[#5C3A21]">
                      <td className="py-4 px-4 font-medium text-xs">{i + 1}</td>
                      <td className="py-4 px-4">
                        <div className="font-bold text-xs">{item.product_name || item.product_variants?.products?.name || 'Product'}</div>
                        <div className="text-[10px] text-[#8C6D56] mt-0.5">SKU: {item.sku || item.product_variants?.sku || 'N/A'}</div>
                      </td>
                      <td className="py-4 px-4 text-center text-xs">{item.size || item.product_variants?.size || '-'}</td>
                      <td className="py-4 px-4 text-center font-bold text-xs">{item.quantity}</td>
                      <td className="py-4 px-4 text-right text-xs">{formatINR(item.unit_price)}</td>
                      <td className="py-4 px-4 text-right font-bold text-xs">{formatINR(item.quantity * item.unit_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* TOTALS */}
            <div className="flex justify-end mt-6 print:break-inside-avoid">
              <div className="w-80 bg-[#FCF8F2] rounded-2xl p-6 border border-[#E8D9CE]">
                <div className="flex flex-col gap-3 text-xs text-[#5C3A21]">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">Subtotal</span>
                    <span className="font-bold">{formatINR(subtotal)}</span>
                  </div>
                  
                  {discount > 0 && (
                    <div className="flex justify-between items-center text-emerald-600">
                      <span className="font-bold">Discount</span>
                      <span className="font-bold">- {formatINR(discount)}</span>
                    </div>
                  )}

                  {gstAmount > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="font-medium">GST</span>
                      <span className="font-bold">{formatINR(gstAmount)}</span>
                    </div>
                  )}
                  
                  <div className="flex justify-between items-center">
                    <span className="font-medium">Shipping</span>
                    <span className="font-bold">{formatINR(shipping)}</span>
                  </div>
                  
                  <div className="h-px bg-[#E8D9CE] my-2" />
                  
                  <div className="flex justify-between items-center pt-1">
                    <span className="font-extrabold text-sm uppercase tracking-wider">GRAND TOTAL</span>
                    <span className="font-[900] text-xl text-[#FF8FA3]">{formatINR(order.total_amount ?? order.grand_total)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* THANK YOU */}
            <div className="mt-8 text-center print:break-inside-avoid">
              <p className="text-[#FF8FA3] font-extrabold text-lg mb-1 flex items-center justify-center gap-2">
                Thank you! <Heart className="w-4 h-4 fill-[#FF8FA3]" />
              </p>
              <p className="text-[#5C3A21] font-medium text-xs">We hope you love your purchase.</p>
            </div>

            {/* FOOTER */}
            <div className="mt-auto pt-8 print:break-inside-avoid w-full">
              <div className="pt-4 border-t border-[#F4EBE1] flex justify-between items-start text-[10px] text-[#5C3A21] font-medium">
                
                <div className="flex items-center gap-2">
                  <div className="bg-[#FCF8F2] text-[#5C3A21] p-1.5 rounded-full">
                    <Heart className="w-3 h-3 fill-[#FF8FA3] text-[#FF8FA3]" />
                  </div>
                  <div>
                    <div className="font-bold tracking-wide text-[#5C3A21]">
                      {companyDetails?.company_name || 'Company Name'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1 text-[#5C3A21]">
                  {companyDetails?.business_email && (
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3 h-3" /> <span>{companyDetails.business_email}</span>
                    </div>
                  )}
                  {companyDetails?.website && (
                    <div className="flex items-center gap-1.5">
                      <Globe className="w-3 h-3" /> <span>{companyDetails.website.replace(/^https?:\/\//, '')}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-[#5C3A21]">
                  <Phone className="w-3 h-3" />
                  <div className="flex flex-col">
                    {companyDetails?.phone_primary && <span>{companyDetails.phone_primary}</span>}
                    {companyDetails?.phone_secondary && <span>{companyDetails.phone_secondary}</span>}
                  </div>
                </div>

              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
