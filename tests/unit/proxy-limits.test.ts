/* eslint-disable @typescript-eslint/no-floating-promises -- node:test registration calls intentionally return promises. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { clientNetworkKey, clientUsageKey, type UsageRequest } from '../../proxy/limits'

function requestFrom(headers: Record<string, string>, ip?: string): UsageRequest {
  return {
    get: (name) => headers[name.toLowerCase()],
    ip,
  }
}

describe('clientUsageKey', () => {
  it('keys a full IPv6 address on its /64', () => {
    assert.equal(
      clientUsageKey(requestFrom({ 'cf-connecting-ip': '2001:0db8:0a0b:12f0:0000:0000:0000:0001' })),
      'cf:2001:db8:a0b:12f0::/64',
    )
    assert.equal(
      clientUsageKey(requestFrom({ 'cf-connecting-ip': '2001:db8:a0b:12f0:ffff:1:2:3' })),
      clientUsageKey(requestFrom({ 'cf-connecting-ip': '2001:db8:a0b:12f0::9' })),
    )
  })

  it('expands :: shorthand before keeping four hextets', () => {
    assert.equal(clientUsageKey(requestFrom({ 'cf-connecting-ip': '2001:db8::1' })), 'cf:2001:db8:0:0::/64')
    assert.equal(clientUsageKey(requestFrom({ 'x-forwarded-for': '::1' })), 'xff:0:0:0:0::/64')
    assert.notEqual(
      clientUsageKey(requestFrom({ 'cf-connecting-ip': '2001:db8:1::1' })),
      clientUsageKey(requestFrom({ 'cf-connecting-ip': '2001:db8:2::1' })),
    )
  })

  it('passes IPv4 through unchanged', () => {
    assert.equal(clientUsageKey(requestFrom({ 'cf-connecting-ip': '203.0.113.7' })), 'cf:203.0.113.7')
    assert.equal(clientUsageKey(requestFrom({ 'x-forwarded-for': '198.51.100.1, 10.0.0.1' })), 'xff:198.51.100.1')
    assert.equal(clientUsageKey(requestFrom({}, '::ffff:192.0.2.1')), 'socket:192.0.2.1')
  })
})

it('clientNetworkKey keys an IPv6 address on its /48 and leaves an IPv4 one whole', () => {
  assert.equal(clientNetworkKey(requestFrom({ 'cf-connecting-ip': '2001:db8:a0b:12f0::9' })), 'cf:2001:db8:a0b::/48')
  assert.equal(clientNetworkKey(requestFrom({ 'cf-connecting-ip': '203.0.113.7' })), 'cf:203.0.113.7')
})
