import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import ts from "typescript"

const source = await readFile(new URL("../src/api/config.ts", import.meta.url), "utf8")
async function configFor(env: Record<string, string>) {
  const { outputText } = ts.transpileModule(
    source.replace("import.meta.env", JSON.stringify(env)),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext } },
  )
  return (await import(`data:text/javascript,${encodeURIComponent(outputText)}`)).API_CONFIG
}

test("customer sign-in defaults to Google only when the flag is absent or empty", async () => {
  for (const env of [{}, { VITE_GOOGLE_LOGIN: "" }]) {
    assert.equal((await configFor(env)).googleLogin, true)
  }
})

test("Google-only sign-in is enabled by true and disabled explicitly by false", async () => {
  for (const value of ["true", " TRUE "]) {
    assert.equal((await configFor({ VITE_GOOGLE_LOGIN: value })).googleLogin, true)
  }
  for (const value of ["false", " FALSE "]) {
    assert.equal((await configFor({ VITE_GOOGLE_LOGIN: value })).googleLogin, false)
  }
})

test("Google-only mode stays enabled when the client ID is missing", async () => {
  const config = await configFor({ VITE_GOOGLE_LOGIN: "true" })
  assert.equal(config.googleLogin, true)
  assert.equal(config.googleClientId, "")
})
