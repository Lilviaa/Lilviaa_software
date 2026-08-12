import { useState, useRef } from "react";
import { Button } from "../ui/Button";
import { X, Printer } from "lucide-react";
import { PrintSheetA4 } from "./PrintSheetA4";
import { PrintOnlineInvoice } from "./PrintOnlineInvoice";
import { ThermalPrintSheet, ThermalSize } from "./ThermalPrintSheet";

interface PrintPreviewModalProps {
  bills: any[];
  companySettings: any;
  onClose: () => void;
  onPrintComplete: (printedOrderIds: string[]) => void;
}

type PrintFormat = "A4" | "A4_ONLINE" | "A4_2_COPIES" | "THERMAL_58" | "THERMAL_76" | "THERMAL_80" | "THERMAL_112";

export function PrintPreviewModal({ bills, companySettings, onClose, onPrintComplete }: PrintPreviewModalProps) {
  const [format, setFormat] = useState<PrintFormat>("A4");
  const printContentRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    const printContent = printContentRef.current;
    if (!printContent) return;
    
    const originalParent = printContent.parentNode;
    const originalNextSibling = printContent.nextSibling;
    
    // Temporarily move the print section to the direct body to fix pagination
    document.body.appendChild(printContent);

    // Hide everything else
    const style = document.createElement("style");
    style.innerHTML = `
      @media print {
        body > *:not(#print-section) {
          display: none !important;
        }
        body {
          margin: 0;
          padding: 0;
          background: white;
        }
        #print-section {
          display: block !important;
          margin: 0;
          padding: 0;
        }
        @page {
          margin: 0;
          ${format === "A4_2_COPIES" ? "size: A4 landscape;" : ""}
        }
      }
    `;
    document.head.appendChild(style);

    window.print();

    // Cleanup
    document.head.removeChild(style);
    if (originalNextSibling) {
      originalParent?.insertBefore(printContent, originalNextSibling);
    } else {
      originalParent?.appendChild(printContent);
    }

    // Call onPrintComplete with the printed bill IDs
    onPrintComplete(bills.map(b => b.id));
    onClose();
  };

  // Determine which component to render
  let printComponent = null;
  
  if (format === "A4") {
    printComponent = <PrintSheetA4 bills={bills} companyDetails={companySettings} />;
  } else if (format === "A4_ONLINE") {
    printComponent = <PrintOnlineInvoice bills={bills} companyDetails={companySettings} />;
  } else if (format === "A4_2_COPIES") {
    // PrintSheetA4 will handle rendering 2 copies side-by-side within a landscape A4 container
    printComponent = <PrintSheetA4 bills={bills} companyDetails={companySettings} isA5={true} />;
  } else {
    // Thermal formats
    const thermalSizeMap: Record<string, ThermalSize> = {
      "THERMAL_58": "58mm",
      "THERMAL_76": "76mm",
      "THERMAL_80": "80mm",
      "THERMAL_112": "112mm",
    };
    const size = thermalSizeMap[format] || "80mm";
    printComponent = <ThermalPrintSheet bills={bills} companyDetails={companySettings} paperSize={size} />;
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-[999] flex items-center justify-center p-4">
      <div className="bg-[#FFFDF8] rounded-2xl shadow-xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-[#F4EBE1]">
          <h2 className="text-2xl font-serif font-bold text-cocoa">Print Preview</h2>
          <button onClick={onClose} className="p-2 hover:bg-black/5 rounded-full text-cocoa transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar Config */}
          <div className="w-80 border-r border-[#F4EBE1] p-6 flex flex-col gap-6 bg-white overflow-y-auto">
            <div>
              <label className="block text-sm font-semibold text-[#5C3A21] mb-2">Select Print Format</label>
              <div className="flex flex-col gap-2">
                {[
                  { id: "A4", label: "A4 - Offline Store Invoice" },
                  { id: "A4_ONLINE", label: "A4 - Online Order Invoice" },
                  { id: "A4_2_COPIES", label: "A4 - 2 Copies (Half Page)" },
                  { id: "THERMAL_58", label: "Thermal Receipt (58mm)" },
                  { id: "THERMAL_76", label: "Thermal Receipt (76mm)" },
                  { id: "THERMAL_80", label: "Thermal Receipt (80mm)" },
                  { id: "THERMAL_112", label: "Thermal Receipt (112mm)" },
                ].map((option) => (
                  <button
                    key={option.id}
                    onClick={() => setFormat(option.id as PrintFormat)}
                    className={`text-left px-4 py-3 rounded-xl border-2 transition-all ${
                      format === option.id 
                        ? "border-[#FF8FA3] bg-[#FF8FA3]/5 text-[#5C3A21] font-semibold" 
                        : "border-[#F4EBE1] hover:border-[#FF8FA3]/30 text-[#8C6D56]"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-auto">
              <Button onClick={handlePrint} className="w-full h-12 text-lg">
                <Printer className="mr-2 w-5 h-5" /> Confirm & Print
              </Button>
            </div>
          </div>

          {/* Live Preview Area */}
          <div className="flex-1 bg-gray-100 overflow-y-auto flex justify-center p-8">
            <div id="print-section" ref={printContentRef} className="shadow-2xl print:shadow-none bg-white">
              {printComponent}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
