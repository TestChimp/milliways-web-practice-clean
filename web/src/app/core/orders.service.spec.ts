import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { BackendOrder } from './models';
import { OrdersService } from './orders.service';

const order = (patch: Partial<BackendOrder>): BackendOrder => ({
  id: 1,
  status: 'received',
  totalCents: 2000,
  createdAt: '2026-12-01T12:00:00Z',
  ...patch,
});

describe('OrdersService', () => {
  let service: OrdersService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    TestBed.inject(AuthService).session.set({ user: { id: 1, email: 'a@b.test' }, token: 'demo-user-1' });
    service = TestBed.inject(OrdersService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('leaves cancelled orders and refunds out of the total spent', () => {
    service.orders.set([order({}), order({ id: 2, status: 'cancelled' }), order({ id: 3, refundedCents: 500 })]);

    expect(service.totalSpent()).toBe(35);
  });

  it('cancels an order and reloads the history', async () => {
    const done = service.cancelOrder(1);
    http.expectOne({ method: 'POST', url: 'http://localhost:3001/orders/1/cancel' }).flush({ order: order({}) });
    await Promise.resolve();
    http.expectOne('http://localhost:3001/orders').flush({ orders: [order({ status: 'cancelled' })] });

    expect(await done).toBeTrue();
    expect(service.visibleOrders()[0].status).toBe('cancelled');
  });

  it('keeps the server message when a cancellation is refused', async () => {
    const done = service.cancelOrder(1);
    http
      .expectOne('http://localhost:3001/orders/1/cancel')
      .flush({ error: 'The cancellation window has closed' }, { status: 409, statusText: 'Conflict' });

    expect(await done).toBeFalse();
    expect(service.actionError()).toBe('The cancellation window has closed');
  });
});

describe('OrdersService history', () => {
  let service: OrdersService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    TestBed.inject(AuthService).session.set({ user: { id: 1, email: 'a@b.test' }, token: 'demo-user-1' });
    service = TestBed.inject(OrdersService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the order history', async () => {
    const done = service.loadOrders();
    expect(service.loading()).toBeTrue();
    http.expectOne('http://localhost:3001/orders').flush({ orders: [order({}), order({ id: 2 })] });
    await done;

    expect(service.orders().length).toBe(2);
    expect(service.loading()).toBeFalse();
  });

  it('shows a message when the history cannot be loaded', async () => {
    const done = service.loadOrders();
    http.expectOne('http://localhost:3001/orders').error(new ProgressEvent('error'));
    await done;

    expect(service.error()).toBe('Failed to load orders');
  });

  it('filters the list by status without changing the full history', async () => {
    service.orders.set([order({}), order({ id: 2, status: 'cancelled' })]);

    const done = service.filterByStatus('cancelled');
    http.expectOne('http://localhost:3001/orders?status=cancelled').flush({ orders: [order({ id: 2, status: 'cancelled' })] });
    await done;

    expect(service.visibleOrders().map((o) => o.id)).toEqual([2]);
    expect(service.orders().length).toBe(2);
  });

  it('shows everything again when the filter is cleared', async () => {
    service.orders.set([order({}), order({ id: 2 })]);
    await service.filterByStatus('');

    expect(service.visibleOrders().length).toBe(2);
  });

  it('asks for a refund with the reason and reloads the history', async () => {
    const done = service.requestRefund(1, 'LATE');
    const refund = http.expectOne({ method: 'POST', url: 'http://localhost:3001/orders/1/refund' });
    expect(refund.request.body).toEqual({ reason: 'LATE' });
    refund.flush({ order: order({ refundedCents: 500 }) });
    await Promise.resolve();
    http.expectOne('http://localhost:3001/orders').flush({ orders: [order({ refundedCents: 500 })] });

    expect(await done).toBeTrue();
    expect(service.totalSpent()).toBe(15);
  });

  it('keeps the server message when a refund is refused', async () => {
    const done = service.requestRefund(1, 'COLD_FOOD');
    http.expectOne('http://localhost:3001/orders/1/refund').flush({ error: 'The refund window has closed' }, { status: 409, statusText: 'Conflict' });

    expect(await done).toBeFalse();
    expect(service.actionError()).toBe('The refund window has closed');
  });

  it('does nothing when nobody is signed in', async () => {
    TestBed.inject(AuthService).session.set(null);

    await service.loadOrders();
    expect(await service.cancelOrder(1)).toBeFalse();
    expect(await service.requestRefund(1, 'LATE')).toBeFalse();

    http.expectNone('http://localhost:3001/orders');
  });
});
