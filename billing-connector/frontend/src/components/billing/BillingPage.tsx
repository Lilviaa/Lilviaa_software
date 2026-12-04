import { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/Card";
import { Input } from "../ui/Input";
import { Button } from "../ui/Button";
import { Select } from "../ui/Select";
import { SearchAutocomplete } from "../ui/SearchAutocomplete";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "../ui/Table";
import { Trash2 } from "lucide-react";
import { fetchCustomer, upsertCustomer, searchProducts, createOfflineOrder, fetchOrderById, fetchCompanySettings, ApiProduct, createCustomProduct } from "../../lib/api";
import { PrintSheetA4 } from "../orders/PrintSheetA4";
import defaultLogo from "../../assets/Picsart_26-07-04_12-26-26-700.png";

export interface BillItem {
  id: string;
  product_id: string;
  product_name: string;
  sku: string;
  variant_id: string;
  size: string;
  stock: number;
  quantity: number;
  unit_price: number;
  base_price?: number;
  total: number;
  available_variants: any[];
}

export function BillingPage({ onOpenSettings }: { onOpenSettings?: () => void }) {
  const [customer, setCustomer] = useState({ name: "", phone: "", address: "", gst: "" });
  const [items, setItems] = useState<BillItem[]>([]);
  const [companySettings, setCompanySettings] = useState<any>(null);
  
  // Explicit Payment Method State
  const [paymentMethod, setPaymentMethod] = useState("");
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  
  // Manual discount state
  const [discountType, setDiscountType] = useState<"fixed" | "percentage">("fixed");
  const [manualDiscountInput, setManualDiscountInput] = useState("");
  
  const [searchResults, setSearchResults] = useState<ApiProduct[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [connectionWarning, setConnectionWarning] = useState("");
  const [orderToPrint, setOrderToPrint] = useState<any>(null);
  
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customItem, setCustomItem] = useState({ name: "", price: "", gst: "" });
  const [isAddingCustom, setIsAddingCustom] = useState(false);

  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const manualDiscountVal = parseFloat(manualDiscountInput) || 0;
  
  let calculatedDiscount = 0;
  if (discountType === "percentage") {
    calculatedDiscount = (subtotal * manualDiscountVal) / 100;
  } else {
    calculatedDiscount = manualDiscountVal;
  }
  
  const discount = Math.min(calculatedDiscount, subtotal);
  const gstPercentage = companySettings?.enable_gst ? (companySettings?.gst_percentage || 0) : 0;
  const gst = (subtotal - discount) * (gstPercentage / 100);
  const grandTotal = subtotal - discount + gst;

  // Initial fetch of all products and company settings
  useEffect(() => {
    handleSearchChange("");
    
    // Preload the local logo so it renders instantly when the print dialog opens
    const img = new Image();
    img.src = defaultLogo;
    
    fetchCompanySettings()
      .then(settings => {
        setCompanySettings(settings);
        setConnectionWarning("");
      })
      .catch((err: any) => {
        console.error(err);
        setConnectionWarning(err?.message || "Supabase / Server Proxy is not connected.");
      });
  }, []);

  useEffect(() => {
    if (orderToPrint) {
      const onAfterPrint = () => {
        setOrderToPrint(null);
        setSuccessMsg("Order created successfully!");
        setCustomer({ name: "", phone: "", address: "", gst: "" });
        setItems([]);
        setPaymentMethod("");
        setCourierName("");
        setTrackingNumber("");
        setManualDiscountInput("");
        setTimeout(() => setSuccessMsg(""), 3000);
        window.removeEventListener("afterprint", onAfterPrint);
      };
      window.addEventListener("afterprint", onAfterPrint);
      
      // Wait for DOM to render the invoice before opening print dialog
      setTimeout(() => {
        window.print();
      }, 200);
    }
  }, [orderToPrint]);

  const handlePhoneBlur = async () => {
    if (!customer.phone || customer.phone.length < 10) return;
    try {
      const existing = await fetchCustomer(customer.phone);
      if (existing) {
        setCustomer(prev => ({
          ...prev,
          name: existing.name || prev.name,
          address: existing.address || prev.address,
          gst: existing.gst || prev.gst
        }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddCustomItem = async () => {
    if (!customItem.name || !customItem.price) return;
    setIsAddingCustom(true);
    try {
      const data = await createCustomProduct({
        name: customItem.name,
        price: parseFloat(customItem.price),
        gst_percentage: parseFloat(customItem.gst) || 0
      });
      
      const newBillItem: BillItem = {
        id: data.variant_id,
        product_id: data.product_id,
        product_name: data.name,
        sku: "CUSTOM",
        variant_id: data.variant_id,
        size: "Custom",
        stock: 1000,
        quantity: 1,
        unit_price: parseFloat(data.price),
        total: parseFloat(data.price),
        available_variants: []
      };
      
      setItems(prev => [...prev, newBillItem]);
      setShowCustomModal(false);
      setCustomItem({ name: "", price: "", gst: "" });
    } catch (e: any) {
      setErrorMsg("Failed to create custom item");
    } finally {
      setIsAddingCustom(false);
    }
  };

  const handleSearchChange = async (query: string) => {
    try {
      const results = await searchProducts(query);
      setSearchResults(results);
      setConnectionWarning("");
    } catch (e: any) {
      console.error(e);
      setConnectionWarning(e?.message || "Unable to fetch products. Check Server Proxy Connection in Settings.");
    }
  };

  const handleProductSelect = (product: ApiProduct) => {
    if (!product.product_variants || product.product_variants.length === 0) return;
    
    // Default to the first available variant
    const defaultVariant = product.product_variants[0];
    const unitPrice = defaultVariant.price_override || product.sale_price || product.base_price;
    const basePrice = product.base_price;
    
    const stock = defaultVariant.stock || 0;
    const initialQty = stock > 0 ? 1 : 0;
    
    const newItem: BillItem = {
      id: Math.random().toString(36).substring(2, 9),
      product_id: product.id,
      product_name: product.name,
      sku: defaultVariant.sku || product.slug,
      variant_id: defaultVariant.id,
      size: defaultVariant.size,
      stock: stock,
      quantity: initialQty,
      unit_price: unitPrice,
      base_price: basePrice,
      total: initialQty * unitPrice,
      available_variants: product.product_variants
    };
    setItems([...items, newItem]);
  };

  const handleRemoveItem = (id: string) => {
    setItems(items.filter(item => item.id !== id));
  };

  const updateQuantity = (id: string, qty: number) => {
    setItems(items.map(item => {
      if (item.id === id) {
        const validQty = item.stock > 0 ? Math.max(1, Math.min(qty, item.stock)) : 0;
        return { ...item, quantity: validQty, total: validQty * item.unit_price };
      }
      return item;
    }));
  };

  const updateSize = (id: string, variant_id: string) => {
    setItems(items.map(item => {
      if (item.id === id) {
        const newVariant = item.available_variants.find(v => v.id === variant_id);
        if (!newVariant) return item;
        const newPrice = newVariant.price_override || newVariant.sale_price || item.unit_price;
        const newStock = newVariant.stock || 0;
        const validQty = newStock > 0 ? Math.max(1, Math.min(item.quantity, newStock)) : 0;
        return { 
          ...item, 
          variant_id: newVariant.id, 
          size: newVariant.size,
          sku: newVariant.sku,
          stock: newStock,
          quantity: validQty,
          unit_price: newPrice,
          total: validQty * newPrice
        };
      }
      return item;
    }));
  };

  const handlePrintAndComplete = async () => {
    setErrorMsg("");
    setSuccessMsg("");

    if (!paymentMethod) {
      setErrorMsg("Please select a Payment Method.");
      return;
    }
    if (!customer.name || !customer.phone) {
      setErrorMsg("Customer Name and Phone are required.");
      return;
    }
    if (items.length === 0) {
      setErrorMsg("Add at least one product to the bill.");
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Upsert Customer
      await upsertCustomer({
        phone: customer.phone,
        name: customer.name,
        address: customer.address,
        gst: customer.gst
      });

      // 2. Create Order
      const orderPayload = {
        offline_customer_name: customer.name,
        offline_customer_phone: customer.phone,
        total_amount: grandTotal,
        subtotal: subtotal,
        discount_amount: discount,
        taxable_amount: subtotal - discount,
        shipping_amount: 0, // POS doesn't have shipping
        gst_percentage: gstPercentage,
        gst_amount: gst,
        grand_total: grandTotal,
        payment_method: paymentMethod,
        courier_name: courierName || null,
        tracking_number: trackingNumber.trim() || null,
        items: items.map(i => ({
          product_variant_id: i.variant_id,
          quantity: i.quantity,
          unit_price: i.unit_price,
          total_price: i.total
        }))
      };

      const res = await createOfflineOrder(orderPayload);
      
      // Fetch the newly created order so we can print it
      const fullOrder = await fetchOrderById(res.order_id);
      setOrderToPrint(fullOrder);
      
    } catch (e: any) {
      setErrorMsg(e.message || "Failed to complete order.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="flex h-full gap-8 print:hidden">
        {/* LEFT COLUMN: Customer Info & Products */}
        <div className="flex w-2/3 flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Customer Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <Input 
                placeholder="Phone Number (Required)" 
                value={customer.phone}
                onChange={(e) => setCustomer({...customer, phone: e.target.value})}
                onBlur={handlePhoneBlur}
              />
              <Input 
                placeholder="Customer Name (Required)" 
                value={customer.name}
                onChange={(e) => setCustomer({...customer, name: e.target.value})}
              />
              <Input 
                placeholder="Address (Optional)" 
                value={customer.address}
                onChange={(e) => setCustomer({...customer, address: e.target.value})}
                className="col-span-2"
              />
              {companySettings?.enable_gst && (
                <Input 
                  placeholder="GST Number (Optional)" 
                  value={customer.gst}
                  onChange={(e) => setCustomer({...customer, gst: e.target.value})}
                  className="col-span-2"
                />
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="flex-1 flex flex-col">
          <CardHeader>
            <CardTitle>Products</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col gap-4">
            {connectionWarning && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                <span className="font-medium">{connectionWarning}</span>
                <div className="flex gap-2 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => handleSearchChange("")}>
                    Retry
                  </Button>
                  {onOpenSettings && (
                    <Button size="sm" variant="outline" onClick={onOpenSettings}>
                      Open Settings
                    </Button>
                  )}
                </div>
              </div>
            )}
            <div className="flex gap-4 items-start w-full">
              <div className="flex-1">
                <SearchAutocomplete<ApiProduct>
              placeholder="Search products by name or SKU..."
              options={searchResults}
              onSearchChange={handleSearchChange}
              filterOption={(option, query) => 
                option.name.toLowerCase().includes(query.toLowerCase()) || 
                option.slug.toLowerCase().includes(query.toLowerCase())
              }
              renderOption={(option) => {
                const price = option.sale_price || option.base_price;
                const hasDiscount = option.sale_price && option.sale_price < option.base_price;
                const discountPercentage = hasDiscount 
                  ? Math.round(((option.base_price - (option.sale_price || 0)) / option.base_price) * 100)
                  : 0;
                const totalStock = option.product_variants?.reduce((sum, v) => sum + (v.stock || 0), 0) || 0;
                
                return (
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{option.name}</p>
                        {hasDiscount && (
                          <span className="text-[10px] font-bold bg-red-100 text-red-600 px-1.5 py-0.5 rounded">
                            {discountPercentage}% OFF
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-cocoa/70 mt-0.5 font-medium">
                        {option.product_variants?.map(v => `${v.size}(${v.stock})`).join(', ')}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {hasDiscount && (
                          <span className="text-xs text-cocoa/50 line-through">₹{option.base_price.toFixed(2)}</span>
                        )}
                        <p className="font-medium">₹{price.toFixed(2)}</p>
                      </div>
                      <p className={`text-xs font-bold mt-0.5 ${totalStock > 0 ? 'text-green-600' : 'text-red-500'}`}>
                        Stock: {totalStock}
                      </p>
                    </div>
                  </div>
                );
              }}
              onSelect={handleProductSelect}
            />
              </div>
              <Button onClick={() => setShowCustomModal(true)} variant="outline" className="h-10 mt-1 whitespace-nowrap">
                Add Custom Item
              </Button>
            </div>

            <div className="flex-1 overflow-auto rounded-xl border border-sand">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-cocoa/50">
                        No products added. Search and select a product above.
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map(item => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <p className="font-medium">{item.product_name}</p>
                          <p className="text-xs text-cocoa/50">{item.sku}</p>
                        </TableCell>
                        <TableCell>
                          <select 
                            value={item.variant_id}
                            onChange={(e) => updateSize(item.id, e.target.value)}
                            className="bg-transparent text-sm focus:outline-none cursor-pointer"
                          >
                            {item.available_variants.map(v => (
                              <option key={v.id} value={v.id}>{v.size} ({v.stock || 0} in stock)</option>
                            ))}
                          </select>
                        </TableCell>
                        <TableCell>
                          <Input 
                            type="number" 
                            min={item.stock > 0 ? "1" : "0"}
                            max={item.stock}
                            className="h-8 w-16 px-2 text-center rounded-lg"
                            value={item.quantity}
                            onChange={(e) => updateQuantity(item.id, parseInt(e.target.value) || 0)}
                          />
                          {item.stock > 0 && item.quantity >= item.stock && (
                            <p className="text-[10px] text-red-500 mt-1 text-center font-semibold">Max {item.stock}</p>
                          )}
                          {item.stock === 0 && (
                            <p className="text-[10px] text-red-500 mt-1 text-center font-semibold">Out of stock</p>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            {item.base_price && item.base_price > item.unit_price && (
                              <span className="text-[10px] text-cocoa/50 line-through">₹{item.base_price.toFixed(2)}</span>
                            )}
                            <span>₹{item.unit_price.toFixed(2)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-semibold">₹{item.total.toFixed(2)}</TableCell>
                        <TableCell>
                          <button 
                            onClick={() => handleRemoveItem(item.id)}
                            className="text-red-500 hover:text-red-700 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* RIGHT COLUMN: Bill Summary */}
      <div className="flex w-1/3 flex-col gap-6">
        <Card className="flex-1 flex flex-col">
          <CardHeader>
            <CardTitle>Invoice Summary</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-6">
            <div className="flex flex-col gap-3 border-b border-sand pb-4">
              <div className="flex justify-between text-sm">
                <span className="text-cocoa/70">Subtotal</span>
                <span className="font-medium">₹{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-cocoa/70">Discount</span>
                <div className="flex items-center gap-2">
                  <select 
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as "fixed" | "percentage")}
                    className="h-8 rounded-lg border border-sand bg-transparent text-xs px-1 focus:outline-none"
                  >
                    <option value="fixed">₹</option>
                    <option value="percentage">%</option>
                  </select>
                  <Input 
                    type="number" 
                    placeholder={discountType === "fixed" ? "₹ 0" : "0 %"} 
                    value={manualDiscountInput}
                    onChange={(e) => setManualDiscountInput(e.target.value)}
                    className="h-8 w-20 px-2 py-1 text-right text-xs"
                    min="0"
                    max={discountType === "percentage" ? "100" : undefined}
                  />
                  <span className="font-medium text-green-600 w-16 text-right">-₹{discount.toFixed(2)}</span>
                </div>
              </div>
              {companySettings?.enable_gst && (
                <div className="flex justify-between text-sm">
                  <span className="text-cocoa/70">GST ({gstPercentage}%)</span>
                  <span className="font-medium">₹{gst.toFixed(2)}</span>
                </div>
              )}
            </div>
            
            <div className="flex justify-between items-end">
              <span className="font-serif text-lg font-semibold text-cocoa">Grand Total</span>
              <span className="text-3xl font-bold text-primary">₹{grandTotal.toFixed(2)}</span>
            </div>

            <div className="mt-auto pt-4 flex flex-col gap-4 border-t border-sand">
              
              {/* Courier Partner (Optional for dispatched POS orders) */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-cocoa">Courier Partner <span className="text-xs font-normal text-cocoa/60">(Optional)</span></label>
                <Select
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  options={[
                    { value: "", label: "None (In-Store Pickup)" },
                    { value: "ST Courier", label: "ST Courier" },
                    { value: "DTDC", label: "DTDC" },
                  ]}
                />
                {courierName && (
                  <Input
                    placeholder="Tracking / Consignment No. (Optional)"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                  />
                )}
              </div>

              {/* Payment Method - Explicit Selection Required */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-cocoa">Payment Method <span className="text-red-500">*</span></label>
                <Select 
                  value={paymentMethod}
                  onChange={(e) => {
                    setPaymentMethod(e.target.value);
                    setErrorMsg(""); // clear error when they select
                  }}
                  options={[
                    { value: "", label: "Select Payment Method..." },
                    { value: "cash", label: "Cash" },
                    { value: "upi", label: "UPI" },
                    { value: "card", label: "Card" },
                  ]}
                />
              </div>

              <div className="flex flex-col gap-3 mt-4">
                {errorMsg && <p className="text-sm text-red-500 font-medium">{errorMsg}</p>}
                {successMsg && <p className="text-sm text-green-600 font-medium">{successMsg}</p>}

                <Button 
                  variant="default" 
                  size="lg" 
                  className="w-full"
                  onClick={handlePrintAndComplete}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Processing..." : "Print & Complete"}
                </Button>
                
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      </div>
      
      {orderToPrint && (
        <div className="hidden print:block absolute inset-0 bg-white z-[9999]">
          <PrintSheetA4 bills={[orderToPrint]} companyDetails={companySettings} is4Up={false} />
        </div>
      )}
      {showCustomModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md bg-white">
            <CardHeader>
              <CardTitle>Add Custom Item</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Item Name</label>
                <Input value={customItem.name} onChange={e => setCustomItem({...customItem, name: e.target.value})} placeholder="E.g. Alteration Charge" />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Price (₹)</label>
                <Input type="number" value={customItem.price} onChange={e => setCustomItem({...customItem, price: e.target.value})} placeholder="0.00" />
              </div>
              {companySettings?.enable_gst && (
                <div>
                  <label className="text-sm font-medium mb-1 block">GST % (Optional)</label>
                  <Input type="number" value={customItem.gst} onChange={e => setCustomItem({...customItem, gst: e.target.value})} placeholder="E.g. 5" />
                </div>
              )}
              <div className="flex justify-end gap-2 mt-4">
                <Button variant="ghost" onClick={() => setShowCustomModal(false)}>Cancel</Button>
                <Button onClick={handleAddCustomItem} disabled={!customItem.name || !customItem.price || isAddingCustom}>
                  {isAddingCustom ? "Adding..." : "Add to Bill"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
