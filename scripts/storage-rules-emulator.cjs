const { readFileSync } = require('node:fs')
const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const { assertFails, assertSucceeds, initializeTestEnvironment } = require('@firebase/rules-unit-testing')
const { getBytes, ref, uploadBytes } = require('firebase/storage')

const projectId = 'demo-quietly-creation'
const path = 'booking-references/customer-1/abcdefghijklmnopqrst/reference'
let environment

before(async () => {
  environment = await initializeTestEnvironment({
    projectId,
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  })
  await environment.withSecurityRulesDisabled(async (context) => {
    await uploadBytes(ref(context.storage(), path), new Blob(['reference'], { type: 'image/jpeg' }))
  })
})

after(async () => {
  await environment?.cleanup()
})

test('reference image reads stay owner or admin scoped', async () => {
  const owner = environment.authenticatedContext('customer-1').storage()
  const otherCustomer = environment.authenticatedContext('customer-2').storage()
  const admin = environment.authenticatedContext('admin-1', { admin: true }).storage()
  const anonymous = environment.unauthenticatedContext().storage()

  assert.equal((await assertSucceeds(getBytes(ref(owner, path)))).byteLength, 9)
  assert.equal((await assertSucceeds(getBytes(ref(admin, path)))).byteLength, 9)
  await assertFails(getBytes(ref(otherCustomer, path)))
  await assertFails(getBytes(ref(anonymous, path)))
})
