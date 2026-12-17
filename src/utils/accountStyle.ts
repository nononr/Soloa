import { JournalEntry } from '../types';
import { getAccountType, isExpenseAccount, isRevenueAccount } from './bookkeeping';

export interface AccountBadgeTheme {
  text: string;
  bg: string;
  border: string;
  categoryLabel: string;
}

export function getAccountBadgeTheme(accountName: string): AccountBadgeTheme {
  const type = getAccountType(accountName);
  switch (type) {
    case 'revenue':
      return {
        text: 'var(--app-sage)',
        bg: 'var(--app-sage-bg)',
        border: 'var(--app-sage-border)',
        categoryLabel: '収入',
      };
    case 'expense':
      return {
        text: 'var(--app-clay)',
        bg: 'var(--app-clay-bg)',
        border: 'var(--app-clay-border)',
        categoryLabel: '経費',
      };
    case 'asset':
      return {
        text: 'var(--app-slate)',
        bg: 'var(--app-slate-bg)',
        border: 'var(--app-slate-border)',
        categoryLabel: '資産',
      };
    case 'liability':
      return {
        text: 'var(--app-ochre)',
        bg: 'var(--app-ochre-bg)',
        border: 'var(--app-ochre-border)',
        categoryLabel: '負債',
      };
    case 'equity':
    default:
      return {
        text: 'var(--app-text-secondary)',
        bg: 'var(--app-surface-muted)',
        border: 'var(--app-border-strong)',
        categoryLabel: '資本',
      };
  }
}

export type EntryVisualKind = 'income' | 'expense' | 'transfer';

export function getEntryVisualKind(entry: JournalEntry): {
  kind: EntryVisualKind;
  amountColor: string;
  sign: string;
  primaryAccount: string;
  secondaryAccount: string;
  flowLabel: string;
} {
  if (isRevenueAccount(entry.creditAccount) && !isRevenueAccount(entry.debitAccount)) {
    return {
      kind: 'income',
      amountColor: 'var(--app-sage)',
      sign: '+',
      primaryAccount: entry.creditAccount,
      secondaryAccount: entry.debitAccount,
      flowLabel: `${entry.debitAccount} へ入金`,
    };
  }
  if (isExpenseAccount(entry.debitAccount) && !isExpenseAccount(entry.creditAccount)) {
    return {
      kind: 'expense',
      amountColor: 'var(--app-text)',
      sign: '',
      primaryAccount: entry.debitAccount,
      secondaryAccount: entry.creditAccount,
      flowLabel: `${entry.creditAccount} より支払`,
    };
  }
  return {
    kind: 'transfer',
    amountColor: 'var(--app-slate)',
    sign: '',
    primaryAccount: entry.debitAccount,
    secondaryAccount: entry.creditAccount,
    flowLabel: `${entry.debitAccount} ／ ${entry.creditAccount}`,
  };
}
