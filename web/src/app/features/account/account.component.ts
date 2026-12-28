import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, output, signal } from '@angular/core';
import { AddressService } from '../../core/address.service';
import { AuthService } from '../../core/auth.service';
import {
  canCancel,
  canRefund,
  ORDER_STATUS_FILTERS,
  OrderStatusFilter,
  Planet,
  PLANETS,
  REFUND_REASONS,
  RefundReason,
} from '../../core/models';
import { OrdersService } from '../../core/orders.service';
import { countBucket, emitProductEvent } from '../../core/rum';

@Component({
  selector: 'app-account',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  templateUrl: './account.component.html',
  styleUrl: './account.component.scss',
})
export class AccountComponent implements OnInit {
  readonly closed = output<void>();

  private readonly auth = inject(AuthService);
  private readonly ordersService = inject(OrdersService);
  private readonly addressBook = inject(AddressService);

  readonly user = this.auth.user;
  readonly orders = this.ordersService.orders;
  readonly loading = this.ordersService.loading;
  readonly error = this.ordersService.error;
  readonly actionError = this.ordersService.actionError;
  readonly visibleOrders = this.ordersService.visibleOrders;
  readonly statusFilter = this.ordersService.statusFilter;
  readonly addresses = this.addressBook.addresses;
  readonly addressError = this.addressBook.error;

  readonly statusFilters = ORDER_STATUS_FILTERS;
  readonly refundReasons = REFUND_REASONS;
  readonly planets = PLANETS;
  readonly canCancel = canCancel;
  readonly canRefund = canRefund;

  /** The order whose refund form is open. */
  readonly refundingId = signal<number | null>(null);
  readonly refundReason = signal<RefundReason>('LATE');
  readonly newLabel = signal('');
  readonly newLine = signal('');
  readonly newPlanet = signal<Planet>('EARTH');

  ngOnInit(): void {
    void this.addressBook.loadAddresses();
    void this.ordersService.loadOrders().then(() =>
      emitProductEvent('order-history-viewed', { 'history.order_count_bucket': countBucket(this.orders().length) }),
    );
  }

  totalSpent(): number {
    return this.ordersService.totalSpent();
  }

  filterBy(status: OrderStatusFilter): void {
    void this.ordersService.filterByStatus(status);
  }

  cancelOrder(orderId: number): void {
    void this.ordersService.cancelOrder(orderId);
  }

  openRefund(orderId: number): void {
    this.refundReason.set('LATE');
    this.refundingId.set(orderId);
  }

  async submitRefund(orderId: number): Promise<void> {
    if (await this.ordersService.requestRefund(orderId, this.refundReason())) {
      this.refundingId.set(null);
    }
  }

  async saveAddress(): Promise<void> {
    const address = { label: this.newLabel(), line: this.newLine(), planet: this.newPlanet() };
    if (await this.addressBook.saveAddress(address)) {
      this.newLabel.set('');
      this.newLine.set('');
      this.newPlanet.set('EARTH');
    }
  }

  removeAddress(addressId: number): void {
    void this.addressBook.removeAddress(addressId);
  }

  planetLabel(planet: Planet): string {
    return PLANETS.find((p) => p.value === planet)?.label ?? planet;
  }

  signOut(): void {
    this.auth.signOut();
    this.closed.emit();
  }

  dismiss(): void {
    this.closed.emit();
  }
}
