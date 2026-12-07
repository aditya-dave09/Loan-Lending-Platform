const test = require('node:test');
const assert = require('node:assert/strict');
const codes = require('../src/modules/signature/signingOtp');
test('OTP is bound to secret, participant, agreement and nonce',()=>{
  const a=codes.issue('test-secret','loan-a','user-a');
  const r=codes.inspect(a.stored);
  assert.match(a.otp,/^\d{6}$/);
  assert.equal(r.attempts,0);
  assert.equal(codes.matches('test-secret','loan-a','user-a',a.otp,r),true);
  assert.equal(codes.matches('wrong','loan-a','user-a',a.otp,r),false);
  assert.equal(codes.matches('test-secret','loan-b','user-a',a.otp,r),false);
  assert.equal(codes.matches('test-secret','loan-a','user-b',a.otp,r),false);
  assert.equal(codes.matches('test-secret','loan-a','user-a',String((Number(a.otp)+1)%1000000).padStart(6,'0'),r),false);
  assert.notEqual(codes.issue('test-secret','loan-a','user-a').prefix,a.prefix);
});
test('legacy hashes and exhausted or malformed codes cannot verify',()=>{
  const a=codes.issue('test-secret','loan','user');
  assert.equal(codes.inspect('oldsha256'),null);
  assert.equal(codes.inspect(a.prefix+'6'),null);
  assert.equal(codes.matches('test-secret','loan','user',a.otp,codes.inspect(a.prefix+'5')),false);
  assert.equal(codes.matches('test-secret','loan','user',a.otp,codes.inspect(a.prefix+'4')),true);
});
