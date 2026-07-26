"use client";

import React, { useState } from "react";
import {
  ClipboardCheck,
  Download,
  Search,
  CheckCircle2,
  Phone,
  AlertCircle,
  Building2,
  Package,
  Globe2,
  Calendar,
  Filter,
  Sparkles,
} from "lucide-react";

export interface Lead {
  leadId: string;
  contactStatus: string;
  grade: string;
  companyName: string;
  industryType: string;
  productsOrService: string;
  countriesServed: string;
  contactPersonFormatted: string;
  notesAndSource: string;
  dateAdded: string;
  regionId: string;
}

interface DashboardTableProps {
  leads: Lead[];
}

export default function DashboardTable({ leads }: { leads: Lead[] }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [copied, setCopied] = useState(false);

  // Filter leads based on live search and grade filter
  const filteredLeads = leads.filter((lead) => {
    const matchesGrade =
      gradeFilter === "all" ||
      (gradeFilter === "grade_a" && lead.grade.includes("Grade A")) ||
      (gradeFilter === "grade_b" && lead.grade.includes("Grade B")) ||
      (gradeFilter === "grade_c" && lead.grade.includes("Grade C"));

    const query = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      lead.leadId.toLowerCase().includes(query) ||
      lead.companyName.toLowerCase().includes(query) ||
      lead.industryType.toLowerCase().includes(query) ||
      lead.productsOrService.toLowerCase().includes(query) ||
      lead.contactPersonFormatted.toLowerCase().includes(query) ||
      lead.notesAndSource.toLowerCase().includes(query) ||
      lead.countriesServed.toLowerCase().includes(query);

    return matchesGrade && matchesSearch;
  });

  const copyForGoogleSheets = () => {
    // Convert JSON array to TSV (Tab-Separated Values) format for direct spreadsheet pasting
    const headers = [
      "Lead ID",
      "Contact Status",
      "Grade",
      "Name of the Company",
      "Industry Type",
      "Products Dealing in / Service",
      "Countries Served / Exported",
      "Contact Person",
      "Notes / Source",
      "Date Added",
    ];

    const rows = filteredLeads.map((l) => [
      l.leadId,
      l.contactStatus,
      l.grade,
      l.companyName,
      l.industryType,
      l.productsOrService,
      l.countriesServed,
      l.contactPersonFormatted,
      l.notesAndSource,
      l.dateAdded,
    ]);

    const tsvContent = [headers.join("\t"), ...rows.map((r) => r.join("\t"))].join("\n");

    navigator.clipboard.writeText(tsvContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const downloadCSV = () => {
    const headers = [
      "Lead ID",
      "Contact Status",
      "Grade",
      "Company Name",
      "Industry Type",
      "Products/Services",
      "Countries Exported",
      "Contact Person",
      "Notes/Source",
      "Date Added",
    ];

    const escapeCsv = (str: string) => `"${(str || "").replace(/"/g, '""')}"`;

    const rows = filteredLeads.map((l) => [
      escapeCsv(l.leadId),
      escapeCsv(l.contactStatus),
      escapeCsv(l.grade),
      escapeCsv(l.companyName),
      escapeCsv(l.industryType),
      escapeCsv(l.productsOrService),
      escapeCsv(l.countriesServed),
      escapeCsv(l.contactPersonFormatted),
      escapeCsv(l.notesAndSource),
      escapeCsv(l.dateAdded),
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `B2B_MSME_Leads_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getGradeBadge = (grade: string) => {
    if (grade.includes("Grade A")) {
      return (
        <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 w-fit">
          <Sparkles className="w-3 h-3 text-emerald-400" />
          Grade A
        </span>
      );
    }
    if (grade.includes("Grade B")) {
      return (
        <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1.5 w-fit">
          <Phone className="w-3 h-3 text-amber-400" />
          Grade B
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-700 flex items-center gap-1.5 w-fit">
        <AlertCircle className="w-3 h-3 text-slate-500" />
        Grade C
      </span>
    );
  };

  const getStatusBadge = (status: string) => {
    if (status.includes("CONFIRMED")) {
      return (
        <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {status}
        </span>
      );
    }
    if (status.includes("Phone")) {
      return (
        <span className="text-xs font-semibold text-amber-400 flex items-center gap-1">
          <Phone className="w-3.5 h-3.5" />
          {status}
        </span>
      );
    }
    return (
      <span className="text-xs text-slate-500 flex items-center gap-1">
        <AlertCircle className="w-3.5 h-3.5" />
        {status}
      </span>
    );
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl shadow-slate-950 overflow-hidden backdrop-blur-md">
      {/* Table Action Bar */}
      <div className="p-5 border-b border-slate-800/80 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Live Search Input */}
          <div className="relative flex-1 md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search company, product, person, or location..."
              className="w-full bg-slate-950/80 border border-slate-800 rounded-xl py-2 pl-10 pr-4 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/80"
            />
          </div>

          {/* Grade Selector */}
          <div className="relative">
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="bg-slate-950/80 border border-slate-800 rounded-xl py-2 px-3 text-xs text-slate-300 focus:outline-none focus:border-emerald-500/80 cursor-pointer appearance-none pr-8"
            >
              <option value="all">All Grades</option>
              <option value="grade_a">Grade A (Confirmed)</option>
              <option value="grade_b">Grade B (Phone Only)</option>
              <option value="grade_c">Grade C (Unverified)</option>
            </select>
            <Filter className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Export Helper Actions */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <button
            onClick={copyForGoogleSheets}
            className={`px-4 py-2 rounded-xl text-xs font-semibold shadow-md flex items-center gap-2 transition-all cursor-pointer ${
              copied
                ? "bg-emerald-500 text-slate-950 font-bold"
                : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/50"
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            {copied ? "Copied TSV Clipboard!" : "📋 Copy for Google Sheets / Excel"}
          </button>

          <button
            onClick={downloadCSV}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all flex items-center gap-1.5 cursor-pointer"
            title="Download CSV file"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            CSV Export
          </button>
        </div>
      </div>

      {/* Copy Alert Toast Notification */}
      {copied && (
        <div className="bg-emerald-500/10 border-b border-emerald-500/30 px-5 py-2.5 text-emerald-300 text-xs font-medium flex items-center justify-between animate-fadeIn">
          <span>
            ✨ <strong>Copied to clipboard in TSV format!</strong> Open Google Sheets or Microsoft Excel and press <code>Ctrl+V</code> / <code>Cmd+V</code> to paste columns directly.
          </span>
        </div>
      )}

      {/* Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold tracking-wide">
              <th className="p-3.5 pl-5">Lead ID</th>
              <th className="p-3.5">Status & Grade</th>
              <th className="p-3.5">Company & Industry</th>
              <th className="p-3.5">Products / Services</th>
              <th className="p-3.5">EXIM Countries</th>
              <th className="p-3.5">Contact Person</th>
              <th className="p-3.5 pr-5">Source & Address</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filteredLeads.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-12 text-center text-slate-500">
                  <div className="flex flex-col items-center gap-2">
                    <Building2 className="w-8 h-8 text-slate-600 mb-1" />
                    <p className="font-semibold text-slate-400 text-sm">No MSME leads match your criteria</p>
                    <p className="text-xs text-slate-500">Try adjusting your region filter or search term.</p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredLeads.map((lead) => (
                <tr
                  key={lead.leadId}
                  className="hover:bg-slate-800/40 transition-colors group"
                >
                  <td className="p-3.5 pl-5 font-mono text-cyan-400 font-bold whitespace-nowrap">
                    {lead.leadId}
                  </td>
                  <td className="p-3.5 space-y-1.5 whitespace-nowrap">
                    <div>{getGradeBadge(lead.grade)}</div>
                    <div>{getStatusBadge(lead.contactStatus)}</div>
                  </td>
                  <td className="p-3.5 max-w-xs">
                    <div className="font-bold text-slate-100 text-sm group-hover:text-emerald-300 transition-colors">
                      {lead.companyName}
                    </div>
                    <div className="text-slate-400 text-[11px] mt-0.5 flex items-center gap-1">
                      <Building2 className="w-3 h-3 text-slate-500 flex-shrink-0" />
                      {lead.industryType}
                    </div>
                  </td>
                  <td className="p-3.5 max-w-xs text-slate-300">
                    <div className="flex items-start gap-1">
                      <Package className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{lead.productsOrService}</span>
                    </div>
                  </td>
                  <td className="p-3.5 max-w-xs">
                    <div className="inline-flex items-center gap-1.5 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-lg text-indigo-300 text-[11px] font-medium">
                      <Globe2 className="w-3 h-3 text-indigo-400 flex-shrink-0" />
                      {lead.countriesServed}
                    </div>
                  </td>
                  <td className="p-3.5 text-slate-200 font-medium max-w-xs">
                    {lead.contactPersonFormatted}
                  </td>
                  <td className="p-3.5 pr-5 max-w-xs text-slate-400 text-[11px]">
                    <div className="truncate">{lead.notesAndSource}</div>
                    <div className="text-slate-500 mt-0.5 flex items-center gap-1 font-mono text-[10px]">
                      <Calendar className="w-3 h-3 text-slate-600" />
                      Added: {lead.dateAdded}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="p-4 border-t border-slate-800/80 bg-slate-950/40 text-slate-400 text-xs flex justify-between items-center">
        <span>
          Showing <strong>{filteredLeads.length}</strong> of <strong>{leads.length}</strong> MSME Lead Records
        </span>
        <span className="text-[11px] text-slate-500">
          Targeting MSMEs (&le; &#8377;25 Cr turnover) with verified EXIM indicators
        </span>
      </div>
    </div>
  );
}
