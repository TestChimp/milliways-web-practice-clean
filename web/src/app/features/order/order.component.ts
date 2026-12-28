import { DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AddressService } from '../../core/address.service';
import { CartService } from '../../core/cart.service';
import { isCouponFieldEnabled, isTeleportEnabled, tipPercents } from '../../core/feature-flags';
import {
  buildScheduleSlots,
  CheckoutOptions,
  DELIVERY_METHODS,
  PAYMENT_METHODS,
  PLANETS,
} from '../../core/models';

const COLOR_MAP: Record<string, string> = {
  brown: '#8B4513',
  green: '#2E7D32',
  orange: '#FF8C00',
  pink: '#E91E63',
  cyan: '#00BCD4',
  yellow: '#FBC02D',
  blue: '#1976D2',
  purple: '#7B1FA2',
};

@Component({
  selector: 'app-order',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  templateUrl: './order.component.html',
  styleUrl: './order.component.scss',
})
export class OrderComponent implements OnInit {
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  private readonly addressBook = inject(AddressService);

  readonly addresses = this.addressBook.addresses;
  readonly slots = signal<{ value: string; label: string }[]>([]);

  readonly lines = this.cart.lines;
  readonly totalPrice = this.cart.totalPrice;
  readonly checkout = this.cart.checkout;
  readonly deliveryMethods = isTeleportEnabled()
    ? DELIVERY_METHODS
    : DELIVERY_METHODS.filter((m) => m.value !== 'TELEPORT');
  readonly planets = PLANETS;
  readonly paymentMethods = PAYMENT_METHODS;
  readonly tipPercents = tipPercents();
  readonly couponFieldEnabled = isCouponFieldEnabled();

  update<K extends keyof CheckoutOptions>(key: K, value: CheckoutOptions[K]): void {
    this.cart.updateCheckout({ [key]: value } as Partial<CheckoutOptions>);
  }

  /** Preselects the default address, and drops a selection whose address has been deleted. */
  async ngOnInit(): Promise<void> {
    await this.addressBook.loadAddresses();
    const { addressId, address, scheduledFor } = this.checkout();
    const selected = this.addresses().find((a) => a.id === addressId);
    const preferred = address ? undefined : this.addresses().find((a) => a.isDefault);
    this.cart.selectAddress(selected ?? preferred ?? null);
    if (scheduledFor) this.slots.set(buildScheduleSlots(new Date()));
  }

  selectAddress(value: string): void {
    this.cart.selectAddress(this.addresses().find((a) => a.id === Number(value)) ?? null);
  }

  scheduleForLater(later: boolean): void {
    this.slots.set(later ? buildScheduleSlots(new Date()) : []);
    this.update('scheduledFor', this.slots()[0]?.value ?? '');
  }

  spiceLabel(level?: string): string {
    return level ? level.charAt(0) + level.slice(1).toLowerCase() : '';
  }

  orderError = signal<string | null>(null);
  submitting = signal(false);

  itemColor(color?: string): string {
    return COLOR_MAP[color ?? ''] ?? '#607D8B';
  }

  removeLine(lineId: string): void {
    this.cart.removeLine(lineId);
  }

  async placeOrder(): Promise<void> {
    if (this.lines().length === 0) return;
    this.submitting.set(true);
    this.orderError.set(null);
    console.log('Processing payment...');
    const result = await this.cart.submitOrder();
    this.submitting.set(false);
    if (result.ok) {
      await this.router.navigate(['/delivery']);
    } else {
      this.orderError.set(result.error);
    }
  }
}
