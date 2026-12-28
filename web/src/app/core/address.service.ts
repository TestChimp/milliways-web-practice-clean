import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { NewAddress, SavedAddress } from './models';

@Injectable({ providedIn: 'root' })
export class AddressService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly addresses = signal<SavedAddress[]>([]);
  readonly error = signal<string | null>(null);

  async loadAddresses(): Promise<void> {
    const token = this.auth.token;
    if (!token) return;
    this.error.set(null);
    try {
      this.addresses.set(await firstValueFrom(this.api.fetchAddresses(token)));
    } catch (err) {
      this.error.set(this.messageFrom(err));
    }
  }

  async saveAddress(address: NewAddress): Promise<boolean> {
    const token = this.auth.token;
    if (!token) return false;
    this.error.set(null);
    try {
      const saved = await firstValueFrom(this.api.createAddress(address, token));
      this.addresses.update((list) => [...list, saved]);
      return true;
    } catch (err) {
      this.error.set(this.messageFrom(err));
      return false;
    }
  }

  async removeAddress(addressId: number): Promise<void> {
    const token = this.auth.token;
    if (!token) return;
    this.error.set(null);
    try {
      await firstValueFrom(this.api.deleteAddress(addressId, token));
      await this.loadAddresses();
    } catch (err) {
      this.error.set(this.messageFrom(err));
    }
  }

  private messageFrom(err: unknown): string {
    if (err && typeof err === 'object' && 'error' in err) {
      const body = (err as { error?: { error?: string } }).error;
      if (body?.error) return body.error;
    }
    return 'Could not update your addresses';
  }
}
