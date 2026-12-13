// Typed models for the published files (see public/data/SCHEMA.md v5).
export type Row = Record<string, any>;

export interface Material {
  material_id: string; material_description: string; material_type: 'ZSPR' | 'ZSPN'; material_group: string;
  uom: string; unit_cost_inr: number; criticality: string; insurance_spare_flag: string; shutdown_material_flag: string;
  active_flag: string; storage_location_id: string | null; has_stock: number; in_totals: number;
  available_qty: number | null; inventory_value_inr: number | null; days_since_last_consumption: number | null;
  days_on_hand: number | null; movement_class_rule: string | null; rule_status: string | null;
  safety_stock_qty: number | null; reorder_point_qty: number | null; max_stock_qty: number | null;
  rule_overstock: number | null; excess_qty: number | null; excess_value_inr: number | null;
  abc_class: string | null; xyz_class: string | null; min_order_qty: number | null; order_multiple?: number | null;
  planned_delivery_days: number | null; obsolete_since_date: string | null; status_note: string | null;
}

export interface Reorder {
  recommendation_id: string; as_of_date: string; material_id: string; uom: string; available_qty: number;
  open_pr_qty: number; open_po_qty: number; safety_stock_qty: number; reorder_point_qty: number; max_stock_qty: number;
  min_order_qty: number; order_multiple: number; recommended_pr_date: string | null; recommended_qty: number;
  estimated_value_inr: number; priority: string; recommendation_reason: string; shutdown_id: string | null;
  shutdown_material_flag: string;
}

export interface Alert {
  alert_id: string; alert_type: string; basis: 'Rule' | 'Prediction'; severity: 'Critical' | 'High' | 'Medium' | 'Low';
  material_id: string; material_description: string; material_type: string; material_group: string; uom: string;
  criticality: string; criticality_level: string; qty: number | null; value_inr: number | null; due_date: string | null;
  owner_role: string; owner_status: string; action: string; reason: string; days_overdue: number | null;
}

export interface Columnar { file: string; asOf: string; columns: string[]; rows: unknown[][] }

export interface Manifest {
  schemaVersion: number; generatedAt: string; asOf: string; plant: string; materialTypes: string[];
  dataLabel: string; disclaimer: string; lastRefresh: string; nextRefresh: string; refreshSchedule: string;
  simulatedLabel: string; materials: { total: number; withStock: number; noStockMarked: number };
  checks: { check: string; published: unknown; neon: unknown; passed: boolean }[];
}

export interface Filters {
  wh: string; cat: string; grp: string; mat: string; type: string; crit: string; cls: string; shut: string; prt: string;
}
export const EMPTY_FILTERS: Filters = { wh: '', cat: '', grp: '', mat: '', type: '', crit: '', cls: '', shut: '', prt: '' };
