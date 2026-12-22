import test from "node:test";import assert from "node:assert/strict";import {signWebhook,verifyWebhook} from "../src/lib/webhook";
test("valid HMAC signature is accepted",()=>{const raw='{"eventId":"evt_1"}';const sig=signWebhook(raw,"test-secret");assert.equal(verifyWebhook(raw,sig,"test-secret"),true);});
test("invalid signature is rejected",()=>{assert.equal(verifyWebhook('{"x":1}',"bad","test-secret"),false);});
test("body tampering is rejected",()=>{const raw='{"x":1}';const sig=signWebhook(raw,"test-secret");assert.equal(verifyWebhook('{"x":2}',sig,"test-secret"),false);});