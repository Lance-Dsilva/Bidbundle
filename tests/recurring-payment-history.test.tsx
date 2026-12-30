// @vitest-environment jsdom
import {afterEach, expect, it, vi} from 'vitest';
import {cleanup, render, screen} from '@testing-library/react';
vi.mock('@/components/recurring-plans/RecurringPaymentRecovery',()=>({RecurringPaymentRecovery:()=> <button>Authorized recovery</button>}));
import {RecurringPaymentHistory, type RecurringPaymentSummary} from '@/components/recurring-plans/RecurringPaymentHistory';
afterEach(cleanup);
const payment: RecurringPaymentSummary = {id:'private-charge-id',sourceKind:'monthly',localMonth:'2026-11',status:'succeeded',amountCents:1201,feeCents:200,currency:'usd',refundedCents:1000,providerNetCents:null,holdReason:null,lines:[{visitId:'private-visit-id',localDate:'2026-11-05',grossCents:1201,refundedCents:1000}]};
it('shows aggregate and constituent refunds without leaking identifiers or provider fields',()=>{
 const {container}=render(<RecurringPaymentHistory payments={[payment]}/>);
 expect(screen.getByText('Paid')).toBeTruthy();
 expect(screen.getByText('Total charged').nextSibling?.textContent).toBe('$12.01');
 expect(screen.getByText('Service').nextSibling?.textContent).toBe('$10.01');
 expect(screen.getByText('Bundleen fee').nextSibling?.textContent).toBe('$2.00');
 expect(screen.getByText('Sales tax').nextSibling?.textContent).toBe('$0.00');
 expect(screen.getByText('2026-11-05')).toBeTruthy();
 expect(container.textContent).toContain('$12.01 including Bundleen’s fee');
 expect(container.textContent).toContain('$10.00');
 expect(container.textContent).not.toContain('private-');
 expect(screen.queryByText('Provider share after refunds')).toBeNull();
});
it('does not represent provider entitlement as a completed payout',()=>{
 render(<RecurringPaymentHistory payments={[{...payment,providerNetCents:1}]}/>);
 expect(screen.getByText('$0.01')).toBeTruthy();
 expect(screen.getByText(/not confirmation that a payout/)).toBeTruthy();
});
it('prioritizes reconciliation holds and does not expose raw reasons',()=>{
 const {container}=render(<RecurringPaymentHistory payments={[{...payment,holdReason:'internal_processor_mismatch'}]}/>);
 expect(screen.getByText('Billing review needed')).toBeTruthy();
 expect(screen.queryByText('Paid')).toBeNull();
 expect(container.textContent).not.toContain('internal_processor_mismatch');
});
it('explains empty history without implying a card setup charge',()=>{
 render(<RecurringPaymentHistory payments={[]}/>);
 expect(screen.getByText(/Saving a card does not create a charge/)).toBeTruthy();
});

it('labels partial refunds and canceled payments without implying ongoing processing',()=>{
 render(<RecurringPaymentHistory payments={[{...payment,status:'partially_refunded'}, {...payment,id:'canceled',status:'canceled'}]}/>);
 expect(screen.getByText('Partially refunded')).toBeTruthy();
 expect(screen.getByText('Payment canceled')).toBeTruthy();
});
it('does not guess that an unknown status means payment processing',()=>{
 render(<RecurringPaymentHistory payments={[{...payment,status:'future_state'}]}/>);
 expect(screen.getByText('Payment status unavailable')).toBeTruthy();
 expect(screen.queryByText('Payment processing')).toBeNull();
});

it('shows recovery only when the server explicitly grants the capability',()=>{
 const {rerender}=render(<RecurringPaymentHistory payments={[payment]}/>);
 expect(screen.queryByText('Authorized recovery')).toBeNull();
 rerender(<RecurringPaymentHistory payments={[{...payment,canRecover:false}]}/>);
 expect(screen.queryByText('Authorized recovery')).toBeNull();
 rerender(<RecurringPaymentHistory payments={[{...payment,canRecover:true}]}/>);
 expect(screen.getByText('Authorized recovery')).toBeTruthy();
});
it('links receipts only with server-granted availability and isolates the new tab',()=>{
 const {rerender}=render(<RecurringPaymentHistory payments={[payment]}/>);
 expect(screen.queryByRole('link',{name:'View receipt'})).toBeNull();
 rerender(<RecurringPaymentHistory payments={[{...payment,receiptAvailable:true}]}/>);
 const link=screen.getByRole('link',{name:'View receipt'});
 expect(link.getAttribute('href')).toBe('/api/recurring-payments/private-charge-id/receipt');
 expect(link.getAttribute('rel')).toBe('noopener noreferrer');
});

it('says an unpaid bill is due, not charged, and names the month and home',()=>{
 render(<RecurringPaymentHistory payments={[{...payment,status:'failed',refundedCents:0,homeLabel:'Unit 4'}]}/>);
 expect(screen.getByText('Total due').nextSibling?.textContent).toBe('$12.01');
 expect(screen.queryByText('Total charged')).toBeNull();
 expect(screen.getByRole('heading',{level:3}).textContent).toBe('Monthly service · November 2026 · Unit 4');
});
