// Bank, 9 Dec 2026: "Customer Loan Acceptance is still not there". Staging (11 Dec): loan LN6055C7E7EF (₦40,000,
// SALARY_001) is APPROVED with no repayment schedule uploaded (admin GET …/schedule → []), so the app correctly shows
// "Waiting for schedule". Its loan account was saved as 1020105803, the customer's own savings account.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const read = f => fs.readFileSync(f, 'utf8');
const mod = {};
vm.runInNewContext(ts.transpileModule(read('src/api/loans.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText,
  { exports: mod, require: () => ({}), console, Date });
const L = mod;
const owoeye = { accountNumber: '1020105803', legacyAccountNumber: '1100028087' };

test("the customer's own account (current or legacy) is refused as the loan account", () => {
  assert.match(L.loanAccountProblem('1020105803', owoeye), /customer's own/);
  assert.match(L.loanAccountProblem(' 1100028087 ', owoeye), /customer's own/);
  assert.equal(L.loanAccountProblem('3000012345', owoeye), null);
  assert.equal(L.loanAccountProblem('', owoeye), null);
  assert.match(L.loanAccountProblem('12 34', owoeye), /no spaces/);
  assert.equal(L.loanAccountProblem('3000012345', null), null);
});

test('customer mapping keeps the legacy account number', () => {
  const app = L.readLoanApp({ id: 'x', customer: { id: 'c', accountNumber: '1020105803', legacyAccountNumber: '1100028087' } });
  assert.equal(app.customer.legacyAccountNumber, '1100028087');
});

test('loan page: the check guards both save paths, and staff are told what blocks acceptance', () => {
  const s = read('src/components/loans/LoanApplicationDetailsPage.tsx');
  assert.match(s, /const accountError = loanAccountProblem\(loanAccount, app\.customer\)/);
  assert.match(s, /'Save loan account', 'primary', !cleanAccount \|\| !!accountError/);
  assert.match(s, /!!accountError, \(\) =>\s*\n\s*run\(\(\) => approveLoanApplication/);
  assert.doesNotMatch(s, /The bank pays the loan out through it/);
  assert.match(s, /acts\.canSendOffer && !app\.offerAccepted && scheduleCount === 0/);
  assert.match(s, /Waiting for schedule/);
  assert.match(s, /const savedAccountProblem = app\.coreLoanAccount \? loanAccountProblem\(app\.coreLoanAccount, app\.customer\)/);
  // Disburse is blocked while the saved loan account is the customer's own (button and modal).
  assert.match(s, /disabled=\{!app\.coreLoanAccount \|\| !!savedAccountProblem\}/);
  assert.match(s, /'Mark as disbursed', 'primary', !app\.coreLoanAccount \|\| !!loanAccountProblem\(app\.coreLoanAccount, app\.customer\)/);
});
