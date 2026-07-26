"use client";

import React, { useEffect, useState, useMemo } from "react";
import { signOut } from "next-auth/react";
import {
  ShieldCheck,
  Play,
  Settings,
  LogOut,
  Building2,
  Sparkles,
  MapPin,
  Loader2,
  RefreshCw,
  TrendingUp,
  Globe,
  Link2,
  Plus,
  FileSpreadsheet,
  FolderOpen,
  ExternalLink,
  Rss,
} from "lucide-react";
import DashboardTable, { Lead } from "@/components/DashboardTable";
import RegionFilter, { Region } from "@/components/RegionFilter";
import SettingsModal from "@/components/SettingsModal";
import ExcelUploadModal from "@/components/ExcelUploadModal";

export default function DashboardPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [config, setConfig] = useState<any>(null);
  const [selectedRegion, setSelectedRegion] = useState("all");
  const [loading, setLoading] = useState(true);
  const [triggeringPipeline, setTriggeringPipeline] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isExcelUploadOpen, setIsExcelUploadOpen] = useState(false);

  // Quick Crawl input state
  const [quickUrl, setQuickUrl] = useState("");
  const [quickRegionId, setQuickRegionId] = useState("taloja");
  const [crawlingQuickUrl, setCrawlingQuickUrl] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [leadsRes, configRes] = await Promise.all([
        fetch("/api/leads"),
        fetch("/api/config"),
      ]);

      const leadsData = await leadsRes.json();
      const configData = await configRes.json();

      if (leadsData.success) setLeads(leadsData.leads);
      if (configData.success) setConfig(configData.config);
    } catch (err) {
      console.error("Failed to load dashboard data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRunPipeline = async () => {
    setTriggeringPipeline(true);
    try {
      const res = await fetch("/api/pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();

      if (data.success) {
        if (data.allLeads) setLeads(data.allLeads);
        if (data.message === "no_sources") {
          alert(
            `⚠️ No scraper sources configured yet.\nOpen Settings to add directory URLs or upload an Excel file to import leads manually.`
          );
        } else {
          alert(
            `✅ Scraper pipeline finished!\nTotal leads: ${data.totalLeads} (+${data.newLeadsCount} new qualified leads extracted).`
          );
        }
      } else {
        alert(`❌ Scraper error: ${data.error}`);
      }
    } catch (err) {
      alert("Error executing pipeline scraper.");
    } finally {
      setTriggeringPipeline(false);
    }
  };

  const handleQuickCrawl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickUrl) return;

    setCrawlingQuickUrl(true);
    try {
      const res = await fetch("/api/pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: quickUrl, regionId: quickRegionId }),
      });
      const data = await res.json();

      if (data.success) {
        if (data.allLeads) setLeads(data.allLeads);
        setQuickUrl("");
        alert(
          `🎉 Successfully crawled source URL: ${quickUrl}\nAdded ${data.newLeadsCount} new lead profile(s)!`
        );
        // Refresh config to include new source
        const cfgRes = await fetch("/api/config");
        const cfgData = await cfgRes.json();
        if (cfgData.success) setConfig(cfgData.config);
      } else {
        alert(`❌ Scraper error: ${data.error}`);
      }
    } catch (err) {
      alert("Failed to crawl the requested website URL.");
    } finally {
      setCrawlingQuickUrl(false);
    }
  };

  const handleCrawlUrlFromSettings = async (url: string, regionId: string) => {
    try {
      const res = await fetch("/api/pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, regionId }),
      });
      const data = await res.json();

      if (data.success) {
        if (data.allLeads) setLeads(data.allLeads);
        alert(
          `🎉 Scraped source website (${url})!\nExtracted ${data.newLeadsCount} new qualified lead(s).`
        );
      } else {
        alert(`❌ Error: ${data.error}`);
      }
    } catch (err) {
      alert("Failed to crawl URL.");
    }
  };

  const handleSaveConfig = async (newConfig: any) => {
    const res = await fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config: newConfig }),
    });

    const data = await res.json();
    if (data.success) {
      setConfig(newConfig);
      alert("✅ Crawler targets and EXIM settings updated!");
    } else {
      throw new Error(data.error);
    }
  };

  // Compute stats
  const totalLeads = leads.length;
  const gradeALeads = leads.filter((l) => l.grade.includes("Grade A")).length;
  const gradeBLeads = leads.filter((l) => l.grade.includes("Grade B")).length;

  // Lead counts per region
  const leadCountsByRegion = useMemo(() => {
    const map: Record<string, number> = { all: totalLeads };
    leads.forEach((l) => {
      map[l.regionId] = (map[l.regionId] || 0) + 1;
    });
    return map;
  }, [leads, totalLeads]);

  // Filtered leads by selected region
  const displayedLeads = useMemo(() => {
    if (selectedRegion === "all") return leads;
    return leads.filter((l) => l.regionId === selectedRegion);
  }, [leads, selectedRegion]);

  const regionsList: Region[] = config?.regions || [
    { id: "all", name: "Overall Maharashtra", enabled: true },
    { id: "taloja", name: "MIDC Taloja", enabled: true },
    { id: "navi_mumbai", name: "Navi Mumbai (TTC/Rabale/Mahape)", enabled: true },
    { id: "mmr_other", name: "Other MIDCs (Dombivli/Thane/Ambernath)", enabled: true },
    { id: "pune", name: "Pune Cluster (Kurkumbh/Chakan)", enabled: true },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-slate-950/80 border-b border-slate-800/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-500 p-0.5 shadow-md shadow-emerald-500/20">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-base tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
                  B2B Lead Intelligence
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  MSME EXIM
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Infiniti TradeLog • Manager Pipeline Portal</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchData}
              disabled={loading}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 transition-all cursor-pointer"
              title="Reload Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              onClick={() => setIsExcelUploadOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Upload Excel / CSV file"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-400" />
              Upload Excel
            </button>

            <button
              onClick={handleRunPipeline}
              disabled={triggeringPipeline}
              className="px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              {triggeringPipeline ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
              ) : (
                <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
              )}
              Run All Scrapers
            </button>

            <button
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-all cursor-pointer"
              title="Settings & Crawler Sources"
            >
              <Settings className="w-4 h-4" />
            </button>

            <div className="h-4 w-px bg-slate-800" />

            <button
              onClick={() => signOut()}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-rose-400 border border-slate-800 transition-all text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Quick Website Crawl Bar OR Empty-State Prompt */}
        {config && config.sources && config.sources.length === 0 ? (
          /* Empty-state: no sources configured yet */
          <div className="p-6 rounded-2xl bg-gradient-to-br from-indigo-950/40 via-slate-900/80 to-slate-900/60 border border-indigo-500/20 shadow-xl shadow-slate-950 backdrop-blur-md">
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center flex-shrink-0">
                <FolderOpen className="w-8 h-8 text-indigo-400" />
              </div>
              <div className="flex-1 text-center md:text-left">
                <h3 className="text-base font-bold text-slate-100 mb-1">No Scraper Sources Configured</h3>
                <p className="text-sm text-slate-400 max-w-lg">
                  Your pipeline has no directory sources to crawl yet. Add a website URL in <strong className="text-slate-300">Settings</strong> to start scraping MIDC/industrial directories, or <strong className="text-slate-300">upload an Excel/CSV</strong> file with your existing company list.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 flex-shrink-0">
                <button
                  onClick={() => setIsExcelUploadOpen(true)}
                  className="px-4 py-2.5 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Upload Excel / CSV
                </button>
                <button
                  onClick={() => setIsSettingsOpen(true)}
                  className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-emerald-950 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Scraper Source
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Quick Website Crawl Bar */
          <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900/90 via-slate-900/70 to-slate-900/90 border border-emerald-500/20 shadow-xl shadow-slate-950 backdrop-blur-md">
            <form onSubmit={handleQuickCrawl} className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs min-w-max">
                <Globe className="w-4 h-4 text-emerald-400" />
                <span>Crawl Source URL:</span>
              </div>

              <div className="relative flex-1">
                <input
                  type="url"
                  required
                  value={quickUrl}
                  onChange={(e) => setQuickUrl(e.target.value)}
                  placeholder="Paste website link to crawl (e.g. https://www.midcindia.org/... or company site)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-9 pr-3 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 text-xs"
                />
                <Link2 className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              </div>

              <select
                value={quickRegionId}
                onChange={(e) => setQuickRegionId(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-300 focus:outline-none focus:border-emerald-500 text-xs cursor-pointer"
              >
                {regionsList
                  .filter((r) => r.id !== "all")
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>

              <button
                type="submit"
                disabled={crawlingQuickUrl || !quickUrl}
                className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-emerald-950 transition-all cursor-pointer disabled:opacity-50 min-w-max"
              >
                {crawlingQuickUrl ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Crawling Site...
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" /> Crawl & Extract Leads
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* Configured Sources Panel — shown only when sources are configured */}
        {config && config.sources && config.sources.length > 0 && (
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg shadow-slate-950 overflow-hidden">
            {/* Panel header */}
            <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Rss className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-bold text-slate-100">Configured Scraper Sources</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                  {config.sources.length}
                </span>
              </div>
              <button
                onClick={() => setIsSettingsOpen(true)}
                className="text-xs text-slate-400 hover:text-emerald-400 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" /> Manage
              </button>
            </div>

            {/* Source cards */}
            <div className="divide-y divide-slate-800/50">
              {config.sources.map((source: any) => (
                <div key={source.id} className="px-5 py-3 flex flex-col sm:flex-row items-start sm:items-center gap-3 group hover:bg-slate-800/30 transition-colors">
                  {/* Status dot */}
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 mt-1 sm:mt-0 ${source.enabled ? "bg-emerald-400 shadow-sm shadow-emerald-400/50" : "bg-slate-600"}`} />

                  {/* Name + URL */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-slate-200 text-sm">{source.name}</span>
                      {/* Parser badge */}
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border ${
                        source.parserType === "midc_portal"
                          ? "bg-violet-500/10 text-violet-300 border-violet-500/30"
                          : "bg-cyan-500/10 text-cyan-300 border-cyan-500/30"
                      }`}>
                        {source.parserType === "midc_portal" ? "MIDC Portal" : "Web Crawler"}
                      </span>
                      {/* Region badge */}
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-400 border border-slate-700">
                        {source.parserType === "midc_portal"
                          ? `${source.regionalOffice || "MIDC"} / ${source.industrialArea || "Area"}`
                          : (config.regions?.find((r: any) => r.id === source.regionId)?.name || source.regionId)}
                      </span>
                      {!source.enabled && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-500 border border-slate-700">Disabled</span>
                      )}
                    </div>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-slate-500 hover:text-emerald-400 flex items-center gap-1 mt-0.5 transition-colors truncate max-w-xs md:max-w-md"
                    >
                      <ExternalLink className="w-3 h-3 flex-shrink-0" />
                      {source.url}
                    </a>
                  </div>

                  {/* Crawl this source button */}
                  {source.enabled && (
                    <button
                      disabled={crawlingQuickUrl || triggeringPipeline}
                      onClick={async () => {
                        setCrawlingQuickUrl(true);
                        try {
                          const res = await fetch("/api/pipeline", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ url: source.url, regionId: source.regionId }),
                          });
                          const data = await res.json();
                          if (data.success) {
                            if (data.allLeads) setLeads(data.allLeads);
                            alert(`✅ Crawled ${source.name}\n${data.newLeadsCount} new lead(s) extracted.`);
                          } else {
                            alert(`❌ Error: ${data.error}`);
                          }
                        } catch {
                          alert("Failed to crawl source.");
                        } finally {
                          setCrawlingQuickUrl(false);
                        }
                      }}
                      className="flex-shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 border border-emerald-500/25 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-40"
                    >
                      <Play className="w-3 h-3 fill-emerald-400 text-emerald-400" />
                      Crawl
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* KPI Counter Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-900/50 border border-slate-800/80 shadow-lg shadow-slate-950 backdrop-blur-md">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
              <span>Total MSME Leads</span>
              <Building2 className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-3xl font-extrabold text-white tracking-tight">{totalLeads}</div>
            <div className="mt-2 flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
              <TrendingUp className="w-3 h-3" /> Qualified EXIM potential
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-900/50 border border-slate-800/80 shadow-lg shadow-slate-950 backdrop-blur-md">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
              <span>Grade A (Confirmed)</span>
              <Sparkles className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-3xl font-extrabold text-emerald-400 tracking-tight">{gradeALeads}</div>
            <div className="mt-2 text-[11px] text-slate-400">Verified decision maker phone/email</div>
          </div>

          <div className="p-5 rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-900/50 border border-slate-800/80 shadow-lg shadow-slate-950 backdrop-blur-md">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
              <span>Grade B (Phone Only)</span>
              <Building2 className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-3xl font-extrabold text-amber-400 tracking-tight">{gradeBLeads}</div>
            <div className="mt-2 text-[11px] text-slate-400">Direct switchboard/mobile available</div>
          </div>

          <div className="p-5 rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-900/50 border border-slate-800/80 shadow-lg shadow-slate-950 backdrop-blur-md">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
              <span>Active MIDC Regions</span>
              <MapPin className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-3xl font-extrabold text-indigo-300 tracking-tight">
              {regionsList.length - 1}
            </div>
            <div className="mt-2 text-[11px] text-slate-400">Taloja, TTC, Pune & MMR clusters</div>
          </div>
        </div>

        {/* Region Filter Selector Header */}
        <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between pb-2 border-b border-slate-800/60">
          <div>
            <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              Pipeline Target Regions
            </h2>
            <p className="text-xs text-slate-400">
              Select industrial cluster region to isolate lead prospects
            </p>
          </div>

          <RegionFilter
            regions={regionsList}
            selectedRegion={selectedRegion}
            onSelectRegion={setSelectedRegion}
            leadCountsByRegion={leadCountsByRegion}
          />
        </div>

        {/* Dashboard Lead Table */}
        {loading ? (
          <div className="p-16 rounded-2xl bg-slate-900/50 border border-slate-800 flex flex-col items-center justify-center text-slate-400 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
            <p className="text-sm font-semibold">Loading Lead Intelligence Pipeline...</p>
          </div>
        ) : (
          <DashboardTable leads={displayedLeads} />
        )}
      </main>

      {/* Settings Modal */}
      {config && (
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          config={config}
          onSaveConfig={handleSaveConfig}
          onCrawlUrl={handleCrawlUrlFromSettings}
        />
      )}

      {/* Excel Upload Modal */}
      <ExcelUploadModal
        isOpen={isExcelUploadOpen}
        onClose={() => setIsExcelUploadOpen(false)}
        onLeadsImported={(allLeads) => {
          setLeads(allLeads);
        }}
      />
    </div>
  );
}
