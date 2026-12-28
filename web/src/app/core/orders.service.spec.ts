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
