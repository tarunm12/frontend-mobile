import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import {
  Component,
  OnInit,
  computed,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { switchMap } from 'rxjs';
import {
  Account,
  BankingApiService,
  BankTransaction,
  PaymentRequest,
  PaymentType,
} from './banking-api.service';

@Component({
  selector: 'app-root',
  imports: [CommonModule, CurrencyPipe, DatePipe, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './app.html',
})
export class App implements OnInit {
  private readonly api = inject(BankingApiService);

  readonly user = signal<string | null>(null);
  readonly accounts = signal<Account[]>([]);
  readonly transactions = signal<BankTransaction[]>([]);
  readonly selectedAccountId = signal('');
  readonly registering = signal(false);
  readonly busy = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly totalBalance = computed(() =>
    this.accounts().reduce((total, account) => total + account.balance, 0),
  );

  readonly authForm = new FormGroup({
    username: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(32),
        Validators.pattern(/^[a-zA-Z0-9._-]+$/),
      ],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(12), Validators.maxLength(72)],
    }),
  });

  readonly accountForm = new FormGroup({
    ownerName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
  });

  readonly balanceForm = new FormGroup({
    operation: new FormControl<'deposits' | 'withdrawals'>('deposits', { nonNullable: true }),
    amount: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0.01)],
    }),
  });

  readonly paymentForm = new FormGroup({
    type: new FormControl<PaymentType>('ACH', { nonNullable: true }),
    sourceAccountId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    targetAccountId: new FormControl('', { nonNullable: true }),
    recipient: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(120)] }),
    amount: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0.01)],
    }),
  });

  ngOnInit(): void {
    this.api
      .getCsrfToken()
      .pipe(switchMap(() => this.api.currentUser()))
      .subscribe({
        next: (user) => {
          this.user.set(user.username);
          this.refreshAccounts();
        },
        error: (error: unknown) => {
          if (!(error instanceof HttpErrorResponse && error.status === 401)) {
            this.errorMessage.set(this.describeError(error));
          }
        },
      });
  }

  toggleRegistration(): void {
    this.registering.update((value) => !value);
    this.errorMessage.set('');
    this.successMessage.set('');
  }

  submitAuth(): void {
    if (this.busy()) return;
    if (this.authForm.invalid) {
      this.authForm.markAllAsTouched();
      this.errorMessage.set('Enter a valid username and password to continue.');
      return;
    }

    this.clearMessages();
    this.busy.set(true);
    const { username, password } = this.authForm.getRawValue();
    const request = this.registering()
      ? this.api
          .register(username, password)
          .pipe(switchMap(() => this.api.login(username, password)))
      : this.api.login(username, password);

    request.subscribe({
      next: (user) => {
        this.user.set(user.username);
        this.registering.set(false);
        this.authForm.reset();
        this.busy.set(false);
        this.refreshAccounts();
      },
      error: (error: unknown) => this.finishWithError(error),
    });
  }

  logout(): void {
    this.clearMessages();
    this.busy.set(true);
    this.api.logout().subscribe({
      next: () => {
        this.user.set(null);
        this.accounts.set([]);
        this.transactions.set([]);
        this.selectedAccountId.set('');
        this.registering.set(false);
        this.busy.set(false);
      },
      error: (error: unknown) => this.finishWithError(error),
    });
  }

  createAccount(): void {
    if (this.busy()) return;
    if (this.accountForm.invalid) {
      this.accountForm.markAllAsTouched();
      this.errorMessage.set('Enter a name for the account before creating it.');
      return;
    }

    this.clearMessages();
    this.busy.set(true);
    this.api.createAccount(this.accountForm.controls.ownerName.value.trim()).subscribe({
      next: (account) => {
        this.accountForm.reset();
        this.successMessage.set('Your account is ready.');
        this.busy.set(false);
        this.refreshAccounts(account.accountId);
      },
      error: (error: unknown) => this.finishWithError(error),
    });
  }

  changeBalance(): void {
    const accountId = this.selectedAccountId();
    const amount = this.balanceForm.controls.amount.value;
    if (this.busy()) return;
    if (this.balanceForm.invalid || !accountId || amount === null) {
      this.balanceForm.markAllAsTouched();
      this.errorMessage.set(
        !accountId
          ? 'Create or select an account first.'
          : 'Enter a valid amount greater than zero.',
      );
      return;
    }

    this.clearMessages();
    this.busy.set(true);
    const operation = this.balanceForm.controls.operation.value;
    this.api.changeBalance(accountId, operation, amount).subscribe({
      next: () => {
        this.balanceForm.controls.amount.reset();
        this.successMessage.set(
          operation === 'deposits' ? 'Deposit recorded.' : 'Withdrawal recorded.',
        );
        this.busy.set(false);
        this.refreshAccounts(accountId);
      },
      error: (error: unknown) => this.finishWithError(error),
    });
  }

  submitPayment(): void {
    if (this.busy()) return;
    if (this.paymentForm.invalid) {
      this.paymentForm.markAllAsTouched();
      this.errorMessage.set('Select an account and enter a valid amount to continue.');
      return;
    }

    const form = this.paymentForm.getRawValue();
    if (form.amount === null) {
      this.errorMessage.set('Enter a payment amount.');
      return;
    }

    const request: PaymentRequest = {
      type: form.type,
      sourceAccountId: form.sourceAccountId,
      amount: form.amount,
    };

    if (form.type === 'A2A') {
      if (!form.targetAccountId) {
        this.errorMessage.set('Choose a destination account for this A2A transfer.');
        return;
      }
      request.targetAccountId = form.targetAccountId;
    } else {
      const recipient = form.recipient.trim();
      if (!recipient) {
        this.errorMessage.set('Enter a recipient label.');
        return;
      }
      request.recipient = recipient;
    }

    this.clearMessages();
    this.busy.set(true);
    this.api.makePayment(request).subscribe({
      next: (result) => {
        this.paymentForm.controls.amount.reset();
        this.paymentForm.controls.recipient.reset();
        this.successMessage.set(
          result.status === 'SIMULATED'
            ? `${result.type} saved as a demo only; no real money was moved.`
            : 'A2A transfer completed between your accounts.',
        );
        this.busy.set(false);
        this.refreshAccounts(result.sourceAccountId);
      },
      error: (error: unknown) => this.finishWithError(error),
    });
  }

  selectAccount(event: Event): void {
    const accountId = (event.target as HTMLSelectElement).value;
    this.selectedAccountId.set(accountId);
    this.paymentForm.controls.sourceAccountId.setValue(accountId);
    this.refreshTransactions(accountId);
  }

  selectPaymentSource(event: Event): void {
    this.paymentForm.controls.sourceAccountId.setValue((event.target as HTMLSelectElement).value);
  }

  paymentTypeChanged(event: Event): void {
    const type = (event.target as HTMLSelectElement).value;
    if (type !== 'ACH' && type !== 'P2P' && type !== 'A2A') return;
    this.paymentForm.controls.type.setValue(type);
    this.paymentForm.controls.targetAccountId.setValue('');
    this.paymentForm.controls.recipient.setValue('');
  }

  transactionLabel(transaction: BankTransaction): string {
    if (transaction.type === 'DEPOSIT') return 'Deposit';
    if (transaction.type === 'WITHDRAWAL') return 'Withdrawal';
    if (transaction.type === 'ACH') return 'ACH demo';
    if (transaction.type === 'P2P') return 'P2P demo';
    if (transaction.type === 'A2A' || transaction.type === 'TRANSFER') return 'Account transfer';
    return transaction.type;
  }

  isCredit(transaction: BankTransaction): boolean {
    return (
      transaction.type === 'DEPOSIT' || transaction.targetAccountId === this.selectedAccountId()
    );
  }

  accountName(accountId: string | null): string {
    if (!accountId) return 'External recipient';
    const account = this.accounts().find((item) => item.accountId === accountId);
    return account?.ownerName ?? `Account ending ${accountId.slice(-4)}`;
  }

  private refreshAccounts(preferredAccountId = this.selectedAccountId()): void {
    this.api.getAccounts().subscribe({
      next: (accounts) => {
        this.accounts.set(accounts);
        const selected =
          accounts.find((account) => account.accountId === preferredAccountId) ?? accounts[0];
        const accountId = selected?.accountId ?? '';
        this.selectedAccountId.set(accountId);
        this.paymentForm.controls.sourceAccountId.setValue(accountId);
        this.refreshTransactions(accountId);
      },
      error: (error: unknown) => this.showError(error),
    });
  }

  private refreshTransactions(accountId: string): void {
    if (!accountId) {
      this.transactions.set([]);
      return;
    }

    this.api.getTransactions(accountId).subscribe({
      next: (transactions) => this.transactions.set(transactions),
      error: (error: unknown) => this.showError(error),
    });
  }

  private finishWithError(error: unknown): void {
    this.busy.set(false);
    this.showError(error);
  }

  private showError(error: unknown): void {
    this.errorMessage.set(this.describeError(error));
  }

  private describeError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const detail = error.error?.detail;
      if (typeof detail === 'string') return detail;
      if (error.status === 0)
        return 'Could not reach the banking API. Check that the backend is running.';
      return `The request failed (${error.status}).`;
    }
    return 'Something went wrong. Please try again.';
  }

  private clearMessages(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
  }
}
