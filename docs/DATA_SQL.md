# DATA_SQL (not served)

Source: Neon (neondb.public) via Context Flow, integration id `6b1e4e6bf624f0875def481d`. Fresh syncs were run on 2026-12-13 (IST); each statement is one read-only SELECT, tested with query_preview first, and each asset below was downloaded through Context Flow and is held in the git-ignored raw/ folder. Sync ids are not recorded here; asset ids are those read back in this run.

## Reconciliation (query_preview on Neon, 2026-12-13, after the syncs)

Published totals equal Neon: materials 97, stock rows 92, inventory value INR 17,602,718,966.29, PRs 1978, POs 1938, GRs 1986, plan value INR 148,455,383,691.90, budget rows 572, ROP rows 151, project rows 12, initiative rows 9, KPI rows 1046, net consumption (261 minus 262) 38,138,553. Stored in scripts/neon_totals.json and checked on every build (manifest.json checks).

## Required-table check (all present, none missing)

data_dictionary 411 rows (dim_material documents OBSOLETE_SINCE_DATE and INSURANCE_SPARE_FLAG); fact_project_requirement 12; fact_rop_change_history 151; budget_consumption_pr 572; fact_hzl_initiative 9; test_case_labels 71 (scoring only: queued as a Context Flow sync but never downloaded into this repo); ref_movement_class 4 classes (ACTIVE 71, SLOW_MOVING 5, NON_MOVING 4, OBSOLETE 12 stock rows); ref_criticality 3; dim_material has no type outside ZSPR/ZSPN.

## Datasets

### materials
- assetId `6b1e579e18d083fc09824be1`, rows 97
```sql
SELECT m.material_id, m.material_description, m.material_type, m.material_group, m.material_subgroup, g.base_uom AS uom, m.unit_cost_inr, m.criticality, m.abc_class AS dm_abc_class, m.xyz_class AS dm_xyz_class, m.nm_sm_class AS dm_nm_sm_class, m.shutdown_material_flag, m.repairable_flag, m.shelf_life_days, m.min_order_qty, m.order_multiple, m.planned_delivery_days, m.avg_daily_demand, m.demand_stddev_daily, m.safety_stock_qty AS dm_safety_stock_qty, m.reorder_point_qty AS dm_reorder_point_qty, m.max_stock_qty AS dm_max_stock_qty, m.last_consumption_date AS dm_last_consumption_date, m.as_of_date AS dm_as_of_date, m.active_flag, m.demand_class, m.forecast_method, m.first_use_date, m.material_created_date, m.obsolete_since_date, m.insurance_spare_flag, p.movement_class AS plant_movement_class, p.shutdown_material_flag_plant, p.demand_class AS plant_demand_class, i.storage_location_id, i.as_of_date, i.available_qty, i.inventory_value_inr, i.last_consumption_date, i.days_since_last_consumption, i.days_on_hand, i.abc_class, i.xyz_class, i.movement_class, i.inventory_status, i.status_reason, i.classification_reason, i.safety_stock_qty, i.reorder_point_qty, i.max_stock_qty, i.trailing_12m_demand_qty, CASE WHEN i.material_id IS NULL THEN 0 ELSE 1 END AS has_stock_row FROM public.dim_material m LEFT JOIN public.ref_material_group g ON g.material_group = m.material_group LEFT JOIN public.inventory_classification i ON i.material_id = m.material_id AND i.plant_id = 'HZL_DEMO_01' LEFT JOIN public.material_plant_classification p ON p.material_id = m.material_id AND p.plant_id = 'HZL_DEMO_01' WHERE m.material_type IN ('ZSPR','ZSPN') ORDER BY m.material_id
```

### dims
- assetId `6b1e57c318d083fc09824be2`, rows 116
```sql
SELECT 'PLANT' AS k, plant_id AS code, plant_name AS name, plant_type AS extra, region_label AS extra2 FROM public.dim_plant WHERE plant_id = 'HZL_DEMO_01'
UNION ALL SELECT 'GROUP', g.material_group, g.material_group, g.base_uom, COALESCE(c.business_category,'') || ' | ' || COALESCE(c.mapping_status,'') FROM public.ref_material_group g LEFT JOIN public.category_map c ON c.material_group = g.material_group
UNION ALL SELECT 'TYPE', material_type, material_type, '', '' FROM (SELECT DISTINCT material_type FROM public.dim_material WHERE material_type IN ('ZSPR','ZSPN')) t
UNION ALL SELECT 'CRITICALITY', criticality, criticality, service_level_pct::text, '' FROM public.ref_criticality
UNION ALL SELECT 'MOVEMENT_CLASS', movement_class, movement_class, nm_sm_code::text, '' FROM public.ref_movement_class
UNION ALL SELECT 'PR_TYPE', pr_type, pr_type_desc, shutdown_driven::text, note::text FROM public.dim_pr_type
UNION ALL SELECT 'STORAGE_LOCATION', s.storage_location_id, COALESCE(t.storage_location_desc::text,''), s.storage_location_code::text, COALESCE(t.is_critical_store::text,'') FROM public.dim_storage_location s LEFT JOIN public.ref_storage_location_type t ON t.storage_location_code = s.storage_location_code WHERE s.plant_id = 'HZL_DEMO_01'
UNION ALL SELECT 'SUPPLIER', supplier_id, supplier_name, supplier_category, standard_lead_time_days::text || '|' || on_time_delivery_rate::text || '|' || quality_acceptance_rate::text FROM public.dim_supplier
UNION ALL SELECT 'SUPPLIER_CATEGORY', supplier_category, supplier_category, minimum_lead_time_days::text, maximum_lead_time_days::text FROM public.ref_supplier_category
UNION ALL SELECT 'MOVEMENT_TYPE', movement_type::text, stock_effect::text, '', '' FROM public.ref_movement_type
UNION ALL SELECT 'FISCAL_MONTH', calendar_month::text, fiscal_year::text, fiscal_month::text, growth_pct::text FROM public.ref_fiscal_month
UNION ALL SELECT 'ASOF', 'ASOF', (SELECT MAX(as_of_date)::text FROM public.inventory_classification WHERE plant_id = 'HZL_DEMO_01'), '', ''
```

### kpis
- assetId `6b1e57d318d083fc09824be3`, rows 1046
```sql
SELECT snapshot_date, posting_month, fiscal_year, fiscal_month, plant_id, kpi_code, kpi_value, kpi_uom, scenario_label, disclaimer FROM public.inventory_kpi_monthly WHERE plant_id = 'HZL_DEMO_01' ORDER BY posting_month, kpi_code
```

### reorder
- assetId `6b1e57e118d083fc09824be4`, rows 63
```sql
SELECT r.recommendation_id, r.as_of_date, r.material_id, r.plant_id, r.available_qty, r.open_pr_qty, r.open_po_qty, r.safety_stock_qty, r.reorder_point_qty, r.max_stock_qty, r.min_order_qty, r.order_multiple, r.recommended_pr_date, r.recommended_qty, r.estimated_value_inr, r.priority, r.recommendation_reason, r.shutdown_id, r.shutdown_material_flag, g.base_uom AS uom FROM public.reorder_recommendation r JOIN public.dim_material m ON m.material_id = r.material_id LEFT JOIN public.ref_material_group g ON g.material_group = m.material_group WHERE r.plant_id = 'HZL_DEMO_01' AND m.material_type IN ('ZSPR','ZSPN') ORDER BY r.recommendation_id
```

### pva
- assetId `6b1e57eb18d083fc09824be5`, rows 687
```sql
SELECT calendar_month, plant_id, material_group, material_type, shutdown_driven, plan_basis_value_inr, manual_override_inr, plan_value_inr, actual_po_value_inr, actual_gr_value_inr, variance_inr, variance_pct AS source_variance_pct FROM public.business_plan_vs_actual WHERE plant_id = 'HZL_DEMO_01' AND material_type IN ('ZSPR','ZSPN') ORDER BY calendar_month, material_group, material_type, shutdown_driven
```

### consumption
- assetId `6b1e57ff18d083fc09824be6`, rows 118951
```sql
WITH MV AS (SELECT material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_001 WHERE plant_id = 'HZL_DEMO_01' UNION ALL SELECT material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_002 WHERE plant_id = 'HZL_DEMO_01' UNION ALL SELECT material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_003 WHERE plant_id = 'HZL_DEMO_01') SELECT mv.material_id, mv.posting_date, SUM(CASE WHEN mv.movement_type = 261 THEN mv.quantity WHEN mv.movement_type = 262 THEN -mv.quantity ELSE 0 END) AS net_qty, SUM(CASE WHEN mv.movement_type = 261 THEN mv.quantity ELSE 0 END) AS issue_261_qty, SUM(CASE WHEN mv.movement_type = 262 THEN mv.quantity ELSE 0 END) AS reversal_262_qty FROM MV mv JOIN public.dim_material m ON m.material_id = mv.material_id WHERE mv.movement_type IN (261,262) AND m.material_type IN ('ZSPR','ZSPN') GROUP BY mv.material_id, mv.posting_date ORDER BY 1,2
```

### prs
- assetId `6b1e581f18d083fc09824be7`, rows 1978
```sql
SELECT r.pr_number, r.pr_item, r.pr_type, d.shutdown_driven AS pr_type_shutdown_driven, r.material_id, r.plant_id, r.request_date, r.approval_date, r.required_date, r.requested_qty, r.approved_qty, r.priority, r.status, r.shutdown_id, v.shutdown_id_inferred, r.stock_plus_on_order_qty, r.reorder_point_at_request, m.unit_cost_inr, g.base_uom AS uom FROM public.fact_purchase_requisition r JOIN public.dim_material m ON m.material_id = r.material_id LEFT JOIN public.ref_material_group g ON g.material_group = m.material_group LEFT JOIN public.dim_pr_type d ON d.pr_type = r.pr_type LEFT JOIN public.fact_purchase_requisition_v2 v ON v.pr_number = r.pr_number WHERE r.plant_id = 'HZL_DEMO_01' AND m.material_type IN ('ZSPR','ZSPN') ORDER BY r.pr_number, r.pr_item
```

### pos
- assetId `6b1e583618d083fc09824be8`, rows 1938
```sql
SELECT o.po_number, o.po_item, o.pr_number, o.pr_item, r.material_id, r.plant_id, r.pr_type, r.requested_qty, o.supplier_id, s.supplier_category, o.po_date, o.promised_delivery_date, o.unit_price_inr, o.status, o.expedited_flag, g.base_uom AS uom FROM public.fact_purchase_order o JOIN public.fact_purchase_requisition r ON r.pr_number = o.pr_number AND r.pr_item = o.pr_item JOIN public.dim_material m ON m.material_id = r.material_id LEFT JOIN public.ref_material_group g ON g.material_group = m.material_group LEFT JOIN public.dim_supplier s ON s.supplier_id = o.supplier_id WHERE r.plant_id = 'HZL_DEMO_01' AND m.material_type IN ('ZSPR','ZSPN') ORDER BY o.po_number, o.po_item
```

### grs
- assetId `6b1e584618d083fc09824be9`, rows 1986
```sql
SELECT gr.gr_number, gr.gr_item, gr.po_number, gr.po_item, r.material_id, gr.posting_date, gr.received_qty, gr.rejected_qty, gr.status, g.base_uom AS uom FROM public.fact_goods_receipt gr JOIN public.fact_purchase_order o ON o.po_number = gr.po_number AND o.po_item = gr.po_item JOIN public.fact_purchase_requisition r ON r.pr_number = o.pr_number AND r.pr_item = o.pr_item JOIN public.dim_material m ON m.material_id = r.material_id LEFT JOIN public.ref_material_group g ON g.material_group = m.material_group WHERE r.plant_id = 'HZL_DEMO_01' AND m.material_type IN ('ZSPR','ZSPN') ORDER BY gr.gr_number, gr.gr_item
```

### shutdowns
- assetId `6b1e585518d083fc09824bea`, rows 172
```sql
SELECT e.shutdown_id, e.plant_id, e.planned_start_date, e.planned_end_date, e.status, s.equipment_id, s.material_id, s.required_qty, g.base_uom AS uom FROM public.dim_shutdown_event e LEFT JOIN public.fact_shutdown_schedule s ON s.shutdown_id = e.shutdown_id LEFT JOIN public.dim_material m ON m.material_id = s.material_id LEFT JOIN public.ref_material_group g ON g.material_group = m.material_group WHERE e.plant_id = 'HZL_DEMO_01' AND (s.material_id IS NULL OR m.material_type IN ('ZSPR','ZSPN')) ORDER BY e.planned_start_date, e.shutdown_id, s.equipment_id, s.material_id
```

### maintenance
- assetId `6b1e586418d083fc09824beb`, rows 1498
```sql
SELECT fr.maintenance_order_id, mo.equipment_id, eq.equipment_type, eq.criticality AS equipment_criticality, mo.maintenance_type, mo.planned_start_date, mo.planned_end_date, mo.requirement_date, mo.priority, fr.material_id, fr.required_qty, fr.pr_type, fr.status, fr.planned_month, g.base_uom AS uom FROM public.fact_maintenance_requirement fr JOIN public.dim_maintenance_order mo ON mo.maintenance_order_id = fr.maintenance_order_id JOIN public.dim_equipment eq ON eq.equipment_id = mo.equipment_id JOIN public.dim_material m ON m.material_id = fr.material_id LEFT JOIN public.ref_material_group g ON g.material_group = m.material_group WHERE eq.plant_id = 'HZL_DEMO_01' AND m.material_type IN ('ZSPR','ZSPN') ORDER BY mo.requirement_date, fr.maintenance_order_id, fr.material_id
```

### projects
- assetId `6b1e587018d083fc09824bec`, rows 12
```sql
SELECT p.project_id, p.project_name, p.plant_id, p.material_id, p.required_qty, p.required_date, p.data_origin, g.base_uom AS uom FROM public.fact_project_requirement p JOIN public.dim_material m ON m.material_id = p.material_id LEFT JOIN public.ref_material_group g ON g.material_group = m.material_group WHERE p.plant_id = 'HZL_DEMO_01' ORDER BY p.required_date, p.project_id, p.material_id
```

### rop
- assetId `6b1e587c18d083fc09824bed`, rows 151
```sql
SELECT h.material_id, h.plant_id, h.change_date, h.mrp_type, h.old_reorder_point_qty, h.new_reorder_point_qty, h.avg_daily_demand_at_change, h.lead_time_days, h.change_reason, h.data_origin, g.base_uom AS uom FROM public.fact_rop_change_history h JOIN public.dim_material m ON m.material_id = h.material_id LEFT JOIN public.ref_material_group g ON g.material_group = m.material_group WHERE h.plant_id = 'HZL_DEMO_01' AND m.material_type IN ('ZSPR','ZSPN') ORDER BY h.change_date, h.material_id
```

### equipment
- assetId `6b1e58a118d083fc09824bee`, rows 24
```sql
SELECT equipment_id, plant_id, equipment_type, criticality, commission_date, active_flag FROM public.dim_equipment WHERE plant_id = 'HZL_DEMO_01' ORDER BY equipment_id
```

### initiatives
- assetId `6b1e58af18d083fc09824bef`, rows 9
```sql
SELECT initiative_id, initiative_name, plant_id, material_id, effective_date, effect, inventory_value_impact_inr, data_origin FROM public.fact_hzl_initiative WHERE plant_id = 'HZL_DEMO_01' ORDER BY effective_date, initiative_id
```

### seasonality
- assetId `6b1e58ba18d083fc09824bf0`, rows 864
```sql
SELECT 'input' AS src, plant_id, material_group, NULL AS calendar_month, calendar_month_no, season_index_derived, manual_override_index, basis, NULL AS season_factor, NULL AS trend_factor, NULL AS expected_level_factor, NULL AS is_forecast_period FROM public.seasonality_input WHERE plant_id = 'HZL_DEMO_01' UNION ALL SELECT 'monthly', plant_id, material_group, calendar_month, calendar_month_no, NULL, NULL, NULL, season_factor, trend_factor, expected_level_factor, is_forecast_period FROM public.seasonality_monthly WHERE plant_id = 'HZL_DEMO_01' ORDER BY 1,3,5,4
```

### suppliers
- assetId `6b1e58c318d083fc09824bf1`, rows 48
```sql
SELECT supplier_id, supplier_name, supplier_category, region, standard_lead_time_days, on_time_delivery_rate, quality_acceptance_rate, active_flag FROM public.dim_supplier ORDER BY supplier_id
```

### budgets
- assetId `6b1e58ee18d083fc09824bf2`, rows 572
```sql
SELECT calendar_month, plant_id, material_group, material_type, consumption_budget_inr, actual_consumption_inr, pr_budget_inr, actual_pr_inr, data_origin FROM public.budget_consumption_pr WHERE plant_id = 'HZL_DEMO_01' AND material_type IN ('ZSPR','ZSPN') ORDER BY calendar_month, material_group, material_type
```

### snapshots
- assetId `6b1e590818d083fc09824bf3`, rows 4416
```sql
WITH S AS (SELECT snapshot_date, material_id, plant_id, closing_qty, blocked_qty, quality_inspection_qty, reserved_qty, in_transit_qty, on_order_qty, backorder_qty, demand_qty FROM public.fact_inventory_snapshot_part_001 WHERE plant_id = 'HZL_DEMO_01' UNION ALL SELECT snapshot_date, material_id, plant_id, closing_qty, blocked_qty, quality_inspection_qty, reserved_qty, in_transit_qty, on_order_qty, backorder_qty, demand_qty FROM public.fact_inventory_snapshot_part_002 WHERE plant_id = 'HZL_DEMO_01' UNION ALL SELECT snapshot_date, material_id, plant_id, closing_qty, blocked_qty, quality_inspection_qty, reserved_qty, in_transit_qty, on_order_qty, backorder_qty, demand_qty FROM public.fact_inventory_snapshot_part_003 WHERE plant_id = 'HZL_DEMO_01' UNION ALL SELECT snapshot_date, material_id, plant_id, closing_qty, blocked_qty, quality_inspection_qty, reserved_qty, in_transit_qty, on_order_qty, backorder_qty, demand_qty FROM public.fact_inventory_snapshot_part_004 WHERE plant_id = 'HZL_DEMO_01') SELECT s.snapshot_date, s.material_id, s.closing_qty, s.blocked_qty, s.quality_inspection_qty, s.reserved_qty, s.in_transit_qty, s.on_order_qty, s.backorder_qty, s.demand_qty, g.base_uom AS uom, m.unit_cost_inr FROM S s JOIN public.dim_material m ON m.material_id = s.material_id LEFT JOIN public.ref_material_group g ON g.material_group = m.material_group WHERE m.material_type IN ('ZSPR','ZSPN') ORDER BY s.snapshot_date, s.material_id
```


## T2 forecast datasets (not served)

Context Flow ids read in this task: train asset `6b1e5c8418d083fc09824bf5` (t2-fcst-train-20261213-1422), future-values asset `6b1e5cb518d083fc09824bf6` (t2-fcst-future-20261213-1424), experiment `6b1e5c9df624f0875def48f1`, forecast asset `6b1e5d89f624f0875def4903`.

### train (grain: material|plant per day, 2022-01-01..2025-12-31)
```sql
WITH MV AS (SELECT material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_001 WHERE plant_id = 'HZL_DEMO_01' AND movement_type IN (261,262) UNION ALL SELECT material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_002 WHERE plant_id = 'HZL_DEMO_01' AND movement_type IN (261,262) UNION ALL SELECT material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_003 WHERE plant_id = 'HZL_DEMO_01' AND movement_type IN (261,262)), SER AS (SELECT m.material_id, m.material_type, m.material_group FROM public.dim_material m JOIN public.inventory_classification i ON i.material_id = m.material_id AND i.plant_id = 'HZL_DEMO_01' WHERE m.material_type IN ('ZSPR','ZSPN') AND i.movement_class IN ('ACTIVE','SLOW_MOVING')), CAL AS (SELECT d::date AS ds FROM generate_series('2022-01-01'::date, '2025-12-31'::date, interval '1 day') d), CONS AS (SELECT material_id, posting_date::date AS ds, SUM(CASE WHEN movement_type = 261 THEN quantity ELSE -quantity END) AS q FROM MV GROUP BY 1,2), MAINT AS (SELECT fr.material_id, mo.requirement_date::date AS ds, SUM(fr.required_qty) AS q FROM public.fact_maintenance_requirement fr JOIN public.dim_maintenance_order mo ON mo.maintenance_order_id = fr.maintenance_order_id JOIN public.dim_equipment eq ON eq.equipment_id = mo.equipment_id WHERE eq.plant_id = 'HZL_DEMO_01' GROUP BY 1,2), SHD AS (SELECT DISTINCT c.ds FROM CAL c JOIN public.dim_shutdown_event e ON e.plant_id = 'HZL_DEMO_01' AND c.ds BETWEEN e.planned_start_date::date AND e.planned_end_date::date), SEAS AS (SELECT material_group, calendar_month_no, COALESCE(NULLIF(manual_override_index,'')::numeric, season_index_derived) AS si FROM public.seasonality_input WHERE plant_id = 'HZL_DEMO_01') SELECT s.material_id || '|HZL_DEMO_01' AS series_id, c.ds, COALESCE(k.q, 0) AS net_consumption, s.material_type, CASE WHEN sh.ds IS NULL THEN 0 ELSE 1 END AS shutdown_day, COALESCE(mt.q, 0) AS planned_maintenance_qty, COALESCE(se.si, 1) AS season_index FROM SER s CROSS JOIN CAL c LEFT JOIN CONS k ON k.material_id = s.material_id AND k.ds = c.ds LEFT JOIN MAINT mt ON mt.material_id = s.material_id AND mt.ds = c.ds LEFT JOIN SHD sh ON sh.ds = c.ds LEFT JOIN SEAS se ON se.material_group = s.material_group AND se.calendar_month_no = EXTRACT(MONTH FROM c.ds)::int ORDER BY 1,2
```

### future (known covariates 2026)
```sql
WITH MV AS (SELECT material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_001 WHERE plant_id = 'HZL_DEMO_01' AND movement_type IN (261,262) UNION ALL SELECT material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_002 WHERE plant_id = 'HZL_DEMO_01' AND movement_type IN (261,262) UNION ALL SELECT material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_003 WHERE plant_id = 'HZL_DEMO_01' AND movement_type IN (261,262)), SER AS (SELECT m.material_id, m.material_type, m.material_group FROM public.dim_material m JOIN public.inventory_classification i ON i.material_id = m.material_id AND i.plant_id = 'HZL_DEMO_01' WHERE m.material_type IN ('ZSPR','ZSPN') AND i.movement_class IN ('ACTIVE','SLOW_MOVING')), CAL AS (SELECT d::date AS ds FROM generate_series('2026-01-01'::date, '2026-12-31'::date, interval '1 day') d), CONS AS (SELECT material_id, posting_date::date AS ds, SUM(CASE WHEN movement_type = 261 THEN quantity ELSE -quantity END) AS q FROM MV GROUP BY 1,2), MAINT AS (SELECT fr.material_id, mo.requirement_date::date AS ds, SUM(fr.required_qty) AS q FROM public.fact_maintenance_requirement fr JOIN public.dim_maintenance_order mo ON mo.maintenance_order_id = fr.maintenance_order_id JOIN public.dim_equipment eq ON eq.equipment_id = mo.equipment_id WHERE eq.plant_id = 'HZL_DEMO_01' GROUP BY 1,2), SHD AS (SELECT DISTINCT c.ds FROM CAL c JOIN public.dim_shutdown_event e ON e.plant_id = 'HZL_DEMO_01' AND c.ds BETWEEN e.planned_start_date::date AND e.planned_end_date::date), SEAS AS (SELECT material_group, calendar_month_no, COALESCE(NULLIF(manual_override_index,'')::numeric, season_index_derived) AS si FROM public.seasonality_input WHERE plant_id = 'HZL_DEMO_01') SELECT s.material_id || '|HZL_DEMO_01' AS series_id, c.ds, s.material_type, CASE WHEN sh.ds IS NULL THEN 0 ELSE 1 END AS shutdown_day, COALESCE(mt.q, 0) AS planned_maintenance_qty, COALESCE(se.si, 1) AS season_index FROM SER s CROSS JOIN CAL c LEFT JOIN MAINT mt ON mt.material_id = s.material_id AND mt.ds = c.ds LEFT JOIN SHD sh ON sh.ds = c.ds LEFT JOIN SEAS se ON se.material_group = s.material_group AND se.calendar_month_no = EXTRACT(MONTH FROM c.ds)::int ORDER BY 1,2
```
