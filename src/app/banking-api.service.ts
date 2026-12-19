import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface AuthUser {
  username: string;
}

export interface Account {
  accountId: string;
  ownerName: string;
  balance: number;
}

export type PaymentType = 'ACH' | 'P2P' | 'A2A';

export interface BankTransaction {
  transactionId: string;
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | PaymentType;
  amount: number;
  sourceAccountId: string | null;
  targetAccountId: string | null;
  recipient: string | null;
  createdAt: string;
}

export interface PaymentRequest {
  type: PaymentType;
  sourceAccountId: string;
  targetAccountId?: string;
  recipient?: string;
  amount: number;
}

export interface PaymentResult {
  transactionId: string;
  status: 'COMPLETED' | 'SIMULATED';
  type: PaymentType;
  amount: number;
  sourceAccountId: string;
  targetAccountId: string | null;
  recipient: string | null;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class BankingApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api';

  getCsrfToken(): Observable<{ token: string }> {
    return this.http.get<{ token: string }>(`${this.apiUrl}/auth/csrf`);
  }

  register(username: string, password: string): Observable<AuthUser> {
    return this.http.post<AuthUser>(`${this.apiUrl}/auth/register`, { username, password });
  }

  login(username: string, password: string): Observable<AuthUser> {
    return this.http.post<AuthUser>(`${this.apiUrl}/auth/login`, { username, password });
  }

  currentUser(): Observable<AuthUser> {
    return this.http.get<AuthUser>(`${this.apiUrl}/auth/me`);
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/auth/logout`, {});
  }

  getAccounts(): Observable<Account[]> {
    return this.http.get<Account[]>(`${this.apiUrl}/accounts`);
  }

  createAccount(ownerName: string): Observable<Account> {
    return this.http.post<Account>(`${this.apiUrl}/accounts`, { ownerName });
  }

  changeBalance(
    accountId: string,
    operation: 'deposits' | 'withdrawals',
    amount: number,
  ): Observable<Account> {
    return this.http.post<Account>(`${this.apiUrl}/accounts/${accountId}/${operation}`, { amount });
  }

  getTransactions(accountId: string): Observable<BankTransaction[]> {
    return this.http.get<BankTransaction[]>(`${this.apiUrl}/accounts/${accountId}/transactions`);
  }

  makePayment(request: PaymentRequest): Observable<PaymentResult> {
    return this.http.post<PaymentResult>(`${this.apiUrl}/payments`, request);
  }
}
