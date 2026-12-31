import { useState } from 'react';
import { Building2, Plus, Pencil, Archive, Trash2, X } from 'lucide-react';
import { Building, BuildingType, ErpDatabase, isAdminRole, Unit, UnitStatus, UserRole } from '../../types/erp';
import { formatBDT, generateId, todayISO } from '../../utils/format';

interface BuildingsViewProps {
  db: ErpDatabase;
  role: UserRole;
  selectedBuildingId: string;
  onSaveBuilding: (b: Building, isNew: boolean) => void;
  onArchiveBuilding: (id: string) => void;
  onDeleteBuilding: (id: string) => void;
  onSaveUnit: (u: Unit, isNew: boolean) => void;
  onDeleteUnit: (id: string) => void;
}

const EMPTY_BUILDING: Building = {
  id: '',
  code: '',
  name: '',
  address: '',
  type: 'Residential',
  floors: 8,
  totalUnits: 0,
  parkingSpaces: 8,
  managerName: '',
  managerPhone: '',
  managerEmail: '',
  caretakerName: '',
  caretakerPhone: '',
  constructionYear: new Date().getFullYear(),
  ownershipInfo: '',
  createdAt: todayISO(),
};

const EMPTY_UNIT: Unit = {
  id: '',
  buildingId: '',
  floorNumber: 1,
  unitNumber: '',
  sizeSft: 1600,
  bedrooms: 3,
  bathrooms: 3,
  balcony: 2,
  monthlyRent: 45000,
  serviceCharge: 4500,
  utilityArrangement: 'Prepaid DESCO · Shared Water',
  status: 'Available',
  securityDeposit: 90000,
};

const STATUS_STYLE: Record<UnitStatus, string> = {
  Occupied: 'text-teal-700',
  Available: 'text-blue-700',
  Reserved: 'text-amber-700',
  'Under Maintenance': 'text-orange-700',
  Inactive: 'text-slate-400',
};

export function BuildingsView({
  db,
  role,
  selectedBuildingId,
  onSaveBuilding,
  onArchiveBuilding,
  onDeleteBuilding,
  onSaveUnit,
  onDeleteUnit,
}: BuildingsViewProps) {
  const [editingBuilding, setEditingBuilding] = useState<Building | null>(null);
  const [isNewBuilding, setIsNewBuilding] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [isNewUnit, setIsNewUnit] = useState(false);
  const [unitStatusFilter, setUnitStatusFilter] = useState<string>('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const canManageBuildings = isAdminRole(role);
  const canManageUnits = isAdminRole(role) || role === 'manager';
  const sym = db.settings.currencySymbol;

  const visibleBuildings = db.buildings.filter((b) => {
    if (!showArchived && b.archived) return false;
    if (selectedBuildingId !== 'ALL' && b.id !== selectedBuildingId) return false;
    return true;
  });

  const visibleUnits = db.units.filter((u) => {
    if (selectedBuildingId !== 'ALL' && u.buildingId !== selectedBuildingId) return false;
    if (unitStatusFilter !== 'ALL' && u.status !== unitStatusFilter) return false;
    return true;
  });

  const openNewBuilding = () => {
    setIsNewBuilding(true);
    setEditingBuilding({
      ...EMPTY_BUILDING,
      id: generateId('BLD'),
      code: `BLD-0${db.buildings.length + 1}`,
      createdAt: todayISO(),
    });
  };

  const openNewUnit = (buildingId?: string) => {
    const defaultBld = buildingId || visibleBuildings[0]?.id || db.buildings[0]?.id || '';
    setIsNewUnit(true);
    setEditingUnit({ ...EMPTY_UNIT, id: generateId('UNT'), buildingId: defaultBld });
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-sm text-slate-600">
          <span>{visibleBuildings.length} active buildings · {visibleUnits.length} listed flats/units</span>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded border-slate-300"
            />
            Show archived
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManageUnits && (
            <button
              type="button"
              onClick={() => openNewUnit()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" /> Add Unit / Flat
            </button>
          )}
          {canManageBuildings && (
            <button
              type="button"
              onClick={openNewBuilding}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Building
            </button>
          )}
        </div>
      </div>

      {/* Building Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {visibleBuildings.map((b) => {
          const bUnits = db.units.filter((u) => u.buildingId === b.id);
          const occ = bUnits.filter((u) => u.status === 'Occupied').length;
          const rentRoll = bUnits.reduce((acc, u) => acc + u.monthlyRent, 0);
          return (
            <div key={b.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white flex flex-col">
              <div className="relative h-44 bg-gradient-to-br from-[#0F2342] to-[#163059]">
                {b.imageUrl ? (
                  <img
                    src={b.imageUrl}
                    alt={b.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-white/60">
                    <Building2 className="h-12 w-12" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 text-white">
                  <div className="text-[11px] text-slate-200">
                    {b.code} · {b.type} · Built {b.constructionYear}
                    {b.archived ? ' · Archived' : ''}
                  </div>
                  <h3 className="text-lg font-semibold leading-snug">{b.name}</h3>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                <div className="space-y-2 text-xs text-slate-600">
                  <div>{b.address}</div>
                  <div className="grid grid-cols-3 gap-2 border-y border-slate-100 py-2.5 text-center">
                    <div>
                      <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">{b.floors}</div>
                      <div className="text-[11px] text-slate-500">Floors</div>
                    </div>
                    <div>
                      <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {occ}/{bUnits.length}
                      </div>
                      <div className="text-[11px] text-slate-500">Occupied</div>
                    </div>
                    <div>
                      <div className="font-mono text-sm font-semibold text-teal-700 tabular-nums">
                        {formatBDT(rentRoll, sym)}
                      </div>
                      <div className="text-[11px] text-slate-500">Rent Roll</div>
                    </div>
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">Manager:</span> {b.managerName || 'Unassigned'} · {b.managerPhone || '—'}
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">Caretaker:</span> {b.caretakerName || 'Unassigned'} · {b.caretakerPhone || '—'}
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">Parking:</span> {b.parkingSpaces} spaces
                  </div>
                </div>

                {canManageBuildings && (
                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => openNewUnit(b.id)}
                      className="text-xs font-medium text-teal-700 hover:text-teal-800"
                    >
                      + Add unit
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewBuilding(false);
                          setEditingBuilding(b);
                        }}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        title="Edit building"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onArchiveBuilding(b.id)}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700"
                        title={b.archived ? 'Restore building' : 'Archive building'}
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBuilding(b.id)}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                        title="Delete building"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Floor & Unit Registry */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Flats &amp; Units Directory</h2>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs">
            {['ALL', 'Occupied', 'Available', 'Reserved', 'Under Maintenance', 'Inactive'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setUnitStatusFilter(st)}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  unitStatusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'ALL' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">Building</th>
                <th className="px-4 py-2.5 text-left font-medium">Unit / Floor</th>
                <th className="px-4 py-2.5 text-left font-medium">Specs</th>
                <th className="px-4 py-2.5 text-left font-medium">Tenant</th>
                <th className="px-4 py-2.5 text-right font-medium">Rent</th>
                <th className="px-4 py-2.5 text-right font-medium">Service</th>
                <th className="px-4 py-2.5 text-left font-medium">Status</th>
                {canManageUnits && <th className="px-4 py-2.5 text-right font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleUnits.map((u) => {
                const b = db.buildings.find((x) => x.id === u.buildingId);
                const t = db.tenants.find((x) => x.id === u.tenantId);
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">{b?.name || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{u.unitNumber}</div>
                      <div className="text-[11px] text-slate-500">Floor {u.floorNumber} · {u.sizeSft} SFT</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.bedrooms} Bed · {u.bathrooms} Bath · {u.balcony} Balcony
                      <div className="text-[11px] text-slate-400">{u.utilityArrangement}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{t ? t.fullNameEn : '—'}</td>
                    <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">
                      {formatBDT(u.monthlyRent, sym)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {formatBDT(u.serviceCharge, sym)}
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold ${STATUS_STYLE[u.status]}`}>{u.status}</td>
                    {canManageUnits && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewUnit(false);
                              setEditingUnit(u);
                            }}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteUnit(u.id)}
                            className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
              {!visibleUnits.length && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    No flats match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Building Form Modal */}
      {editingBuilding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {isNewBuilding ? 'Add New Building' : 'Edit Building'}
              </h3>
              <button type="button" onClick={() => setEditingBuilding(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="overflow-y-auto p-6 space-y-4 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveBuilding(editingBuilding, isNewBuilding);
                setEditingBuilding(null);
              }}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Building Name *</span>
                  <input
                    required
                    value={editingBuilding.name}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Building Code *</span>
                  <input
                    required
                    value={editingBuilding.code}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, code: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-xs font-medium text-slate-700">Full Address *</span>
                  <input
                    required
                    value={editingBuilding.address}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, address: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Building Type</span>
                  <select
                    value={editingBuilding.type}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, type: e.target.value as BuildingType })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Residential">Residential</option>
                    <option value="Commercial">Commercial</option>
                    <option value="Mixed">Mixed</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Construction Year</span>
                  <input
                    type="number"
                    value={editingBuilding.constructionYear}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, constructionYear: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Number of Floors</span>
                  <input
                    type="number"
                    min={1}
                    value={editingBuilding.floors}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, floors: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Parking Spaces</span>
                  <input
                    type="number"
                    min={0}
                    value={editingBuilding.parkingSpaces}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, parkingSpaces: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Assigned Manager Name</span>
                  <input
                    value={editingBuilding.managerName}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, managerName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Manager Phone</span>
                  <input
                    value={editingBuilding.managerPhone}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, managerPhone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Caretaker Name</span>
                  <input
                    value={editingBuilding.caretakerName}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, caretakerName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Caretaker Phone</span>
                  <input
                    value={editingBuilding.caretakerPhone}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, caretakerPhone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-xs font-medium text-slate-700">Ownership Info</span>
                  <input
                    value={editingBuilding.ownershipInfo}
                    onChange={(e) => setEditingBuilding({ ...editingBuilding, ownershipInfo: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingBuilding(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
                >
                  Save Building
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Unit Form Modal */}
      {editingUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {isNewUnit ? 'Add Unit / Flat' : `Edit Unit ${editingUnit.unitNumber}`}
              </h3>
              <button type="button" onClick={() => setEditingUnit(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="overflow-y-auto p-6 space-y-4 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveUnit(editingUnit, isNewUnit);
                setEditingUnit(null);
              }}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Building *</span>
                  <select
                    required
                    value={editingUnit.buildingId}
                    onChange={(e) => setEditingUnit({ ...editingUnit, buildingId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Unit / Flat Number *</span>
                  <input
                    required
                    value={editingUnit.unitNumber}
                    onChange={(e) => setEditingUnit({ ...editingUnit, unitNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Floor Number</span>
                  <input
                    type="number"
                    value={editingUnit.floorNumber}
                    onChange={(e) => setEditingUnit({ ...editingUnit, floorNumber: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Size (SFT)</span>
                  <input
                    type="number"
                    value={editingUnit.sizeSft}
                    onChange={(e) => setEditingUnit({ ...editingUnit, sizeSft: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Bedrooms / Bathrooms / Balcony</span>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      min={0}
                      value={editingUnit.bedrooms}
                      onChange={(e) => setEditingUnit({ ...editingUnit, bedrooms: Number(e.target.value) })}
                      className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
                      placeholder="Bed"
                    />
                    <input
                      type="number"
                      min={0}
                      value={editingUnit.bathrooms}
                      onChange={(e) => setEditingUnit({ ...editingUnit, bathrooms: Number(e.target.value) })}
                      className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
                      placeholder="Bath"
                    />
                    <input
                      type="number"
                      min={0}
                      value={editingUnit.balcony}
                      onChange={(e) => setEditingUnit({ ...editingUnit, balcony: Number(e.target.value) })}
                      className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
                      placeholder="Bal"
                    />
                  </div>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Occupancy Status</span>
                  <select
                    value={editingUnit.status}
                    onChange={(e) => setEditingUnit({ ...editingUnit, status: e.target.value as UnitStatus })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Available">Available</option>
                    <option value="Occupied">Occupied</option>
                    <option value="Reserved">Reserved</option>
                    <option value="Under Maintenance">Under Maintenance</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Monthly Rent (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={editingUnit.monthlyRent}
                    onChange={(e) => setEditingUnit({ ...editingUnit, monthlyRent: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Service Charge (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={editingUnit.serviceCharge}
                    onChange={(e) => setEditingUnit({ ...editingUnit, serviceCharge: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Security Deposit (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={editingUnit.securityDeposit}
                    onChange={(e) => setEditingUnit({ ...editingUnit, securityDeposit: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Utility Arrangement</span>
                  <input
                    value={editingUnit.utilityArrangement}
                    onChange={(e) => setEditingUnit({ ...editingUnit, utilityArrangement: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingUnit(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
                >
                  Save Unit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
