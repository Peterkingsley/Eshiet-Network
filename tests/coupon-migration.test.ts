import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { sql, config } from "../src/core.js";

after(() => sql.end());

test("coupon migration preserves legacy codes, claimed devices and network sessions", async () => {
  assert.equal(config.APP_MODE, "local");
  const schema = `upgrade_${randomUUID().replaceAll("-", "")}`;
  await sql.begin(async (tx) => {
    await tx`create schema ${tx(schema)}`;
    await tx`set local search_path to ${tx(schema)},public`;
    for (const name of [
      "001.sql",
      "002_accounts.sql",
      "003_account_roles.sql",
      "004_payments.sql",
      "005_settlement.sql",
      "006_entitlements.sql",
      "007_operations.sql",
    ])
      await tx.unsafe(readFileSync(`db/${name}`, "utf8"));
    const [user] =
      await tx`insert into users(full_name,normalized_email,phone_e164,password_hash,email_verified_at)
      values('Legacy','legacy@example.test','+2348000000000','disabled',now()) returning id`;
    const [plan] = await tx`select * from plans where name='Weekly'`;
    const [order] =
      await tx`insert into orders(user_id,plan_id,plan_snapshot,amount_minor,payment_method,idempotency_key,status)
      values(${user.id},${plan.id},${tx.json(plan)},${plan.price},'wallet','legacy-order','paid') returning id`;
    const [sub] =
      await tx`insert into subscriptions(user_id,order_id,starts_at,expires_at,speed_policy_snapshot)
      values(${user.id},${order.id},now(),now()+interval '7 days',${tx.json(plan)}) returning id`;
    const codes = await tx`insert into coupons(subscription_id,code_hash,ciphertext,suffix)
      values(${sub.id},'legacy-one','preserved-one','0001'),(${sub.id},'legacy-two','preserved-two','0002') returning id`;
    const [device] = await tx`insert into devices(identity_hash) values('legacy-device') returning id`;
    const [gateway] = await tx`select id from gateways limit 1`;
    await tx`insert into coupon_redemptions(coupon_id,device_id,claimant,gateway_id,state)
      values(${codes[0].id},${device.id},${user.id},${gateway.id},'authorized')`;
    await tx`insert into network_sessions(coupon_id,gateway_id,nonce,aggregate_mbps,decision)
      values(${codes[0].id},${gateway.id},${randomUUID()},9,'authorized')`;
    await tx.unsafe(readFileSync("db/008_single_coupon_devices.sql", "utf8"));
    const stored =
      await tx`select ciphertext,device_limit,issuance_version from coupons order by suffix`;
    assert.deepEqual(
      stored.map((r) => r.ciphertext),
      ["preserved-one", "preserved-two"],
    );
    assert.ok(stored.every((r) => r.device_limit === 1 && r.issuance_version === 1));
    const status = await tx`select state,devices_used from coupon_status order by devices_used desc`;
    assert.equal(status[0].state, "authorized");
    assert.equal(status[0].devices_used, 1);
    assert.equal(status[1].state, "unclaimed");
    const [binding] = await tx`select n.redemption_id,r.device_id from network_sessions n
      join coupon_redemptions r on r.id=n.redemption_id and r.coupon_id=n.coupon_id`;
    assert.equal(binding.device_id, device.id);
    assert.ok(binding.redemption_id);
    await tx`drop schema ${tx(schema)} cascade`;
  });
});
