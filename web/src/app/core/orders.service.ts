import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { BackendOrder, OrderStatusFilter, RefundReason } from './models';

@Injectable({ providedIn: 'root' })
export class OrdersService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly orders = signal<BackendOrder[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly statusFilter = signal<OrderStatusFilter>('');
  private readonly filtered = signal<BackendOrder[]>([]);

  /** The history list. `orders` stays complete so the account totals do not change with the filter. */
  readonly visibleOrders = computed(() => (this.statusFilter() ? this.filtered() : this.orders()));

  async loadOrders(): Promise<void> {
    const token = this.auth.token;
    if (!token) return;
    this.loading.set(true);
    this.error.set(null);
    try {
      const orders = await firstValueFrom(this.api.fetchOrders(token));
      this.orders.set(orders);
      if (this.statusFilter()) await this.filterByStatus(this.statusFilter());
    } catch (err) {
      this.error.set(this.messageFrom(err));
    } finally {
      this.loading.set(false);
    }
  }

  async filterByStatus(status: OrderStatusFilter): Promise<void> {
    const token = this.auth.token;
    if (!token) return;
    this.statusFilter.set(status);
    if (!status) return;
    try {
      this.filtered.set(await firstValueFrom(this.api.fetchOrders(token, status)));
    } catch (err) {
      this.actionError.set(this.messageFrom(err));
    }
  }

  async cancelOrder(orderId: number): Promise<boolean> {
    const token = this.auth.token;
    if (!token) return false;
    this.actionError.set(null);
    try {
      await firstValueFrom(this.api.cancelOrder(orderId, token));
      await this.loadOrders();
      return true;
    } catch (err) {
      this.actionError.set(this.messageFrom(err));
      return false;
    }
  }

  async requestRefund(orderId: number, reason: RefundReason): Promise<boolean> {
    const token = this.auth.token;
    if (!token) return false;
    this.actionError.set(null);
    try {
      await firstValueFrom(this.api.refundOrder(orderId, reason, token));
      await this.loadOrders();
      return true;
    } catch (err) {
      this.actionError.set(this.messageFrom(err));
      return false;
    }
  }

  /** Cancelled orders are not charged, and refunds are money back. */
  totalSpent(): number {
    const paid = this.orders().filter((o) => o.status !== 'cancelled');
    return paid.reduce((sum, o) => sum + o.totalCents - (o.refundedCents ?? 0), 0) / 100;
  }

  private messageFrom(err: unknown): string {
    if (err && typeof err === 'object' && 'error' in err) {
      const body = (err as { error?: { error?: string } }).error;
      if (body?.error) return body.error;
    }
    return 'Failed to load orders';
  }
}
