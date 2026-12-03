import { useState, useEffect } from "react";
import { Card } from "../ui/Card";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "../ui/Table";
import { Button } from "../ui/Button";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { FileText, Eye, Printer, RefreshCw, Search } from "lucide-react";
import { fetchOrders, fetchCompanySettings, markOrderAsPrinted, updateOrderShipping } from "../../lib/api";
import { PrintPreviewModal } from "./PrintPreviewModal";

interface OrdersPageProps {
  defaultFilter?: "all" | "offline" | "online";
}

export function OrdersPage({ defaultFilter = "all" }: OrdersPageProps) {
  const [orders, setOrders] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>(defaultFilter === "online" ? "online" : "offline");
  const [loading, setLoading] = useState(true);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [ordersToPrint, setOrdersToPrint] = useState<any[]>([]);
  const [companySettings, setCompanySettings] = useState<any>(null);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [drawerCourier, setDrawerCourier] = useState("");
  const [drawerTracking, setDrawerTracking] = useState("");
  const [savingShipping, setSavingShipping] = useState(false);
  
  // Debounce search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    fetchCompanySettings().then(setCompanySettings).catch(console.error);
  }, []);

  // When sidebar link is clicked, defaultFilter changes, so we update the local filter state
  useEffect(() => {
    setFilter(defaultFilter === "online" ? "online" : "offline");
  }, [defaultFilter]);

  useEffect(() => {
    loadOrders();
  }, [filter, debouncedSearch, dateFilter]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const data = await fetchOrders(
        filter === "all" ? undefined : filter,
        debouncedSearch || undefined,
        dateFilter || undefined
      );
      setOrders(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const displayOrders = orders; // We already filtered on the backend

  const handlePreview = (order: any) => {
    setSelectedOrder(order);
    setDrawerCourier(order.courier_name || "");
    setDrawerTracking(order.tracking_number || order.awb_code || "");
    setIsDrawerOpen(true);
  };

  const handleSaveDrawerShipping = async () => {
    if (!selectedOrder) return;
    setSavingShipping(true);
    try {
      const res = await updateOrderShipping(selectedOrder.id, {
        courier_name: drawerCourier || "",
        tracking_number: drawerTracking.trim(),
      });
      if (res.order) {
        const merged = { ...selectedOrder, courier_name: res.order.courier_name, tracking_number: res.order.tracking_number };
        setSelectedOrder(merged);
        setOrders(prev => prev.map(o => (o.id === merged.id ? merged : o)));
      }
    } catch (e) {
      console.error("Failed to save shipping details:", e);
    } finally {
      setSavingShipping(false);
    }
  };

  const handlePrint = (orderIdsToPrint: string[]) => {
    const ordersData = displayOrders.filter(o => orderIdsToPrint.includes(o.id));
    setOrdersToPrint(ordersData);
    setIsPrintPreviewOpen(true);
    if (isDrawerOpen) setIsDrawerOpen(false);
  };

  const handlePrintComplete = async (printedOrderIds: string[]) => {
    // Check if any of the printed orders are online orders
    const onlineOrdersPrinted = displayOrders.filter(o => 
      printedOrderIds.includes(o.id) && o.order_source === "online"
    );

    if (onlineOrdersPrinted.length > 0) {
      // Mark them as printed in backend
      for (const order of onlineOrdersPrinted) {
        try {
          await markOrderAsPrinted(order.id);
        } catch (e) {
          console.error("Failed to mark order as printed:", e);
        }
      }
      // Reload orders to reflect changes
      loadOrders();
    }
    setSelectedOrderIds([]);
  };

  const toggleSelectAll = () => {
    if (selectedOrderIds.length === displayOrders.length && displayOrders.length > 0) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(displayOrders.map((o) => o.id));
    }
  };

  const toggleSelectOrder = (id: string) => {
    if (selectedOrderIds.includes(id)) {
      setSelectedOrderIds(selectedOrderIds.filter((orderId) => orderId !== id));
    } else {
      setSelectedOrderIds([...selectedOrderIds, id]);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-3xl font-serif font-bold text-cocoa">Orders</h1>
        <div className="flex items-center gap-3">
          <Button 
            onClick={loadOrders} 
            disabled={loading}
            className="bg-white text-cocoa border-2 border-sand hover:bg-sand/30 hover:border-cocoa/20"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> 
            Refresh
          </Button>
          {selectedOrderIds.length > 0 && (
            <Button onClick={() => handlePrint(selectedOrderIds)}>
              <Printer className="mr-2 h-4 w-4" /> Print Selected ({selectedOrderIds.length})
            </Button>
          )}
        </div>
      </div>
      
      {/* Controls Container: Tabs + Search + Filter */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        {/* Segmented Control for Tabs */}
        {defaultFilter === "online" ? (
          <div className="flex space-x-2 bg-sand/30 p-1 rounded-xl w-fit">
            {[
              { id: "online", label: "Pending Orders" },
              { id: "printed", label: "Printed Orders" },
              { id: "online_all", label: "All Orders" }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  filter === tab.id ? "bg-white text-cocoa shadow-sm" : "text-cocoa/60 hover:text-cocoa hover:bg-white/50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex space-x-2 bg-sand/30 p-1 rounded-xl w-fit">
            {[
              { id: "offline", label: "Pending Orders" },
              { id: "offline_printed", label: "Printed Orders" },
              { id: "offline_all", label: "All Orders" }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  filter === tab.id ? "bg-white text-cocoa shadow-sm" : "text-cocoa/60 hover:text-cocoa hover:bg-white/50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Search & Filter */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-cocoa/50" />
            <input 
              type="text"
              placeholder="Search by ID, name, phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 py-2 w-64 rounded-xl border border-sand bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 text-cocoa"
            />
          </div>
          
          <input 
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-4 py-2 rounded-xl border border-sand bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 text-cocoa font-semibold cursor-pointer"
          />
        </div>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden">
        {loading ? (
          <div className="flex h-full items-center justify-center text-cocoa/50 font-semibold">
            Loading orders...
          </div>
        ) : displayOrders.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState 
              icon={<FileText className="h-8 w-8" />}
              title="No Orders Found"
              description="There are currently no orders in this category."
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
                  <TableHead>Amount</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayOrders.map((order) => {
                  const isOffline = order.order_source === 'offline';
                  return (
                  <TableRow key={order.id}>
                    <TableCell>
                      <input 
                        type="checkbox" 
                        className="rounded border-sand text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                        checked={selectedOrderIds.includes(order.id)}
                        onChange={() => toggleSelectOrder(order.id)}
                      />
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-cocoa" title={order.id}>
                      {order.display_id || `ORD-LV-${parseInt(order.id.replace(/-/g, '').substring(0, 6), 16).toString().padStart(6, '0')}`}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{order.offline_customer_name || 'Online Customer'}</span>
                        {order.offline_customer_phone && <span className="text-xs text-cocoa/70">{order.offline_customer_phone}</span>}
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold">₹{order.total_amount.toFixed(2)}</TableCell>
                    <TableCell className="uppercase text-xs font-semibold">{order.payment_method}</TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        isOffline ? 'bg-gray-100 text-gray-700 border border-gray-200' : 'bg-primary/10 text-primary border border-primary/20'
                      }`}>
                        {isOffline ? 'Offline' : 'Website'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded-full bg-sand px-2.5 py-0.5 text-xs font-medium text-cocoa capitalize">
                        {order.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-cocoa/70">{new Date(order.created_at).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => handlePreview(order)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )})}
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
            <div className="flex justify-between items-center bg-sand/20 p-4 rounded-xl">
              <div>
                <p className="text-xs uppercase font-bold text-cocoa/50">Order Source</p>
                <p className={`font-bold ${selectedOrder.order_source === 'offline' ? 'text-gray-700' : 'text-primary'}`}>
                  {selectedOrder.order_source === 'offline' ? 'Offline POS' : 'Website Online'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase font-bold text-cocoa/50">Date</p>
                <p className="font-semibold text-sm">{new Date(selectedOrder.created_at).toLocaleString()}</p>
              </div>
            </div>
            
            <div className="flex flex-col gap-2 rounded-2xl bg-cream p-4 border border-sand">
              <h3 className="font-semibold text-sm uppercase tracking-wider text-cocoa/50">Customer</h3>
              <p className="font-medium">{selectedOrder.offline_customer_name || 'Online Customer'}</p>
              {selectedOrder.offline_customer_phone && <p className="text-sm">{selectedOrder.offline_customer_phone}</p>}
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="font-semibold text-sm uppercase tracking-wider text-cocoa/50">Items</h3>
              <div className="rounded-2xl border border-sand overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedOrder.order_items?.map((item: any) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <p className="font-medium text-sm">{item.product_variants?.products?.name || 'Unknown Product'}</p>
                          <p className="text-xs text-cocoa/50">Size: {item.product_variants?.size} | SKU: {item.product_variants?.sku}</p>
                        </TableCell>
                        <TableCell className="text-sm">{item.quantity}</TableCell>
                        <TableCell className="text-right text-sm font-semibold">₹{item.total_price.toFixed(2)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-2xl bg-cream p-4 border border-sand">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-sm uppercase tracking-wider text-cocoa/50">Total Amount</h3>
                <span className="text-xl font-bold text-primary">₹{selectedOrder.total_amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center mt-2">
                <span className="text-sm font-semibold">Payment</span>
                <span className="uppercase text-xs font-bold text-cocoa/80">{selectedOrder.payment_method}</span>
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl bg-cream p-4 border border-sand">
              <h3 className="font-semibold text-sm uppercase tracking-wider text-cocoa/50">Courier & Tracking</h3>
              <select
                value={drawerCourier}
                onChange={(e) => setDrawerCourier(e.target.value)}
                className="w-full rounded-xl border border-sand bg-white px-3 py-2 text-sm text-cocoa focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="">Default (DTDC for online)</option>
                <option value="ST Courier">ST Courier</option>
                <option value="DTDC">DTDC</option>
                {selectedOrder.courier_name &&
                  selectedOrder.courier_name !== "ST Courier" &&
                  selectedOrder.courier_name !== "DTDC" && (
                    <option value={selectedOrder.courier_name}>
                      {selectedOrder.courier_name} (Legacy)
                    </option>
                  )}
              </select>
              <input
                type="text"
                value={drawerTracking}
                onChange={(e) => setDrawerTracking(e.target.value)}
                placeholder="Tracking / Consignment No. (Optional)"
                className="w-full rounded-xl border border-sand bg-white px-3 py-2 text-sm text-cocoa focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <Button variant="outline" size="sm" onClick={handleSaveDrawerShipping} disabled={savingShipping}>
                {savingShipping ? "Saving..." : "Save Shipping Details"}
              </Button>
            </div>

            <div className="flex flex-col gap-3 mt-4">
              <Button className="w-full" onClick={() => handlePrint([selectedOrder.id])}>
                <Printer className="mr-2 h-4 w-4" /> Print Invoice
              </Button>
            </div>
          </div>
        )}
      </Drawer>
      
      {isPrintPreviewOpen && (
        <PrintPreviewModal
          bills={ordersToPrint}
          companySettings={companySettings}
          onClose={() => setIsPrintPreviewOpen(false)}
          onPrintComplete={handlePrintComplete}
          onShippingUpdated={(updated) => {
            setOrders(prev => prev.map(o => {
              const found = updated.find(u => u.id === o.id);
              return found ? { ...o, courier_name: found.courier_name, tracking_number: found.tracking_number } : o;
            }));
          }}
        />
      )}
    </div>
  );
}
