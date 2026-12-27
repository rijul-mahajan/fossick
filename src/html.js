// Tagged template that escapes every value unless it is already safe HTML.
class Safe { constructor(s) { this.s = s } toString() { return this.s } }

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escape = v => String(v).replace(/[&<>"']/g, c => ESCAPES[c])
export const raw = s => new Safe(s)

const render = v => v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(render).join('') : v instanceof Safe ? v.s : escape(v)
export const html = (strings, ...values) => new Safe(strings.reduce((out, s, i) => out + render(values[i - 1]) + s))
