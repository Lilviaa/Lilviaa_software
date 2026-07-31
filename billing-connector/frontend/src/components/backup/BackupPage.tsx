import { Download, Upload } from "lucide-react";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Database } from "lucide-react";

export function BackupPage() {
  return (
    <div className="flex h-full flex-col">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-3xl font-serif font-bold text-cocoa">Backup Data</h1>
        <div className="flex gap-4">
          <Button variant="outline">
            <Upload className="mr-2 h-4 w-4" /> Import CSV
          </Button>
          <Button>
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center rounded-3xl border border-dashed border-sand bg-white/50">
        <EmptyState 
          icon={<Database className="h-8 w-8" />}
          title="Connect to Backend"
          description="Backup functionality requires the backend to be connected. Your local data will appear here once connected."
        />
      </div>
    </div>
  );
}
