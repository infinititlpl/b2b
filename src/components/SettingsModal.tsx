"use client";

import React, { useState } from "react";
import { X, Plus, Save, Loader2, Link2, Sliders, ShieldCheck, Globe, Play } from "lucide-react";

interface Source {
  id: string;
  name: string;
  regionId: string;
  url: string;
  enabled: boolean;
  parserType: string;
  regionalOffice?: string;
  industrialArea?: string;
}

interface Region {
  id: string;
  name: string;
  enabled: boolean;
}

interface SettingsConfig {
  settings: {
    globalEximOnly: boolean;
    maxTurnoverCapINR: number;
  };
  regions: Region[];
  sources: Source[];
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: SettingsConfig;
  onSaveConfig: (newConfig: SettingsConfig) => Promise<void>;
  onCrawlUrl?: (url: string, regionId: string) => Promise<void>;
}

export default function SettingsModal({
  isOpen,
  onClose,
  config,
  onSaveConfig,
  onCrawlUrl,
}: SettingsModalProps) {
  const [localConfig, setLocalConfig] = useState<SettingsConfig>(config);
  const [saving, setSaving] = useState(false);
  const [crawlingNew, setCrawlingNew] = useState(false);

  // New source form state
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newRegionId, setNewRegionId] = useState("taloja");
  const [newParserType, setNewParserType] = useState("cheerio_table");
  const [newRegionalOffice, setNewRegionalOffice] = useState("Panvel");
  const [newIndustrialArea, setNewIndustrialArea] = useState("MAHAD INDL. AREA");

  if (!isOpen) return null;

  const handleToggleSource = (sourceId: string) => {
    setLocalConfig((prev) => ({
      ...prev,
      sources: prev.sources.map((s) =>
        s.id === sourceId ? { ...s, enabled: !s.enabled } : s
      ),
    }));
  };

  const handleRemoveSource = (sourceId: string) => {
    setLocalConfig((prev) => ({
      ...prev,
      sources: prev.sources.filter((s) => s.id !== sourceId),
    }));
  };

  const handleAddSource = async (e: React.FormEvent, crawlNow = false) => {
    e.preventDefault();
    if (!newUrl) return;

    let sourceName = newName.trim();
    if (!sourceName) {
      try {
        const u = new URL(newUrl);
        sourceName = u.hostname.replace("www.", "") + " Directory";
      } catch (err) {
        sourceName = "Custom Directory Target";
      }
    }

    const newSource: Source = {
      id: `custom_${Date.now()}`,
      name: sourceName,
      regionId: newRegionId,
      url: newUrl,
      enabled: true,
      parserType: newParserType,
      regionalOffice: newParserType === "midc_portal" ? newRegionalOffice.trim() || "Panvel" : undefined,
      industrialArea: newParserType === "midc_portal" ? newIndustrialArea.trim() || "MAHAD INDL. AREA" : undefined,
    };

    const updatedConfig = {
      ...localConfig,
      sources: [...localConfig.sources, newSource],
    };
    setLocalConfig(updatedConfig);

    setNewName("");
    setNewUrl("");

    if (crawlNow && onCrawlUrl) {
      setCrawlingNew(true);
      try {
        await onCrawlUrl(newSource.url, newSource.regionId);
      } finally {
        setCrawlingNew(false);
      }
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveConfig(localConfig);
      onClose();
    } catch (err) {
      alert("Failed to update crawler configuration.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl shadow-slate-950 flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">Crawler Targets & Configuration</h3>
              <p className="text-xs text-slate-400">Manage directory sources and EXIM grading parameters</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
          {/* Global Parameters */}
          <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-3">
            <h4 className="font-bold text-slate-200 text-xs uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              MSME Qualification Filters
            </h4>
            <div className="flex items-center justify-between py-1">
              <div>
                <span className="font-semibold text-slate-300">Target Active EXIM MSMEs Only</span>
                <p className="text-slate-500 text-[11px]">Automatically filter out non-exporting or corporate entities</p>
              </div>
              <input
                type="checkbox"
                checked={localConfig.settings.globalEximOnly}
                onChange={(e) =>
                  setLocalConfig((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, globalEximOnly: e.target.checked },
                  }))
                }
                className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
              />
            </div>
          </div>

          {/* Add New Directory Source Form */}
          <div className="p-4 bg-emerald-950/20 border border-emerald-500/30 rounded-xl">
            <h4 className="font-bold text-emerald-300 mb-3 flex items-center gap-1.5 text-xs uppercase tracking-wider">
              <Globe className="w-4 h-4 text-emerald-400" />
              Add Source Website Link to Crawl
            </h4>
            <form onSubmit={(e) => handleAddSource(e, false)} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Target Directory / Company Website URL</label>
                <div className="relative">
                  <input
                    type="url"
                    required
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    placeholder="https://www.midcindia.org/en/industrial-regions/..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-9 pr-3 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 text-xs"
                  />
                  <Link2 className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Parser Type</label>
                <select
                  value={newParserType}
                  onChange={(e) => setNewParserType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 focus:outline-none focus:border-emerald-500 text-xs"
                >
                  <option value="cheerio_table">Generic website/table crawler</option>
                  <option value="midc_portal">MIDC Portal dropdown crawler</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Source Name (Optional)</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Taloja Chemical Association"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Target Region</label>
                  <select
                    value={newRegionId}
                    onChange={(e) => setNewRegionId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 focus:outline-none focus:border-emerald-500 text-xs"
                  >
                    {localConfig.regions
                      .filter((r) => r.id !== "all")
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {newParserType === "midc_portal" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">MIDC Regional Office</label>
                    <input
                      type="text"
                      value={newRegionalOffice}
                      onChange={(e) => setNewRegionalOffice(e.target.value)}
                      placeholder="Panvel"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">MIDC Industrial Area</label>
                    <input
                      type="text"
                      value={newIndustrialArea}
                      onChange={(e) => setNewIndustrialArea(e.target.value)}
                      placeholder="MAHAD INDL. AREA"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl border border-slate-700 flex items-center gap-1.5 cursor-pointer text-xs"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" /> Save Source
                </button>
                <button
                  type="button"
                  disabled={crawlingNew || !newUrl}
                  onClick={(e) => handleAddSource(e, true)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl flex items-center gap-1.5 shadow-md shadow-emerald-950 cursor-pointer disabled:opacity-50 text-xs"
                >
                  {crawlingNew ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Crawling...
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-white" /> Crawl & Save Now
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Existing Targets */}
          <div>
            <h4 className="font-bold text-slate-200 mb-3 uppercase tracking-wider flex items-center justify-between">
              <span>Configured Directory Sources ({localConfig.sources.length})</span>
            </h4>
            <div className="space-y-2">
              {localConfig.sources.map((source) => (
                <div
                  key={source.id}
                  className="p-3 bg-slate-950/80 border border-slate-800/80 rounded-xl flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-200 truncate">{source.name}</div>
                    <div className="text-[11px] text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                      <Link2 className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                      <a href={source.url} target="_blank" rel="noreferrer" className="hover:underline text-emerald-400/90">
                        {source.url}
                      </a>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-slate-800 text-slate-400 rounded text-[10px] uppercase font-mono">
                      {source.parserType === "midc_portal"
                        ? `${source.regionalOffice || "MIDC"} / ${source.industrialArea || "Area"}`
                        : source.regionId}
                    </span>
                    <button
                      onClick={() => handleToggleSource(source.id)}
                      className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                        source.enabled
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-slate-800 text-slate-500 border border-slate-700"
                      }`}
                    >
                      {source.enabled ? "Active" : "Disabled"}
                    </button>
                    <button
                      onClick={() => handleRemoveSource(source.id)}
                      className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Remove source"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-800 flex justify-end gap-3 bg-slate-950/60">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-semibold shadow-lg shadow-emerald-950 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" /> Save Configuration
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
