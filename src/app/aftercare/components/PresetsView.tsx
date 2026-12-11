'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AfterCarePresets,
  SignCategory,
  getAfterCarePresets,
  addCustomPreset,
  removeCustomPreset,
  DEFAULT_PRESETS,
} from '@/lib/aftercare';

interface PresetsViewProps {
  onBack: () => void;
  onUpdate: () => void;
}

export function PresetsView({ onBack, onUpdate }: PresetsViewProps) {
  const [presets, setPresets] = useState<AfterCarePresets>(getAfterCarePresets());
  const [newPreset, setNewPreset] = useState('');
  const [newPresetCategory, setNewPresetCategory] = useState<SignCategory>('surface');

  const handleAddPreset = () => {
    if (!newPreset.trim()) return;
    addCustomPreset(newPresetCategory, newPreset.trim());
    setPresets(getAfterCarePresets());
    setNewPreset('');
    onUpdate();
  };

  const handleRemovePreset = (category: SignCategory, preset: string) => {
    if (DEFAULT_PRESETS[category].includes(preset)) {
      alert('Cannot remove default presets');
      return;
    }
    removeCustomPreset(category, preset);
    setPresets(getAfterCarePresets());
    onUpdate();
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <button onClick={onBack} className="text-blue-400 text-sm">
          ← Back
        </button>
        <h2 className="text-lg font-bold text-cyan-400">⚙️ Sign Presets</h2>
        <div className="w-16"></div>
      </div>

      {/* Add New Preset */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-400 mb-3">Add Custom Preset</h3>

        <div className="space-y-2">
          <select
            value={newPresetCategory}
            onChange={(e) => setNewPresetCategory(e.target.value as SignCategory)}
            className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 text-white"
          >
            <option value="surface">Surface</option>
            <option value="speed">Speed</option>
            <option value="hazard">Hazard</option>
          </select>

          <Input
            value={newPreset}
            onChange={(e) => setNewPreset(e.target.value)}
            placeholder="New sign type..."
            className="bg-gray-700 border-gray-600 text-white"
          />

          <Button onClick={handleAddPreset} className="w-full bg-green-700 hover:bg-green-600">
            ➕ Add Preset
          </Button>
        </div>
      </div>

      {/* Surface Presets */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">Surface Signs</h3>
        <div className="space-y-1">
          {presets.surface.map((preset) => (
            <div key={preset} className="flex justify-between items-center text-sm py-1">
              <span className="text-white">{preset}</span>
              {!DEFAULT_PRESETS.surface.includes(preset) && (
                <button
                  onClick={() => handleRemovePreset('surface', preset)}
                  className="text-red-400 hover:text-red-300 text-xs"
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Speed Presets */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">Speed Signs</h3>
        <div className="space-y-1">
          {presets.speed.map((preset) => (
            <div key={preset} className="flex justify-between items-center text-sm py-1">
              <span className="text-white">{preset}</span>
              {!DEFAULT_PRESETS.speed.includes(preset) && (
                <button
                  onClick={() => handleRemovePreset('speed', preset)}
                  className="text-red-400 hover:text-red-300 text-xs"
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Hazard Presets */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">Hazard Signs</h3>
        <div className="space-y-1">
          {presets.hazard.map((preset) => (
            <div key={preset} className="flex justify-between items-center text-sm py-1">
              <span className="text-white">{preset}</span>
              {!DEFAULT_PRESETS.hazard.includes(preset) && (
                <button
                  onClick={() => handleRemovePreset('hazard', preset)}
                  className="text-red-400 hover:text-red-300 text-xs"
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Note */}
      <p className="text-xs text-gray-500 text-center">
        Default presets cannot be removed. Custom presets are saved locally.
      </p>
    </div>
  );
}
