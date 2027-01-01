import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { AuthSession } from './models';

const session: AuthSession = { user: { id: 7, email: 'arthur@milliways.test' }, token: 'demo-user-7' };

describe('AuthService', () => {
  let http: HttpTestingController;

  const create = (): AuthService => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  };

  beforeEach(() => localStorage.clear());
  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('starts signed out', () => {
    const auth = create();

    expect(auth.isAuthenticated()).toBeFalse();
    expect(auth.user).toBeNull();
    expect(auth.token).toBeNull();
  });

  it('picks up a stored session', () => {
    localStorage.setItem('milliways_session', JSON.stringify(session));
    const auth = create();

    expect(auth.isAuthenticated()).toBeTrue();
    expect(auth.token).toBe('demo-user-7');
    expect(auth.user?.email).toBe('arthur@milliways.test');
  });

  it('ignores a stored session it cannot read', () => {
    localStorage.setItem('milliways_session', '{not json');

    expect(create().isAuthenticated()).toBeFalse();
  });

  it('signs in and keeps the session', async () => {
    const auth = create();

    const done = auth.signIn('arthur@milliways.test', 'secret');
    expect(auth.authLoading()).toBeTrue();
    http.expectOne({ method: 'POST', url: 'http://localhost:3001/auth/signin' }).flush(session);

    expect(await done).toBeTrue();
    expect(auth.token).toBe('demo-user-7');
    expect(JSON.parse(localStorage.getItem('milliways_session')!)).toEqual(session);
    expect(auth.authLoading()).toBeFalse();
  });

  it('shows the server message when sign in is refused', async () => {
    const auth = create();

    const done = auth.signIn('arthur@milliways.test', 'wrong');
    http.expectOne('http://localhost:3001/auth/signin').flush({ error: 'Wrong email or password' }, { status: 401, statusText: 'Unauthorized' });

    expect(await done).toBeFalse();
    expect(auth.authError()).toBe('Wrong email or password');
    expect(auth.isAuthenticated()).toBeFalse();
  });

  it('signs up and keeps the session', async () => {
    const auth = create();

    const done = auth.signUp('arthur@milliways.test', 'secret');
    http.expectOne({ method: 'POST', url: 'http://localhost:3001/auth/signup' }).flush(session);

    expect(await done).toBeTrue();
    expect(auth.isAuthenticated()).toBeTrue();
  });

  it('uses a general message when sign up fails without one', async () => {
    const auth = create();

    const done = auth.signUp('arthur@milliways.test', 'secret');
    http.expectOne('http://localhost:3001/auth/signup').error(new ProgressEvent('error'));

    expect(await done).toBeFalse();
    expect(auth.authError()).toBe('Request failed');
  });

  it('forgets the session on sign out and goes to the sign in page', () => {
    localStorage.setItem('milliways_session', JSON.stringify(session));
    const auth = create();
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

    auth.signOut();

    expect(auth.isAuthenticated()).toBeFalse();
    expect(localStorage.getItem('milliways_session')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/sign-in']);
  });
});
