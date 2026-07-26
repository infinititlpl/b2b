"use client";

import React, { useState, useRef, useCallback } from "react";
import {
  X,
  FileSpreadsheet,
  Upload,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  FileUp,
  Table2,
  Tag,
} from "lucide-react";

interface ExcelUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLeadsImported: (allLeads: any[]) => void;
}

interface UploadResult {
  newLeadsCount: number;
  duplicatesSkipped: number;
  totalLeads: number;
  detectedColumns: Record<string, string>;
  unmappedColumns: string[];
}

const FIELD_DISPLAY_NAMES: Record<string, string> = {
  companyName: "Company Name",
  phone: "Phone",
  email: "Email",
  contactPerson: "Contact Person",
  products: "Products / Services",
  address: "Address",
  industryType: "Industry Type",
  countriesServed: "Countries Served",
  regionId: "Region",
};

const FIELD_COLORS: Record<string, string> = {
  companyName: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  phone: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  email: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  contactPerson: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  products: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  address: "bg-slate-600/30 text-slate-300 border-slate-600/50",
  industryType: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  countriesServed: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  regionId: "bg-pink-500/15 text-pink-300 border-pink-500/30",
};

export default function ExcelUploadModal({
  isOpen,
  onClose,
  onLeadsImported,
}: ExcelUploadModalProps) {
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = () => {
    setSelectedFile(null);
    setResult(null);
    setError(null);
    setUploading(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFile = (file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!["xlsx", "xls", "csv"].includes(ext || "")) {
      setError("Only .xlsx, .xls, and .csv files are supported.");
      return;
    }
    setError(null);
    setResult(null);
    setSelectedFile(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => setDragOver(false), []);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch("/api/upload-excel", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (data.success) {
        setResult({
          newLeadsCount: data.newLeadsCount,
          duplicatesSkipped: data.duplicatesSkipped,
          totalLeads: data.totalLeads,
          detectedColumns: data.detectedColumns,
          unmappedColumns: data.unmappedColumns || [],
        });
        onLeadsImported(data.allLeads);
      } else {
        setError(data.error || "Upload failed. Please check your file and try again.");
      }
    } catch (err) {
      setError("Network error. Could not reach the server.");
    } finally {
      setUploading(false);
    }
  };

  if (!isOpen) return null;

  const mappedFieldEntries = result
    ? Object.entries(result.detectedColumns)
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl shadow-slate-950 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">Upload Excel / CSV</h3>
              <p className="text-xs text-slate-400">
                Import leads from your spreadsheets into the pipeline
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Drag-drop zone */}
          {!result && (
            <>
              <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                  dragOver
                    ? "border-emerald-400 bg-emerald-500/10"
                    : selectedFile
                    ? "border-emerald-500/60 bg-emerald-500/5"
                    : "border-slate-700 hover:border-slate-600 bg-slate-950/40 hover:bg-slate-950/60"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileInputChange}
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                      <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
                    </div>
                    <div>
                      <p className="font-semibold text-emerald-300 text-sm">{selectedFile.name}</p>
                      <p className="text-xs text-slate-400 mt-1">
                        {(selectedFile.size / 1024).toFixed(1)} KB — Click to change file
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${dragOver ? "bg-emerald-500/20 border border-emerald-500/40" : "bg-slate-800 border border-slate-700"}`}>
                      <FileUp className={`w-6 h-6 ${dragOver ? "text-emerald-400" : "text-slate-400"}`} />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-200 text-sm">
                        Drop your file here, or <span className="text-emerald-400">browse</span>
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Supports .xlsx, .xls, .csv files
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Column format hint */}
              <div className="p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Table2 className="w-3.5 h-3.5 text-indigo-400" />
                  Expected Column Headers (any order, case-insensitive)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(FIELD_DISPLAY_NAMES).map(([field, label]) => (
                    <span
                      key={field}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium border ${FIELD_COLORS[field]}`}
                    >
                      {label}
                    </span>
                  ))}
                </div>
                <p className="text-[10px] text-slate-500 pt-0.5">
                  Only <strong className="text-slate-400">Company Name</strong> is required. All other columns are optional and auto-detected.
                </p>
              </div>

              {/* Error */}
              {error && (
                <div className="flex items-start gap-2.5 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
            </>
          )}

          {/* Success Result */}
          {result && (
            <div className="space-y-4">
              <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
                <p className="text-emerald-300 font-bold text-lg">{result.newLeadsCount} New Leads Imported!</p>
                <p className="text-slate-400 text-xs mt-1">
                  {result.duplicatesSkipped > 0
                    ? `${result.duplicatesSkipped} duplicate(s) skipped · `
                    : ""}
                  Total database: {result.totalLeads} leads
                </p>
              </div>

              {/* Column mapping result */}
              {mappedFieldEntries.length > 0 && (
                <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <Tag className="w-3.5 h-3.5 text-indigo-400" />
                    Detected Column Mapping
                  </div>
                  <div className="space-y-1.5">
                    {mappedFieldEntries.map(([excelCol, field]) => (
                      <div key={excelCol} className="flex items-center gap-2 text-xs">
                        <span className="text-slate-400 font-mono bg-slate-800 px-2 py-0.5 rounded truncate max-w-[150px]">
                          {excelCol}
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-600 flex-shrink-0" />
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${FIELD_COLORS[field] || "bg-slate-700 text-slate-300 border-slate-600"}`}>
                          {FIELD_DISPLAY_NAMES[field] || field}
                        </span>
                      </div>
                    ))}
                  </div>
                  {result.unmappedColumns.length > 0 && (
                    <div className="pt-1 border-t border-slate-800/60">
                      <p className="text-[10px] text-slate-500">
                        <span className="text-slate-400 font-semibold">Unmapped columns</span> (stored in notes):{" "}
                        {result.unmappedColumns.join(", ")}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 flex justify-end gap-3 bg-slate-950/60">
          {result ? (
            <>
              <button
                onClick={resetState}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold cursor-pointer text-sm"
              >
                Upload Another
              </button>
              <button
                onClick={handleClose}
                className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-semibold shadow-lg shadow-emerald-950 cursor-pointer text-sm"
              >
                Done
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handleClose}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold cursor-pointer text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleUpload}
                disabled={!selectedFile || uploading}
                className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-semibold shadow-lg shadow-emerald-950 flex items-center gap-2 disabled:opacity-50 cursor-pointer text-sm"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Parsing & Importing...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Import Leads
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
