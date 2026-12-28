// workspace/whereisthesun/src/0-html.js
/* html`...`: the one way markup is written for innerHTML, outerHTML and insertAdjacentHTML. Every ${value} is escaped as text
   (& < > " '), so a name, a number or any saved or typed string can never become markup. The result is a fragment, and only
   fragments this function made are put in unescaped: nest html`...` pieces, or an array of them (rows.map(r => html`<li>${r}</li>`)),
   to build bigger markup. A fragment is a frozen object whose text sits in a WeakMap only this closure reads, so it cannot be made from
   an ordinary string (String(f) and JSON.stringify(f) give its text back), and html() refuses anything but a frozen strings array, as a
   template gives (call it only as a tag).
   null, undefined and false put nothing, so ${on && html`<b>On</b>`} reads naturally; an aria- attribute's own value says false (aria-pressed="${on}").
   Each slot's place is read from the template's own text (cached per template): as text a fragment goes in whole, inside a quoted
   attribute it is escaped like any value (it cannot close the quote), and inside a tag outside quotes (a name or unquoted value)
   spaces, = and ` are escaped too. Escaping makes a value safe as text and in a quoted ordinary attribute. It does not make a URL safe:
   pass one through Html.url(u), which keeps relative, http(s), data:image and blob: addresses (an item's drawn picture is a blob: this
   page made) and turns any other scheme (javascript:, vbscript:, data:text) into about:blank, and set it on an image after the markup
   is in place (img.src = Html.url(u)). Styles and event handlers are
   set on the element (el.style.setProperty('--rc', c), addEventListener). The linter's SEC_HTML_TEMPLATE_UNSAFE_CONTEXT finds a ${} in
   those places and any html(...) not used as a tag. Html.esc(s) is the same escape as a plain string, for code that writes text into
   markup some other way (an SVG built as a string by a tool).
   An attribute that can be absent is written ?hidden="${v}": null, undefined and false leave it out, true writes its bare name, any
   other value is its escaped text. A style, a URL or a handler is refused there too.
   Html.fill(el, markup) puts markup in an element, and text that is no fragment goes in as text. Two attributes of the markup are
   then set on the element itself, before anything is painted. data-css="--rc:${c};left:${x}px" is its style, one property at a time
   (setProperty, which keeps nothing the browser cannot read, and Html.url's schemes for a url()), and data-src="${u}" is an image's
   address, through Html.url. Html.dress(root) does the same for markup put in another way (insertAdjacentHTML).
   Html.or(a, b) is a, or b when a is an empty fragment. Html.inner(f) is a fragment without its outermost element.
   Html.put(f, mark, v) is f with v, as text, in the place of each mark.
   mustFind(root, selector) gives back a part of markup the game itself put there (a window's title, the top bar). A part that is not
   there is a mistake in the game, so it stops with an error that names the part and where it looked, which the crash report then shows.
   For an element that can rightly be missing, use querySelector and test the result. */
const Html = (() => {
  const FLAG = /\s\?([A-Za-z][\w-]*)="$/, NO_FLAG = /^(on.*|style|href|src|srcdoc|srcset|action|formaction|poster|data)$/i;
  const ARIA = /\saria-[\w-]+=["']$/;
  const texts = new WeakMap(), places = new WeakMap(), CH = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = v => String(v).replace(/[&<>"']/g, c => CH[c]);
  const escTag = v => esc(v).replace(/[\s=`]/g, c => '&#' + c.charCodeAt(0) + ';');
  function fragmentText(){ return texts.get(this) || ''; }
  const proto = Object.freeze(Object.create(null, { toString: { value: fragmentText }, toJSON: { value: fragmentText } }));
  const fragment = text => { const f = Object.freeze(Object.create(proto)); texts.set(f, text); return f; };
  // Where each slot falls: 'text', 'attr' (inside quotes in a tag), 'aria' (the whole value of an aria- attribute),
  // 'tag' (inside a tag outside quotes) or '?name', an attribute that can be absent.
  function slotPlaces(strings){
    let at = places.get(strings); if (at) return at; at = []; let st = 'text';
    for (let i = 0; i < strings.length; i++){
      const s = strings[i];
      for (let j = 0; j < s.length; j++){
        const c = s[j];
        if (st === 'text'){ if (c === '<' && /[A-Za-z/!]/.test(s[j + 1] || '')) st = 'tag'; }
        else if (st === 'tag'){ if (c === '>') st = 'text'; else if (c === '"') st = 'dq'; else if (c === "'") st = 'sq'; }
        else if ((st === 'dq' && c === '"') || (st === 'sq' && c === "'")) st = 'tag';
      }
      if (i === strings.length - 1) break;
      const flag = st === 'dq' && FLAG.exec(s);
      if (flag && (NO_FLAG.test(flag[1]) || strings[i + 1][0] !== '"')) throw new TypeError('html: ?' + flag[1] + ' takes one ${} and is no style, URL or handler');
      at.push(st === 'text' ? 'text' : flag ? '?' + flag[1] : st === 'tag' ? 'tag' : ARIA.test(s) ? 'aria' : 'attr');
    }
    places.set(strings, at); return at;
  }
  const flat = v => v == null || v === false ? '' : Array.isArray(v) ? v.map(flat).join('') : texts.has(v) ? texts.get(v) : String(v);
  // As text a fragment goes in whole and anything else is escaped; in a tag or attribute everything, fragments too, is escaped.
  function part(v, where){
    if (where === 'aria' && v === false) return 'false';
    if (where !== 'text') return (where === 'tag' ? escTag : esc)(flat(v));
    if (v == null || v === false) return '';
    if (Array.isArray(v)) return v.map(x => part(x, where)).join('');
    return texts.has(v) ? texts.get(v) : esc(v);
  }
  function html(strings){
    if (!Array.isArray(strings) || !Object.isFrozen(strings)) throw new TypeError('html must be used as a tag: html`...`'); // a template's strings are frozen
    const at = slotPlaces(strings); let s = strings[0];
    for (let i = 1; i < strings.length; i++){
      const where = at[i - 1], v = arguments[i];
      if (where[0] !== '?'){ s += part(v, where) + strings[i]; continue; }
      s = s.slice(0, -where.length - 2); // the ?name=" already written
      s += (v == null || v === false ? '' : v === true ? where.slice(1) : where.slice(1) + '="' + part(v, 'attr') + '"') + strings[i].slice(1);
    }
    return fragment(s);
  }
  function url(u){
    const t = String(u == null ? '' : u).replace(/[\u0000-\u0020\u007f]/g, ''), m = /^([A-Za-z][A-Za-z0-9+.-]*):/.exec(t);
    if (!m) return String(u == null ? '' : u);
    const scheme = m[1].toLowerCase();
    return scheme === 'http' || scheme === 'https' || scheme === 'tel' || scheme === 'blob' || (scheme === 'data' && /^data:image\//i.test(t)) ? String(u) : 'about:blank';
  }
  const DRESSED = / data-(?:css|src|href)="/;
  const safeUrls = v => v.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (m, q, u) => (u[0] === '#' || url(u) !== 'about:blank' ? m : 'none'));
  function dress(root){
    for (const e of root.querySelectorAll('[data-css],[data-src]')){
      const css = e.getAttribute('data-css'), pic = e.getAttribute('data-src');
      if (css != null){
        for (const rule of css.split(/;(?![^(]*\))/)){
          const k = rule.indexOf(':'); if (k > 0) e.style.setProperty(rule.slice(0, k).trim(), safeUrls(rule.slice(k + 1).trim()));
        }
        e.removeAttribute('data-css');
      }
      if (pic != null){ e.src = url(pic); e.removeAttribute('data-src'); }
      const link = e.getAttribute('data-href');
      if (link != null){ e.setAttribute('href', url(link)); e.removeAttribute('data-href'); }
    }
    return root;
  }
  function fill(el, markup){ el.innerHTML = html`${markup}`; return DRESSED.test(flat(markup)) ? dress(el) : el; }
  // A fragment is an object, so an empty one still tests true: or(a, b) gives a when it holds anything, else b.
  const or = (a, b) => (part(a, 'text') ? a : b);
  // What is inside a fragment's outermost element (a picture's drawing, to go in another frame).
  const inner = f => fragment(part(f, 'text').replace(/^\s*<[^>]*>|<\/[^<>]*>\s*$/g, ''));
  // A fragment with each mark (a character no markup has) in it replaced by v as text, for words put in after the markup is made.
  const put = (f, mark, v) => fragment(part(f, 'text').split(mark).join(esc(v)));
  return { html, esc, url, fill, dress, or, inner, put };
})();
const html = Html.html;
function keepFailure(e, names) {
  var name = e && e.name;
  if (names && name && names.indexOf(name) !== -1) return;
  throw e;
}
if (typeof window !== "undefined") window.keepFailure = keepFailure;
const mustFind = (root, selector) => {
  const found = root.querySelector(selector); if (found) return found;
  const where = root.nodeType === 9 ? 'document' : (root.localName || 'fragment') + (root.id ? '#' + root.id : root.className ? '.' + root.className : '');
  throw new Error('mustFind: no ' + selector + ' in ' + where);
};
if (typeof module !== 'undefined' && module.exports) module.exports = { Html, mustFind };
