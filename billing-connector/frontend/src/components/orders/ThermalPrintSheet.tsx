import defaultLogo from "../../assets/Picsart_26-07-04_12-26-26-700.png";

export type ThermalSize = "58mm" | "76mm" | "80mm" | "112mm";

interface ThermalPrintSheetProps {
  bills: any[];
  companyDetails?: any;
  paperSize?: ThermalSize;
}

function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amount);
}

export function ThermalPrintSheet({ bills, companyDetails, paperSize = "80mm" }: ThermalPrintSheetProps) {
  if (bills.length === 0) return null;

  // Determine actual width based on paper size (accounting for tiny margins)
  const widthMap: Record<ThermalSize, string> = {
    "58mm": "48mm", // Standard printable width for 58mm paper
    "76mm": "68mm",
    "80mm": "72mm",
    "112mm": "104mm",
  };

  const width = widthMap[paperSize];
  
  // Adjust font size based on width
  const isSmall = paperSize === "58mm";

  return (
    <div className="bg-white text-black font-mono flex flex-col items-center">
      {bills.map((order, index) => {
        const orderDate = new Date(order.created_at).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });

        const invoiceNumber = order.id.split("-")[0].toUpperCase();
        
        const subtotal = order.subtotal || 0;
        const discount = order.discount_amount || 0;
        const gstAmount = order.gst_amount || 0;
        const gstPercentage = order.gst_percentage || 0;
        const shipping = order.shipping_amount || 0;
        const grandTotal = order.grand_total !== undefined ? order.grand_total : order.total_amount;
        
        const items = order.order_items || [];
        
        let paymentMethodLabel = "Cash";
        if (order.payment_method === "upi") {
          paymentMethodLabel = "UPI";
        } else if (order.payment_method === "card") {
          paymentMethodLabel = "Card";
        } else if (order.payment_method === "netbanking") {
          paymentMethodLabel = "Net Banking";
        }

        return (
          <div 
            key={order.id} 
            className="flex flex-col items-center mx-auto"
            style={{ 
              width: width, 
              pageBreakAfter: index === bills.length - 1 ? "auto" : "always",
              fontSize: isSmall ? "10px" : "12px",
              paddingBottom: "10mm",
              paddingTop: "5mm"
            }}
          >
            {/* Header */}
            <div className="text-center w-full mb-3 flex flex-col items-center">
              <img src={defaultLogo} alt="Logo" className="object-contain" style={{ width: isSmall ? "40px" : "60px", marginBottom: "4px" }} />
              <div className="font-bold uppercase" style={{ fontSize: isSmall ? "12px" : "16px" }}>{companyDetails?.company_name || "Lil Viaaa"}</div>
              <div className="text-center">
                {companyDetails?.address_line && <div>{companyDetails.address_line}</div>}
                {(companyDetails?.city || companyDetails?.state) && (
                  <div>
                    {[companyDetails?.city, companyDetails?.state].filter(Boolean).join(", ")}
                  </div>
                )}
                {companyDetails?.phone_primary && <div>Ph: {companyDetails.phone_primary}</div>}
                {companyDetails?.enable_gst && companyDetails?.gst_number && <div>GST: {companyDetails.gst_number}</div>}
              </div>
            </div>

            <div className="w-full border-t border-dashed border-black my-2"></div>
            
            {/* Details */}
            <div className="w-full mb-2">
              <div className="flex justify-between">
                <span>Inv: {invoiceNumber}</span>
                <span>{orderDate}</span>
              </div>
              <div className="flex justify-between">
                <span>Pay: {paymentMethodLabel}</span>
                <span>Type: {order.order_source === "online" ? "Online" : "Retail"}</span>
              </div>
              {order.offline_customer_name && (
                <div className="mt-1">
                  Customer: {order.offline_customer_name} 
                  {order.offline_customer_phone && ` (${order.offline_customer_phone})`}
                </div>
              )}
              {(order.courier_name || order.tracking_number || order.awb_code) && (
                <div className="mt-1">
                  {order.courier_name && <span>Courier: {order.courier_name}</span>}
                  {(order.tracking_number || order.awb_code) && (
                    <span>{order.courier_name ? " | " : ""}Track: {order.tracking_number || order.awb_code}</span>
                  )}
                </div>
              )}
            </div>

            <div className="w-full border-t border-dashed border-black my-2"></div>

            {/* Items Table */}
            <div className="w-full">
              <div className="flex justify-between font-bold mb-1">
                <span className="flex-1">Item</span>
                <span className="w-8 text-right">Qty</span>
                <span className="w-16 text-right">Total</span>
              </div>
              
              {items.map((item: any, i: number) => {
                const variant = item.product_variants;
                const name = variant?.products?.name || "Product";
                const size = variant?.size || "";
                return (
                  <div key={i} className="flex justify-between mb-1 items-start">
                    <span className="flex-1 break-words">{name} {size ? `[${size}]` : ""}</span>
                    <span className="w-8 text-right">{item.quantity}</span>
                    <span className="w-16 text-right">{formatINR(item.total_price)}</span>
                  </div>
                )
              })}
            </div>

            <div className="w-full border-t border-dashed border-black my-2"></div>

            {/* Summary */}
            <div className="w-full flex flex-col gap-1">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>-{formatINR(discount)}</span>
                </div>
              )}
              {shipping > 0 && (
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span>{formatINR(shipping)}</span>
                </div>
              )}
              {companyDetails?.enable_gst && (
                <div className="flex justify-between">
                  <span>GST ({gstPercentage}%)</span>
                  <span>{formatINR(gstAmount)}</span>
                </div>
              )}
            </div>

            <div className="w-full border-t border-solid border-black my-2"></div>
            
            <div className="w-full flex justify-between font-bold" style={{ fontSize: isSmall ? "12px" : "14px" }}>
              <span>Total</span>
              <span>{formatINR(grandTotal)}</span>
            </div>

            {/* Footer */}
            <div className="text-center w-full mt-6 flex flex-col gap-1" style={{ fontSize: isSmall ? "9px" : "10px" }}>
              <div>Thank you for your purchase!</div>
              <div>We hope to see you again.</div>
              {companyDetails?.website && <div className="mt-1">{companyDetails.website}</div>}
            </div>
            
            <div className="w-full border-t border-dashed border-black mt-2 mb-8"></div>
          </div>
        );
      })}
    </div>
  );
}
