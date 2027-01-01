import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MenuService } from './menu.service';

describe('MenuService', () => {
  let service: MenuService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(MenuService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the sections and stops loading', async () => {
    const done = service.loadMenu();
    expect(service.loading()).toBeTrue();
    http.expectOne('http://localhost:3001/menu').flush({ sections: [{ title: 'MAIN DISHES', items: [] }] });
    await done;

    expect(service.sections().map((s) => s.title)).toEqual(['MAIN DISHES']);
    expect(service.loading()).toBeFalse();
    expect(service.error()).toBeNull();
  });

  it('shows the server message when the menu cannot be loaded', async () => {
    const done = service.loadMenu();
    http.expectOne('http://localhost:3001/menu').flush({ error: 'Kitchen is closed' }, { status: 503, statusText: 'Unavailable' });
    await done;

    expect(service.error()).toBe('Kitchen is closed');
    expect(service.loading()).toBeFalse();
  });

  it('uses a general message when the server gives none', async () => {
    const done = service.loadMenu();
    http.expectOne('http://localhost:3001/menu').error(new ProgressEvent('error'));
    await done;

    expect(service.error()).toBe('Failed to load menu');
  });
});
