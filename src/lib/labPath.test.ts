import assert from 'node:assert/strict'
import test from 'node:test'
import { isLabPath, LAB_PATH } from './labPath.ts'

test('the lab lives at /lab and the landing stays at /', () => {
  assert.equal(LAB_PATH, '/lab')
  assert.equal(isLabPath('/'), false)
  assert.equal(isLabPath('/lab'), true)
  assert.equal(isLabPath('/lab/'), true)
  assert.equal(isLabPath('/laboratory'), false)
  assert.equal(isLabPath('/about'), false)
})
