import { useEffect, useState } from 'react';
import {
  Activity, ArrowDownRight, ArrowRight, Bell, CarFront, Check, ChevronDown,
  CircleAlert, ClipboardList, Clock3, Gauge, LogOut, Menu, Plus, Search,
  Settings2, ShieldCheck, Sparkles, Trash2, Wrench, X
} from 'lucide-react';
import { api } from './api';

const currentDate = new Date();
const today = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;
const blankVehicle = { name: '', registrationNumber: '', model: '', fuelType: 'Petrol', purchaseDate: '', nextServiceDate: '' };
const blankService = { serviceDate: today, serviceType: '', cost: '', description: '', nextServiceDate: '' };
const menu = [
  { id: 'dashboard', label: 'Overview', icon: Gauge },
  { id: 'vehicles', label: 'My vehicles', icon: CarFront },
  { id: 'history', label: 'Service history', icon: ClipboardList },
  { id: 'reminders', label: 'Reminders', icon: Bell }
];

function formatDate(value, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!value) return 'Not scheduled';
  const date = localDate(value);
  return Number.isNaN(date.getTime()) ? 'Not scheduled' : date.toLocaleDateString('en-US', options);
}

function localDate(value) {
  if (typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  return new Date(value);
}

function dayGap(value) {
  const date = localDate(value);
  date.setHours(0, 0, 0, 0);
  const current = new Date();
  current.setHours(0, 0, 0, 0);
  return Math.ceil((date - current) / 86400000);
}

function currency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'ST';
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('servicetrack-token'));
  const [user, setUser] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [page, setPage] = useState('dashboard');
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('servicetrack-token')));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [authMode, setAuthMode] = useState('login');
  const [modal, setModal] = useState(null);
  const [activeVehicle, setActiveVehicle] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);

  async function loadVehicles(authToken = token) {
    const result = await api('/vehicles', { token: authToken });
    setVehicles(result.vehicles);
  }

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let mounted = true;
    Promise.all([api('/auth/me', { token }), api('/vehicles', { token })])
      .then(([account, result]) => {
        if (!mounted) return;
        setUser(account.user);
        setVehicles(result.vehicles);
        setError('');
      })
      .catch((requestError) => {
        if (!mounted) return;
        localStorage.removeItem('servicetrack-token');
        setToken(null);
        setError(requestError.message);
      })
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, [token]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function signOut() {
    localStorage.removeItem('servicetrack-token');
    setToken(null);
    setUser(null);
    setVehicles([]);
    setPage('dashboard');
  }

  const allServices = vehicles.flatMap((vehicle) => vehicle.services.map((service) => ({ ...service, vehicle })));
  const reminders = vehicles
    .filter((vehicle) => vehicle.nextServiceDate)
    .map((vehicle) => ({ ...vehicle, days: dayGap(vehicle.nextServiceDate) }))
    .sort((a, b) => new Date(a.nextServiceDate) - new Date(b.nextServiceDate));
  const recentServices = [...allServices].sort((a, b) => new Date(b.serviceDate) - new Date(a.serviceDate)).slice(0, 4);
  const dueCount = reminders.filter((item) => item.days <= 30).length;

  async function saveVehicle(fields) {
    const editing = modal?.type === 'editVehicle';
    const path = editing ? `/vehicles/${modal.vehicle._id}` : '/vehicles';
    await api(path, { token, method: editing ? 'PUT' : 'POST', body: JSON.stringify(fields) });
    await loadVehicles();
    setModal(null);
    setNotice(editing ? 'Vehicle details updated.' : 'Vehicle added to your garage.');
  }

  async function removeVehicle(vehicle) {
    if (!window.confirm(`Delete ${vehicle.name} and its service history?`)) return;
    try {
      await api(`/vehicles/${vehicle._id}`, { token, method: 'DELETE' });
      await loadVehicles();
      setNotice('Vehicle removed.');
    } catch (requestError) { setError(requestError.message); }
  }

  async function saveService(vehicle, fields) {
    const editing = Boolean(fields.serviceId);
    const serviceFields = { ...fields };
    delete serviceFields.serviceId;
    const path = `/vehicles/${vehicle._id}/services${editing ? `/${fields.serviceId}` : ''}`;
    await api(path, { token, method: editing ? 'PUT' : 'POST', body: JSON.stringify(serviceFields) });
    await loadVehicles();
    setModal(null);
    setNotice('Service record saved.');
  }

  async function removeService(vehicle, service) {
    if (!window.confirm('Delete this service record?')) return;
    try {
      await api(`/vehicles/${vehicle._id}/services/${service._id}`, { token, method: 'DELETE' });
      await loadVehicles();
      setNotice('Service record removed.');
    } catch (requestError) { setError(requestError.message); }
  }

  if (!token) return <AuthScreen mode={authMode} setMode={setAuthMode} onLogin={(data) => {
    localStorage.setItem('servicetrack-token', data.token);
    setUser(data.user);
    setToken(data.token);
    setLoading(true);
    setError('');
  }} />;

  if (loading) return <div className="loading-screen"><span className="loading-mark"><CarFront size={22} /></span><span>Opening your garage</span></div>;

  const pageTitle = menu.find((item) => item.id === page)?.label || 'Overview';

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand"><span className="brand-icon"><CarFront size={21} strokeWidth={2.2} /></span><span>service<span className="brand-light">track</span><small>VEHICLE CARE</small></span></div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {menu.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item ${page === id ? 'nav-active' : ''}`} onClick={() => { setPage(id); setMobileMenu(false); }}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {id === 'reminders' && dueCount > 0 && <span className="nav-count">{dueCount}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-icon"><ShieldCheck size={17} /></span><div><strong>Your garage, organized</strong><p>All your vehicle care in one place.</p></div></div>
          <div className="side-profile"><div className="avatar">{initials(user?.name)}</div><div className="profile-copy"><strong>{user?.name}</strong><span>Personal account</span></div><button className="icon-button side-logout" aria-label="Sign out" title="Sign out" onClick={signOut}><LogOut size={17} /></button></div>
        </div>
      </aside>

      {mobileMenu && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMobileMenu(false)} />}
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button menu-toggle" aria-label="Open navigation" onClick={() => setMobileMenu(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>ServiceTrack</span><span className="crumb-slash">/</span><strong>{pageTitle}</strong></div>
          <div className="topbar-actions"><span className="today-label">{new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span><button className="icon-button notification-button" aria-label={`${dueCount} upcoming reminders`} onClick={() => setPage('reminders')}><Bell size={18} />{dueCount > 0 && <i />}</button><div className="avatar top-avatar">{initials(user?.name)}</div></div>
        </header>

        <div className="page-content">
          {error && <div className="alert-banner"><CircleAlert size={18} /><span>{error}</span><button aria-label="Dismiss" onClick={() => setError('')}><X size={16} /></button></div>}
          {page === 'dashboard' && <Dashboard user={user} vehicles={vehicles} reminders={reminders} recentServices={recentServices} onNavigate={setPage} onAddVehicle={() => setModal({ type: 'addVehicle' })} onAddService={(vehicle) => setModal({ type: 'addService', vehicle })} />}
          {page === 'vehicles' && <VehiclesPage vehicles={vehicles} onAdd={() => setModal({ type: 'addVehicle' })} onEdit={(vehicle) => setModal({ type: 'editVehicle', vehicle })} onDelete={removeVehicle} onService={(vehicle) => setModal({ type: 'addService', vehicle })} />}
          {page === 'history' && <HistoryPage services={allServices} vehicles={vehicles} activeVehicle={activeVehicle} setActiveVehicle={setActiveVehicle} onDelete={removeService} onEdit={(vehicle, service) => setModal({ type: 'editService', vehicle, service })} onAdd={() => vehicles.length && setModal({ type: 'addService', vehicle: vehicles[0] })} />}
          {page === 'reminders' && <RemindersPage reminders={reminders} onAddVehicle={() => setModal({ type: 'addVehicle' })} onService={(vehicle) => setModal({ type: 'addService', vehicle })} />}
        </div>
      </main>

      {notice && <div className="toast"><span><Check size={16} /></span>{notice}</div>}
      {modal && <Modal onClose={() => setModal(null)} title={modal.type === 'addVehicle' ? 'Add a vehicle' : modal.type === 'editVehicle' ? 'Edit vehicle' : modal.type === 'editService' ? 'Edit service record' : 'Add service record'}>
        {modal.type === 'addVehicle' || modal.type === 'editVehicle'
          ? <VehicleForm initial={modal.vehicle} onSave={saveVehicle} onCancel={() => setModal(null)} />
          : <ServiceForm vehicle={modal.vehicle} initial={modal.service} onSave={saveService} onCancel={() => setModal(null)} />}
      </Modal>}
    </div>
  );
}

function AuthScreen({ mode, setMode, onLogin }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const registering = mode === 'register';

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await api(`/auth/${registering ? 'register' : 'login'}`, { method: 'POST', body: JSON.stringify(form) });
      onLogin(result);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  return <div className="auth-layout">
    <section className="auth-visual">
      <div className="auth-brand"><span className="brand-icon"><CarFront size={21} /></span>service<span className="brand-light">track</span></div>
      <div className="visual-copy"><span className="eyebrow"><span />YOUR VEHICLE, WELL LOOKED AFTER</span><h1>Good care.<br /><em>Fewer surprises.</em></h1><p>Every service, every reminder, every mile. Keep your vehicle running at its best.</p></div>
      <div className="visual-foot"><span>01 — YOUR GARAGE, AT A GLANCE</span><span>BUILT FOR THE ROAD AHEAD</span></div>
    </section>
    <section className="auth-panel">
      <div className="auth-mobile-brand"><span className="brand-icon"><CarFront size={20} /></span>service<span className="brand-light">track</span></div>
      <div className="auth-form-wrap"><div className="auth-kicker">{registering ? 'GET STARTED' : 'WELCOME BACK'}</div><h2>{registering ? 'Create your account' : 'Sign in to your garage'}</h2><p className="auth-subtitle">{registering ? 'Start keeping every vehicle in great shape.' : 'Your vehicles are right where you left them.'}</p>
        <form onSubmit={submit} className="auth-form">
          {registering && <label>Your name<input autoComplete="name" required minLength="2" maxLength="80" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Alex Morgan" /></label>}
          <label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label>
          <label>Password<input type="password" autoComplete={registering ? 'new-password' : 'current-password'} required minLength={registering ? 8 : undefined} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder={registering ? 'At least 8 characters' : 'Enter your password'} /></label>
          {error && <div className="form-error"><CircleAlert size={16} />{error}</div>}
          <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}<ArrowRight size={17} /></button>
        </form>
        <div className="auth-switch">{registering ? 'Already have an account?' : 'New to ServiceTrack?'} <button onClick={() => { setError(''); setMode(registering ? 'login' : 'register'); }}>{registering ? 'Sign in' : 'Create an account'}</button></div>
        <div className="auth-secure"><ShieldCheck size={15} />Your account and vehicle data stay private.</div>
      </div>
      <div className="auth-copyright">© {new Date().getFullYear()} ServiceTrack <span>·</span> Made for the miles ahead</div>
    </section>
  </div>;
}

function Dashboard({ user, vehicles, reminders, recentServices, onNavigate, onAddVehicle, onAddService }) {
  const overdue = reminders.filter((item) => item.days < 0);
  const upcoming = reminders.filter((item) => item.days >= 0 && item.days <= 30);
  const hello = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
  return <>
    <div className="page-heading"><div><div className="eyebrow muted-eyebrow">YOUR VEHICLE OVERVIEW</div><h1>{hello}, {user?.name?.split(' ')[0] || 'there'} <span className="wave-mark">✳</span></h1><p>Here’s what’s happening with your garage.</p></div><button className="button button-primary" onClick={onAddVehicle}><Plus size={17} />Add vehicle</button></div>
    <section className="welcome-banner"><div className="banner-copy"><span className="banner-kicker"><Sparkles size={14} /> A LITTLE PREVENTION GOES A LONG WAY</span><h2>Ready for whatever<br />the road brings.</h2><p>Stay ahead of routine maintenance and keep your vehicles in top shape.</p><button className="banner-link" onClick={() => onNavigate('reminders')}>Check your reminders <ArrowRight size={15} /></button></div><div className="banner-note"><span className="banner-note-icon"><Wrench size={17} /></span><div><strong>{upcoming.length || overdue.length ? `${upcoming.length + overdue.length} service ${upcoming.length + overdue.length === 1 ? 'reminder' : 'reminders'}` : 'A clear road ahead'}</strong><span>{upcoming.length + overdue.length ? 'Keep your maintenance on schedule' : 'Add a service date to get started'}</span></div></div></section>
    <div className="stats-grid">
      <StatCard label="Vehicles in garage" value={vehicles.length} note={vehicles.length === 1 ? 'One vehicle tracked' : 'Across your garage'} icon={CarFront} tone="green" onClick={() => onNavigate('vehicles')} />
      <StatCard label="Upcoming services" value={upcoming.length} note={overdue.length ? `${overdue.length} overdue · needs attention` : 'Due in the next 30 days'} icon={Clock3} tone="amber" onClick={() => onNavigate('reminders')} alert={overdue.length > 0} />
      <StatCard label="Service records" value={recentServices.length ? vehicles.reduce((sum, vehicle) => sum + vehicle.services.length, 0) : 0} note="Service history logged" icon={Activity} tone="blue" onClick={() => onNavigate('history')} />
    </div>
    <div className="dashboard-grid">
      <section className="content-panel reminders-panel"><PanelHeading label="UP NEXT" title="Service reminders" action="All reminders" onAction={() => onNavigate('reminders')} />
        {!reminders.length ? <EmptyState icon={Bell} title="No reminders yet" text="Add a next service date to a vehicle and we’ll keep it on your radar." action="Add a vehicle" onClick={onAddVehicle} /> : <div className="reminder-list">{reminders.slice(0, 4).map((item) => <ReminderRow key={item._id} item={item} />)}</div>}
      </section>
      <section className="content-panel garage-panel"><PanelHeading label="YOUR GARAGE" title="Vehicles" action="Manage garage" onAction={() => onNavigate('vehicles')} />
        {!vehicles.length ? <EmptyState icon={CarFront} title="Your garage is waiting" text="Add your first vehicle to start tracking its care." action="Add vehicle" onClick={onAddVehicle} /> : <div className="garage-list">{vehicles.slice(0, 3).map((vehicle, index) => <div className="garage-row" key={vehicle._id}><VehicleGlyph index={index} /><div className="garage-copy"><strong>{vehicle.name}</strong><span>{vehicle.model} · {vehicle.registrationNumber}</span></div><span className="fuel-tag">{vehicle.fuelType}</span><ChevronDown className="row-chevron" size={15} /></div>)}</div>}
        {!!vehicles.length && <button className="panel-footer-link" onClick={() => onNavigate('vehicles')}>See your vehicles <ArrowRight size={15} /></button>}
      </section>
    </div>
    <section className="content-panel recent-panel"><PanelHeading label="RECENT ACTIVITY" title="Latest service records" action="View history" onAction={() => onNavigate('history')} />
      {!recentServices.length ? <EmptyState icon={Wrench} title="No service history yet" text="Log a service after your next visit to the workshop." action={vehicles.length ? 'Log a service' : 'Add a vehicle'} onClick={() => vehicles.length ? onAddService(vehicles[0]) : onAddVehicle()} /> : <div className="table-scroll"><table className="data-table"><thead><tr><th>VEHICLE</th><th>SERVICE</th><th>DATE</th><th>COST</th><th /></tr></thead><tbody>{recentServices.map((record) => <tr key={record._id}><td><span className="table-car"><CarFront size={16} />{record.vehicle.name}</span></td><td>{record.serviceType}</td><td>{formatDate(record.serviceDate)}</td><td className="cost-cell">{currency(record.cost)}</td><td><span className="complete-status"><Check size={13} />Done</span></td></tr>)}</tbody></table></div>}
    </section>
  </>;
}

function StatCard({ label, value, note, icon: Icon, tone, onClick, alert }) {
  return <button className="stat-card" onClick={onClick}><div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`}><Icon size={18} /></span></div><div className="stat-value">{value}</div><span className={alert ? 'stat-note alert-note' : 'stat-note'}>{alert && <ArrowDownRight size={14} />}{note}</span></button>;
}

function PanelHeading({ label, title, action, onAction }) {
  return <div className="panel-heading"><div><span className="eyebrow muted-eyebrow">{label}</span><h2>{title}</h2></div>{action && <button className="text-action" onClick={onAction}>{action}<ArrowRight size={15} /></button>}</div>;
}

function EmptyState({ icon: Icon, title, text, action, onClick }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={18} /></span><strong>{title}</strong><p>{text}</p>{action && <button className="text-action empty-action" onClick={onClick}>{action}<ArrowRight size={14} /></button>}</div>;
}

function ReminderRow({ item }) {
  const overdue = item.days < 0;
  return <div className="reminder-row"><span className={`reminder-date ${overdue ? 'date-overdue' : item.days <= 7 ? 'date-soon' : ''}`}><strong>{overdue ? Math.abs(item.days) : item.days === 0 ? 'TODAY' : item.days}</strong>{overdue ? 'DAYS LATE' : item.days === 0 ? 'DUE NOW' : 'DAYS'}</span><span className="reminder-car-icon"><CarFront size={17} /></span><div className="reminder-copy"><strong>{item.name}</strong><span>{item.model} · {item.registrationNumber}</span></div><div className="reminder-description"><span>{overdue ? 'Overdue service' : 'Next service'}</span><strong>{formatDate(item.nextServiceDate, { month: 'short', day: 'numeric' })}</strong></div><span className={`reminder-status ${overdue ? 'status-overdue' : item.days <= 7 ? 'status-soon' : ''}`}>{overdue ? 'Overdue' : item.days <= 7 ? 'Coming up' : 'Scheduled'}</span></div>;
}

function VehicleGlyph({ index = 0 }) {
  return <span className={`vehicle-glyph glyph-${index % 4}`}><CarFront size={19} strokeWidth={1.8} /></span>;
}

function VehiclesPage({ vehicles, onAdd, onEdit, onDelete, onService }) {
  const [search, setSearch] = useState('');
  const filtered = vehicles.filter((vehicle) => `${vehicle.name} ${vehicle.model} ${vehicle.registrationNumber}`.toLowerCase().includes(search.toLowerCase()));
  return <>
    <div className="page-heading"><div><div className="eyebrow muted-eyebrow">YOUR GARAGE</div><h1>My vehicles</h1><p>Keep all your vehicle details and service dates together.</p></div><button className="button button-primary" onClick={onAdd}><Plus size={17} />Add vehicle</button></div>
    <section className="content-panel page-panel"><div className="list-toolbar"><div><span className="eyebrow muted-eyebrow">{vehicles.length} {vehicles.length === 1 ? 'VEHICLE' : 'VEHICLES'}</span><h2>Garage</h2></div>{vehicles.length > 0 && <label className="search-box"><Search size={16} /><input aria-label="Search vehicles" placeholder="Search vehicles" value={search} onChange={(event) => setSearch(event.target.value)} /><kbd>⌘ K</kbd></label>}</div>
      {!vehicles.length ? <EmptyState icon={CarFront} title="Your garage is empty" text="Add your vehicle details to start tracking maintenance, costs and reminders." action="Add your first vehicle" onClick={onAdd} /> : !filtered.length ? <div className="no-results">No vehicles match “{search}”.</div> : <div className="vehicle-grid">{filtered.map((vehicle, index) => <VehicleCard key={vehicle._id} vehicle={vehicle} index={index} onEdit={() => onEdit(vehicle)} onDelete={() => onDelete(vehicle)} onService={() => onService(vehicle)} />)}</div>}
    </section>
  </>;
}

function VehicleCard({ vehicle, index, onEdit, onDelete, onService }) {
  const days = vehicle.nextServiceDate ? dayGap(vehicle.nextServiceDate) : null;
  const due = days !== null && days <= 30;
  return <article className="vehicle-card"><div className="vehicle-card-top"><VehicleGlyph index={index} /><button className="icon-button more-button" aria-label={`Edit ${vehicle.name}`} title="Edit vehicle" onClick={onEdit}><Settings2 size={17} /></button></div><div className="vehicle-title"><h3>{vehicle.name}</h3><span>{vehicle.model}</span></div><div className="vehicle-registration"><span>REGISTRATION</span><strong>{vehicle.registrationNumber}</strong></div><div className="vehicle-meta"><span>{vehicle.fuelType}</span><span>Since {formatDate(vehicle.purchaseDate, { month: 'short', year: 'numeric' })}</span></div><div className={`vehicle-next-service ${due ? 'next-service-due' : ''}`}><span className="next-service-icon">{due ? <CircleAlert size={15} /> : <Clock3 size={15} />}</span><span><small>NEXT SERVICE</small><strong>{formatDate(vehicle.nextServiceDate)}</strong></span><i className={due ? 'due-dot' : ''} /></div><div className="vehicle-card-actions"><button className="button button-secondary" onClick={onService}><Plus size={15} />Log service</button><button className="icon-button delete-button" title="Delete vehicle" aria-label={`Delete ${vehicle.name}`} onClick={onDelete}><Trash2 size={16} /></button></div></article>;
}

function HistoryPage({ services, vehicles, activeVehicle, setActiveVehicle, onDelete, onEdit, onAdd }) {
  const filtered = services.filter((record) => !activeVehicle || record.vehicle._id === activeVehicle).sort((a, b) => new Date(b.serviceDate) - new Date(a.serviceDate));
  const total = filtered.reduce((sum, record) => sum + Number(record.cost || 0), 0);
  return <>
    <div className="page-heading"><div><div className="eyebrow muted-eyebrow">MAINTENANCE LOG</div><h1>Service history</h1><p>A clear record of every visit, repair and routine check.</p></div><button className="button button-primary" disabled={!vehicles.length} onClick={onAdd}><Plus size={17} />Log service</button></div>
    <div className="history-summary"><div><span>RECORDS LOGGED</span><strong>{filtered.length}</strong></div><div><span>TOTAL SERVICE SPEND</span><strong>{currency(total)}</strong></div><label>FILTER VEHICLE<select value={activeVehicle} onChange={(event) => setActiveVehicle(event.target.value)}><option value="">All vehicles</option>{vehicles.map((vehicle) => <option key={vehicle._id} value={vehicle._id}>{vehicle.name}</option>)}</select></label></div>
    <section className="content-panel page-panel history-panel">{!filtered.length ? <EmptyState icon={ClipboardList} title={vehicles.length ? 'No records for this vehicle' : 'Your service log starts here'} text={vehicles.length ? 'Choose another vehicle or log its first service.' : 'Add a vehicle, then log each visit to build a useful maintenance record.'} action={vehicles.length ? 'Log a service' : 'Add a vehicle first'} onClick={onAdd} /> : <div className="table-scroll"><table className="data-table history-table"><thead><tr><th>DATE</th><th>VEHICLE</th><th>SERVICE TYPE</th><th>DESCRIPTION</th><th>COST</th><th /></tr></thead><tbody>{filtered.map((record) => <tr key={record._id}><td className="history-date">{formatDate(record.serviceDate)}</td><td><span className="table-car"><CarFront size={16} />{record.vehicle.name}</span></td><td><span className="service-type-cell">{record.serviceType}</span></td><td className="description-cell">{record.description || '—'}</td><td className="cost-cell">{currency(record.cost)}</td><td className="history-actions"><button className="icon-button" title="Edit service record" aria-label="Edit service record" onClick={() => onEdit(record.vehicle, record)}><Settings2 size={15} /></button><button className="icon-button delete-button" title="Delete service record" aria-label="Delete service record" onClick={() => onDelete(record.vehicle, record)}><Trash2 size={15} /></button></td></tr>)}</tbody></table></div>}</section>
  </>;
}

function RemindersPage({ reminders, onAddVehicle, onService }) {
  const overdue = reminders.filter((item) => item.days < 0);
  const upcoming = reminders.filter((item) => item.days >= 0);
  return <>
    <div className="page-heading"><div><div className="eyebrow muted-eyebrow">STAY AHEAD OF MAINTENANCE</div><h1>Service reminders</h1><p>Know what’s due, so the little things don’t become big things.</p></div><span className="reminder-total"><Bell size={16} />{reminders.length} scheduled</span></div>
    {!reminders.length ? <section className="content-panel page-panel reminder-empty-panel"><EmptyState icon={Bell} title="Nothing on the calendar" text="Set a next service date on a vehicle and your reminders will show up here." action="Add your first vehicle" onClick={onAddVehicle} /></section> : <div className="reminders-page-grid">
      <section className="content-panel page-panel"><PanelHeading label="NEEDS ATTENTION" title="Overdue" />{!overdue.length ? <div className="clear-state"><span><Check size={17} /></span><strong>All caught up</strong><p>No overdue services. Nice work keeping things on schedule.</p></div> : <div className="reminder-list detailed-reminders">{overdue.map((item) => <ReminderRow key={item._id} item={item} />)}</div>}</section>
      <section className="content-panel page-panel"><PanelHeading label="COMING UP" title="Scheduled services" />{!upcoming.length ? <div className="clear-state"><span><Clock3 size={17} /></span><strong>No upcoming services</strong><p>When you set a date, it’ll appear here.</p></div> : <div className="reminder-list detailed-reminders">{upcoming.map((item) => <ReminderRow key={item._id} item={item} />)}</div>}</section>
    </div>}
    {!!reminders.length && <div className="reminder-tip"><span><Sparkles size={17} /></span><p><strong>A quick tip</strong> Log a service with its next due date to automatically keep this list current.</p><button className="text-action" onClick={() => onService(reminders[0])}>Log a service <ArrowRight size={15} /></button></div>}
  </>;
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    function onKeyDown(event) { if (event.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header className="modal-header"><div><span className="eyebrow muted-eyebrow">GARAGE DETAILS</span><h2 id="modal-title">{title}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button></header>{children}</section></div>;
}

function VehicleForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial ? {
    name: initial.name, registrationNumber: initial.registrationNumber, model: initial.model,
    fuelType: initial.fuelType, purchaseDate: initial.purchaseDate?.slice(0, 10) || '',
    nextServiceDate: initial.nextServiceDate?.slice(0, 10) || ''
  } : blankVehicle);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function update(event) { setForm({ ...form, [event.target.name]: event.target.value }); }
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try { await onSave(form); } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  return <form className="modal-form" onSubmit={submit}>
    <div className="form-grid"><label>Vehicle name<input name="name" required maxLength="80" value={form.name} onChange={update} placeholder="e.g. Weekend car" /></label><label>Registration number<input name="registrationNumber" required maxLength="20" value={form.registrationNumber} onChange={update} placeholder="e.g. ABC 123" /></label><label className="field-full">Make and model<input name="model" required maxLength="80" value={form.model} onChange={update} placeholder="e.g. Toyota Corolla" /></label><label>Fuel type<select name="fuelType" value={form.fuelType} onChange={update}><option>Petrol</option><option>Diesel</option><option>Electric</option><option>Hybrid</option><option>Other</option></select></label><label>Purchase date<input type="date" name="purchaseDate" required max={today} value={form.purchaseDate} onChange={update} /></label><label className="field-full">Next service date <span className="optional-label">(optional)</span><input type="date" name="nextServiceDate" value={form.nextServiceDate} onChange={update} /></label></div>
    {error && <div className="form-error"><CircleAlert size={16} />{error}</div>}
    <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onCancel}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Add vehicle'}<ArrowRight size={16} /></button></div>
  </form>;
}

function ServiceForm({ vehicle, initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial ? {
    serviceId: initial._id,
    serviceDate: initial.serviceDate?.slice(0, 10) || today,
    serviceType: initial.serviceType,
    cost: initial.cost,
    description: initial.description || '',
    nextServiceDate: vehicle.nextServiceDate?.slice(0, 10) || ''
  } : blankService);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function update(event) { setForm({ ...form, [event.target.name]: event.target.value }); }
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try { await onSave(vehicle, form); } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  return <form className="modal-form" onSubmit={submit}>
    <div className="service-vehicle-context"><VehicleGlyph /><span><small>VEHICLE</small><strong>{vehicle.name}</strong><em>{vehicle.model} · {vehicle.registrationNumber}</em></span></div>
    <div className="form-grid"><label>Service date<input type="date" name="serviceDate" required max={today} value={form.serviceDate} onChange={update} /></label><label>Service type<input name="serviceType" required maxLength="80" value={form.serviceType} onChange={update} placeholder="e.g. Oil change" /></label><label>Cost<input type="number" name="cost" required min="0" step="0.01" value={form.cost} onChange={update} placeholder="0.00" /></label><label>Next service date <span className="optional-label">(optional)</span><input type="date" name="nextServiceDate" value={form.nextServiceDate} onChange={update} /></label><label className="field-full">Description <span className="optional-label">(optional)</span><textarea name="description" maxLength="500" rows="3" value={form.description} onChange={update} placeholder="What was checked or replaced?" /></label></div>
    {error && <div className="form-error"><CircleAlert size={16} />{error}</div>}
    <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onCancel}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Save service record'}<Check size={16} /></button></div>
  </form>;
}

export default App;
