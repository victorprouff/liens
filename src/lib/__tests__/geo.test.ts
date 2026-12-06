import { test } from "node:test";
import assert from "node:assert/strict";
import { countryOf, requestCountry } from "../geo";

test("countryOf finds the country of public IPv4 and IPv6 addresses", async () => {
  assert.equal(await countryOf("90.0.0.1"), "FR");
  assert.equal(await countryOf("::ffff:90.0.0.1"), "FR");
  assert.equal(await countryOf("2a01:cb00::1"), "FR");
  assert.equal(await countryOf("8.8.8.8"), "US");
});

test("countryOf returns null for private, missing or invalid addresses", async () => {
  assert.equal(await countryOf("192.168.1.1"), null);
  assert.equal(await countryOf("10.0.0.1"), null);
  assert.equal(await countryOf(null), null);
  assert.equal(await countryOf("not-an-ip"), null);
});

test("requestCountry ignores a country header unless GEOIP_COUNTRY_HEADER names it", async () => {
  delete process.env.GEOIP_COUNTRY_HEADER;
  assert.equal(await requestCountry(new Headers({ "cf-ipcountry": "BE", "x-real-ip": "90.0.0.1" })), "FR");
  assert.equal(await requestCountry(new Headers({ "x-forwarded-for": "8.8.8.8, 90.0.0.1" })), "FR");
  assert.equal(await requestCountry(new Headers()), null);

  process.env.GEOIP_COUNTRY_HEADER = "cf-ipcountry";
  try {
    assert.equal(await requestCountry(new Headers({ "cf-ipcountry": "be", "x-real-ip": "90.0.0.1" })), "BE");
    assert.equal(await requestCountry(new Headers({ "cf-ipcountry": "XX", "x-real-ip": "90.0.0.1" })), "FR");
  } finally {
    delete process.env.GEOIP_COUNTRY_HEADER;
  }
});
