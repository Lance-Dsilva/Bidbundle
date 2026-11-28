import { describe,it,expect } from 'vitest';
import {requireSandboxEvidence,FRESH_SANDBOX_ACK,assertSandboxIdentity} from './postgres/stripe-live-resume-guard';
describe('manual sandbox resume guard',()=>{
 it('blocks lost evidence by default and policy recheck alone',()=>{for(const ack of [undefined,'1'])expect(()=>requireSandboxEvidence(null,ack)).toThrow('evidence missing');});
 it('requires exact separate fresh acknowledgement',()=>expect(requireSandboxEvidence(null,FRESH_SANDBOX_ACK)).toEqual({resumeVersion:1}));
 it('does not override historical evidence with fresh acknowledgment',()=>expect(()=>requireSandboxEvidence({cardVerified:true},FRESH_SANDBOX_ACK)).toThrow('reconciliation'));
 it.each(['charged','transferred','refunded','fullRefunded'])('blocks %s partial financial resume',flag=>expect(()=>requireSandboxEvidence({resumeVersion:1,platformAccountId:'acct_fixture',[flag]:true})).toThrow('record-only'));
 it('retains reconciled evidence without mutating it',()=>{const e={resumeVersion:1,platformAccountId:'acct_fixture',cardVerified:true};expect(requireSandboxEvidence(e)).toBe(e);});
 it('rejects mismatched or missing resource identity',()=>{for(const pair of [[null,null],['acct_one','acct_two'],['','']])expect(()=>assertSandboxIdentity(...pair as [unknown,unknown])).toThrow('identity mismatch');expect(()=>assertSandboxIdentity('acct_one','acct_one')).not.toThrow();});
});
