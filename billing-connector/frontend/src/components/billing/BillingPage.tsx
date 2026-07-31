import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/Card";
import { Input } from "../ui/Input";
import { Button } from "../ui/Button";
import { Select } from "../ui/Select";
import { SearchAutocomplete } from "../ui/SearchAutocomplete";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "../ui/Table";
import { Trash2, Tag, X } from "lucide-react";

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  gst?: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  price: number;
  availableSizes: string[];
}

export interface BillItem {
  id: string;
  product: Product;
  size: string;
  quantity: number;
  total: number;
}

export interface Coupon {
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
}

const MOCK_PRODUCTS: Product[] = [
  { id: '1', name: 'White Cotton Shirt', sku: 'SH-WHT-01', price: 999, availableSizes: ['S', 'M', 'L', 'XL'] },
  { id: '2', name: 'Premium Blue Kurta', sku: 'KU-BLU-02', price: 1499, availableSizes: ['M', 'L', 'XXL'] },
  { id: '3', name: 'Floral Summer Dress', sku: 'DR-FLR-03', price: 1999, availableSizes: ['S', 'M', 'L'] },
  { id: '4', name: 'Classic Blue Jeans', sku: 'JN-BLU-04', price: 1299, availableSizes: ['28', '30', '32', '34'] },
  { id: '5', name: 'Black Leather Belt', sku: 'AC-BLT-05', price: 499, availableSizes: ['One Size'] },
  { id: '6', name: 'White Sneakers', sku: 'SH-SNK-06', price: 2499, availableSizes: ['7', '8', '9', '10', '11'] },
  { id: '7', name: 'Red Checkered Shirt', sku: 'SH-RED-07', price: 899, availableSizes: ['M', 'L', 'XL'] },
  { id: '8', name: 'Grey Wool Sweater', sku: 'SW-GRY-08', price: 1799, availableSizes: ['S', 'M', 'L'] },
];

const MOCK_COUPONS: Coupon[] = [
  { code: 'SUMMER20', type: 'percentage', value: 20 },
  { code: 'WELCOME10', type: 'percentage', value: 10 },
  { code: 'FLAT500', type: 'fixed', value: 500 },
];

export function BillingPage() {
  const [customer, setCustomer] = useState<Partial<Customer>>({});
  const [items, setItems] = useState<BillItem[]>([]);

  const [invoiceFormat, setInvoiceFormat] = useState("a4-2");
  
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState("");
  
  // New manual discount state
  const [manualDiscountInput, setManualDiscountInput] = useState("");

  // In a real app, this would be fetched from an API
  const searchResults: Product[] = MOCK_PRODUCTS; 

  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  
  // Parse manual discount
  const manualDiscount = parseFloat(manualDiscountInput) || 0;
  
  let discount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.type === 'percentage') {
      discount = subtotal * (appliedCoupon.value / 100);
    } else if (appliedCoupon.type === 'fixed') {
      discount = Math.min(appliedCoupon.value, subtotal);
    }
  }
  
  // Add manual discount to total discount
  discount = Math.min(discount + manualDiscount, subtotal);

  const gst = (subtotal - discount) * 0.18; // Example 18% GST on discounted amount
  const grandTotal = subtotal - discount + gst;

  const handleApplyCoupon = () => {
    setCouponError("");
    const coupon = MOCK_COUPONS.find(c => c.code === couponInput.toUpperCase());
    if (coupon) {
      setAppliedCoupon(coupon);
      setCouponInput("");
    } else {
      setCouponError("Invalid coupon code");
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
  };

  const handleProductSelect = (product: Product) => {
    // In a real app, we might prompt for size first, or add default size
    const size = product.availableSizes[0] || "Default";
    const newItem: BillItem = {
      id: Math.random().toString(36).substr(2, 9),
      product,
      size,
      quantity: 1,
      total: product.price,
    };
    setItems([...items, newItem]);
  };

  const handleRemoveItem = (id: string) => {
    setItems(items.filter(item => item.id !== id));
  };

  const updateQuantity = (id: string, qty: number) => {
    setItems(items.map(item => {
      if (item.id === id) {
        return { ...item, quantity: qty, total: qty * item.product.price };
      }
      return item;
    }));
  };

  const updateSize = (id: string, size: string) => {
    setItems(items.map(item => {
      if (item.id === id) {
        return { ...item, size };
      }
      return item;
    }));
  };

  return (
    <div className="flex h-full gap-8">
      {/* LEFT COLUMN: Customer Info & Products */}
      <div className="flex w-2/3 flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Customer Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <Input 
                placeholder="Customer Name" 
                value={customer.name || ""}
                onChange={(e) => setCustomer({...customer, name: e.target.value})}
              />
              <Input 
                placeholder="Phone Number" 
                value={customer.phone || ""}
                onChange={(e) => setCustomer({...customer, phone: e.target.value})}
              />
              <Input 
                placeholder="Address (Optional)" 
                value={customer.address || ""}
                onChange={(e) => setCustomer({...customer, address: e.target.value})}
                className="col-span-2"
              />
              <Input 
                placeholder="GST Number (Optional)" 
                value={customer.gst || ""}
                onChange={(e) => setCustomer({...customer, gst: e.target.value})}
                className="col-span-2"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="flex-1 flex flex-col">
          <CardHeader>
            <CardTitle>Products</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col gap-4">
            <SearchAutocomplete<Product>
              placeholder="Search products by name or SKU..."
              options={searchResults}
              filterOption={(option, query) => 
                option.name.toLowerCase().includes(query.toLowerCase()) || 
                option.sku.toLowerCase().includes(query.toLowerCase())
              }
              renderOption={(option) => (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">{option.name}</p>
                    <p className="text-xs text-cocoa/50">SKU: {option.sku}</p>
                  </div>
                  <p className="font-medium">₹{option.price.toFixed(2)}</p>
                </div>
              )}
              onSelect={handleProductSelect}
            />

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
                          <p className="font-medium">{item.product.name}</p>
                          <p className="text-xs text-cocoa/50">{item.product.sku}</p>
                        </TableCell>
                        <TableCell>
                          <select 
                            value={item.size}
                            onChange={(e) => updateSize(item.id, e.target.value)}
                            className="bg-transparent text-sm focus:outline-none"
                          >
                            {item.product.availableSizes.map(size => (
                              <option key={size} value={size}>{size}</option>
                            ))}
                          </select>
                        </TableCell>
                        <TableCell>
                          <Input 
                            type="number" 
                            min="1" 
                            className="h-8 w-16 px-2 text-center rounded-lg"
                            value={item.quantity}
                            onChange={(e) => updateQuantity(item.id, parseInt(e.target.value) || 1)}
                          />
                        </TableCell>
                        <TableCell>₹{item.product.price.toFixed(2)}</TableCell>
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
                <span className="text-cocoa/70">
                  Discount
                  {appliedCoupon && appliedCoupon.type === 'percentage' && ` (${appliedCoupon.value}%)`}
                </span>
                <div className="flex items-center gap-2">
                  <Input 
                    type="number" 
                    placeholder="₹ 0" 
                    value={manualDiscountInput}
                    onChange={(e) => setManualDiscountInput(e.target.value)}
                    className="h-8 w-20 px-2 py-1 text-right text-xs"
                  />
                  <span className="font-medium text-green-600">-₹{discount.toFixed(2)}</span>
                </div>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-cocoa/70">GST (18%)</span>
                <span className="font-medium">₹{gst.toFixed(2)}</span>
              </div>
            </div>
            
            <div className="flex justify-between items-end">
              <span className="font-serif text-lg font-semibold text-cocoa">Grand Total</span>
              <span className="text-3xl font-bold text-primary">₹{grandTotal.toFixed(2)}</span>
            </div>

            <div className="pt-4 flex flex-col gap-3 border-t border-sand">
              <label className="text-sm font-semibold text-cocoa flex items-center gap-2">
                <Tag className="h-4 w-4 text-cocoa/70" /> Coupons & Offers
              </label>
              {appliedCoupon ? (
                <div className="flex items-center justify-between rounded-xl bg-green-50 px-4 py-3 border border-green-200">
                  <div className="flex flex-col">
                    <span className="font-semibold text-green-800">{appliedCoupon.code}</span>
                    <span className="text-xs text-green-700">
                      {appliedCoupon.type === 'percentage' ? `${appliedCoupon.value}% OFF` : `₹${appliedCoupon.value} OFF`} applied
                    </span>
                  </div>
                  <button 
                    onClick={handleRemoveCoupon}
                    className="text-green-700 hover:text-green-900 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <Input 
                      placeholder="Enter coupon code" 
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value);
                        setCouponError("");
                      }}
                      onKeyDown={(e) => e.key === 'Enter' && handleApplyCoupon()}
                      className="uppercase"
                    />
                    <Button variant="secondary" onClick={handleApplyCoupon}>
                      Apply
                    </Button>
                  </div>
                  {couponError && <p className="text-sm text-red-500 pl-1">{couponError}</p>}
                  <p className="text-xs text-cocoa/50 pl-1 mt-1">Try: SUMMER20, WELCOME10, FLAT500</p>
                </div>
              )}
            </div>

            <div className="mt-auto pt-4 flex flex-col gap-4 border-t border-sand">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-cocoa">Invoice Format</label>
                <Select 
                  value={invoiceFormat}
                  onChange={(e) => setInvoiceFormat(e.target.value)}
                  options={[
                    { value: "a4-2", label: "A4 (2 Copies)" },
                    { value: "a4-1", label: "A4 (Single Copy)" },
                    { value: "thermal-58", label: "Thermal 58mm" },
                    { value: "thermal-80", label: "Thermal 80mm" },
                  ]}
                />
              </div>

              <div className="flex flex-col gap-3 mt-4">
                <Button variant="default" size="lg" className="w-full">
                  Print & Complete
                </Button>
                <div className="flex gap-3">
                  <Button variant="secondary" className="w-1/2">
                    Print Invoice
                  </Button>
                  <Button variant="outline" className="w-1/2">
                    Save Draft
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
