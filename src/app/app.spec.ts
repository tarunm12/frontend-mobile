import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the signed-in dashboard and account list', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    http.expectOne('/api/auth/csrf').flush({ token: 'csrf-token' });
    http.expectOne('/api/auth/me').flush({ username: 'alex' });
    http.expectOne('/api/accounts').flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Good to see you, alex');
    expect(fixture.nativeElement.textContent).toContain('Start with your first account');
  });

  it('shows the sign-in form when there is no active session', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    http.expectOne('/api/auth/csrf').flush({ token: 'csrf-token' });
    http
      .expectOne('/api/auth/me')
      .flush({ detail: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Sign in');
    expect(fixture.nativeElement.querySelector('input[autocomplete="username"]')).not.toBeNull();
  });
});
