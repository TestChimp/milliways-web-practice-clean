import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { CartService } from './cart.service';

const salad = { id: 2, name: 'Green Salad', description: '', price: 22 };

describe('CartService', () => {
  let cart: CartService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    TestBed.inject(AuthService).session.set({ user: { id: 1, email: 'a@b.test' }, token: 'demo-user-1' });
    cart = TestBed.inject(CartService);
    http = TestBed.inject(HttpTestingController);
    cart.addItem(salad, 2);
  });

  afterEach(() => http.verify());

  it('totals the lines', () => {
    expect(cart.totalPrice()).toBe(44);
    expect(cart.totalQuantity()).toBe(2);
  });

  it('sends the saved address and time slot instead of a typed address', () => {
    cart.updateCheckout({ address: 'typed', scheduledFor: '2026-12-02T18:00:00.000Z' });
    cart.selectAddress({ id: 7, label: 'Work', line: '7 Fjord Lane', planet: 'MAGRATHEA', isDefault: false });

    void cart.submitOrder();

    const { body } = http.expectOne('http://localhost:3001/orders').request;
    expect(body.addressId).toBe(7);
    expect(body.scheduledFor).toBe('2026-12-02T18:00:00.000Z');
    expect(body.delivery).toEqual({ method: 'STANDARD', planet: 'MAGRATHEA' });
  });

  it('drops the saved address for pickup', () => {
    cart.updateCheckout({ addressId: 7, deliveryMethod: 'PICKUP' });

    void cart.submitOrder();

    expect(http.expectOne('http://localhost:3001/orders').request.body.addressId).toBeUndefined();
  });
});
