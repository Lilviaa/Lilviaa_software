import { useState, useEffect } from "react";
import { Card } from "../ui/Card";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "../ui/Table";
import { Button } from "../ui/Button";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { FileText, Eye, Printer, RefreshCw, Search, Trash2, RotateCcw, History, AlertTriangle } from "lucide-react";
import {
  fetchOrders,
  fetchCompanySettings,
  markOrderAsPrinted,
  updateOrderShipping,
  softDeleteOrders,
  restoreOrders,
  purgeOrders,
  fetchDeletionAuditLog,
} from "../../lib/api";
import { PrintPreviewModal } from "./PrintPreviewModal";

function isOrderDeletable(order: any): boolean {
  const status = String(order?.status || "").trim().toLowerCase();
  const isPrinted = Boolean(order?.is_printed);
  if (status === "cancelled") return true;
  if (status === "pending" && !isPrinted) return true;
  return false;
}

function formatDisplayOrderId(order: any): string {
  return (
    order.display_id ||
    `ORD-LV-${parseInt(String(order.id).replace(/-/g, "").substring(0, 6), 16)
      .toString()
      .padStart(6, "0")}`
  );
}

interface OrdersPageProps {
  defaultFilter?: "all" | "offline" | "online";
}

export function OrdersPage({ defaultFilter = "all" }: OrdersPageProps) {
  const [orders, setOrders] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>(defaultFilter === "online" ? "online" : "offline");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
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

  // Soft delete / Trash / Audit Log state
  const [deleteDialogOrders, setDeleteDialogOrders] = useState<any[] | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const [purgeDialogOrders, setPurgeDialogOrders] = useState<any[] | null>(null);
  const [purgeRemote, setPurgeRemote] = useState(false);
  const [purgePassword, setPurgePassword] = useState("");
  const [purgeError, setPurgeError] = useState("");
  const [isPurging, setIsPurging] = useState(false);

  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const isTrashTab = filter === "trash_online" || filter === "trash_offline";
  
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
    setLoadError("");
    try {
      const data = await fetchOrders(
        filter === "all" ? undefined : filter,
        debouncedSearch || undefined,
        dateFilter || undefined
      );
      setOrders(data);
      setSelectedOrderIds([]);
    } catch (e: any) {
      console.error(e);
      setLoadError(e?.message || "Failed to load orders. Check Settings -> Server Proxy Connection.");
    } finally {
      setLoading(false);
    }
  };

  const openAuditLog = async () => {
    setIsAuditOpen(true);
    setLoadingAudit(true);
    try {
      const logs = await fetchDeletionAuditLog(100);
      setAuditLogs(logs);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingAudit(false);
    }
  };

  const openDeleteDialog = (ordersList: any[]) => {
    const eligible = ordersList.filter(isOrderDeletable);
    if (eligible.length === 0) return;
    setDeleteDialogOrders(eligible);
    setDeletePassword("");
    setDeleteError("");
  };

  const handleConfirmSoftDelete = async () => {
    if (!deleteDialogOrders || deleteDialogOrders.length === 0) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await softDeleteOrders({
        order_ids: deleteDialogOrders.map(o => o.id),
        password: deletePassword || undefined,
      });
      setDeleteDialogOrders(null);
      setDeletePassword("");
      await loadOrders();
    } catch (e: any) {
      setDeleteError(e.message || "Failed to delete orders");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRestoreOrders = async (ids: string[]) => {
    try {
      await restoreOrders(ids);
      await loadOrders();
    } catch (e: any) {
      alert(e.message || "Failed to restore orders");
    }
  };

  const openPurgeDialog = (ordersList: any[]) => {
    if (ordersList.length === 0) return;
    setPurgeDialogOrders(ordersList);
    setPurgeRemote(false);
    setPurgePassword("");
    setPurgeError("");
  };

  const handleConfirmPurge = async () => {
    if (!purgeDialogOrders || purgeDialogOrders.length === 0) return;
    setIsPurging(true);
    setPurgeError("");
    try {
      await purgeOrders({
        order_ids: purgeDialogOrders.map(o => o.id),
        delete_remote: purgeRemote,
        password: purgePassword || undefined,
      });
      setPurgeDialogOrders(null);
      setPurgePassword("");
      await loadOrders();
    } catch (e: any) {
      setPurgeError(e.message || "Failed to permanently delete orders");
    } finally {
      setIsPurging(false);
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

  const selectedOrdersList = displayOrders.filter(o => selectedOrderIds.includes(o.id));
  const selectedDeletableOrders = selectedOrdersList.filter(isOrderDeletable);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-3xl font-serif font-bold text-cocoa">Orders</h1>
        <div className="flex items-center gap-3">
          {isTrashTab && (
            <Button
              variant="outline"
              onClick={openAuditLog}
              className="bg-white text-cocoa border-2 border-sand hover:bg-sand/30"
            >
              <History className="mr-2 h-4 w-4" /> Audit Log
            </Button>
          )}
          <Button 
            onClick={loadOrders} 
            disabled={loading}
            className="bg-white text-cocoa border-2 border-sand hover:bg-sand/30 hover:border-cocoa/20"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> 
            Refresh
          </Button>
          {!isTrashTab && selectedOrderIds.length > 0 && (
            <>
              <Button onClick={() => handlePrint(selectedOrderIds)}>
                <Printer className="mr-2 h-4 w-4" /> Print Selected ({selectedOrderIds.length})
              </Button>
              {selectedDeletableOrders.length > 0 && (
                <Button
                  variant="outline"
                  onClick={() => openDeleteDialog(selectedDeletableOrders)}
                  className="border-red-300 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="mr-2 h-4 w-4" /> Delete Selected ({selectedDeletableOrders.length})
                </Button>
              )}
            </>
          )}
          {isTrashTab && selectedOrderIds.length > 0 && (
            <>
              <Button variant="outline" onClick={() => handleRestoreOrders(selectedOrderIds)}>
                <RotateCcw className="mr-2 h-4 w-4" /> Restore Selected ({selectedOrderIds.length})
              </Button>
              <Button
                variant="outline"
                onClick={() => openPurgeDialog(selectedOrdersList)}
                className="border-red-300 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="mr-2 h-4 w-4" /> Delete Permanently ({selectedOrderIds.length})
              </Button>
            </>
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
              { id: "online_all", label: "All Orders" },
              { id: "trash_online", label: "Trash" },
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
              { id: "offline_all", label: "All Orders" },
              { id: "trash_offline", label: "Trash" },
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
        ) : loadError ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm font-semibold text-red-600">
            {loadError}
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
                      {formatDisplayOrderId(order)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{order.offline_customer_name || order.shipping_address?.full_name || 'Online Customer'}</span>
                        {(order.offline_customer_phone || order.shipping_address?.phone) && (
                          <span className="text-xs text-cocoa/70">{order.offline_customer_phone || order.shipping_address?.phone}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold">₹{(order.total_amount || 0).toFixed(2)}</TableCell>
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
                    <TableCell className="text-cocoa/70">
                      {isTrashTab && order.deleted_at
                        ? `Deleted ${new Date(order.deleted_at).toLocaleDateString()}`
                        : new Date(order.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {isTrashTab ? (
                          <>
                            <Button variant="ghost" size="sm" title="Restore Order" onClick={() => handleRestoreOrders([order.id])}>
                              <RotateCcw className="h-4 w-4 text-emerald-600" />
                            </Button>
                            <Button variant="ghost" size="sm" title="Delete Permanently" onClick={() => openPurgeDialog([order])}>
                              <Trash2 className="h-4 w-4 text-red-600" />
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button variant="ghost" size="sm" onClick={() => handlePreview(order)}>
                              <Eye className="h-4 w-4" />
                            </Button>
                            {isOrderDeletable(order) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Move cancelled/pending order to Trash"
                                onClick={() => openDeleteDialog([order])}
                              >
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            )}
                          </>
                        )}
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

      {/* Soft Delete Confirmation Dialog */}
      {deleteDialogOrders && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-sand">
            <div className="flex items-center gap-3 mb-3 text-red-600">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h2 className="text-xl font-serif font-bold text-cocoa">
                Move {deleteDialogOrders.length} Order{deleteDialogOrders.length > 1 ? "s" : ""} to Trash?
              </h2>
            </div>
            <p className="text-sm text-cocoa/80 mb-3">
              These orders will be hidden locally in <strong>Trash</strong> (soft delete). Website orders in the remote Supabase database are <strong>not</strong> deleted.
            </p>
            <div className="max-h-36 overflow-y-auto rounded-xl bg-cream border border-sand p-3 mb-4 text-xs font-mono text-cocoa space-y-1">
              {deleteDialogOrders.map(o => (
                <div key={o.id} className="flex justify-between">
                  <span>{formatDisplayOrderId(o)}</span>
                  <span className="capitalize text-cocoa/60">{o.status} ({o.order_source})</span>
                </div>
              ))}
            </div>
            {deleteDialogOrders.length > 1 && (
              <div className="mb-4">
                <label className="block text-sm font-semibold text-cocoa mb-1">
                  App Password (required for bulk delete)
                </label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter app password..."
                  className="w-full rounded-xl border border-sand px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            )}
            {deleteError && <p className="text-sm text-red-600 font-medium mb-3">{deleteError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setDeleteDialogOrders(null)} disabled={isDeleting}>
                Cancel
              </Button>
              <Button
                onClick={handleConfirmSoftDelete}
                disabled={isDeleting}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {isDeleting ? "Moving..." : "Move to Trash"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Confirmation Dialog (Trash only) */}
      {purgeDialogOrders && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-sand">
            <div className="flex items-center gap-3 mb-3 text-red-600">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h2 className="text-xl font-serif font-bold text-cocoa">
                Permanently Delete {purgeDialogOrders.length} Order{purgeDialogOrders.length > 1 ? "s" : ""}?
              </h2>
            </div>
            <p className="text-sm text-cocoa/80 mb-3">
              By default, this permanently hides the orders on this PC only. Website orders also live in the remote Supabase database—deleting remotely permanently removes customer order history and payment/item links.
            </p>
            <div className="max-h-32 overflow-y-auto rounded-xl bg-cream border border-sand p-3 mb-4 text-xs font-mono text-cocoa space-y-1">
              {purgeDialogOrders.map(o => (
                <div key={o.id} className="flex justify-between">
                  <span>{formatDisplayOrderId(o)}</span>
                  <span className="capitalize text-cocoa/60">{o.status} ({o.order_source})</span>
                </div>
              ))}
            </div>
            <label className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 mb-4 text-xs text-red-800 cursor-pointer">
              <input
                type="checkbox"
                checked={purgeRemote}
                onChange={(e) => setPurgeRemote(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Also permanently delete from the remote Supabase database (cannot be undone; affects website history).
              </span>
            </label>
            <div className="mb-4">
              <label className="block text-sm font-semibold text-cocoa mb-1">
                App Password
              </label>
              <input
                type="password"
                value={purgePassword}
                onChange={(e) => setPurgePassword(e.target.value)}
                placeholder="Enter app password (if configured)..."
                className="w-full rounded-xl border border-sand px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            {purgeError && <p className="text-sm text-red-600 font-medium mb-3">{purgeError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPurgeDialogOrders(null)} disabled={isPurging}>
                Cancel
              </Button>
              <Button
                onClick={handleConfirmPurge}
                disabled={isPurging}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {isPurging ? "Deleting..." : "Delete Permanently"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Local Deletion Audit Log Modal */}
      {isAuditOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-2xl bg-white p-6 shadow-2xl border border-sand">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-serif font-bold text-cocoa">Local Deletion Audit Log</h2>
              <Button variant="ghost" size="sm" onClick={() => setIsAuditOpen(false)}>Close</Button>
            </div>
            <div className="flex-1 overflow-y-auto rounded-xl border border-sand">
              {loadingAudit ? (
                <div className="p-6 text-center text-sm text-cocoa/60">Loading audit log...</div>
              ) : auditLogs.length === 0 ? (
                <div className="p-6 text-center text-sm text-cocoa/60">No deletion events logged yet.</div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-cream border-b border-sand">
                    <tr>
                      <th className="p-3">Time</th>
                      <th className="p-3">Order ID</th>
                      <th className="p-3">Action</th>
                      <th className="p-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand">
                    {auditLogs.map(log => (
                      <tr key={log.id}>
                        <td className="p-3 whitespace-nowrap text-cocoa/70">{new Date(log.created_at).toLocaleString()}</td>
                        <td className="p-3 font-mono font-semibold">{log.display_id || log.order_id}</td>
                        <td className="p-3 font-semibold uppercase">{log.action}</td>
                        <td className="p-3 text-cocoa/80">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
