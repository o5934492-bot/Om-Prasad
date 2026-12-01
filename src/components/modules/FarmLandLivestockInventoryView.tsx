import React, { useState } from 'react';
import { MapPin, Plus, Trash2, AlertTriangle } from 'lucide-react';
import type { FarmField, InventoryItem, LandUnit, LivestockRecord } from '../../types/agri';
import { getCropLifecycleStage } from '../../utils/agriLogic';
import { CropGrowthTimeline } from '../animations/CropGrowthTimeline';
import { apiFetch } from '../../utils/apiClient';

interface FarmLandLivestockInventoryViewProps {
  mode: 'farm' | 'livestock' | 'inventory';
  fields: FarmField[];
  livestock: LivestockRecord[];
  inventory: InventoryItem[];
  onAddField: (f: FarmField) => void;
  onDeleteField: (id: string) => void;
  onAddLivestock: (l: LivestockRecord) => void;
  onDeleteLivestock: (id: string) => void;
  onAddInventory: (i: InventoryItem) => void;
  onDeleteInventory: (id: string) => void;
}

export const FarmLandLivestockInventoryView: React.FC<FarmLandLivestockInventoryViewProps> = ({
  mode,
  fields,
  livestock,
  inventory,
  onAddField,
  onDeleteField,
  onAddLivestock,
  onDeleteLivestock,
  onAddInventory,
  onDeleteInventory,
}) => {
  const [fieldForm, setFieldForm] = useState({
    name: '',
    area: 1.5,
    unit: 'acre' as LandUnit,
    soilType: 'Loamy',
    waterSource: 'Tube Well',
    currentCrop: 'Wheat',
    previousCrop: 'Paddy',
    sowingDate: new Date().toISOString().slice(0, 10),
    expectedHarvestDays: 120,
    gpsCoordinates: undefined as { lat: number; lng: number } | undefined,
  });
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const [livForm, setLivForm] = useState({
    animalType: 'Cattle' as LivestockRecord['animalType'],
    count: 2,
    dailyMilkLitres: 14,
    lastVaccinationDate: new Date().toISOString().slice(0, 10),
    nextVaccinationDue: '',
    feedNotes: '',
    vetContact: '',
  });

  const [invForm, setInvForm] = useState({
    name: '',
    category: 'Seeds' as InventoryItem['category'],
    quantity: 10,
    unit: 'kg',
    reorderThreshold: 5,
    unitValueInr: 100,
  });
  const [livError, setLivError] = useState<string | null>(null);
  const [invError, setInvError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const handleRequestGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported in this browser.');
      return;
    }
    setGpsStatus('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFieldForm((p) => ({
          ...p,
          gpsCoordinates: {
            lat: Number(pos.coords.latitude.toFixed(5)),
            lng: Number(pos.coords.longitude.toFixed(5)),
          },
        }));
        setGpsStatus(
          `Captured GPS: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
        );
      },
      (err) => setGpsStatus(`Location permission denied or unavailable (${err.message}).`),
    );
  };

  if (mode === 'livestock') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Livestock Management</h1>
          <p className="text-sm text-[#27332C]/75">
            Optional dairy, cattle, buffalo, goat, and poultry tracking alongside crop farming.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setLivError(null);
              try {
                const res = await apiFetch<{ item: LivestockRecord }>('/api/livestock', {
                  method: 'POST',
                  body: JSON.stringify(livForm),
                });
                onAddLivestock(res.item);
              } catch (err: any) {
                setLivError(err.message || 'Unable to save livestock record.');
              }
            }}
            className="lg:col-span-5 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3 text-xs"
          >
            <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Add Livestock Group</h2>
            {livError && <p className="text-xs font-medium text-[#C9784A]">{livError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <select
                value={livForm.animalType}
                onChange={(e) => setLivForm((p) => ({ ...p, animalType: e.target.value as any }))}
                className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              >
                <option value="Cattle">Cattle</option>
                <option value="Buffalo">Buffalo</option>
                <option value="Goat">Goat</option>
                <option value="Sheep">Sheep</option>
                <option value="Poultry">Poultry</option>
              </select>
              <input
                type="number"
                min="1"
                placeholder="Count"
                value={livForm.count}
                onChange={(e) => setLivForm((p) => ({ ...p, count: Number(e.target.value) }))}
                className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
              <input
                type="number"
                min="0"
                placeholder="Daily Milk (Litres)"
                value={livForm.dailyMilkLitres}
                onChange={(e) => setLivForm((p) => ({ ...p, dailyMilkLitres: Number(e.target.value) }))}
                className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
              <input
                type="date"
                title="Next Vaccination Due"
                value={livForm.nextVaccinationDue}
                onChange={(e) => setLivForm((p) => ({ ...p, nextVaccinationDue: e.target.value }))}
                className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Feed notes"
                value={livForm.feedNotes}
                onChange={(e) => setLivForm((p) => ({ ...p, feedNotes: e.target.value }))}
                className="col-span-2 rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Veterinary contact"
                value={livForm.vetContact}
                onChange={(e) => setLivForm((p) => ({ ...p, vetContact: e.target.value }))}
                className="col-span-2 rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              Save Livestock Record
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {livestock.map((rec) => (
              <div key={rec.id} className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#1F4D3A]">
                    {rec.animalType} · {rec.count} head(s)
                  </h3>
                  <p className="mt-1 text-xs text-[#8B674A] font-mono tabular-nums">
                    Daily Milk: {rec.dailyMilkLitres} L · Next Vaccine: {rec.nextVaccinationDue || 'Not scheduled'}
                  </p>
                  {rec.feedNotes && <p className="mt-1.5 text-xs text-[#27332C]/80">Feed: {rec.feedNotes}</p>}
                  {rec.vetContact && <p className="mt-1 text-xs text-[#1F4D3A]">Vet: {rec.vetContact}</p>}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setLivError(null);
                    try {
                      await apiFetch(`/api/livestock/${rec.id}`, { method: 'DELETE' });
                      onDeleteLivestock(rec.id);
                    } catch (err: any) {
                      setLivError(err.message || 'Unable to delete livestock record.');
                    }
                  }}
                  aria-label={`Delete ${rec.animalType}`}
                  className="p-1.5 text-[#27332C]/55 hover:text-[#C9784A] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'inventory') {
    const totalValuation = inventory.reduce((sum, i) => sum + i.quantity * i.unitValueInr, 0);
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Farm Inventory Management</h1>
            <p className="text-sm text-[#27332C]/75">
              Track seeds, fertilizers, tools, fuel, and harvested stock with low-stock alerts.
            </p>
          </div>
          <div className="rounded-xl border border-[#1F4D3A]/15 bg-white px-4 py-2 text-xs">
            <span className="text-[#8B674A]">Est. Stock Value: </span>
            <span className="font-mono font-bold text-[#1F4D3A] tabular-nums">
              ₹{totalValuation.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!invForm.name.trim()) {
                setInvError('Item name is required.');
                return;
              }
              setInvError(null);
              try {
                const res = await apiFetch<{ item: InventoryItem }>('/api/inventory', {
                  method: 'POST',
                  body: JSON.stringify(invForm),
                });
                onAddInventory(res.item);
                setInvForm((p) => ({ ...p, name: '' }));
              } catch (err: any) {
                setInvError(err.message || 'Unable to add inventory item.');
              }
            }}
            className="lg:col-span-5 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3 text-xs"
          >
            <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Add Inventory Item</h2>
            {invError && <p className="text-xs font-medium text-[#C9784A]">{invError}</p>}
            <input
              type="text"
              required
              placeholder="Item Name (e.g. Neem Oil 1500 PPM)"
              value={invForm.name}
              onChange={(e) => setInvForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={invForm.category}
                onChange={(e) => setInvForm((p) => ({ ...p, category: e.target.value as any }))}
                className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              >
                <option value="Seeds">Seeds</option>
                <option value="Fertilizer">Fertilizer</option>
                <option value="Pesticide">Pesticide</option>
                <option value="Tools">Tools</option>
                <option value="Fuel">Fuel</option>
                <option value="Harvested Stock">Harvested Stock</option>
              </select>
              <input
                type="text"
                placeholder="Unit (kg / Litres / Bags)"
                value={invForm.unit}
                onChange={(e) => setInvForm((p) => ({ ...p, unit: e.target.value }))}
                className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="Quantity"
                value={invForm.quantity}
                onChange={(e) => setInvForm((p) => ({ ...p, quantity: Number(e.target.value) }))}
                className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
              <input
                type="number"
                placeholder="Reorder Alert Qty"
                value={invForm.reorderThreshold}
                onChange={(e) => setInvForm((p) => ({ ...p, reorderThreshold: Number(e.target.value) }))}
                className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
              <input
                type="number"
                placeholder="Unit Cost (₹)"
                value={invForm.unitValueInr}
                onChange={(e) => setInvForm((p) => ({ ...p, unitValueInr: Number(e.target.value) }))}
                className="col-span-2 rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              Add to Inventory
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5">
            <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Current Stock</h2>
            <div className="mt-3 divide-y divide-[#1F4D3A]/10">
              {inventory.map((item) => {
                const isLow = item.quantity <= item.reorderThreshold;
                return (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#1F4D3A]">
                        {item.name} · {item.category}
                      </p>
                      <p className="text-[#8B674A] font-mono tabular-nums">
                        Stock: {item.quantity} {item.unit} · Value ₹{(item.quantity * item.unitValueInr).toLocaleString('en-IN')}
                      </p>
                      {isLow && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[#C9784A] font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Low stock (threshold {item.reorderThreshold} {item.unit})</span>
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setInvError(null);
                        try {
                          await apiFetch(`/api/inventory/${item.id}`, { method: 'DELETE' });
                          onDeleteInventory(item.id);
                        } catch (err: any) {
                          setInvError(err.message || 'Unable to delete inventory item.');
                        }
                      }}
                      aria-label={`Delete ${item.name}`}
                      className="p-1.5 text-[#27332C]/55 hover:text-[#C9784A] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Farm & Multiple Fields mode
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">My Farm & Field Plots</h1>
        <p className="text-sm text-[#27332C]/75">
          Manage multiple land plots, crop rotations, sowing dates, and optional GPS coordinates (only with explicit permission).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!fieldForm.name.trim()) {
              setFieldError('Field name is required.');
              return;
            }
            setFieldError(null);
            try {
              const res = await apiFetch<{ item: FarmField }>('/api/fields', {
                method: 'POST',
                body: JSON.stringify(fieldForm),
              });
              onAddField(res.item);
              setFieldForm((p) => ({ ...p, name: '', gpsCoordinates: undefined }));
              setGpsStatus(null);
            } catch (err: any) {
              setFieldError(err.message || 'Unable to register field plot.');
            }
          }}
          className="lg:col-span-5 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3 text-xs"
        >
          <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Register New Field Plot</h2>
          {fieldError && <p className="text-xs font-medium text-[#C9784A]">{fieldError}</p>}
          <input
            type="text"
            required
            placeholder="Field Name (e.g. South Well Plot)"
            value={fieldForm.name}
            onChange={(e) => setFieldForm((p) => ({ ...p, name: e.target.value }))}
            className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              step="0.5"
              min="0.1"
              placeholder="Area"
              value={fieldForm.area}
              onChange={(e) => setFieldForm((p) => ({ ...p, area: Number(e.target.value) }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
            />
            <select
              value={fieldForm.unit}
              onChange={(e) => setFieldForm((p) => ({ ...p, unit: e.target.value as LandUnit }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            >
              <option value="acre">Acre</option>
              <option value="hectare">Hectare</option>
              <option value="bigha">Bigha</option>
            </select>
            <input
              type="text"
              placeholder="Current Crop"
              value={fieldForm.currentCrop}
              onChange={(e) => setFieldForm((p) => ({ ...p, currentCrop: e.target.value }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Previous Crop"
              value={fieldForm.previousCrop}
              onChange={(e) => setFieldForm((p) => ({ ...p, previousCrop: e.target.value }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            />
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Sowing Date</label>
              <input
                type="date"
                value={fieldForm.sowingDate}
                onChange={(e) => setFieldForm((p) => ({ ...p, sowingDate: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Cycle Days</label>
              <input
                type="number"
                min="30"
                value={fieldForm.expectedHarvestDays}
                onChange={(e) => setFieldForm((p) => ({ ...p, expectedHarvestDays: Number(e.target.value) }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={handleRequestGps}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F4D3A]/20 px-3 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Attach Optional GPS Pin</span>
            </button>
            {gpsStatus && <p className="mt-1.5 text-[11px] text-[#8B674A]">{gpsStatus}</p>}
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Field Plot</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {fields.map((fld) => {
            const stage = getCropLifecycleStage(fld.sowingDate, fld.expectedHarvestDays);
            return (
              <div key={fld.id} className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#8B674A]">
                      {fld.area} {fld.unit} · {fld.soilType} · {fld.waterSource}
                    </p>
                    <h3 className="mt-0.5 font-display text-lg font-bold text-[#1F4D3A]">
                      {fld.name} — {fld.currentCrop}
                    </h3>
                    <p className="text-xs text-[#27332C]/75">
                      Sown {fld.sowingDate} · Previous crop: {fld.previousCrop}
                      {fld.gpsCoordinates ? ` · GPS ${fld.gpsCoordinates.lat}, ${fld.gpsCoordinates.lng}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setFieldError(null);
                      try {
                        await apiFetch(`/api/fields/${fld.id}`, { method: 'DELETE' });
                        onDeleteField(fld.id);
                      } catch (err: any) {
                        setFieldError(err.message || 'Unable to delete field plot.');
                      }
                    }}
                    aria-label={`Delete field ${fld.name}`}
                    className="p-1.5 text-[#27332C]/55 hover:text-[#C9784A] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <CropGrowthTimeline
                  activeStage={stage.stage}
                  daysElapsed={stage.daysElapsed}
                  progressPercent={stage.progressPercent}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
