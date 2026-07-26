"use client";

import React from "react";
import { MapPin, Globe } from "lucide-react";

export interface Region {
  id: string;
  name: string;
  enabled: boolean;
}

interface RegionFilterProps {
  regions: Region[];
  selectedRegion: string;
  onSelectRegion: (regionId: string) => void;
  leadCountsByRegion: Record<string, number>;
}

export default function RegionFilter({
  regions,
  selectedRegion,
  onSelectRegion,
  leadCountsByRegion,
}: RegionFilterProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {regions.map((region) => {
        const isSelected = selectedRegion === region.id;
        const count = leadCountsByRegion[region.id] || 0;

        return (
          <button
            key={region.id}
            onClick={() => onSelectRegion(region.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all duration-200 cursor-pointer ${
              isSelected
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm shadow-emerald-950"
                : "bg-slate-900/90 text-slate-400 border border-slate-800 hover:bg-slate-800 hover:text-slate-200"
            }`}
          >
            {region.id === "all" ? (
              <Globe className={`w-3.5 h-3.5 ${isSelected ? "text-emerald-400" : "text-slate-500"}`} />
            ) : (
              <MapPin className={`w-3.5 h-3.5 ${isSelected ? "text-emerald-400" : "text-slate-500"}`} />
            )}
            <span>{region.name}</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                isSelected
                  ? "bg-emerald-500/30 text-emerald-200"
                  : "bg-slate-800 text-slate-400"
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
