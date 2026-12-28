import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AuthSession,
  BackendOrder,
  BackendOrderStatus,
  CreateOrderRequest,
  menuItemFromDto,
  MenuSection,
  NewAddress,
  OrderStatusFilter,
  RefundReason,
  SavedAddress,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl.replace(/\/$/, '');

  signUp(email: string, password: string): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${this.base}/auth/signup`, { email, password });
  }

  signIn(email: string, password: string): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${this.base}/auth/signin`, { email, password });
  }

  fetchMenu(): Observable<MenuSection[]> {
    return this.http
      .get<{ sections: { title: string; items: Parameters<typeof menuItemFromDto>[0][] }[] }>(
        `${this.base}/menu`,
      )
      .pipe(
        map((r) =>
          r.sections.map((s) => ({
            title: s.title,
            items: s.items.map((i) => menuItemFromDto(i, s.title)),
          })),
        ),
      );
  }

  createOrder(request: CreateOrderRequest, token: string): Observable<BackendOrder> {
    return this.http
      .post<{ order: BackendOrder }>(`${this.base}/orders`, request, this.authHeaders(token))
      .pipe(map((r) => r.order));
  }

  fetchOrders(token: string, status: OrderStatusFilter = ''): Observable<BackendOrder[]> {
    const query = status ? `?status=${status}` : '';
    return this.http
      .get<{ orders: BackendOrder[] }>(`${this.base}/orders${query}`, this.authHeaders(token))
      .pipe(map((r) => r.orders));
  }

  fetchOrderStatus(orderId: number, token: string): Observable<BackendOrderStatus> {
    return this.http
      .get<{ order: BackendOrderStatus }>(`${this.base}/orders/${orderId}/status`, this.authHeaders(token))
      .pipe(map((r) => r.order));
  }

  cancelOrder(orderId: number, token: string): Observable<BackendOrder> {
    return this.http
      .post<{ order: BackendOrder }>(`${this.base}/orders/${orderId}/cancel`, {}, this.authHeaders(token))
      .pipe(map((r) => r.order));
  }

  refundOrder(orderId: number, reason: RefundReason, token: string): Observable<BackendOrder> {
    return this.http
      .post<{ order: BackendOrder }>(`${this.base}/orders/${orderId}/refund`, { reason }, this.authHeaders(token))
      .pipe(map((r) => r.order));
  }

  fetchAddresses(token: string): Observable<SavedAddress[]> {
    return this.http
      .get<{ addresses: SavedAddress[] }>(`${this.base}/addresses`, this.authHeaders(token))
      .pipe(map((r) => r.addresses));
  }

  createAddress(address: NewAddress, token: string): Observable<SavedAddress> {
    return this.http
      .post<{ address: SavedAddress }>(`${this.base}/addresses`, address, this.authHeaders(token))
      .pipe(map((r) => r.address));
  }

  deleteAddress(addressId: number, token: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/addresses/${addressId}`, this.authHeaders(token));
  }

  private authHeaders(token: string) {
    return {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
    };
  }
}
