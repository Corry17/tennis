const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')

// 只替换依赖小程序运行时的存储/API；业务模块与其内部依赖仍执行真实代码。
function environment(initial = {}, overrides = {}) {
  const data = new Map(Object.entries(initial))
  const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value))
  const taro = {
    getStorageSync: key => clone(data.get(key)),
    setStorageSync: (key, value) => { data.set(key, clone(value)) },
    removeStorageSync: key => data.delete(key),
    ...overrides
  }
  const cache = new Map()
  function load(file) {
    const absolute = path.resolve(__dirname, '../../', file)
    if (!fs.existsSync(absolute)) return {}
    if (cache.has(absolute)) return cache.get(absolute).exports
    const mod = new Module(absolute, module)
    mod.filename = absolute
    mod.paths = Module._nodeModulePaths(path.dirname(absolute))
    cache.set(absolute, mod)
    mod.require = request => {
      if (request === '@tarojs/taro') return taro
      if (request.endsWith('.scss')) return {}
      if (request === '@tarojs/components') return new Proxy({}, { get: (_, name) => String(name) })
      if (request.startsWith('.')) {
        const resolved = path.resolve(path.dirname(absolute), request)
        const candidate = [resolved, `${resolved}.ts`, `${resolved}.tsx`, `${resolved}/index.ts`, `${resolved}/index.tsx`].find(p => fs.existsSync(p) && fs.statSync(p).isFile())
        if (candidate) return load(candidate)
      }
      return Module.createRequire(absolute)(request)
    }
    const compiled = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
      fileName: absolute,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, experimentalDecorators: true, jsx: ts.JsxEmit.ReactJSX }
    })
    mod._compile(compiled.outputText, absolute)
    return mod.exports
  }
  return { load, taro, data }
}

const session = { token: 'test-session', platform: 'h5', loginAt: 0, expireAt: 4102444800000 }
module.exports = { environment, session }
