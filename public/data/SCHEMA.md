# SCHEMA v5 - public/data

Source: **Neon (neondb.public)** read through **Context Flow**. Plant HZL_DEMO_01, material types ZSPR / ZSPN only. Data as of **2025-12-31**. Generated 2026-12-13 14:15 IST.

> Working demo on synthetic data. Source: Neon (neondb.public) read through Context Flow. PR, mail, push and HZL environment items: Simulated - not connected. Not actual Hindustan Zinc or Vedanta performance.

Conventions: dates YYYY-MM-DD; missing = null; every quantity row carries `uom`; INR fields end in `_inr`; fiscal year Apr-Mar (FY2025-26 = Apr 2025 - Mar 2026), halves H1 Apr-Sep, H2 Oct-Mar. Files with `columns`+`rows` arrays are columnar (row = values in `columns` order). Idle-day classes: Active 0-90, SM 91-180, NM 181-365, Obsolete >365. Overstock = available > 1.5 x max stock; excess = available - max, on overstock items only. Values marked * are assumed - HZL to confirm.

## materials.json

- **Purpose:** Material master with stock position and rule-based classification.
- **Grain:** one row per material (ZSPR/ZSPN), plant HZL_DEMO_01; 5 codes have no stock row (has_stock=0, in_totals=0)
- **Rows:** 97 (111629 bytes)
- **Source tables:** Neon neondb.public: dim_material, inventory_classification, material_plant_classification, ref_material_group
- **Caveats:** Rule class uses idle days (Active 0-90, SM 91-180, NM 181-365, Obs >365); rules beat source flags, differences in quality.json. Overstock = available > 1.5 x max; excess = available - max on overstock items only. No-stock codes are excluded from every total.

| field | type | unit |
|---|---|---|
| plant_id | string |  |
| material_id | string |  |
| material_description | string |  |
| material_type | string |  |
| material_group | string |  |
| material_subgroup | string |  |
| uom | string |  |
| unit_cost_inr | number | INR/uom |
| criticality | string |  |
| insurance_spare_flag | string |  |
| shutdown_material_flag | string |  |
| repairable_flag | string |  |
| active_flag | string |  |
| storage_location_id | string |  |
| has_stock | number |  |
| in_totals | number |  |
| available_qty | number | uom |
| inventory_value_inr | number | INR |
| last_consumption_date | string |  |
| days_since_last_consumption | number |  |
| days_on_hand | number |  |
| movement_class_rule | string |  |
| source_movement_class | string |  |
| rule_status | string |  |
| source_inventory_status | string |  |
| safety_stock_qty | number | uom |
| reorder_point_qty | number | uom |
| max_stock_qty | number | uom |
| overstock_threshold_qty | number | uom |
| rule_overstock | number |  |
| excess_qty | number | uom |
| excess_value_inr | number | INR |
| abc_class | string |  |
| xyz_class | string |  |
| plant_demand_class | string |  |
| forecast_method | string |  |
| min_order_qty | number |  |
| order_multiple | number |  |
| planned_delivery_days | number |  |
| trailing_12m_demand_qty | number | uom |
| obsolete_since_date | string |  |
| first_use_date | string |  |
| status_note | string |  |

## inventory_summary.json

- **Purpose:** Inventory position summary by type, group, criticality, rule class and status.
- **Grain:** type x group x criticality x rule class x rule status x uom (quantities never added across uoms)
- **Rows:** 62 (17599 bytes)
- **Source tables:** Neon neondb.public: inventory_classification, dim_material, ref_material_group
- **Caveats:** Stock-row materials only; no-stock codes excluded. Quantities are per uom; use value_inr to add across rows.

| field | type | unit |
|---|---|---|
| plant_id | string |  |
| material_type | string |  |
| material_group | string |  |
| criticality | string |  |
| movement_class_rule | string |  |
| inventory_status_rule | string |  |
| uom | string |  |
| materials | number |  |
| available_qty | number | uom |
| value_inr | number | INR |
| excess_qty | number | uom |
| excess_value_inr | number | INR |

## stock_wh.json

- **Purpose:** Stock by warehouse (storage location) with type, group and rule class.
- **Grain:** warehouse x type x group x uom x rule class
- **Rows:** 45 (9976 bytes)
- **Source tables:** Neon neondb.public: inventory_classification, dim_storage_location
- **Caveats:** Each material sits in exactly one storage location in the source.

| field | type | unit |
|---|---|---|
| plant_id | string |  |
| warehouse_id | string |  |
| material_type | string |  |
| material_group | string |  |
| uom | string |  |
| movement_class_rule | string |  |
| materials | number |  |
| available_qty | number | uom |
| value_inr | number | INR |

## obsolete_since.json

- **Purpose:** Materials obsolete by source date or by idle-day rule, with the fiscal year they became obsolete.
- **Grain:** one row per material that is obsolete by either source obsolete_since_date or the >365 idle-day rule
- **Rows:** 12 (4828 bytes)
- **Source tables:** Neon neondb.public: dim_material (obsolete_since_date), inventory_classification
- **Caveats:** obsolete_since_date is blank for materials that are obsolete only by the idle-day rule; those have null fiscal year (HZL to confirm obsolete-since date*).

| field | type | unit |
|---|---|---|
| plant_id | string |  |
| material_id | string |  |
| material_type | string |  |
| material_group | string |  |
| uom | string |  |
| obsolete_since_date | string |  |
| obsolete_since_fy | string |  |
| obsolete_since_half | string |  |
| days_since_last_consumption | number |  |
| movement_class_rule | string |  |
| source_movement_class | string |  |
| available_qty | number | uom |
| inventory_value_inr | number | INR |
| has_stock | number |  |

## insurance.json

- **Purpose:** Insurance spares (insurance_spare_flag = Y) with stock vs safety stock.
- **Grain:** one row per insurance-spare material
- **Rows:** 3 (1152 bytes)
- **Source tables:** Neon neondb.public: dim_material (insurance_spare_flag), inventory_classification
- **Caveats:** Flag taken as in source; vital/insurance availability KPI uses stock_at_or_above_ss.

| field | type | unit |
|---|---|---|
| plant_id | string |  |
| material_id | string |  |
| material_description | string |  |
| material_type | string |  |
| material_group | string |  |
| uom | string |  |
| criticality | string |  |
| available_qty | number | uom |
| safety_stock_qty | number | uom |
| inventory_value_inr | number | INR |
| storage_location_id | string |  |
| has_stock | number |  |
| stock_at_or_above_ss | number |  |

## dims.json

- **Purpose:** Reference dimensions for filters: plant, group, type, criticality, movement class, PR type, warehouse, supplier, fiscal calendar.
- **Grain:** one row per dimension member (kind, code)
- **Rows:** 116 (13532 bytes)
- **Source tables:** Neon neondb.public: dim_plant, ref_material_group, category_map, ref_criticality, ref_movement_class, dim_pr_type, dim_storage_location, ref_storage_location_type, dim_supplier, ref_supplier_category, ref_movement_type, ref_fiscal_month
- **Caveats:** Only plant HZL_DEMO_01 is kept; types limited to ZSPR/ZSPN. Attribute meaning by kind: PLANT: attr1=plant type, attr2=region label; GROUP: attr1=base uom, attr2=proposed category | mapping status; CRITICALITY: attr1=service level %; MOVEMENT_CLASS: attr1=NM/SM code; PR_TYPE: attr1=shutdown driven, attr2=note; STORAGE_LOCATION: attr1=location code, attr2=critical store flag; SUPPLIER: attr1=category, attr2=std lead days|on-time|quality; SUPPLIER_CATEGORY: attr1=min lead days, attr2=max lead days; MOVEMENT_TYPE: name=stock effect; FISCAL_MONTH: name=fiscal year, attr1=fiscal month, attr2=growth pct

| field | type | unit |
|---|---|---|
| kind | string |  |
| code | string |  |
| name | string |  |
| attr1 | string |  |
| attr2 | string |  |

## categories.json

- **Purpose:** Proposed business categories above material groups (hierarchy: warehouse > category > group > material).
- **Grain:** one row per material group
- **Rows:** 12 (3189 bytes)
- **Source tables:** Neon neondb.public: category_map, ref_material_group, dim_material
- **Caveats:** Categories are PROPOSED in the source (mapping_status) and need HZL confirmation*.

| field | type | unit |
|---|---|---|
| warehouse_level | string |  |
| category | string |  |
| material_group | string |  |
| base_uom | string |  |
| mapping_status | string |  |
| materials | number |  |
| stock_value_inr | number | INR |
| note | string |  |

## kpis.json

- **Purpose:** Monthly inventory KPIs for plant HZL_DEMO_01 (simulated baseline figures).
- **Grain:** month x kpi_code
- **Rows:** 1046 (396689 bytes)
- **Source tables:** Neon neondb.public: inventory_kpi_monthly
- **Label:** Simulated baseline - see disclaimer column
- **Caveats:** Source scenario is SIMULATED_BASELINE; not actual performance. Ratios are not summable across months.

| field | type | unit |
|---|---|---|
| posting_month | string |  |
| snapshot_date | string |  |
| fiscal_year | string |  |
| fiscal_month | number |  |
| fiscal_half | string |  |
| plant_id | string |  |
| kpi_code | string |  |
| kpi_value | number | see uom |
| uom | string |  |
| scenario | string |  |
| disclaimer | string |  |

## reorder.json

- **Purpose:** Source reorder recommendations (rule-based, as of the data date).
- **Grain:** one row per recommendation
- **Rows:** 63 (41804 bytes)
- **Source tables:** Neon neondb.public: reorder_recommendation
- **Caveats:** Recommendations are the source's own; Insights ticket recomputes PR timing.

| field | type | unit |
|---|---|---|
| recommendation_id | string |  |
| as_of_date | string |  |
| material_id | string |  |
| plant_id | string |  |
| uom | string |  |
| available_qty | number | uom |
| open_pr_qty | number | uom |
| open_po_qty | number | uom |
| safety_stock_qty | number |  |
| reorder_point_qty | number |  |
| max_stock_qty | number |  |
| min_order_qty | number |  |
| order_multiple | number |  |
| recommended_pr_date | string |  |
| recommended_qty | number | uom |
| estimated_value_inr | number | INR |
| priority | string |  |
| recommendation_reason | string |  |
| shutdown_id | string |  |
| shutdown_material_flag | string |  |

## plan_vs_actual.json

- **Purpose:** Business plan vs actual PO and GR value by month, group and type. Variance = Plan - PO (positive = under plan).
- **Grain:** month x group x type x shutdown_driven
- **Rows:** 687 (250777 bytes)
- **Source tables:** Neon neondb.public: business_plan_vs_actual
- **Caveats:** Values in INR. Variance recomputed as plan - PO; 0 rows differ from source variance by >1 INR (reported).

| field | type | unit |
|---|---|---|
| calendar_month | string |  |
| fiscal_year | string |  |
| plant_id | string |  |
| material_group | string |  |
| material_type | string |  |
| shutdown_driven | string |  |
| plan_basis_value_inr | number |  |
| manual_override_inr | string |  |
| plan_value_inr | number | INR |
| actual_po_value_inr | number | INR |
| actual_gr_value_inr | number | INR |
| variance_inr | number | INR |
| variance_pct | number | % |
| uom | string |  |

## consumption_daily.json

- **Purpose:** Daily net consumption per material (movement 261 minus 262), 0 on days with none.
- **Grain:** material x calendar day, dense from first to last date
- **Rows:** 134412 (5678310 bytes)
- **Source tables:** Neon neondb.public: fact_material_movement_part_001..003 (all parts), dim_material
- **Caveats:** Net = 261 issues - 262 reversals. 262 stored as a positive quantity in the source. Parts UNION ALL; plant HZL_DEMO_01 only. Columnar layout: columns + rows arrays.

| field | type | unit |
|---|---|---|
| material_id | string |  |
| posting_date | string |  |
| net_qty | number | uom |
| issue_261_qty | number | uom |
| reversal_262_qty | number | uom |
| uom | string |  |

## prs.json

- **Purpose:** Purchase requisitions with type, status, dates and shutdown link.
- **Grain:** one row per PR item
- **Rows:** 1978 (1064184 bytes)
- **Source tables:** Neon neondb.public: fact_purchase_requisition, fact_purchase_requisition_v2, dim_pr_type, dim_material
- **Label:** Simulated - not connected
- **Caveats:** PR data in this demo: Simulated - not connected. shutdown_pr=1 when the PR has an explicit shutdown id or an inferred one (v2 table). ZSPR PR type is shutdown-driven only 'Partly' in the PR-type reference; inferred links are marked.

| field | type | unit |
|---|---|---|
| pr_number | string |  |
| pr_item | string |  |
| pr_type | string |  |
| pr_type_shutdown_driven | string |  |
| shutdown_pr | number |  |
| shutdown_link_id | string |  |
| shutdown_link_basis | string |  |
| material_id | string |  |
| plant_id | string |  |
| request_date | string |  |
| approval_date | string |  |
| required_date | string |  |
| fiscal_year | string |  |
| fiscal_half | string |  |
| requested_qty | number | uom |
| approved_qty | number | uom |
| uom | string |  |
| unit_cost_inr | number | INR/uom |
| priority | string |  |
| status | string |  |
| stock_plus_on_order_qty | number |  |
| reorder_point_at_request | number |  |

## pos.json

- **Purpose:** Purchase orders with promised dates and goods-receipt totals.
- **Grain:** one row per PO item
- **Rows:** 1938 (994522 bytes)
- **Source tables:** Neon neondb.public: fact_purchase_order, fact_purchase_requisition, fact_goods_receipt, dim_supplier
- **Caveats:** requested_qty is the PR quantity the PO covers (the source PO table has no separate ordered quantity). Open qty = requested - received for OPEN/OPEN_DELAYED.

| field | type | unit |
|---|---|---|
| po_number | string |  |
| po_item | string |  |
| pr_number | string |  |
| pr_item | string |  |
| material_id | string |  |
| plant_id | string |  |
| pr_type | string |  |
| supplier_id | string |  |
| supplier_category | string |  |
| po_date | string |  |
| promised_delivery_date | string |  |
| status | string |  |
| expedited_flag | string |  |
| uom | string |  |
| requested_qty | number | uom |
| received_qty | number | uom |
| open_qty | number | uom |
| unit_price_inr | number | INR/uom |
| po_value_inr | number | INR |
| open_value_inr | number | INR |
| first_gr_date | string |  |
| last_gr_date | string |  |

## grs.json

- **Purpose:** Goods receipts against POs.
- **Grain:** one row per GR item
- **Rows:** 1986 (470278 bytes)
- **Source tables:** Neon neondb.public: fact_goods_receipt, fact_purchase_order, fact_purchase_requisition
- **Caveats:** Receipts can be partial (status PARTIAL).

| field | type | unit |
|---|---|---|
| gr_number | string |  |
| gr_item | string |  |
| po_number | string |  |
| po_item | string |  |
| material_id | string |  |
| posting_date | string |  |
| fiscal_year | string |  |
| received_qty | number | uom |
| rejected_qty | number | uom |
| uom | string |  |
| status | string |  |

## lead_times.json

- **Purpose:** Observed lead time per material and per material-supplier: PO date to last GR date, mean and spread.
- **Grain:** material x supplier (level=material_supplier) and material (level=material)
- **Rows:** 862 (246295 bytes)
- **Source tables:** Neon neondb.public: fact_purchase_order, fact_goods_receipt, fact_purchase_requisition
- **Caveats:** Only POs with at least one GR. std is 0 when a single PO. planned_delivery_days is the master value for comparison.

| field | type | unit |
|---|---|---|
| level | string |  |
| material_id | string |  |
| supplier_id | string |  |
| po_count | number |  |
| po_to_gr_mean_days | number | days |
| po_to_gr_std_days | number | days |
| po_to_gr_min_days | number |  |
| po_to_gr_max_days | number |  |
| pr_to_po_mean_days | number |  |
| promised_mean_days | number |  |
| late_mean_days | number |  |
| planned_delivery_days | number |  |

## open_pos.json

- **Purpose:** Open purchase orders with promised dates (OPEN and OPEN_DELAYED).
- **Grain:** one row per open PO item
- **Rows:** 52 (15450 bytes)
- **Source tables:** Neon neondb.public: fact_purchase_order, fact_goods_receipt
- **Caveats:** promised_overdue_days counts days past the promised date as of the data date.

| field | type | unit |
|---|---|---|
| po_number | string |  |
| po_item | string |  |
| material_id | string |  |
| supplier_id | string |  |
| po_date | string |  |
| promised_delivery_date | string |  |
| status | string |  |
| promised_overdue_days | number | days |
| uom | string |  |
| requested_qty | number |  |
| received_qty | number |  |
| open_qty | number | uom |
| open_value_inr | number | INR |

## pipeline.json

- **Purpose:** Per material: stock, open PO and open PR (approved, no PO yet) pipeline with promised dates.
- **Grain:** one row per material
- **Rows:** 97 (29282 bytes)
- **Source tables:** Neon neondb.public: fact_purchase_order, fact_purchase_requisition, fact_goods_receipt, inventory_classification
- **Caveats:** Open PR = APPROVED PR item with no PO. Cancelled PRs excluded. Pipeline qty in material uom.

| field | type | unit |
|---|---|---|
| material_id | string |  |
| uom | string |  |
| available_qty | number | uom |
| has_stock | number |  |
| open_po_lines | number |  |
| open_po_qty | number | uom |
| open_po_value_inr | number | INR |
| next_promised_date | string |  |
| last_promised_date | string |  |
| overdue_po_lines | number |  |
| open_pr_lines | number |  |
| open_pr_qty | number | uom |
| pipeline_qty | number | uom |
| stock_plus_pipeline_qty | number | uom |

## shutdowns.json

- **Purpose:** Planned/completed plant shutdown events 2022-2026.
- **Grain:** one row per shutdown event
- **Rows:** 10 (2465 bytes)
- **Source tables:** Neon neondb.public: dim_shutdown_event, fact_shutdown_schedule
- **Caveats:** planned_material_qty_lines sums quantities across uoms, so it is a line-size indicator only, not a physical quantity.

| field | type | unit |
|---|---|---|
| shutdown_id | string |  |
| plant_id | string |  |
| planned_start_date | string |  |
| planned_end_date | string |  |
| status | string |  |
| equipment_count | number |  |
| material_lines | number |  |
| planned_material_qty_lines | number |  |
| duration_days | number | days |
| year | number |  |

## shutdown_items.json

- **Purpose:** Materials planned per shutdown and equipment.
- **Grain:** one row per shutdown x equipment x material
- **Rows:** 172 (18680 bytes)
- **Source tables:** Neon neondb.public: fact_shutdown_schedule, dim_shutdown_event
- **Caveats:** Planned quantities for shutdowns, including the 2026 events (PLANNED status).

| field | type | unit |
|---|---|---|
| shutdown_id | string |  |
| equipment_id | string |  |
| material_id | string |  |
| required_qty | number | uom |
| uom | string |  |

## shutdown_pr_type.json

- **Purpose:** PR counts by PR type, source shutdown-driven flag, shutdown link and fiscal year (shutdown flag x PR type).
- **Grain:** pr_type x source flag x shutdown_pr x status x fiscal year
- **Rows:** 38 (4918 bytes)
- **Source tables:** Neon neondb.public: fact_purchase_requisition, fact_purchase_requisition_v2, dim_pr_type
- **Label:** Simulated - not connected
- **Caveats:** PR data: Simulated - not connected. Reports where the PR-type flag and the shutdown link disagree.

| field | type | unit |
|---|---|---|
| pr_type | string |  |
| pr_type_shutdown_driven | string |  |
| shutdown_pr | number |  |
| status | string |  |
| fiscal_year | string |  |
| pr_count | number |  |

## seasonality.json

- **Purpose:** Seasonal index per material group and calendar month (derived, with manual override where set).
- **Grain:** material group x calendar month number (12 per group)
- **Rows:** 144 (50227 bytes)
- **Source tables:** Neon neondb.public: seasonality_input
- **Caveats:** Index normalised to mean 1.0 by group; basis text states the derivation. Known for all months incl. 2026, so usable as a known covariate.

| field | type | unit |
|---|---|---|
| plant_id | string |  |
| material_group | string |  |
| calendar_month_no | number |  |
| season_index_derived | number |  |
| manual_override_index | string |  |
| basis | string |  |
| season_index_used | number |  |
| index_source | string |  |

## seasonality_monthly.json

- **Purpose:** Season, trend and expected-level factors per group and month, incl. forecast-period flag.
- **Grain:** material group x month
- **Rows:** 720 (150769 bytes)
- **Source tables:** Neon neondb.public: seasonality_monthly
- **Caveats:** is_forecast_period=Y rows are future months in the source.

| field | type | unit |
|---|---|---|
| plant_id | string |  |
| material_group | string |  |
| calendar_month | string |  |
| calendar_month_no | number |  |
| season_factor | number |  |
| trend_factor | number |  |
| expected_level_factor | number |  |
| is_forecast_period | string |  |

## maintenance.json

- **Purpose:** Maintenance-order material requirements with equipment and its criticality.
- **Grain:** one row per maintenance order x material
- **Rows:** 1498 (631706 bytes)
- **Source tables:** Neon neondb.public: fact_maintenance_requirement, dim_maintenance_order, dim_equipment
- **Caveats:** planned_maintenance_qty for forecasting = sum of required_qty by material and requirement_date.

| field | type | unit |
|---|---|---|
| maintenance_order_id | string |  |
| equipment_id | string |  |
| equipment_type | string |  |
| equipment_criticality | string |  |
| maintenance_type | string |  |
| planned_start_date | string |  |
| planned_end_date | string |  |
| requirement_date | string |  |
| planned_month | string |  |
| fiscal_year | string |  |
| priority | string |  |
| material_id | string |  |
| required_qty | number | uom |
| uom | string |  |
| pr_type | string |  |
| status | string |  |

## equipment.json

- **Purpose:** Equipment list with criticality (for material AND equipment criticality scoring).
- **Grain:** one row per equipment
- **Rows:** 24 (3848 bytes)
- **Source tables:** Neon neondb.public: dim_equipment

| field | type | unit |
|---|---|---|
| equipment_id | string |  |
| plant_id | string |  |
| equipment_type | string |  |
| criticality | string |  |
| commission_date | string |  |
| active_flag | string |  |

## projects.json

- **Purpose:** Project material requirements on their due dates (kept separate from run-rate demand).
- **Grain:** one row per project x material
- **Rows:** 12 (2478 bytes)
- **Source tables:** Neon neondb.public: fact_project_requirement
- **Label:** Synthetic demo data
- **Caveats:** Source rows are synthetic demo data (data_origin SYNTHETIC).

| field | type | unit |
|---|---|---|
| project_id | string |  |
| project_name | string |  |
| plant_id | string |  |
| material_id | string |  |
| required_qty | number | uom |
| uom | string |  |
| required_date | string |  |
| fiscal_year | string |  |

## rop_history.json

- **Purpose:** History of reorder-point changes per material.
- **Grain:** one row per ROP change
- **Rows:** 151 (49372 bytes)
- **Source tables:** Neon neondb.public: fact_rop_change_history
- **Label:** Synthetic demo data
- **Caveats:** Source rows are synthetic demo data.

| field | type | unit |
|---|---|---|
| material_id | string |  |
| plant_id | string |  |
| change_date | string |  |
| fiscal_year | string |  |
| mrp_type | string |  |
| old_reorder_point_qty | number | uom |
| new_reorder_point_qty | number | uom |
| change_pct | number | % |
| avg_daily_demand_at_change | number |  |
| lead_time_days | number | days |
| change_reason | string |  |
| uom | string |  |

## budgets.json

- **Purpose:** Consumption and PR budgets vs actual by month, group and type (CY2024-CY2025).
- **Grain:** month x group x type
- **Rows:** 572 (169416 bytes)
- **Source tables:** Neon neondb.public: budget_consumption_pr
- **Label:** Synthetic demo data
- **Caveats:** Warehouse level and material level are not available in this table (N/A). Source rows are synthetic demo data.

| field | type | unit |
|---|---|---|
| calendar_month | string |  |
| calendar_year | number |  |
| fiscal_year | string |  |
| plant_id | string |  |
| material_group | string |  |
| material_type | string |  |
| consumption_budget_inr | number | INR |
| actual_consumption_inr | number | INR |
| pr_budget_inr | number | INR |
| actual_pr_inr | number | INR |
| uom | string |  |

## initiatives.json

- **Purpose:** HZL-led initiatives that moved inventory (to be netted out of variable pay).
- **Grain:** one row per initiative x material impact
- **Rows:** 9 (2116 bytes)
- **Source tables:** Neon neondb.public: fact_hzl_initiative
- **Label:** Synthetic demo data
- **Caveats:** Source rows are synthetic demo data.

| field | type | unit |
|---|---|---|
| initiative_id | string |  |
| initiative_name | string |  |
| plant_id | string |  |
| material_id | string |  |
| effective_date | string |  |
| effect | string |  |
| inventory_value_impact_inr | number | INR |

## stock_history.json

- **Purpose:** Month-end stock snapshots per material (history for month-end KPIs and baselines).
- **Grain:** material x month-end
- **Rows:** 4416 (642812 bytes)
- **Source tables:** Neon neondb.public: fact_inventory_snapshot_part_001..004 (all parts), dim_material
- **Caveats:** Value = closing_qty x current unit cost.

| field | type | unit |
|---|---|---|
| snapshot_date | string |  |
| fiscal_year | string |  |
| material_id | string |  |
| material_group | string |  |
| material_type | string |  |
| criticality | string |  |
| storage_location_id | string |  |
| uom | string |  |
| closing_qty | number | uom |
| blocked_qty | number |  |
| quality_inspection_qty | number |  |
| reserved_qty | number |  |
| in_transit_qty | number |  |
| on_order_qty | number |  |
| backorder_qty | number |  |
| demand_qty | number |  |
| unit_cost_inr | number | INR/uom |
| value_inr | number | INR |

## quality.json

- **Purpose:** Rules-vs-flags mismatches and data-quality findings.
- **Grain:** one row per mismatch (in ruleVsFlagMismatches)
- **Rows:** 3 (525 bytes)
- **Source tables:** Neon neondb.public: inventory_classification, dim_material
- **Caveats:** Rule results are used in all files; source flags kept alongside.

| field | type | unit |
|---|---|---|
| kind | string |  |
| material_id | string |  |
| rule | string |  |
| source_flag | string |  |
| days_idle | number | days |

## manifest.json

Written last: generatedAt, asOf, dataLabel, disclaimer, lastRefresh, nextRefresh (06:00 IST daily*), checks and the file list with row counts and sources.
