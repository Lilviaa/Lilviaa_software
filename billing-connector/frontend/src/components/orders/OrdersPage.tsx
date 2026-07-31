import { useState } from "react";
import { Card } from "../ui/Card";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "../ui/Table";
import { Button } from "../ui/Button";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { FileText, Eye, Printer, CheckCircle } from "lucide-react";

export interface Order {
  id: string;
  orderId: string;
  customerName: string;
  phone: string;
  shippingAddress: string;
  amount: number;
  paymentStatus: "Paid" | "Pending" | "Failed";
  orderStatus: "Processing" | "Shipped" | "Delivered" | "Completed";
  date: string;
  items: Array<{
    name: string;
    size: string;
    quantity: number;
    price: number;
  }>;
}

const MOCK_ORDERS: Order[] = [
  {
    id: "o1",
    orderId: "#ORD-1001",
    customerName: "Aarav Sharma",
    phone: "+91 98765 43210",
    shippingAddress: "123, MG Road, Indiranagar, Bangalore, 560038",
    amount: 2498,
    paymentStatus: "Paid",
    orderStatus: "Processing",
    date: new Date().toISOString(),
    items: [
      { name: "Premium Blue Kurta", size: "L", quantity: 1, price: 1499 },
      { name: "White Cotton Shirt", size: "M", quantity: 1, price: 999 }
    ]
  },
  {
    id: "o2",
    orderId: "#ORD-1002",
    customerName: "Priya Patel",
    phone: "+91 87654 32109",
    shippingAddress: "45, Linking Road, Bandra West, Mumbai, 400050",
    amount: 1999,
    paymentStatus: "Pending",
    orderStatus: "Processing",
    date: new Date(Date.now() - 86400000).toISOString(),
    items: [
      { name: "Floral Summer Dress", size: "S", quantity: 1, price: 1999 }
    ]
  },
  {
    id: "o3",
    orderId: "#ORD-1003",
    customerName: "Rohan Desai",
    phone: "+91 76543 21098",
    shippingAddress: "12, Park Street, Kolkata, 700016",
    amount: 4297,
    paymentStatus: "Paid",
    orderStatus: "Shipped",
    date: new Date(Date.now() - 172800000).toISOString(),
    items: [
      { name: "Classic Blue Jeans", size: "32", quantity: 2, price: 1299 },
      { name: "Grey Wool Sweater", size: "M", quantity: 1, price: 1699 }
    ]
  }
];

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>(MOCK_ORDERS);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Filter orders to only show Paid & Processing
  const displayOrders = orders.filter(
    (o) => o.paymentStatus === "Paid" && o.orderStatus === "Processing"
  );

  const handlePreview = (order: Order) => {
    setSelectedOrder(order);
    setIsDrawerOpen(true);
  };

  const handlePrint = (orderIdsToPrint: string[]) => {
    // Simulating "Printing" and moving them out of "Processing" state by removing from our local mock state
    setOrders(orders.filter((o) => !orderIdsToPrint.includes(o.id)));
    setSelectedOrderIds(selectedOrderIds.filter((id) => !orderIdsToPrint.includes(id)));
    if (isDrawerOpen) {
      setIsDrawerOpen(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedOrderIds.length === displayOrders.length && displayOrders.length > 0) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(displayOrders.map(o => o.id));
    }
  };

  const toggleSelectOrder = (id: string) => {
    if (selectedOrderIds.includes(id)) {
      setSelectedOrderIds(selectedOrderIds.filter(orderId => orderId !== id));
    } else {
      setSelectedOrderIds([...selectedOrderIds, id]);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-3xl font-serif font-bold text-cocoa">Website Orders</h1>
        {selectedOrderIds.length > 0 && (
          <Button onClick={() => handlePrint(selectedOrderIds)}>
            <Printer className="mr-2 h-4 w-4" /> Print Selected ({selectedOrderIds.length})
          </Button>
        )}
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden">
        {displayOrders.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState 
              icon={<FileText className="h-8 w-8" />}
              title="No Orders to Print"
              description="There are currently no paid and processing orders available."
            />
          </div>
        ) : (
          <div className="flex-1 overflow-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <input 
                      type="checkbox" 
                      className="rounded border-sand text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                      checked={selectedOrderIds.length === displayOrders.length && displayOrders.length > 0}
                      onChange={toggleSelectAll}
                    />
                  </TableHead>
                  <TableHead>Order ID</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayOrders.map(order => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <input 
                        type="checkbox" 
                        className="rounded border-sand text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                        checked={selectedOrderIds.includes(order.id)}
                        onChange={() => toggleSelectOrder(order.id)}
                      />
                    </TableCell>
                    <TableCell className="font-semibold">{order.orderId}</TableCell>
                    <TableCell>{order.customerName}</TableCell>
                    <TableCell>{order.phone}</TableCell>
                    <TableCell className="font-semibold">₹{order.amount.toFixed(2)}</TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        order.paymentStatus === 'Paid' ? 'bg-green-100 text-green-800' : 
                        order.paymentStatus === 'Pending' ? 'bg-yellow-100 text-yellow-800' : 
                        'bg-red-100 text-red-800'
                      }`}>
                        {order.paymentStatus}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded-full bg-sand px-2.5 py-0.5 text-xs font-medium text-cocoa">
                        {order.orderStatus}
                      </span>
                    </TableCell>
                    <TableCell className="text-cocoa/70">{new Date(order.date).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => handlePreview(order)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handlePrint([order.id])}>
                          <Printer className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" className="text-primary hover:text-primary" onClick={() => handlePrint([order.id])}>
                          <CheckCircle className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title="Order Preview"
      >
        {selectedOrder && (
          <div className="flex flex-col gap-6">
            {/* Customer Info */}
            <div className="flex flex-col gap-2 rounded-2xl bg-cream p-4 border border-sand">
              <h3 className="font-semibold text-sm uppercase tracking-wider text-cocoa/50">Customer</h3>
              <p className="font-medium">{selectedOrder.customerName}</p>
              <p className="text-sm">{selectedOrder.phone}</p>
            </div>

            {/* Shipping Info */}
            <div className="flex flex-col gap-2 rounded-2xl bg-cream p-4 border border-sand">
              <h3 className="font-semibold text-sm uppercase tracking-wider text-cocoa/50">Shipping Address</h3>
              <p className="text-sm whitespace-pre-wrap">{selectedOrder.shippingAddress}</p>
            </div>

            {/* Product List */}
            <div className="flex flex-col gap-2">
              <h3 className="font-semibold text-sm uppercase tracking-wider text-cocoa/50">Items</h3>
              <div className="rounded-2xl border border-sand overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedOrder.items.map((item, i) => (
                      <TableRow key={i}>
                        <TableCell>
                          <p className="font-medium text-sm">{item.name}</p>
                          <p className="text-xs text-cocoa/50">Size: {item.size}</p>
                        </TableCell>
                        <TableCell className="text-sm">{item.quantity}</TableCell>
                        <TableCell className="text-right text-sm font-semibold">₹{item.price.toFixed(2)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Payment Info */}
            <div className="flex flex-col gap-2 rounded-2xl bg-cream p-4 border border-sand">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-sm uppercase tracking-wider text-cocoa/50">Total Amount</h3>
                <span className="text-xl font-bold text-primary">₹{selectedOrder.amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center mt-2">
                <span className="text-sm">Payment Status</span>
                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  selectedOrder.paymentStatus === 'Paid' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                }`}>
                  {selectedOrder.paymentStatus}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3 mt-4">
              <Button className="w-full" onClick={() => handlePrint([selectedOrder.id])}>
                <Printer className="mr-2 h-4 w-4" /> Print Invoice
              </Button>
              <Button variant="outline" className="w-full" onClick={() => handlePrint([selectedOrder.id])}>
                <CheckCircle className="mr-2 h-4 w-4" /> Mark Completed
              </Button>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
