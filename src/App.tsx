import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  EMOJI, STATUS, TYPES, filterProperties, leaseAlerts, normalizeProperty, portfolioStats, validateProperty,
  type Filter, type Property, type PropType, type SortKey, type Status
} from './domain';
import { SEED } from './seed';

const KEY = 'rentora_v2';
const eur = (n: number) => `€${n.toLocaleString('sr-RS')}`;
const fmtDate = (d: string) => new Date(d).toLocaleDateString('sr-RS');

type Modal =
  | { mode: 'add' }
  | { mode: 'edit' | 'detail' | 'delete'; id: string }
  | null;

function load(): Property[] {
  try { const d = localStorage.getItem(KEY); return d ? JSON.parse(d) : SEED; } catch { return SEED; }
}

export default function App() {
  const [properties, setProperties] = useState<Property[]>(load);
  const [filter, setFilter] = useState<Filter>({ status: 'all', type: 'all', query: '', sort: 'newest' });
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState('');

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(properties)); } catch { /* privatni režim */ } }, [properties]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);

  const stats = useMemo(() => portfolioStats(properties), [properties]);
  const alerts = useMemo(() => leaseAlerts(properties), [properties]);
  const list = useMemo(() => filterProperties(properties, filter), [properties, filter]);
  const current = modal && modal.mode !== 'add' ? properties.find(p => p.id === modal.id) : undefined;

  const save = (data: Property, isNew: boolean) => {
    setProperties(ps => (isNew ? [data, ...ps] : ps.map(p => (p.id === data.id ? data : p))));
    setToast(isNew ? '✓ Nekretnina dodata' : '✓ Izmene sačuvane');
    setModal(null);
  };
  const remove = (id: string) => {
    setProperties(ps => ps.filter(p => p.id !== id));
    setToast('Nekretnina obrisana.');
    setModal(null);
  };

  const statuses: (Status | 'all')[] = ['all', 'available', 'rented', 'maintenance'];
  const types: (PropType | 'all')[] = ['all', 'apartment', 'house', 'studio', 'room', 'commercial'];

  return (
    <>
      <nav>
        <span className="logo">Rent<span>ora</span></span>
        <div className="nav-right">
          <span className="nav-stat">{stats.rented} iznajmljenih · {eur(stats.monthlyRevenue)}/mes</span>
          <button className="nav-btn" onClick={() => setModal({ mode: 'add' })}>+ Nova nekretnina</button>
        </div>
      </nav>

      <div className="hero-strip">
        <div className="hero-label">Upravljanje nekretninama</div>
        <h1 className="hero-title">Vaš portfolio,<br />organizovan.</h1>
        <p className="hero-sub">Pratite sve nekretnine, stanare, ugovore i prihode. Sve se čuva lokalno u vašem browseru.</p>
        <div className="stats-row">
          {[
            { n: stats.total, l: 'Ukupno' },
            { n: `${stats.occupancyRate}%`, l: 'Popunjenost' },
            { n: eur(stats.monthlyRevenue), l: 'Mesečni prihod' },
            { n: eur(stats.vacancyLoss), l: 'Propušteno (prazne)' }
          ].map(x => <div key={x.l}><div className="stat-num">{x.n}</div><div className="stat-label">{x.l}</div></div>)}
        </div>
        {alerts.length > 0 && (
          <div style={{ marginTop: 22, color: '#1f1f1f' }}>
            {alerts.map(a => {
              const txt = a.kind === 'expired' ? `ugovor je istekao pre ${-a.days!} dana`
                : a.kind === 'expiring' ? `ugovor ističe za ${a.days} dana` : 'iznajmljeno, ali nema datuma kraja ugovora';
              const color = a.kind === 'expired' ? '#c0392b' : a.kind === 'expiring' ? '#b7791f' : '#6b7280';
              return (
                <div key={a.property.id} className="alert-row" style={{ borderLeftColor: color }}
                  onClick={() => setModal({ mode: 'detail', id: a.property.id })}>
                  ⚠️ <b>{a.property.name}</b> <span style={{ color }}>{txt}</span>
                  {a.property.tenant && <span style={{ marginLeft: 'auto', color: '#888' }}>👤 {a.property.tenant}</span>}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="content">
        <div className="filter-bar">
          <div className="chip-group">
            {statuses.map(s => (
              <button key={s} className={`filter-btn ${filter.status === s ? 'active' : ''}`}
                onClick={() => setFilter(f => ({ ...f, status: s }))}>{s === 'all' ? 'Sve' : STATUS[s].label}</button>
            ))}
          </div>
          <div className="divider" />
          <div className="chip-group">
            {types.map(t => (
              <button key={t} className={`filter-btn ${filter.type === t ? 'active' : ''}`}
                onClick={() => setFilter(f => ({ ...f, type: t }))}>{t === 'all' ? 'Sve vrste' : TYPES[t]}</button>
            ))}
          </div>
          <input className="search-input" placeholder="🔍 Pretraži..." value={filter.query}
            onChange={e => setFilter(f => ({ ...f, query: e.target.value }))} />
          <select className="sort-select" value={filter.sort} onChange={e => setFilter(f => ({ ...f, sort: e.target.value as SortKey }))}>
            <option value="newest">Najnovije</option>
            <option value="rent-asc">Najam: rastuće</option>
            <option value="rent-desc">Najam: opadajuće</option>
            <option value="sqm">Površina</option>
          </select>
          <button className="add-btn-bar" onClick={() => setModal({ mode: 'add' })}>+ Dodaj</button>
        </div>

        <div className="grid">
          {list.length ? list.map(p => (
            <PropertyCard key={p.id} p={p}
              onOpen={() => setModal({ mode: 'detail', id: p.id })}
              onEdit={() => setModal({ mode: 'edit', id: p.id })}
              onDelete={() => setModal({ mode: 'delete', id: p.id })} />
          )) : (
            <div className="empty-state">
              <div style={{ fontSize: '3rem', marginBottom: 12 }}>🔍</div>
              <div className="empty-title">Nema rezultata</div>
              <div>Probaj drugi filter ili pretragu.</div>
            </div>
          )}
        </div>
      </div>

      {modal && (modal.mode === 'add' || current) && (
        <div className="overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            {modal.mode === 'add' && <PropertyForm onClose={() => setModal(null)} onSave={d => save(d, true)} />}
            {modal.mode === 'edit' && current && <PropertyForm initial={current} onClose={() => setModal(null)} onSave={d => save(d, false)} />}
            {modal.mode === 'detail' && current && (
              <Detail p={current} onClose={() => setModal(null)}
                onEdit={() => setModal({ mode: 'edit', id: current.id })}
                onDelete={() => setModal({ mode: 'delete', id: current.id })} />
            )}
            {modal.mode === 'delete' && current && (
              <>
                <Header title="Obriši nekretninu" onClose={() => setModal(null)} />
                <div className="modal-body">
                  <div className="delete-confirm">Da li sigurno želiš da obrišeš <strong>{current.name}</strong>?<br />Ova radnja je nepovratna.</div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button className="submit-btn cancel" onClick={() => setModal(null)}>Odustani</button>
                    <button className="submit-btn delete-btn" onClick={() => remove(current.id)}>Da, obriši</button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div className={`toast ${toast ? 'show' : ''}`}>{toast}</div>

      <footer>
        <span className="logo" style={{ fontSize: '1rem' }}>Rent<span>ora</span></span>
        <span>© {new Date().getFullYear()} Rentora — Property Management · Demo</span>
        <span>React · TypeScript · localStorage</span>
      </footer>
    </>
  );
}

function StatusBadge({ status, className, style }: { status: Status; className?: string; style?: React.CSSProperties }) {
  const sc = STATUS[status];
  return (
    <span className={className} style={{ background: sc.bg, color: sc.color, ...style }}>
      <span className="dot" style={{ background: sc.dot }} />{sc.label}
    </span>
  );
}

function PropertyCard({ p, onOpen, onEdit, onDelete }: { p: Property; onOpen: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="card" onClick={onOpen}>
      <div className="card-img" style={{ background: p.status === 'rented' ? '#fdf8ee' : 'var(--cream)' }}>
        <span>{p.image}</span>
        <StatusBadge status={p.status} className="card-badge" />
        {p.floor > 0 && <span className="card-floor">{p.floor}. sprat</span>}
      </div>
      <div className="card-body">
        <div className="card-name">{p.name}</div>
        <div className="card-addr">📍 {p.address}</div>
        <div className="card-meta">
          {p.rooms > 0 && <span className="meta-item">🛏 {p.rooms} sobe</span>}
          <span className="meta-item">📐 {p.sqm}m²</span>
          {p.furnished && <span className="meta-item">🪑 Namešteno</span>}
          {p.parking && <span className="meta-item">🚗 Parking</span>}
          {p.pets && <span className="meta-item">🐾 Ljubimci</span>}
        </div>
        {p.tenant && (
          <div className="card-tenant"><span>👤</span><span>{p.tenant}</span>
            {p.leaseEnd && <span style={{ marginLeft: 'auto' }}>do {fmtDate(p.leaseEnd)}</span>}</div>
        )}
        <div className="card-footer">
          <div>
            <div className="card-rent">{eur(p.rent)}<span className="per-month">/mes</span></div>
            <div className="card-rent-sub">{TYPES[p.type]} · {p.city}</div>
          </div>
          <div className="card-actions" onClick={e => e.stopPropagation()}>
            <button className="icon-btn" title="Uredi" onClick={onEdit}>✏️</button>
            <button className="icon-btn danger" title="Obriši" onClick={onDelete}>🗑</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Header({ title, kicker, onClose }: { title: string; kicker?: string; onClose: () => void }) {
  return (
    <div className="modal-header">
      <div>{kicker && <div className="modal-kicker">{kicker}</div>}<div className="modal-title">{title}</div></div>
      <button className="close-btn" onClick={onClose} aria-label="Zatvori">×</button>
    </div>
  );
}

function Detail({ p, onClose, onEdit, onDelete }: { p: Property; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  const items: [string, string][] = [
    ...(p.rooms > 0 ? [['Sobe', String(p.rooms)] as [string, string]] : []),
    ['Površina', `${p.sqm} m²`], ['Sprat', p.floor === 0 ? 'Prizemlje' : `${p.floor}. sprat`],
    ['Namešteno', p.furnished ? '✓ Da' : '✗ Ne'], ['Parking', p.parking ? '✓ Da' : '✗ Ne'], ['Ljubimci', p.pets ? '✓ OK' : '✗ Ne']
  ];
  return (
    <>
      <Header title={p.name} kicker={`${TYPES[p.type]} · ${p.city}`} onClose={onClose} />
      <div className="modal-body">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, margin: '12px 0 16px' }}>
          <span style={{ fontSize: '3rem' }}>{p.image}</span>
          <div>
            <StatusBadge status={p.status} className="detail-badge" />
            <div className="detail-rent">{eur(p.rent)}<span>/mes · {(p.rent / p.sqm).toFixed(1)} €/m²</span></div>
          </div>
        </div>
        <div className="detail-addr">📍 {p.address}</div>
        {p.desc && <div className="detail-desc">{p.desc}</div>}
        <div className="detail-grid">
          {items.map(([k, v]) => <div className="detail-item" key={k}><div className="detail-key">{k}</div><div className="detail-val">{v}</div></div>)}
        </div>
        {p.tenant && (
          <div className="detail-tenant">
            <div className="modal-kicker">Stanar</div>
            <div style={{ fontWeight: 600 }}>👤 {p.tenant}</div>
            {p.leaseEnd && <div className="detail-lease">Ugovor ističe: {fmtDate(p.leaseEnd)}</div>}
          </div>
        )}
        {p.notes && <div className="detail-notes">📝 {p.notes}</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
          <button className="submit-btn" style={{ flex: 1 }} onClick={onEdit}>✏️ Uredi</button>
          <button className="submit-btn delete-btn" style={{ flex: 0, padding: '13px 20px' }} onClick={onDelete}>🗑</button>
        </div>
      </div>
    </>
  );
}

function PropertyForm({ initial, onSave, onClose }: { initial?: Property; onSave: (p: Property) => void; onClose: () => void }) {
  const [status, setStatus] = useState<Status>(initial?.status ?? 'available');
  const [errors, setErrors] = useState<string[]>([]);
  const v: Partial<Property> = initial ?? { type: 'apartment', status: 'available', rooms: 1, floor: 0 };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const s = (k: string) => String(fd.get(k) ?? '').trim();
    const type = s('type') as PropType;
    const data = normalizeProperty({
      id: initial?.id ?? `p${Date.now()}`,
      name: s('name'), type, status,
      rent: Number(s('rent')), rooms: Number(s('rooms')), sqm: Number(s('sqm')), floor: Number(s('floor')),
      city: s('city'), address: s('address'), desc: s('desc'), notes: s('notes'),
      furnished: fd.get('furnished') === 'on', parking: fd.get('parking') === 'on', pets: fd.get('pets') === 'on',
      tenant: s('tenant') || null, leaseEnd: s('leaseEnd') || null, image: EMOJI[type]
    });
    const errs = validateProperty(data);
    if (errs.length) return setErrors(errs);
    onSave(data);
  };

  return (
    <>
      <Header title={initial ? 'Uredi nekretninu' : '+ Nova nekretnina'} onClose={onClose} />
      <form className="modal-body" onSubmit={submit}>
        {errors.length > 0 && <div className="form-errors">{errors.map(e => <div key={e}>{e}</div>)}</div>}
        <div className="form-group"><label className="form-label">Naziv</label>
          <input required className="form-input" name="name" defaultValue={v.name} placeholder="npr. Elegantan stan u centru" /></div>
        <div className="form-row3">
          <Field label="Vrsta"><select className="form-input" name="type" defaultValue={v.type}>
            {Object.entries(TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Status"><select className="form-input" name="status" value={status} onChange={e => setStatus(e.target.value as Status)}>
            {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></Field>
          <Field label="Kirija (€/mes)"><input required type="number" min={1} className="form-input" name="rent" defaultValue={v.rent} /></Field>
        </div>
        <div className="form-row3">
          <Field label="Sobe"><input type="number" min={0} className="form-input" name="rooms" defaultValue={v.rooms} /></Field>
          <Field label="Površina (m²)"><input required type="number" min={1} className="form-input" name="sqm" defaultValue={v.sqm} /></Field>
          <Field label="Sprat"><input type="number" min={0} className="form-input" name="floor" defaultValue={v.floor} /></Field>
        </div>
        <div className="form-row">
          <Field label="Grad"><input required className="form-input" name="city" defaultValue={v.city} /></Field>
          <Field label="Adresa"><input className="form-input" name="address" defaultValue={v.address} /></Field>
        </div>
        <div className="form-group"><label className="form-label">Opis</label><textarea className="form-input" name="desc" defaultValue={v.desc} /></div>
        <div className="form-group"><label className="form-label">Karakteristike</label>
          <div className="check-row">
            <label className="check-item"><input type="checkbox" name="furnished" defaultChecked={v.furnished} /> 🪑 Namešteno</label>
            <label className="check-item"><input type="checkbox" name="parking" defaultChecked={v.parking} /> 🚗 Parking</label>
            <label className="check-item"><input type="checkbox" name="pets" defaultChecked={v.pets} /> 🐾 Ljubimci</label>
          </div>
        </div>
        {status === 'rented' && (
          <div className="form-row">
            <Field label="Stanar"><input className="form-input" name="tenant" defaultValue={v.tenant ?? ''} /></Field>
            <Field label="Kraj ugovora"><input type="date" className="form-input" name="leaseEnd" defaultValue={v.leaseEnd ?? ''} /></Field>
          </div>
        )}
        <div className="form-group"><label className="form-label">Napomene</label><input className="form-input" name="notes" defaultValue={v.notes} /></div>
        <button type="submit" className="submit-btn">{initial ? 'Sačuvaj promene' : 'Dodaj nekretninu'}</button>
      </form>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="form-label">{label}</label>{children}</div>;
}
