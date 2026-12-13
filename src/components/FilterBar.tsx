import { useMemo } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../data/context';
import { distinct } from '../data/selectors';
import { EMPTY_FILTERS, type Filters } from '../data/types';

const Sel = ({ id, label, value, opts, onChange }: { id: string; label: string; value: string; opts: { v: string; l: string }[]; onChange: (v: string) => void }) => (
  <div className="flex flex-col gap-1 min-w-0">
    <label className="label" htmlFor={id}>{label}</label>
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">All</option>
      {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
    </select>
  </div>
);

const short = (s: string) => s.replace('HZL_DEMO_01_', '');

/** Global filters kept in the URL. Order of drill-down: warehouse > category > group > material, then the rest. */
export function FilterBar() {
  const { materials, categories, dims, filters: f, setFilters, active, filtered } = useApp();
  const o = useMemo(() => {
    const catOf = new Map(categories.map((c) => [c.material_group, c.category]));
    const stock = materials.filter((m) => m.has_stock === 1);
    const grpPool = stock.filter((m) => (!f.wh || m.storage_location_id === f.wh) && (!f.cat || catOf.get(m.material_group) === f.cat));
    const matPool = grpPool.filter((m) => !f.grp || m.material_group === f.grp);
    return {
      wh: distinct(stock, 'storage_location_id').map((v) => ({ v, l: short(v) })),
      cat: distinct(categories, 'category').map((v) => ({ v, l: v })),
      grp: distinct(grpPool, 'material_group').map((v) => ({ v, l: v })),
      mat: matPool.map((m) => ({ v: m.material_id, l: `${m.material_id} ${m.material_description}` })),
      type: ['ZSPR', 'ZSPN'].map((v) => ({ v, l: v })),
      crit: distinct(stock, 'criticality').map((v) => ({ v, l: v })),
      cls: distinct(stock, 'movement_class_rule').map((v) => ({ v, l: v.replace('_', ' ') })),
      shut: [{ v: 'Y', l: 'Shutdown material' }, { v: 'N', l: 'Not shutdown' }],
      prt: dims.filter((d) => d.kind === 'PR_TYPE').map((d) => ({ v: d.code, l: `${d.code} ${d.name ?? ''}`.trim() })),
    };
  }, [materials, categories, dims, f.wh, f.cat, f.grp]);
  const set = (k: keyof Filters) => (v: string) => {
    const next: Partial<Filters> = { [k]: v };
    if (k === 'wh' || k === 'cat') { next.grp = ''; next.mat = ''; }
    if (k === 'grp') next.mat = '';
    setFilters(next);
  };
  return (
    <section aria-label="Filters" className="panel p-4 no-print">
      <div className="flex items-center justify-between gap-2 mb-3">
        <p className="text-sm"><strong>HZL_DEMO_01</strong> <span className="text-muted">- single plant, so no plant filter. {active ? `${filtered.length} of ${materials.length} materials match.` : `${materials.length} materials.`}</span></p>
        {active && <button className="btn btn-sm" onClick={() => setFilters({ ...EMPTY_FILTERS })}><X size={14} aria-hidden /> Clear filters</button>}
      </div>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
        <Sel id="f-wh" label="Warehouse" value={f.wh} opts={o.wh} onChange={set('wh')} />
        <Sel id="f-cat" label="Category (proposed*)" value={f.cat} opts={o.cat} onChange={set('cat')} />
        <Sel id="f-grp" label="Material group" value={f.grp} opts={o.grp} onChange={set('grp')} />
        <Sel id="f-mat" label="Material" value={f.mat} opts={o.mat} onChange={set('mat')} />
        <Sel id="f-type" label="Material type" value={f.type} opts={o.type} onChange={set('type')} />
        <Sel id="f-crit" label="Criticality" value={f.crit} opts={o.crit} onChange={set('crit')} />
        <Sel id="f-cls" label="Movement class" value={f.cls} opts={o.cls} onChange={set('cls')} />
        <Sel id="f-shut" label="Shutdown" value={f.shut} opts={o.shut} onChange={set('shut')} />
        <Sel id="f-prt" label="PR type" value={f.prt} opts={o.prt} onChange={set('prt')} />
      </div>
    </section>
  );
}
