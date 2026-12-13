'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Swal from 'sweetalert2';
import { MainSidebar } from '../../main-sidebar';

type ItemStatus = 'PENDING' | 'PREPARING' | 'READY' | 'CANCELLED';
type Station = 'ALL' | 'KITCHEN' | 'BAR' | 'GRILL' | 'DESSERT';
type ItemStation = Exclude<Station, 'ALL'>;
type Ticket = {
  id: string; number: number; status: string; createdAt: string;
  items: Array<{ id: string; productName: string; preparationStation: ItemStation; quantity: string | number; notes?: string | null; status: ItemStatus }>;
  order: { serviceType?: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY'; customerName?: string | null; table: { name: string; floorPlan: { name: string } } };
};
type Props = {
  user: { firstName: string; lastName: string; permissions?: string[]; branches: Array<{ id: string; name: string }> };
  apiUrl: string; request: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  onBack: () => void; onSales: () => Promise<void>; onInventory: () => Promise<void>; onCash: () => Promise<void>;
  onReports: () => void; onCustomers: () => Promise<void>; onAdmin: () => Promise<void>; onLogout: () => void;
};

const labels: Record<ItemStatus, string> = { PENDING: 'Pendiente', PREPARING: 'Preparando', READY: 'Listo', CANCELLED: 'Cancelado' };
const stationLabels: Record<Station, string> = { ALL: 'Todas', KITCHEN: 'Cocina', BAR: 'Barra', GRILL: 'Parrilla', DESSERT: 'Postres' };
const formatQuantity = (quantity: string | number) => Number.isInteger(Number(quantity)) ? String(Number(quantity)) : Number(quantity).toFixed(2);

export function KitchenDisplayView({ user, apiUrl, request, onBack, onSales, onInventory, onCash, onReports, onCustomers, onAdmin, onLogout }: Props) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [station, setStation] = useState<Station>('ALL');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const knownTickets = useRef<Set<string> | null>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const branchId = user.branches[0]?.id ?? '';
  const canManage = Boolean(user.permissions?.includes('restaurant.kitchen.manage'));

  const load = useCallback(async () => {
    try {
      const response = await request(`${apiUrl}/restaurant/kitchen/tickets?branchId=${branchId}`);
      if (!response.ok) return;
      const data = await response.json() as Ticket[];
      if (knownTickets.current && soundEnabled && data.some((ticket) => !knownTickets.current!.has(ticket.id))) {
        const context = audioContext.current;
        if (context) {
          const oscillator = context.createOscillator(); const gain = context.createGain();
          oscillator.frequency.value = 880; gain.gain.setValueAtTime(.18, context.currentTime); gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .45);
          oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + .45);
        }
      }
      knownTickets.current = new Set(data.map((ticket) => ticket.id));
      setTickets(data.map((ticket) => ticket.order.table ? ticket : ({ ...ticket, order: { ...ticket.order, table: { name: ticket.order.customerName ?? (ticket.order.serviceType === 'DELIVERY' ? 'Delivery' : 'Para llevar'), floorPlan: { name: ticket.order.serviceType === 'DELIVERY' ? 'Delivery' : 'Para llevar' } } } })));
    } finally { setLoading(false); }
  }, [apiUrl, branchId, request, soundEnabled]);

  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), 10000); return () => window.clearInterval(timer); }, [load]);

  async function update(itemId: string, status: ItemStatus) {
    const response = await request(`${apiUrl}/restaurant/kitchen/items/${itemId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    if (!response.ok) { const result = await response.json().catch(() => ({})) as { message?: string }; await Swal.fire({ icon: 'error', title: 'No se pudo actualizar', text: result.message }); return; }
    await load();
  }

  function printTicket(ticket: Ticket) {
    const printWindow = window.open('', '_blank', 'width=420,height=720');
    if (!printWindow) return;
    const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[character] ?? character);
    const rows = ticket.items.filter((item) => item.status !== 'CANCELLED' && (station === 'ALL' || item.preparationStation === station)).map((item) => `<div class="item"><b>${formatQuantity(item.quantity)} × ${escape(item.productName)}</b><small>${escape(stationLabels[item.preparationStation])}${item.notes ? ` · ${escape(item.notes)}` : ''}</small></div>`).join('');
    printWindow.document.write(`<!doctype html><html><head><title>Comanda ${ticket.number}</title><style>@page{size:80mm auto;margin:4mm}body{font-family:Arial,sans-serif;width:72mm;margin:0;color:#111}header{text-align:center;border-bottom:2px dashed #111;padding-bottom:10px}h1{font-size:22px;margin:4px}.meta{font-size:13px}.item{border-bottom:1px dashed #777;padding:10px 0;font-size:16px}.item small{display:block;margin:5px 0 0 16px;font-weight:bold}footer{text-align:center;font-size:11px;margin-top:12px}</style></head><body><header><div>COMANDA DE PRODUCCIÓN</div><h1>${escape(ticket.order.table.name)}</h1><div class="meta">${escape(ticket.order.table.floorPlan.name)} · Ronda #${ticket.number}</div></header>${rows}<footer>${new Date(ticket.createdAt).toLocaleString('es-NI')}</footer><script>window.onload=()=>{window.print();window.close();}<\/script></body></html>`);
    printWindow.document.close();
  }

  const visibleTickets = tickets.map((ticket) => ({ ...ticket, items: ticket.items.filter((item) => station === 'ALL' || item.preparationStation === station) })).filter((ticket) => ticket.items.length > 0);
  const active = visibleTickets.filter(({ status }) => status !== 'READY');
  const ready = visibleTickets.filter(({ status }) => status === 'READY');

  return <main className="dashboard-shell kitchen-shell">
    <MainSidebar active="sales" userName={`${user.firstName} ${user.lastName}`} userRole="Cocina" permissions={user.permissions} actions={{ dashboard: onBack, sales: () => void onSales(), inventory: () => void onInventory(), cash: () => void onCash(), reports: onReports, customers: () => void onCustomers(), admin: () => void onAdmin() }} onLogout={onLogout} />
    <section className="dashboard-content kitchen-content">
      <header className="kitchen-header"><div><button className="back-action" onClick={onBack}>← Volver al resumen</button><p className="eyebrow">Producción en tiempo real</p><h1>Comandas de cocina</h1></div><div className="kitchen-summary"><span><b>{active.length}</b> en preparación</span><span><b>{ready.length}</b> listas</span></div></header>
      <div className="dashboard-rule" />
      <nav className="kitchen-stations">{(Object.keys(stationLabels) as Station[]).map((value) => <button className={station === value ? 'selected' : ''} type="button" key={value} onClick={() => setStation(value)}>{stationLabels[value]}</button>)}<button className={soundEnabled ? 'sound-on' : ''} type="button" onClick={() => { if (!audioContext.current) audioContext.current = new AudioContext(); void audioContext.current.resume(); setSoundEnabled((current) => !current); }}>{soundEnabled ? '🔔 Sonido activo' : '🔕 Activar sonido'}</button></nav>
      {loading ? <div className="catalog-empty"><span className="loading-spinner dark-spinner" /></div> : visibleTickets.length === 0 ? <div className="catalog-empty"><span className="empty-icon">✓</span><h2>Estación al día</h2><p>No hay comandas pendientes para {stationLabels[station].toLocaleLowerCase()}.</p></div> : <div className="kitchen-board">{visibleTickets.map((ticket) => { const minutes = Math.max(0, Math.floor((Date.now() - new Date(ticket.createdAt).getTime()) / 60000)); const urgency = minutes >= 20 ? 'overdue' : minutes >= 10 ? 'warning' : 'normal'; return <article className={`kitchen-ticket ticket-${ticket.status.toLowerCase()} kitchen-${urgency}`} key={ticket.id}><header><span><small>Comanda #{ticket.number}</small><strong>{ticket.order.table.name}</strong><em>{ticket.order.table.floorPlan.name}</em></span><span><time>{minutes} min</time><button className="kitchen-print" type="button" onClick={() => printTicket(ticket)}>Imprimir</button></span></header><div>{ticket.items.map((item) => <section className={`kitchen-item item-${item.status.toLowerCase()}`} key={item.id}><span><b>{formatQuantity(item.quantity)}×</b><strong>{item.productName}</strong><small>{stationLabels[item.preparationStation]}{item.notes ? ` · ${item.notes}` : ''}</small></span><em>{labels[item.status]}</em>{canManage && <div>{item.status === 'PENDING' && <button onClick={() => void update(item.id, 'PREPARING')}>Preparar</button>}{item.status === 'PREPARING' && <button onClick={() => void update(item.id, 'READY')}>Marcar listo</button>}</div>}</section>)}</div></article>; })}</div>}
    </section>
  </main>;
}
