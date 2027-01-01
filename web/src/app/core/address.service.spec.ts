import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AddressService } from './address.service';
import { AuthService } from './auth.service';
import { SavedAddress } from './models';

const BASE = 'http://localhost:3001/addresses';
const home: SavedAddress = { id: 1, label: 'Home', line: '42 Slartibartfast Way', planet: 'EARTH', isDefault: true };

describe('AddressService', () => {
  let service: AddressService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    TestBed.inject(AuthService).session.set({ user: { id: 1, email: 'a@b.test' }, token: 'demo-user-1' });
    service = TestBed.inject(AddressService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('loads the saved addresses with the session token', async () => {
    const done = service.loadAddresses();
    const request = http.expectOne(BASE);
    expect(request.request.headers.get('Authorization')).toBe('Bearer demo-user-1');
    request.flush({ addresses: [home] });
    await done;

    expect(service.addresses()).toEqual([home]);
  });

  it('does nothing when nobody is signed in', async () => {
    TestBed.inject(AuthService).session.set(null);

    await service.loadAddresses();
    expect(await service.saveAddress({ label: 'Work', line: '1 Factory Floor', planet: 'MAGRATHEA' })).toBeFalse();
    await service.removeAddress(1);

    http.expectNone(BASE);
  });

  it('adds a saved address to the list', async () => {
    const work: SavedAddress = { id: 2, label: 'Work', line: '1 Factory Floor', planet: 'MAGRATHEA', isDefault: false };
    service.addresses.set([home]);

    const done = service.saveAddress({ label: 'Work', line: '1 Factory Floor', planet: 'MAGRATHEA' });
    http.expectOne({ method: 'POST', url: BASE }).flush({ address: work });

    expect(await done).toBeTrue();
    expect(service.addresses()).toEqual([home, work]);
  });

  it('shows the server message when saving is refused', async () => {
    const done = service.saveAddress({ label: 'Sixth', line: 'x', planet: 'EARTH' });
    http.expectOne(BASE).flush({ error: 'You can save up to 5 addresses' }, { status: 400, statusText: 'Bad Request' });

    expect(await done).toBeFalse();
    expect(service.error()).toBe('You can save up to 5 addresses');
  });

  it('falls back to a general message when the server gives none', async () => {
    const done = service.saveAddress({ label: 'Work', line: 'x', planet: 'EARTH' });
    http.expectOne(BASE).error(new ProgressEvent('error'));

    expect(await done).toBeFalse();
    expect(service.error()).toBe('Could not update your addresses');
  });

  it('reloads the list after removing an address', async () => {
    const done = service.removeAddress(1);
    http.expectOne({ method: 'DELETE', url: `${BASE}/1` }).flush(null);
    await Promise.resolve();
    http.expectOne({ method: 'GET', url: BASE }).flush({ addresses: [] });
    await done;

    expect(service.addresses()).toEqual([]);
  });
});
