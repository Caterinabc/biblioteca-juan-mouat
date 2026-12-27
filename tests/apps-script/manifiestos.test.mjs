// Comprueba que los manifiestos (appsscript.json) tengan la configuración correcta.
// Se ejecuta antes de subir con clasp: `npm run apps:verificar`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'apps-script')
const leer = (p) => JSON.parse(readFileSync(join(raiz, p, 'appsscript.json'), 'utf8'))
const SCOPE = (n) => `https://www.googleapis.com/auth/${n}`

test('panel: privado, corre como quien lo abre', () => {
  const m = leer('panel')
  assert.equal(m.timeZone, 'America/Santiago')
  assert.equal(m.runtimeVersion, 'V8')
  assert.equal(m.webapp?.executeAs, 'USER_ACCESSING')
  assert.equal(m.webapp?.access, 'ANYONE')
  for (const s of ['spreadsheets', 'script.scriptapp', 'script.send_mail', 'userinfo.email']) {
    assert.ok(m.oauthScopes?.includes(SCOPE(s)), `falta el permiso ${s}`)
  }
})

test('publico: corre como quien lo publica, sin pedir inicio de sesión', () => {
  const m = leer('publico')
  assert.equal(m.timeZone, 'America/Santiago')
  assert.equal(m.runtimeVersion, 'V8')
  assert.equal(m.webapp?.executeAs, 'USER_DEPLOYING')
  assert.equal(m.webapp?.access, 'ANYONE_ANONYMOUS')
  for (const s of ['spreadsheets', 'script.send_mail']) {
    assert.ok(m.oauthScopes?.includes(SCOPE(s)), `falta el permiso ${s}`)
  }
})
