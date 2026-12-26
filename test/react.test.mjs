import assert from "node:assert/strict"
import { test } from "node:test"
import * as React from "react"
import * as runtime from "mfront-runtime"

test("React adapters preserve the original React exports", () => {
    assert.equal(runtime.useState, React.useState)
    assert.equal(runtime.Fragment, React.Fragment)
    const { zustandAdapter, ...react } = runtime
    for (const [name, value] of Object.entries(react)) {
        assert.equal(value, React[name], name)
    }
})
