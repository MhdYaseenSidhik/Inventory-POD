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
