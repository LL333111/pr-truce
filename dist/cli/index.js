#!/usr/bin/env node
import { createRequire as __prTruceCreateRequire } from "node:module"; const require = __prTruceCreateRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = Symbol.for("yaml.alias");
    var DOC = Symbol.for("yaml.document");
    var MAP = Symbol.for("yaml.map");
    var PAIR = Symbol.for("yaml.pair");
    var SCALAR = Symbol.for("yaml.scalar");
    var SEQ = Symbol.for("yaml.seq");
    var NODE_TYPE = Symbol.for("yaml.node.type");
    var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
    var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
    var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
    var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
    var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
    var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
    function isCollection(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar;
    exports.isSeq = isSeq;
  }
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = Symbol("break visit");
    var SKIP = Symbol("skip children");
    var REMOVE = Symbol("remove node");
    function visit(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        visit_(null, node, visitor_, Object.freeze([]));
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    function visit_(key, node, visitor, path) {
      const ctrl = callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visit_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = visit_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = visit_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = visit_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        await visitAsync_(null, node, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node, visitor, path) {
      const ctrl = await callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visitAsync_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = await visitAsync_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = await visitAsync_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = await visitAsync_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node, visitor, path) {
      if (typeof visitor === "function")
        return visitor(key, node, path);
      if (identity.isMap(node))
        return visitor.Map?.(key, node, path);
      if (identity.isSeq(node))
        return visitor.Seq?.(key, node, path);
      if (identity.isPair(node))
        return visitor.Pair?.(key, node, path);
      if (identity.isScalar(node))
        return visitor.Scalar?.(key, node, path);
      if (identity.isAlias(node))
        return visitor.Alias?.(key, node, path);
      return void 0;
    }
    function replaceNode(key, path, node) {
      const parent = path[path.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node;
        else
          parent.value = node;
      } else if (identity.isDocument(parent)) {
        parent.contents = node;
      } else {
        const pt = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt} parent`);
      }
    }
    exports.visit = visit;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name = parts.shift();
        switch (name) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version] = parts;
            if (version === "1.1" || version === "1.2") {
              this.yaml.version = version;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version);
              onError(6, `Unsupported YAML version ${version}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source, onError) {
        if (source === "!")
          return "!";
        if (source[0] !== "!") {
          onError(`Not a valid tag: ${source}`);
          return null;
        }
        if (source[1] === "<") {
          const verbatim = source.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
            return null;
          }
          if (source[source.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source;
        onError(`Could not resolve tag: ${source}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit.visit(doc.contents, (_key, node) => {
            if (identity.isNode(node) && node.tag)
              tags[node.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
            lines.push(`%TAG ${handle} ${prefix}`);
        }
        return lines.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit.visit(root, {
        Value(_key, node) {
          if (node.anchor)
            anchors.add(node.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name = `${prefix}${i}`;
        if (!exclude.has(name))
          return name;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source) => {
          aliasObjects.push(source);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source of aliasObjects) {
            const ref = sourceObjects.get(source);
            if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
              ref.node.anchor = ref.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v, i) => toJS(v, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit = require_visit();
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node.NodeBase {
      constructor(source) {
        super(identity.ALIAS);
        this.source = source;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit.visit(doc, {
            Node: (_key, node) => {
              if (identity.isAlias(node) || identity.hasAnchor(node))
                nodes.push(node);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node of nodes) {
          if (node === this)
            break;
          if (node.anchor === this.source)
            found = node;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source = this.resolve(ctx.doc, ctx);
        if (!source) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node, anchors2) {
      if (identity.isAlias(node)) {
        const source = node.resolve(doc);
        const anchor = anchors2 && source && anchors2.get(source);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node)) {
        let count = 0;
        for (const item of node.items) {
          const c = getAliasCount(doc, item, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node)) {
        const kc = getAliasCount(doc, node.key, anchors2);
        const vc = getAliasCount(doc, node.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match = tags.filter((t) => t.tag === tagName);
        const tagObj = match.find((t) => !t.format) ?? match[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
      let ref = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref = sourceObjects.get(value);
        if (ref) {
          ref.anchor ?? (ref.anchor = onAnchor(value));
          return new Alias.Alias(ref.anchor);
        } else {
          ref = { anchor: null, node: null };
          sourceObjects.set(value, ref);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node2 = new Scalar.Scalar(value);
          if (ref)
            ref.node = node2;
          return node2;
        }
        tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node.tag = tagName;
      else if (!tagObj.default)
        node.tag = tagObj.tag;
      if (ref)
        ref.node = node;
      return node;
    }
    exports.createNode = createNode;
  }
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node = require_Node();
    function collectionFromPath(schema, path, value) {
      let v = value;
      for (let i = path.length - 1; i >= 0; --i) {
        const k = path[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v;
          v = a;
        } else {
          v = /* @__PURE__ */ new Map([[k, v]]);
        }
      }
      return createNode.createNode(v, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
    var Collection = class extends Node.NodeBase {
      constructor(type, schema) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema)
          copy.schema = schema;
        copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path, value) {
        if (isEmptyPath(path))
          this.add(value);
        else {
          const [key, ...rest] = path;
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.addIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.delete(key);
        const node = this.get(key, true);
        if (identity.isCollection(node))
          return node.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        const [key, ...rest] = path;
        const node = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node) ? node.value : node;
        else
          return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node) => {
          if (!identity.isPair(node))
            return false;
          const n = node.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.has(key);
        const node = this.get(key, true);
        return identity.isCollection(node) ? node.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        const [key, ...rest] = path;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.setIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
    }
    var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
      if (text.length <= endStep)
        return text;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text, i, indent.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text, i, indent.length);
          end = i + indent.length + endStep;
          split = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next = text[i + 1];
            if (next && next !== " " && next !== "\n" && next !== "	")
              split = i;
          }
          if (i >= end) {
            if (split) {
              folds.push(split);
              end = split + endStep;
              split = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text[i += 1];
                overflow = true;
              }
              const j = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j])
                return text;
              folds.push(j);
              escapedFolds[j] = true;
              end = j + endStep;
              split = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text;
      if (onFold)
        onFold();
      let res = text.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text.length;
        if (fold === 0)
          res = `
${indent}${text.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text[fold]}\\`;
          res += `
${indent}${text.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text, i, indent) {
      let end = i;
      let start = i + 1;
      let ch = text[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent) {
          ch = text[++i];
        } else {
          do {
            ch = text[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
    function lineLengthOverLimit(str, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit = lineWidth - indentLength;
      const strLen = str.length;
      if (strLen <= limit)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str[i] === "\n") {
          if (i - start > limit)
            return true;
          start = i + 1;
          if (strLen - start <= limit)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str = "";
      let start = 0;
      for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
        if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
          str += json.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json[i + 1]) {
            case "u":
              {
                str += json.slice(start, i);
                const code = json.substr(i + 2, 4);
                switch (code) {
                  case "0000":
                    str += "\\0";
                    break;
                  case "0007":
                    str += "\\a";
                    break;
                  case "000b":
                    str += "\\v";
                    break;
                  case "001b":
                    str += "\\e";
                    break;
                  case "0085":
                    str += "\\N";
                    break;
                  case "00a0":
                    str += "\\_";
                    break;
                  case "2028":
                    str += "\\L";
                    break;
                  case "2029":
                    str += "\\P";
                    break;
                  default:
                    if (code.substr(0, 2) === "00")
                      str += "\\x" + code.substr(2);
                    else
                      str += json.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
                i += 1;
              } else {
                str += json.slice(start, i) + "\n\n";
                while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                  str += "\n";
                  i += 2;
                }
                str += indent;
                if (json[i + 2] === " ")
                  str += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str = start ? str + json.slice(start) : json;
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent}`);
      }
      const indentSize = indent ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent}`);
      return `|${header}
${indent}${start}${value}${end}`;
    }
    function plainString(item, ctx, onComment, onChompKeep) {
      const { type, value } = item;
      const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent === "") {
          ctx.forceBlockIndent = true;
          return blockString(item, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str = value.replace(/\n+/g, `$&
${indent}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
      let { type } = item;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options) {
      const opt = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options);
      let inFlow;
      switch (opt.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
        inFlow,
        options: opt
      };
    }
    function getTagObject(tags, item) {
      if (item.tag) {
        const match = tags.filter((t) => t.tag === item.tag);
        if (match.length > 0)
          return match.find((t) => t.format === item.format) ?? match[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item)) {
        obj = item.value;
        let match = tags.filter((t) => t.identify?.(obj));
        if (match.length > 1) {
          const testMatch = match.filter((t) => t.test);
          if (testMatch.length > 0)
            match = testMatch;
        }
        tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
      } else {
        obj = item;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name} value`);
      }
      return tagObj;
    }
    function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify(item, ctx, onComment, onChompKeep) {
      if (identity.isPair(item))
        return item.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item)) {
        if (ctx.doc.directives)
          return item.toString(ctx);
        if (ctx.resolvedAliases?.has(item)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
          item = item.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
      const props = stringifyProps(node, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str;
      return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str === "" ? "?" : explicitKey ? `? ${str}` : str;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str = `? ${str}`;
        if (keyComment && !keyCommentDone) {
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        str = `? ${str}
${indent}:`;
      } else {
        str = `${str}:`;
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (identity.isSeq(source))
        for (const it of source.items)
          mergeValue(ctx, map, it);
      else if (Array.isArray(source))
        for (const it of source)
          mergeValue(ctx, map, it);
      else
        mergeValue(ctx, map, source);
    }
    function mergeValue(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (!identity.isMap(source))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node of ctx.anchors.keys())
          strCtx.anchors.add(node.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema);
        if (identity.isNode(value))
          value = value.clone(schema);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify2 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify2(collection, ctx, options);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment2 = null;
        if (identity.isNode(item)) {
          if (!chompKeep && item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
          if (item.comment)
            comment2 = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str2 = stringify.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines.push(blockItemPrefix + str2);
      }
      let str;
      if (lines.length === 0) {
        str = flowChars.start + flowChars.end;
      } else {
        str = lines[0];
        for (let i = 1; i < lines.length; ++i) {
          const line = lines[i];
          str += line ? `
${indent}${line}` : "\n";
        }
      }
      if (comment) {
        str += "\n" + stringifyComment.indentComment(commentString(comment), indent);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment = null;
        if (identity.isNode(item)) {
          if (item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, false);
          if (item.comment)
            comment = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item.value) ? item.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str = stringify.stringify(item, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
        if (i < items.length - 1) {
          str += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str += ",";
          }
        }
        if (comment)
          str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
        lines.push(str);
        linesAtValue = lines.length;
      }
      const { start, end } = flowChars;
      if (lines.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str = start;
          for (const line of lines)
            str += line ? `
${indentStep}${indent}${line}` : "\n";
          return `${str}
${indent}${end}`;
        } else {
          return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent);
        lines.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it of items) {
        if (identity.isPair(it)) {
          if (it.key === key || it.key === k)
            return it;
          if (identity.isScalar(it.key) && it.key.value === k)
            return it;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema) {
        super(identity.MAP, schema);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema.sortMapEntries === "function") {
          map.items.sort(schema.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it = findPair(this.items, key);
        if (!it)
          return false;
        const del = this.items.splice(this.items.indexOf(it), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it = findPair(this.items, key);
        const node = it?.value;
        return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item of this.items) {
          if (!identity.isPair(item))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema) {
        super(identity.SEQ, schema);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it = this.items[idx];
        return !keepScalar && identity.isScalar(it) ? it.value : it;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item of this.items)
          seq.push(toJS.toJS(item, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it : String(i++);
              it = replacer.call(obj, key, it);
            }
            seq.items.push(createNode.createNode(it, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify(item, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string;
  }
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
      stringify({ source, value }, ctx) {
        if (source && boolTag.test.test(source)) {
          const sv = source[0] === "t" || source[0] === "T";
          if (value === sv)
            return source;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num = typeof value === "number" ? value : Number(value);
      if (!isFinite(num))
        return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str));
        const dot = str.indexOf(".");
        if (dot !== -1 && str[str.length - 1] === "0")
          node.minFractionDigits = str.length - dot - 1;
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
      stringify: (node) => intStringify(node, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str) => str,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str) => str === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str) => parseFloat(str),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
        return str;
      }
    };
    var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str = atob(src.replace(/[\n\r]/g, ""));
          const buffer = new Uint8Array(str.length);
          for (let i = 0; i < str.length; ++i)
            buffer[i] = str.charCodeAt(i);
          return buffer;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str;
        if (typeof node_buffer.Buffer === "function") {
          str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str.length / lineWidth);
          const lines = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines[i] = str.substr(o, lineWidth);
          }
          str = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item = seq.items[i];
          if (identity.isPair(item))
            continue;
          else if (identity.isMap(item)) {
            if (item.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
            if (item.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
            }
            item = pair;
          }
          seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema, iterable, ctx) {
      const { replacer } = ctx;
      const pairs2 = new YAMLSeq.YAMLSeq(schema);
      pairs2.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it of iterable) {
          if (typeof replacer === "function")
            it = replacer.call(iterable, String(i++), it);
          let key, value;
          if (Array.isArray(it)) {
            if (it.length === 2) {
              key = it[0];
              value = it[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it}`);
          } else if (it && it instanceof Object) {
            const keys = Object.keys(it);
            if (keys.length === 1) {
              key = keys[0];
              value = it[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it;
          }
          pairs2.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs2;
    }
    var pairs = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema, iterable, ctx) {
        const pairs$1 = pairs.createPairs(schema, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source && boolObj.test.test(source))
        return source;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str.replace(/_/g, "")),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
        const dot = str.indexOf(".");
        if (dot !== -1) {
          const f = str.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node.minFractionDigits = f.length;
        }
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str, offset, radix, { intAsBigInt }) {
      const sign = str[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str = str.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str = `0b${str}`;
            break;
          case 8:
            str = `0o${str}`;
            break;
          case 16:
            str = `0x${str}`;
            break;
        }
        const n2 = BigInt(str);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value)) {
        const str = value.toString(radix);
        return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
      }
      return stringifyNumber.stringifyNumber(node);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
      stringify: (node) => intStringify(node, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
      stringify: (node) => intStringify(node, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema) {
        super(schema);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str, asBigInt) {
      const sign = str[0];
      const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
      const num = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
      return sign === "-" ? num(-1) * res : res;
    }
    function stringifySexagesimal(node) {
      let { value } = node;
      let num = (n) => n;
      if (typeof value === "bigint")
        num = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num(-1);
      }
      const _60 = num(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str) => parseSexagesimal(str, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str) {
        const match = str.match(timestamp.test);
        if (!match)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day, hour, minute, second] = match.map(Number);
        const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
        const tz = match[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var binary = require_binary();
    var bool = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.trueTag,
      bool.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema.schema],
      ["failsafe", [map.map, seq.seq, string.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema === "string" && schema || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options) {
      const lines = [];
      let hasDirectives = options.directives === true;
      if (options.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines.push("---");
      const ctx = stringify.createStringifyContext(doc, options);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines.length !== 1)
          lines.unshift("");
        const cs = commentString(doc.commentBefore);
        lines.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
          lines[lines.length - 1] = `--- ${body}`;
        } else
          lines.push(body);
      } else {
        lines.push(stringify.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines.push("...");
            lines.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines.push(`... ${cs}`);
          }
        } else {
          lines.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
            lines.push("");
          lines.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document = class _Document {
      constructor(value, replacer, options) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const opt = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options);
        this.options = opt;
        let { version } = opt;
        if (options?._directives) {
          this.directives = options._directives.atDocument();
          if (this.directives.yaml.explicit)
            version = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version });
        this.setSchema(version, options);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node, name) {
        if (!node.anchor) {
          const prev = anchors.anchorNames(this);
          node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
        }
        return new Alias.Alias(node.anchor);
      }
      createNode(value, replacer, options) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
          const asStr = replacer.filter(keyToStr).map(String);
          if (asStr.length > 0)
            replacer = replacer.concat(asStr);
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node))
          node.flow = true;
        setAnchors();
        return node;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options = {}) {
        const k = this.createNode(key, null, options);
        const v = this.createNode(value, null, options);
        return new Pair.Pair(k, v);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        if (Collection.isEmptyPath(path)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        if (Collection.isEmptyPath(path))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path) {
        if (Collection.isEmptyPath(path))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        if (Collection.isEmptyPath(path)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version, options = {}) {
        if (typeof version === "number")
          version = String(version);
        let opt;
        switch (version) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version;
            else
              this.directives = new directives.Directives({ version });
            opt = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt = null;
            break;
          default: {
            const sv = JSON.stringify(version);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options.schema instanceof Object)
          this.schema = options.schema;
        else if (opt)
          this.schema = new Schema.Schema(Object.assign(opt, options));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
          const s = JSON.stringify(options.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document;
  }
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name, pos, code, message) {
        super();
        this.name = name;
        this.code = code;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLParseError", pos, code, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLWarning", pos, code, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens[tokens.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
        onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st of key.end)
              if (st.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it of key.items) {
            for (const st of it.start)
              if (st.type === "newline")
                return true;
            if (it.sep) {
              for (const st of it.sep)
                if (st.type === "newline")
                  return true;
            }
            if (containsNewline(it.key) || containsNewline(it.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
      return items.some((pair) => isEqual(pair.key, search));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node.range[2];
        seq.items.push(node);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep = "";
        for (const token of end) {
          const { source, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep + cb;
              sep = "";
              break;
            }
            case "newline":
              if (comment)
                sep += source;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap = fc.start.source === "{";
      const fcName = isMap ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap && !sep && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap && !props.found && ctx.options.strict) {
              if (sep)
                for (const st of sep) {
                  if (st === valueProps.found)
                    break;
                  if (st.type === "newline") {
                    onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap ? "}" : "]";
      const [ce, ...ee] = fc.end;
      let cePos = offset;
      if (ce?.source === expectedEnd)
        cePos = ce.offset + ce.source.length;
      else {
        const name = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce && ce.source.length !== 1)
          ee.unshift(ce);
      }
      if (ee.length > 0) {
        const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt = ctx.schema.knownTags[tagName];
        if (kt?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
          tag = kt;
        } else {
          if (kt) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node.range = coll.range;
      node.tag = tagName;
      if (tag?.format)
        node.format = tag.format;
      return node;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar, onError) {
      const start = scalar.offset;
      const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines = scalar.source ? splitLines(scalar.source) : [];
      let chompStart = lines.length;
      for (let i = lines.length - 1; i >= 0; --i) {
        const content = lines[i][1];
        if (content === "" || content === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar.source)
          end2 += scalar.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar.indent + header.indent;
      let offset = scalar.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent, content] = lines[i];
        if (content === "" || content === "\r") {
          if (header.indent === 0 && indent.length > trimIndent)
            trimIndent = indent.length;
        } else {
          if (indent.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent.length + content.length + 1;
      }
      for (let i = lines.length - 1; i >= chompStart; --i) {
        if (lines[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent, content] = lines[i];
        offset += indent.length + content.length + 1;
        const crlf = content[content.length - 1] === "\r";
        if (crlf)
          content = content.slice(0, -1);
        if (content && indent.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
        } else if (indent.length > trimIndent || content[0] === "	") {
          if (sep === " ")
            sep = "\n";
          else if (!prevMoreIndented && sep === "\n")
            sep = "\n\n";
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
          prevMoreIndented = true;
        } else if (content === "") {
          if (sep === "\n")
            value += "\n";
          else
            sep = "\n";
        } else {
          value += sep + content;
          sep = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines.length; ++i)
            value += "\n" + lines[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source } = props[0];
      const mode = source[0];
      let indent = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source.length; ++i) {
        const ch = source[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent && n)
            indent = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
      let hasSpace = false;
      let comment = "";
      let length = source.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent, chomp, comment, length };
    }
    function splitLines(source) {
      const split = source.split(/\n( *)/);
      const first = split[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines = [line0];
      for (let i = 1; i < split.length; i += 2)
        lines.push([split[i], split[i + 1]]);
      return lines;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar, strict, onError) {
      const { offset, type, source, end } = scalar;
      let _type;
      let value;
      const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source.length, offset + source.length]
          };
      }
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
      return {
        value,
        type: _type,
        comment: re.comment,
        range: [offset, valueEnd, re.offset]
      };
    }
    function plainValue(source, onError) {
      let badChar = "";
      switch (source[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source);
    }
    function singleQuotedValue(source, onError) {
      if (source[source.length - 1] !== "'" || source.length === 1)
        onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source) {
      const line = /(.*?)\r?\n/sy;
      let match = line.exec(source);
      if (!match)
        return source;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match[1].replace(trimEnd, "");
      let sep = " ";
      let pos = line.lastIndex;
      while (match = line.exec(source)) {
        const lm = match[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep === "\n")
            res += sep;
          else
            sep = "\n";
        } else {
          res += sep + lm;
          sep = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match = last.exec(source);
      return res + sep + (match?.[1] ?? "");
    }
    function doubleQuotedValue(source, onError) {
      let res = "";
      for (let i = 1; i < source.length - 1; ++i) {
        const ch = source[i];
        if (ch === "\r" && source[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next = source[++i];
          const cc = escapeCodes[next];
          if (cc)
            res += cc;
          else if (next === "\n") {
            next = source[i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "\r" && source[i + 1] === "\n") {
            next = source[++i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "x" || next === "u" || next === "U") {
            const length = next === "x" ? 2 : next === "u" ? 4 : 8;
            res += parseCharCode(source, i + 1, length, onError);
            i += length;
          } else {
            const raw = source.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
            res += raw;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
          if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
            res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source[source.length - 1] !== '"' || source.length === 1)
        onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source, offset) {
      let fold = "";
      let ch = source[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source, offset, length, onError) {
      const cc = source.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code);
      } catch {
        const raw = source.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        return raw;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar = new Scalar.Scalar(value);
      }
      scalar.range = range;
      scalar.source = value;
      if (type)
        scalar.type = type;
      if (tagName)
        scalar.tag = tagName;
      if (tag.format)
        scalar.format = tag.format;
      if (comment)
        scalar.comment = comment;
      return scalar;
    }
    function findScalarTagByName(schema, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt = schema.knownTags[tagName];
      if (kt && !kt.collection) {
        schema.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
        return kt;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
      const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
      if (schema.compat) {
        const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st = before[i];
          switch (st.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st.source.length;
              continue;
          }
          st = before[++i];
          while (st?.type === "space") {
            offset += st.source.length;
            st = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node.comment = comment;
        else
          node.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node.srcToken = token;
      return node;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node.anchor = anchor.source.substring(1);
        if (node.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        node.comment = comment;
        node.range[2] = end;
      }
      return node;
    }
    function composeAlias({ options }, { offset, source, end }, onError) {
      const alias = new Alias.Alias(source.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
      alias.range = [offset, valueEnd, re.offset];
      if (re.comment)
        alias.comment = re.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options);
      const doc = new Document.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re.comment)
        doc.comment = re.comment;
      doc.range = [offset, contentEnd, re.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source } = src;
      return [offset, offset + (typeof source === "string" ? source.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source = prelude[i];
        switch (source[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source, code, message, warning) => {
          const pos = getErrorPos(source);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code, message));
        };
        this.directives = new directives.Directives({ version: options.version || "1.2" });
        this.options = options;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it = dc.items[0];
            if (identity.isPair(it))
              it = it.key;
            const cb = it.commentBefore;
            it.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens, forceDoc = false, endOffset = -1) {
        for (const token of tokens)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict = true, onError) {
      if (token) {
        const _onError = (pos, code, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context) {
      const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context.end ?? [
        { type: "newline", offset: -1, indent, source: "\n" }
      ];
      switch (source[0]) {
        case "|":
        case ">": {
          const he = source.indexOf("\n");
          const head = source.substring(0, he);
          const body = source.substring(he + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent, source: head }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent, source: "\n" });
          return { type: "block-scalar", offset, indent, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent, source, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent, source, end };
        default:
          return { type: "scalar", offset, indent, source, end };
      }
    }
    function setScalarValue(token, value, context = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
      let indent = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent === "number")
        indent += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent === null,
        indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source);
          break;
        case '"':
          setFlowScalarValue(token, source, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source, "scalar");
      }
    }
    function setBlockScalarValue(token, source) {
      const he = source.indexOf("\n");
      const head = source.substring(0, he);
      const body = source.substring(he + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head;
        token.source = body;
      } else {
        const { offset } = token;
        const indent = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st of end)
          switch (st.type) {
            case "space":
            case "comment":
              props.push(st);
              break;
            case "newline":
              props.push(st);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source, end: [nl] });
          break;
        }
        default: {
          const indent = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent, source, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item of token.items)
            res += stringifyItem(item);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item of token.items)
            res += stringifyItem(item);
          for (const st of token.end)
            res += st.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep, value }) {
      let res = "";
      for (const st of start)
        res += st.source;
      if (key)
        res += stringifyToken(key);
      if (sep)
        for (const st of sep)
          res += st.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = Symbol("break visit");
    var SKIP = Symbol("skip children");
    var REMOVE = Symbol("remove item");
    function visit(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    visit.itemAtPath = (cst, path) => {
      let item = cst;
      for (const [field, index] of path) {
        const tok = item?.[field];
        if (tok && "items" in tok) {
          item = tok.items[index];
        } else
          return void 0;
      }
      return item;
    };
    visit.parentCollection = (cst, path) => {
      const parent = visit.itemAtPath(cst, path.slice(0, -1));
      const field = path[path.length - 1][0];
      const coll = parent?.[field];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path, item, visitor) {
      let ctrl = visitor(item, path);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field of ["key", "value"]) {
        const token = item[field];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field === "key")
            ctrl = ctrl(item, path);
        }
      }
      return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
    }
    exports.visit = visit;
  }
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source) {
      switch (source) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source, incomplete = false) {
        if (source) {
          if (typeof source !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source : source;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next = this.next ?? "stream";
        while (next && (incomplete || this.hasChars(1)))
          next = yield* this.parseNext(next);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent = 0;
          while (ch === " ")
            ch = this.buffer[++indent + offset];
          if (ch === "\r") {
            const next = this.buffer[indent + offset + 1];
            if (next === "\n" || !next && !this.atEnd)
              return offset + indent + 1;
          }
          return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt = this.buffer.substr(offset, 3);
          if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next) {
        switch (next) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next = this.charAt(1);
            if (this.flowKey || isEmpty(next) || next === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case "\n":
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next = this.buffer[i + 1];
            if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next = this.buffer[i + 1];
            if (ch === "\r") {
              if (next === "\n") {
                i += 1;
                ch = "\n";
                next = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next === "#" || inFlow && flowIndicatorChars.has(next))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter;
  }
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list, type) {
      for (let i = 0; i < list.length; ++i)
        if (list[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list) {
      for (let i = 0; i < list.length; ++i) {
        switch (list[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it = parent.items[parent.items.length - 1];
          return it.sep ?? it.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source) {
      if (source.length < 1e5)
        Array.prototype.push.apply(target, source);
      else
        for (let i = 0; i < source.length; ++i)
          target.push(source[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it of fc.items) {
          if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
            if (it.key)
              it.value = it.key;
            delete it.key;
            if (isFlowToken(it.value)) {
              if (it.value.end)
                arrayPushArray(it.value.end, it.sep);
              else
                it.value.end = it.sep;
            } else
              arrayPushArray(it.start, it.sep);
            delete it.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source) {
        this.source = source;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source.length;
          return;
        }
        const type = cst.tokenType(source);
        if (!type) {
          const message = `Not a YAML token: ${source}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source });
          this.offset += source.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source.length);
              break;
            case "space":
              if (this.atNewLine && source[0] === " ")
                this.indent += source.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it = top.items[top.items.length - 1];
              if (it.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it.sep) {
                it.value = token;
              } else {
                Object.assign(it, { key: token, sep: [] });
                this.onKeyLine = !it.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it = top.items[top.items.length - 1];
              if (it.value)
                top.items.push({ start: [], value: token });
              else
                it.value = token;
              break;
            }
            case "flow-collection": {
              const it = top.items[top.items.length - 1];
              if (!it || it.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it.sep)
                it.value = token;
              else
                Object.assign(it, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep;
          if (scalar.end) {
            sep = scalar.end;
            sep.push(this.sourceToken);
            delete scalar.end;
          } else
            sep = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar.offset,
            indent: scalar.indent,
            items: [{ start, key: scalar, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar);
      }
      *blockScalar(scalar) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it.sep && !it.value) {
            const nl = [];
            for (let i = 0; i < it.sep.length; ++i) {
              const st = it.sep[i];
              switch (st.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it.sep) {
                it.sep.push(this.sourceToken);
              } else {
                it.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it.sep && !it.explicitKey) {
                it.start.push(this.sourceToken);
                it.explicitKey = true;
              } else if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it.explicitKey) {
                if (!it.sep) {
                  if (includesToken(it.start, "newline")) {
                    Object.assign(it, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it.start);
                  const key = it.key;
                  const sep = it.sep;
                  sep.push(this.sourceToken);
                  delete it.key;
                  delete it.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep }]
                  });
                } else if (start.length > 0) {
                  it.sep = it.sep.concat(start, this.sourceToken);
                } else {
                  it.sep.push(this.sourceToken);
                }
              } else {
                if (!it.sep) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else if (it.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (atNextItem || it.value) {
                map.items.push({ start, key: fs, sep: [] });
                this.onKeyLine = true;
              } else if (it.sep) {
                this.stack.push(fs);
              } else {
                Object.assign(it, { key: fs, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it.value || this.indent <= seq.indent)
              break;
            it.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it.value || includesToken(it.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it || it.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it || it.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it || it.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                it.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (!it || it.value)
                fc.items.push({ start: [], key: fs, sep: [] });
              else if (it.sep)
                this.stack.push(fs);
              else
                Object.assign(it, { key: fs, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep = fc.end.splice(1, fc.end.length);
            sep.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent)
          return false;
        return start.every((st) => st.type === "newline" || st.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options) {
      const prettyErrors = options.prettyErrors !== false;
      const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      const docs = Array.from(composer$1.compose(parser$1.parse(source)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
      return doc;
    }
    function parse(src, reviver, options) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options === void 0 && reviver && typeof reviver === "object") {
        options = reviver;
      }
      const doc = parseDocument(src, options);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options));
    }
    function stringify(value, replacer, options) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
      }
      if (typeof options === "string")
        options = options.length;
      if (typeof options === "number") {
        const indent = Math.round(options);
        options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
      }
      if (value === void 0) {
        const { keepUndefined } = options ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options);
      return new Document.Document(value, _replacer, options).toString(options);
    }
    exports.parse = parse;
    exports.parseAllDocuments = parseAllDocuments;
    exports.parseDocument = parseDocument;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit.visit;
    exports.visitAsync = visit.visitAsync;
  }
});

// src/cli/index.ts
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// src/core/config.ts
var import_yaml = __toESM(require_dist(), 1);

// src/core/defaults.ts
var MAX_CLASSIFICATION_PATTERN_LENGTH = 200;
var compiledPatternCache = /* @__PURE__ */ new Map();
function compileClassificationPattern(pattern) {
  const cached = compiledPatternCache.get(pattern);
  if (cached !== void 0) return cached;
  let re = null;
  if (pattern.length > 0 && pattern.length <= MAX_CLASSIFICATION_PATTERN_LENGTH) {
    try {
      re = new RegExp(pattern, "i");
    } catch {
      re = null;
    }
  }
  compiledPatternCache.set(pattern, re);
  return re;
}
var DEFAULT_CONFIG = {
  mode: "summary",
  max_rounds: 3,
  max_thread_replies: 4,
  lock_contract_round: 1,
  required_approvals: 1,
  classification: {
    unlabeled_mode: "triage",
    blocking_prefixes: [
      "blocking",
      "blocker",
      "issue",
      "bug",
      "security",
      "important",
      "critical",
      "must",
      "p0",
      "p1"
    ],
    non_blocking_prefixes: [
      "nit",
      "nitpick",
      "suggestion",
      "thought",
      "praise",
      "question",
      "chore",
      "optional",
      "fyi",
      "minor",
      "p2",
      "p3"
    ],
    blocking_patterns: [],
    non_blocking_patterns: []
  },
  ai_bot_policy: {
    enabled: true,
    downgrade_nits: true,
    max_rounds: 2,
    unrated: "collapse",
    medium: "collapse",
    known_bots: [
      "coderabbitai[bot]",
      "cursor[bot]",
      "copilot-pull-request-reviewer[bot]",
      "chatgpt-codex-connector[bot]",
      "openai-codex[bot]",
      "qodo-merge-pro[bot]",
      "greptile-apps[bot]",
      "claude[bot]",
      "sourcery-ai[bot]",
      "github-code-quality[bot]",
      "gemini-code-assist[bot]"
    ]
  },
  defer: {
    enabled: true,
    issue_labels: ["pr-truce:deferred", "follow-up"],
    resolve_thread: true,
    allowed_authors: "reviewer_or_maintainer"
  },
  circuit_breaker: {
    enabled: false,
    label: "needs-sync",
    escalate_to: []
  },
  gate: {
    check_name: "PR Truce Gate",
    fail_on_circuit_breaker: false,
    fail_on_needs_triage: false
  },
  dashboard: {
    show_footer: true
  }
};
function asNumber(value, fallback, min = 1) {
  if (typeof value === "number" && Number.isFinite(value) && value >= min) {
    return Math.floor(value);
  }
  return fallback;
}
function asBoolean(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}
function asStringArray(value, fallback) {
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === "string" && item.trim().length > 0);
  }
  return [...fallback];
}
function asString(value, fallback) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}
function mergeConfig(partial) {
  const input = partial ?? {};
  const mode = input.mode === "summary" || input.mode === "gate" ? input.mode : DEFAULT_CONFIG.mode;
  const unlabeled = input.classification?.unlabeled_mode;
  const unlabeledMode = unlabeled === "triage" || unlabeled === "review_state" || unlabeled === "blocking" || unlabeled === "non_blocking" ? unlabeled : DEFAULT_CONFIG.classification.unlabeled_mode;
  const allowedAuthorsRaw = input.defer?.allowed_authors;
  const allowedAuthors = allowedAuthorsRaw === "reviewer_or_maintainer" || allowedAuthorsRaw === "maintainer" || allowedAuthorsRaw === "anyone" ? allowedAuthorsRaw : DEFAULT_CONFIG.defer.allowed_authors;
  return {
    mode,
    max_rounds: asNumber(input.max_rounds, DEFAULT_CONFIG.max_rounds, 1),
    max_thread_replies: asNumber(input.max_thread_replies, DEFAULT_CONFIG.max_thread_replies, 2),
    lock_contract_round: asNumber(input.lock_contract_round, DEFAULT_CONFIG.lock_contract_round, 1),
    required_approvals: asNumber(input.required_approvals, DEFAULT_CONFIG.required_approvals, 1),
    classification: {
      unlabeled_mode: unlabeledMode,
      blocking_prefixes: asStringArray(
        input.classification?.blocking_prefixes,
        DEFAULT_CONFIG.classification.blocking_prefixes
      ),
      non_blocking_prefixes: asStringArray(
        input.classification?.non_blocking_prefixes,
        DEFAULT_CONFIG.classification.non_blocking_prefixes
      ),
      blocking_patterns: asStringArray(
        input.classification?.blocking_patterns,
        DEFAULT_CONFIG.classification.blocking_patterns
      ).filter((p) => compileClassificationPattern(p) !== null),
      non_blocking_patterns: asStringArray(
        input.classification?.non_blocking_patterns,
        DEFAULT_CONFIG.classification.non_blocking_patterns
      ).filter((p) => compileClassificationPattern(p) !== null)
    },
    ai_bot_policy: {
      enabled: asBoolean(input.ai_bot_policy?.enabled, DEFAULT_CONFIG.ai_bot_policy.enabled),
      downgrade_nits: asBoolean(
        input.ai_bot_policy?.downgrade_nits,
        DEFAULT_CONFIG.ai_bot_policy.downgrade_nits
      ),
      max_rounds: asNumber(input.ai_bot_policy?.max_rounds, DEFAULT_CONFIG.ai_bot_policy.max_rounds, 1),
      known_bots: asStringArray(
        input.ai_bot_policy?.known_bots,
        DEFAULT_CONFIG.ai_bot_policy.known_bots
      ),
      unrated: input.ai_bot_policy?.unrated === "needs_triage" || input.ai_bot_policy?.unrated === "collapse" ? input.ai_bot_policy.unrated : DEFAULT_CONFIG.ai_bot_policy.unrated,
      medium: input.ai_bot_policy?.medium === "needs_triage" || input.ai_bot_policy?.medium === "collapse" ? input.ai_bot_policy.medium : DEFAULT_CONFIG.ai_bot_policy.medium
    },
    defer: {
      enabled: asBoolean(input.defer?.enabled, DEFAULT_CONFIG.defer.enabled),
      issue_labels: asStringArray(input.defer?.issue_labels, DEFAULT_CONFIG.defer.issue_labels),
      resolve_thread: asBoolean(input.defer?.resolve_thread, DEFAULT_CONFIG.defer.resolve_thread),
      allowed_authors: allowedAuthors
    },
    circuit_breaker: {
      enabled: asBoolean(input.circuit_breaker?.enabled, DEFAULT_CONFIG.circuit_breaker.enabled),
      label: asString(input.circuit_breaker?.label, DEFAULT_CONFIG.circuit_breaker.label),
      escalate_to: asStringArray(
        input.circuit_breaker?.escalate_to,
        DEFAULT_CONFIG.circuit_breaker.escalate_to
      )
    },
    gate: {
      check_name: asString(input.gate?.check_name, DEFAULT_CONFIG.gate.check_name),
      fail_on_circuit_breaker: asBoolean(
        input.gate?.fail_on_circuit_breaker,
        DEFAULT_CONFIG.gate.fail_on_circuit_breaker
      ),
      fail_on_needs_triage: asBoolean(
        input.gate?.fail_on_needs_triage,
        DEFAULT_CONFIG.gate.fail_on_needs_triage
      )
    },
    dashboard: {
      show_footer: asBoolean(input.dashboard?.show_footer, DEFAULT_CONFIG.dashboard.show_footer)
    }
  };
}

// src/core/config.ts
var SCHEMA_SPEC = {
  mode: "string",
  max_rounds: "number",
  max_thread_replies: "number",
  lock_contract_round: "number",
  required_approvals: "number",
  classification: {
    unlabeled_mode: "string",
    blocking_prefixes: "string[]",
    non_blocking_prefixes: "string[]",
    blocking_patterns: "string[]",
    non_blocking_patterns: "string[]"
  },
  ai_bot_policy: {
    enabled: "boolean",
    downgrade_nits: "boolean",
    max_rounds: "number",
    known_bots: "string[]",
    unrated: "string",
    medium: "string"
  },
  defer: {
    enabled: "boolean",
    issue_labels: "string[]",
    resolve_thread: "boolean",
    allowed_authors: "string"
  },
  circuit_breaker: {
    enabled: "boolean",
    label: "string",
    escalate_to: "string[]"
  },
  gate: {
    check_name: "string",
    fail_on_circuit_breaker: "boolean",
    fail_on_needs_triage: "boolean"
  },
  dashboard: {
    show_footer: "boolean"
  }
};
function matchesExpectedType(value, expected) {
  if (expected === "boolean") return typeof value === "boolean";
  if (expected === "number") return typeof value === "number" && Number.isFinite(value);
  if (expected === "string") return typeof value === "string";
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
var NUMBER_MINIMUMS = {
  max_rounds: 1,
  max_thread_replies: 2,
  lock_contract_round: 1,
  required_approvals: 1,
  "ai_bot_policy.max_rounds": 1
};
var ENUM_VALUES = {
  mode: ["summary", "gate"],
  "classification.unlabeled_mode": ["triage", "review_state", "blocking", "non_blocking"],
  "defer.allowed_authors": ["reviewer_or_maintainer", "maintainer", "anyone"],
  "ai_bot_policy.unrated": ["collapse", "needs_triage"],
  "ai_bot_policy.medium": ["collapse", "needs_triage"]
};
function describeType(value) {
  if (Array.isArray(value)) return "list";
  if (value === null) return "null";
  return typeof value;
}
function checkValue(path, value, expected, errors) {
  if (!matchesExpectedType(value, expected)) {
    errors.push(`Config key '${path}' expects ${expected}, got ${describeType(value)} (${JSON.stringify(value)}).`);
    return;
  }
  const allowed = ENUM_VALUES[path];
  if (allowed && !allowed.includes(String(value))) {
    errors.push(`Config key '${path}' expects ${allowed.join(" | ")}, got '${String(value)}'.`);
    return;
  }
  if (path === "classification.blocking_patterns" || path === "classification.non_blocking_patterns") {
    for (const pattern of value) {
      if (pattern.length > MAX_CLASSIFICATION_PATTERN_LENGTH) {
        errors.push(`Config key '${path}' has a pattern longer than ${MAX_CLASSIFICATION_PATTERN_LENGTH} characters.`);
      } else if (!compileClassificationPattern(pattern)) {
        errors.push(`Config key '${path}' has an invalid regular expression: ${JSON.stringify(pattern)}.`);
      }
    }
    return;
  }
  const min = NUMBER_MINIMUMS[path];
  if (min !== void 0 && (typeof value !== "number" || value < min)) {
    errors.push(`Config key '${path}' must be >= ${min}, got ${String(value)}.`);
  }
}
function validateConfig(raw) {
  const errors = [];
  const warnings = [];
  if (raw === null || raw === void 0) return { errors, warnings };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    errors.push("Top-level config must be a YAML mapping/object.");
    return { errors, warnings };
  }
  for (const [key, val] of Object.entries(raw)) {
    if (val === void 0) continue;
    const spec = SCHEMA_SPEC[key];
    if (!spec) {
      warnings.push(`Unknown config key '${key}'.`);
      continue;
    }
    if (typeof spec === "string") {
      checkValue(key, val, spec, errors);
      continue;
    }
    if (val === null) continue;
    if (typeof val !== "object" || Array.isArray(val)) {
      errors.push(`Config section '${key}' expects a mapping, got ${describeType(val)}.`);
      continue;
    }
    for (const [subKey, subVal] of Object.entries(val)) {
      if (subVal === void 0) continue;
      const subSpec = spec[subKey];
      if (!subSpec) {
        warnings.push(`Unknown config key '${key}.${subKey}'.`);
        continue;
      }
      checkValue(`${key}.${subKey}`, subVal, subSpec, errors);
    }
  }
  return { errors, warnings };
}
function parseConfigYaml(yamlContent, onWarn = (msg) => console.warn(`[pr-truce] Config warning: ${msg}`), options = {}) {
  if (!yamlContent.trim()) {
    return mergeConfig();
  }
  const parsed = (0, import_yaml.parse)(yamlContent);
  const { errors, warnings } = validateConfig(parsed);
  if (options.strict && errors.length > 0) {
    throw new Error(`Invalid config: ${errors.join(" ")}`);
  }
  for (const message of [...errors, ...warnings]) {
    onWarn(message);
  }
  return mergeConfig(
    parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null
  );
}

// src/core/ai-adapters.ts
function normalizeBotLogin(login) {
  const norm = login.toLowerCase().replace(/\[bot\]$/, "");
  return norm === "copilot" ? "copilot-pull-request-reviewer" : norm;
}
function isCopilotReviewer(login) {
  return normalizeBotLogin(login) === "copilot-pull-request-reviewer";
}
function isBotReviewFailureNotice(body) {
  return /\b(?:unable to (?:review|generate a review)|could(?: not|n't) review|failed to review|review (?:failed|was skipped)|insufficient (?:remaining )?quota|rate limit (?:exceeded|reached))\b/i.test(
    body
  );
}
function stripDetailsBlocks(body) {
  const tag = /<(\/?)details\b[^>]*>/gi;
  let out = "";
  let depth = 0;
  let keepFrom = 0;
  let m;
  while ((m = tag.exec(body)) !== null) {
    if (m[1] !== "/") {
      if (depth === 0) out += body.slice(keepFrom, m.index);
      depth++;
    } else if (depth > 0) {
      depth--;
      if (depth === 0) keepFrom = m.index + m[0].length;
    }
  }
  return depth > 0 ? out : out + body.slice(keepFrom);
}
function stripNonSignalSections(body) {
  return stripDetailsBlocks(body).replace(/```[\s\S]*?```/g, "").replace(/~~~[\s\S]*?~~~/g, "").replace(/<!--[\s\S]*?-->/g, "");
}
var CODERABBIT_LEGACY_CATEGORIES = /* @__PURE__ */ new Set([
  "potential issue",
  "nitpick",
  "refactor suggestion",
  "outside diff range",
  "verification agent",
  "duplicate comment"
]);
var CODERABBIT_LEVEL_RE = /^(critical|major|minor|trivial)(?:\s*[:(]|\s*$)/i;
var CODERABBIT_LEGACY_ISSUE_RE = /^potential issue(?:\s*[:(]|\s*$)/i;
var CODERABBIT_LEGACY_NIT_RE = /^(?:nitpick|nit|refactor suggestion|style suggestion|minor suggestion|outside diff range|duplicate comment)(?:\s*[:(]|\s*$)/i;
var EXPLICIT_NIT_START_RE = /^\s*[_*`>\s]*(?:🧹|🛠️|💡|📝|✨)?\s*(?:nitpick|nit|refactor suggestion|style suggestion|minor suggestion|trivial|minor)(?![a-zA-Z0-9])/i;
function cleanHeaderLine(line) {
  return line.replace(/<img\b[^>]*\balt=["']([^"']+)["'][^>]*>/gi, "$1").replace(/!\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/<[^>]+>/g, " ").replace(/[*_`]+/g, "").replace(/^\s*>+\s?/, "").replace(/\s+/g, " ").trim();
}
function stripLeadingNonLetters(segment) {
  return segment.replace(/^[^a-zA-Z]+/, "").trim();
}
function isBadgeRow(segments) {
  return segments.length >= 2 && segments.length <= 5 && segments.every((seg) => {
    const s = stripLeadingNonLetters(seg);
    return s.length > 0 && s.length <= 40 && !/[.!?:]/.test(s);
  });
}
function mapCodeRabbitLevel(level) {
  const norm = level.toLowerCase();
  if (norm === "critical") {
    return {
      severity: "blocking",
      label: "ai-critical",
      reason: "CodeRabbit marked issue as Critical",
      exemptFromRoundCap: true
    };
  }
  if (norm === "major") {
    return {
      severity: "blocking",
      label: "ai-major",
      reason: "CodeRabbit marked issue as Major",
      exemptFromRoundCap: true
    };
  }
  if (norm === "minor") {
    return {
      severity: "non_blocking",
      label: "ai-minor",
      reason: "CodeRabbit marked suggestion as Minor",
      exemptFromRoundCap: false
    };
  }
  return {
    severity: "non_blocking",
    label: "ai-trivial",
    reason: "CodeRabbit marked suggestion as Trivial",
    exemptFromRoundCap: false
  };
}
function classifyCodeRabbitLine(line) {
  const cleaned = cleanHeaderLine(line);
  if (!cleaned) return null;
  const segments = cleaned.split(/\s*[·|]\s*/).map((s) => s.trim()).filter((s) => s.length > 0);
  if (segments.length === 0) return null;
  const seg0Clean = stripLeadingNonLetters(segments[0]);
  const seg0Lower = seg0Clean.toLowerCase();
  const seg0LevelMatch = seg0Clean.match(CODERABBIT_LEVEL_RE);
  if (seg0LevelMatch?.[1]) {
    return mapCodeRabbitLevel(seg0LevelMatch[1]);
  }
  if (segments[1] && CODERABBIT_LEGACY_CATEGORIES.has(seg0Lower)) {
    const seg1Clean = stripLeadingNonLetters(segments[1]);
    const seg1LevelMatch = seg1Clean.match(CODERABBIT_LEVEL_RE);
    if (seg1LevelMatch?.[1]) {
      return mapCodeRabbitLevel(seg1LevelMatch[1]);
    }
  }
  if (isBadgeRow(segments)) {
    for (const seg of segments.slice(1)) {
      const levelMatch = stripLeadingNonLetters(seg).match(CODERABBIT_LEVEL_RE);
      if (levelMatch?.[1]) {
        return mapCodeRabbitLevel(levelMatch[1]);
      }
    }
  }
  if (CODERABBIT_LEGACY_ISSUE_RE.test(seg0Clean)) {
    return {
      severity: "blocking",
      label: "ai-issue",
      reason: "CodeRabbit flagged potential issue",
      exemptFromRoundCap: true
    };
  }
  if (CODERABBIT_LEGACY_NIT_RE.test(seg0Clean)) {
    return {
      severity: "non_blocking",
      label: "ai-nit",
      reason: "CodeRabbit marked suggestion as non-blocking nit",
      exemptFromRoundCap: false
    };
  }
  return null;
}
function mapLevelToken(token, botDisplayName) {
  const norm = token.toLowerCase();
  if (norm === "critical" || norm === "p0") {
    return {
      severity: "blocking",
      label: "ai-critical",
      reason: `${botDisplayName} marked issue as ${norm.toUpperCase()}`,
      exemptFromRoundCap: true
    };
  }
  if (norm === "high" || norm === "major" || norm === "blocker" || norm === "p1") {
    return {
      severity: "blocking",
      label: `ai-${norm}`,
      reason: `${botDisplayName} marked issue as ${norm}`,
      exemptFromRoundCap: true
    };
  }
  if (norm === "medium" || norm === "moderate") {
    return {
      severity: "needs_triage",
      label: `ai-${norm}`,
      reason: `${botDisplayName} marked item as ${norm} priority \u2014 confirm if blocking`,
      exemptFromRoundCap: false
    };
  }
  if (norm === "minor" || norm === "low" || norm === "trivial" || norm === "nit" || norm === "nitpick" || norm === "info" || norm === "p2" || norm === "p3") {
    return {
      severity: "non_blocking",
      label: `ai-${norm}`,
      reason: `${botDisplayName} marked suggestion as ${norm}`,
      exemptFromRoundCap: false
    };
  }
  return null;
}
function classifyGeminiLine(line) {
  const mdBadge = line.match(/!\[(critical|high|medium|low)(?:[- ]priority)?\]\([^)]*\)/i);
  if (mdBadge?.[1]) {
    return mapLevelToken(mdBadge[1], "Gemini Code Assist");
  }
  const imgBadge = line.match(/<img\b[^>]*\balt=["'](critical|high|medium|low)(?:[- ]priority)?["'][^>]*>/i);
  if (imgBadge?.[1]) {
    return mapLevelToken(imgBadge[1], "Gemini Code Assist");
  }
  const svgBadge = line.match(/\/(critical|high|medium|low)(?:-priority)?\.svg\b/i);
  if (svgBadge?.[1]) {
    return mapLevelToken(svgBadge[1], "Gemini Code Assist");
  }
  const kvMatch = line.match(/(?:priority|severity)\s*:\s*(critical|high|medium|low)\b/i);
  if (kvMatch?.[1]) {
    return mapLevelToken(kvMatch[1], "Gemini Code Assist");
  }
  const boldMatch = line.match(/^\s*\*\*(critical|high|medium|low)\*\*\s*$/i);
  if (boldMatch?.[1]) {
    return mapLevelToken(boldMatch[1], "Gemini Code Assist");
  }
  return null;
}
function classifyCursorLine(line, isFirstLine) {
  const kvMatch = line.match(/(?:severity|priority)\s*:\s*(critical|high|medium|low)\b/i) ?? line.match(/\b(critical|high|medium|low)\s+severity\b/i);
  if (kvMatch?.[1]) {
    return mapLevelToken(kvMatch[1], "Cursor Bugbot");
  }
  if (/^\s*(?:#{1,4}\s+|\*\*)\s*bug\s*[:*]/i.test(line)) {
    return {
      severity: "blocking",
      label: "ai-bug",
      reason: "Cursor Bugbot flagged explicit Bug heading",
      exemptFromRoundCap: true
    };
  }
  if (isFirstLine && EXPLICIT_NIT_START_RE.test(line)) {
    return {
      severity: "non_blocking",
      label: "ai-nit",
      reason: "Cursor Bugbot marked suggestion as nit",
      exemptFromRoundCap: false
    };
  }
  return null;
}
function classifyGenericBotLine(line, isFirstLine) {
  const badgePattern = /(?:!\[|<img\b[^>]*\balt=["'])(critical|high|major|blocker|p0|p1|medium|moderate|minor|low|trivial|nit|nitpick|info|p2|p3)(?:[- ]?(?:priority|severity))?(?:\]\([^)]*\)|["'][^>]*>)/i;
  const badgeMatch = line.match(badgePattern);
  if (badgeMatch?.[1]) {
    return mapLevelToken(badgeMatch[1], "AI reviewer");
  }
  const kvMatch = line.match(
    /(?:severity|priority|impact)\s*:\s*(critical|high|major|blocker|p0|p1|medium|moderate|minor|low|trivial|nit|nitpick|info|p2|p3)\b/i
  );
  if (kvMatch?.[1]) {
    return mapLevelToken(kvMatch[1], "AI reviewer");
  }
  if (isFirstLine) {
    if (/^\s*>\s*\[!CAUTION\]/i.test(line)) {
      return {
        severity: "blocking",
        label: "ai-caution",
        reason: "AI reviewer flagged CAUTION alert",
        exemptFromRoundCap: true
      };
    }
    if (/^\s*>\s*\[!(?:TIP|NOTE)\]/i.test(line)) {
      return {
        severity: "non_blocking",
        label: "ai-note",
        reason: "AI reviewer posted informational TIP/NOTE",
        exemptFromRoundCap: false
      };
    }
    if (EXPLICIT_NIT_START_RE.test(line)) {
      return {
        severity: "non_blocking",
        label: "ai-nit",
        reason: "AI reviewer marked suggestion as nit",
        exemptFromRoundCap: false
      };
    }
  }
  return null;
}
function isMetadataBadgeLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (/^(?:!\[[^\]]*\]\([^)]*\)|<img\b[^>]*>|\s)+$/i.test(trimmed)) {
    return true;
  }
  if (/^\s*(?:\*\*(?:critical|high|medium|low|major|minor|trivial)\*\*|(?:severity|priority|impact)\s*:\s*(?:critical|high|medium|low|major|minor|trivial|blocker|moderate|info|p[0-3]))\s*$/i.test(
    trimmed
  )) {
    return true;
  }
  const cleaned = cleanHeaderLine(trimmed);
  if (!cleaned) return true;
  if (/[·|]/.test(cleaned) && !cleaned.includes(":")) {
    const segments = cleaned.split(/\s*[·|]\s*/).map((s) => stripLeadingNonLetters(s)).filter((s) => s.length > 0);
    if (segments.length >= 2 && segments.every((seg) => seg.length <= 40 && !/[.!?]$/.test(seg))) {
      const first = segments[0];
      if (CODERABBIT_LEVEL_RE.test(first) || CODERABBIT_LEGACY_CATEGORIES.has(first.toLowerCase()) || segments.length <= 5 && segments.slice(1).some((seg) => CODERABBIT_LEVEL_RE.test(seg))) {
        return true;
      }
    }
  }
  const single = stripLeadingNonLetters(cleaned);
  if (/^(?:critical|major|minor|trivial|potential issue|nitpick|refactor suggestion|outside diff range)$/i.test(single)) {
    return true;
  }
  return false;
}
function classifyAiBotComment(authorLogin, body) {
  const stripped = stripNonSignalSections(body);
  const headerLines = stripped.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0).slice(0, 2);
  if (headerLines.length === 0) return null;
  const bot = normalizeBotLogin(authorLogin);
  if (bot === "coderabbitai") {
    for (const line of headerLines) {
      const res = classifyCodeRabbitLine(line);
      if (res) return res;
    }
    return null;
  }
  if (bot === "gemini-code-assist") {
    for (const line of headerLines) {
      const res = classifyGeminiLine(line);
      if (res) return res;
    }
    return null;
  }
  if (bot === "cursor") {
    for (let i = 0; i < headerLines.length; i += 1) {
      const res = classifyCursorLine(headerLines[i], i === 0);
      if (res) return res;
    }
    return null;
  }
  for (let i = 0; i < headerLines.length; i += 1) {
    const res = classifyGenericBotLine(headerLines[i], i === 0);
    if (res) return res;
  }
  return null;
}

// src/core/classifier.ts
var DEFER_ERROR_MARKER = "<!-- pr-truce:defer-error -->";
var AI_SUGGESTION_UNRATED_LABEL = "ai-unrated";
var AI_SUGGESTION_MEDIUM_LABEL = "ai-medium";
function isAiSuggestionLabel(label) {
  return label === AI_SUGGESTION_UNRATED_LABEL || label === AI_SUGGESTION_MEDIUM_LABEL;
}
var DASHBOARD_COMMENT_MARKER = "<!-- pr-truce:dashboard -->";
var DEFER_RECEIPT_RE = /<!--\s*pr-truce:deferred\s+issue=#(\d+)\s+url=(\S+)\s*-->/g;
var MAINTAINER_ASSOCIATIONS = /* @__PURE__ */ new Set(["OWNER", "MEMBER", "COLLABORATOR"]);
var TRUSTED_ACTION_BOT_LOGINS = /* @__PURE__ */ new Set(["github-actions", "pr-truce"]);
function isBotAccount(login, isBotFlag) {
  return isBotFlag || login.toLowerCase().endsWith("[bot]");
}
function formatDeferSourceMarker(prNumber, threadId) {
  return `<!-- pr-truce:defer-source pr=${prNumber} thread=${threadId} -->`;
}
function neutralizePrTruceMarkers(text) {
  return text.replace(/<!--(\s*pr-truce:)/gi, "&lt;!--$1");
}
function stripQuotedAndFenced(body) {
  return body.replace(/```[\s\S]*?```/g, "").replace(/~~~[\s\S]*?~~~/g, "").replace(/^[ \t]*>.*$/gm, "");
}
function isTrustedReceiptAuthor(comment, _config, trustedActorLogin) {
  if (trustedActorLogin && normalizeBotLogin(comment.authorLogin) === normalizeBotLogin(trustedActorLogin)) {
    return true;
  }
  if (!isBotAccount(comment.authorLogin, comment.authorIsBot)) {
    return false;
  }
  return TRUSTED_ACTION_BOT_LOGINS.has(normalizeBotLogin(comment.authorLogin));
}
function isAuthorizedForSeverityOverride(params) {
  const requesterLower = params.requester.toLowerCase();
  const threadAuthorLower = params.threadAuthor.toLowerCase();
  const prAuthorLower = params.prAuthor?.toLowerCase();
  const isMaintainer = Boolean(
    params.authorAssociation && MAINTAINER_ASSOCIATIONS.has(params.authorAssociation.toUpperCase())
  );
  const isThreadAuthor = requesterLower === threadAuthorLower;
  const isPrAuthor = Boolean(prAuthorLower && requesterLower === prAuthorLower);
  if (params.command === "blocking") {
    return isThreadAuthor || isMaintainer;
  }
  if (isThreadAuthor) return true;
  if (params.threadAuthorIsBot) return isMaintainer || isPrAuthor;
  return isMaintainer && !isPrAuthor;
}
function isAuthorizedToDefer(params) {
  const requesterLower = params.requester.toLowerCase();
  const prAuthorLower = params.prAuthor.toLowerCase();
  const threadAuthorLower = params.threadAuthor.toLowerCase();
  const isMaintainer = Boolean(
    params.authorAssociation && MAINTAINER_ASSOCIATIONS.has(params.authorAssociation.toUpperCase())
  );
  if (params.allowedAuthors === "anyone") {
    return { allowed: true, reason: "Any participant may defer" };
  }
  if (params.allowedAuthors === "maintainer") {
    if (!isMaintainer) {
      return {
        allowed: false,
        reason: `Only repository maintainers/collaborators can confirm \`/defer\` (got association: ${params.authorAssociation ?? "none"}).`
      };
    }
    if (!params.threadAuthorIsBot && requesterLower === prAuthorLower) {
      return {
        allowed: false,
        reason: "PR authors cannot self-defer human review threads; ask the reviewer or another maintainer to confirm `/defer`."
      };
    }
    return { allowed: true, reason: "Confirmed by repository maintainer" };
  }
  if (params.threadAuthorIsBot) {
    if (isMaintainer || requesterLower === prAuthorLower) {
      return { allowed: true, reason: "Bot suggestion deferred by PR author or maintainer" };
    }
    return {
      allowed: false,
      reason: "Only a maintainer or the PR author can defer a bot comment."
    };
  }
  if (requesterLower === prAuthorLower) {
    return {
      allowed: false,
      reason: "PR authors cannot self-defer human review comments; ask the reviewer or a maintainer to reply `/defer`."
    };
  }
  if (requesterLower === threadAuthorLower || isMaintainer) {
    return { allowed: true, reason: "Confirmed by thread reviewer or maintainer" };
  }
  return {
    allowed: false,
    reason: "Only the thread reviewer or a repository maintainer/collaborator can confirm `/defer`."
  };
}
var SLASH_BLOCKING_RE = /(?:^|\r?\n)\s*\/blocking(?:\s|$)/i;
var SLASH_NON_BLOCKING_RE = /(?:^|\r?\n)\s*\/non-blocking(?:\s|$)/i;
var SLASH_DEFER_RE = /(?:^|\r?\n)\s*\/defer(?:[ \t]+([^\r\n]*))?(?=\r?\n|$)/i;
var CONVENTIONAL_RE = /^\s*(?:[*_`>\-\s]*)(?:\d+\.\s+)?([a-zA-Z][a-zA-Z0-9_-]{1,20})(?:\s*\(([^)]+)\))?\s*(?:\*\*|\*)?\s*(?::(?:\*\*|\*)?\s+|[—–]\s+|\s+-\s+)(.+)/;
var BRACKET_RE = /^\s*(?:[*_`>\-\s]*)(?:\d+\.\s+)?\[([^\]]{2,30})\]\s*[:\-—–]?\s*(.+)/;
function isKnownBot(login, _isBotFlag, config) {
  const norm = normalizeBotLogin(login);
  return config.ai_bot_policy.known_bots.some((bot) => normalizeBotLogin(bot) === norm);
}
function extractSummary(body, maxLen = 88) {
  const signalBody = stripNonSignalSections(body);
  const rawLines = signalBody.split(/\r?\n/).map((line) => line.replace(/^>+\s?/, "").trim()).filter((line) => line.length > 0);
  let chosenLine = rawLines[0] ?? "";
  if (rawLines.length > 1 && isMetadataBadgeLine(rawLines[0])) {
    chosenLine = rawLines[1];
  }
  const cleanedLine = chosenLine.replace(/<img\b[^>]*>/gi, "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/<[^>]+>/g, " ").replace(/^#{1,6}\s+/, "").replace(/\*\*/g, "").replace(/`/g, "").replace(/\s+/g, " ").trim();
  const firstLine = cleanedLine || "(empty comment)";
  if (firstLine.length <= maxLen) return firstLine;
  return `${firstLine.slice(0, maxLen - 1).trimEnd()}\u2026`;
}
function parseExplicitDecorations(text) {
  if (/\b(?:non[- ]?blocking|nonblocking|optional|if[- ]minor|nit|nitpick)\b/i.test(text)) {
    return "non_blocking";
  }
  if (/\b(?:blocking|blocker|must[- ]?fix)\b/i.test(text)) {
    return "blocking";
  }
  return null;
}
function reduceThreadCommands(thread, config, options = {}) {
  const root = thread.comments[0];
  if (!root) {
    return {
      override: null,
      isDeferred: false,
      deferPending: false,
      pendingDefer: null
    };
  }
  const threadAuthorIsBot = isBotAccount(root.authorLogin, root.authorIsBot) || isKnownBot(root.authorLogin, root.authorIsBot, config);
  let override = null;
  let isDeferred = false;
  let deferredIssueNumber;
  let deferredIssueUrl;
  let deferPending = false;
  let activeReceipt;
  let pendingDefer = null;
  for (let i = 0; i < thread.comments.length; i += 1) {
    const comment = thread.comments[i];
    const body = comment.body ?? "";
    if (isTrustedReceiptAuthor(comment, config, options.trustedActorLogin)) {
      DEFER_RECEIPT_RE.lastIndex = 0;
      let receiptMatch = null;
      let current;
      while ((current = DEFER_RECEIPT_RE.exec(body)) !== null) {
        receiptMatch = current;
      }
      if (receiptMatch) {
        const issueNumber = Number.parseInt(receiptMatch[1] ?? "", 10);
        const issueUrl = receiptMatch[2] ?? "";
        if (Number.isFinite(issueNumber) && issueUrl.length > 0) {
          activeReceipt = { issueNumber, issueUrl, commentIndex: i };
          isDeferred = true;
          override = "non_blocking";
          deferredIssueNumber = issueNumber;
          deferredIssueUrl = issueUrl;
          pendingDefer = null;
          deferPending = false;
          continue;
        }
      }
      if (body.includes(DEFER_ERROR_MARKER)) {
        pendingDefer = null;
        if (body.includes("Could not defer this thread:")) {
          deferPending = false;
        }
        continue;
      }
      if (isBotAccount(comment.authorLogin, comment.authorIsBot)) {
        continue;
      }
    }
    if (body.includes(DEFER_ERROR_MARKER) || body.includes(DASHBOARD_COMMENT_MARKER)) {
      continue;
    }
    const commandText = stripQuotedAndFenced(body);
    const deferMatch = commandText.match(SLASH_DEFER_RE);
    if (deferMatch) {
      pendingDefer = {
        comment,
        customTitle: deferMatch[1]?.trim() || void 0
      };
      if (!isDeferred) {
        deferPending = options.prAuthor ? isAuthorizedToDefer({
          requester: comment.authorLogin,
          prAuthor: options.prAuthor,
          threadAuthor: root.authorLogin,
          threadAuthorIsBot,
          authorAssociation: comment.authorAssociation,
          allowedAuthors: config.defer.allowed_authors
        }).allowed : true;
      }
      continue;
    }
    if (SLASH_NON_BLOCKING_RE.test(commandText) && isAuthorizedForSeverityOverride({
      command: "non_blocking",
      requester: comment.authorLogin,
      prAuthor: options.prAuthor,
      threadAuthor: root.authorLogin,
      threadAuthorIsBot,
      authorAssociation: comment.authorAssociation
    })) {
      override = "non_blocking";
      isDeferred = false;
      deferredIssueNumber = void 0;
      deferredIssueUrl = void 0;
      activeReceipt = void 0;
      pendingDefer = null;
      deferPending = false;
    } else if (SLASH_BLOCKING_RE.test(commandText) && isAuthorizedForSeverityOverride({
      command: "blocking",
      requester: comment.authorLogin,
      prAuthor: options.prAuthor,
      threadAuthor: root.authorLogin,
      threadAuthorIsBot,
      authorAssociation: comment.authorAssociation
    })) {
      override = "blocking";
      isDeferred = false;
      deferredIssueNumber = void 0;
      deferredIssueUrl = void 0;
      activeReceipt = void 0;
      pendingDefer = null;
      deferPending = false;
    }
  }
  return {
    override,
    isDeferred,
    deferredIssueNumber,
    deferredIssueUrl,
    deferPending,
    activeReceipt,
    pendingDefer
  };
}
var CUSTOM_PATTERN_LINES = 5;
function matchCustomPatterns(body, config) {
  const { blocking_patterns, non_blocking_patterns } = config.classification;
  if (blocking_patterns.length === 0 && non_blocking_patterns.length === 0) return null;
  const lines = stripNonSignalSections(body).split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, CUSTOM_PATTERN_LINES);
  const find = (patterns) => patterns.find((p) => {
    const re = compileClassificationPattern(p);
    return re !== null && lines.some((line) => re.test(line));
  });
  const blocking = find(blocking_patterns);
  if (blocking !== void 0) return { severity: "blocking", pattern: blocking };
  const nonBlocking = find(non_blocking_patterns);
  if (nonBlocking !== void 0) return { severity: "non_blocking", pattern: nonBlocking };
  return null;
}
function classifyThread(thread, originRound, config, prAuthor, options = {}) {
  const root = thread.comments[0];
  if (!root) {
    return {
      severity: "non_blocking",
      label: null,
      reason: "Empty thread",
      isBotOrigin: false,
      isDeferred: false,
      suppressedByAiCap: false,
      summary: "(empty thread)"
    };
  }
  const isBotOrigin = isKnownBot(root.authorLogin, root.authorIsBot, config);
  const summary = extractSummary(root.body);
  const { override, isDeferred, deferredIssueNumber, deferredIssueUrl, deferPending } = reduceThreadCommands(thread, config, {
    prAuthor,
    trustedActorLogin: options.trustedActorLogin
  });
  if (override) {
    return {
      severity: override,
      label: isDeferred ? "deferred" : override === "non_blocking" ? "non-blocking" : "blocking",
      reason: isDeferred ? `Deferred to follow-up issue #${deferredIssueNumber}` : `Explicit /${override === "blocking" ? "blocking" : "non-blocking"} override`,
      isBotOrigin,
      isDeferred,
      deferredIssueNumber,
      deferredIssueUrl,
      deferPending: false,
      suppressedByAiCap: false,
      summary
    };
  }
  const customMatch = matchCustomPatterns(root.body, config);
  if (customMatch) {
    return {
      severity: customMatch.severity,
      label: customMatch.severity === "blocking" ? "blocking" : "non-blocking",
      reason: `Team pattern /${customMatch.pattern}/`,
      isBotOrigin,
      isDeferred: false,
      deferPending: deferPending || void 0,
      suppressedByAiCap: false,
      summary
    };
  }
  const blockingSet = new Set(config.classification.blocking_prefixes.map((s) => s.toLowerCase()));
  const nonBlockingSet = new Set(
    config.classification.non_blocking_prefixes.map((s) => s.toLowerCase())
  );
  const signalBody = stripNonSignalSections(root.body);
  const firstLine = signalBody.split(/\r?\n/).find((l) => l.trim().length > 0) ?? "";
  let severity = null;
  let label = null;
  let reason = "";
  const convMatch = firstLine.match(CONVENTIONAL_RE);
  if (convMatch) {
    const rawLabel = (convMatch[1] ?? "").toLowerCase();
    const rawDecorations = convMatch[2] ?? "";
    const decSeverity = rawDecorations ? parseExplicitDecorations(rawDecorations) : null;
    if (decSeverity) {
      severity = decSeverity;
      label = `${rawLabel} (${rawDecorations.trim()})`;
      reason = `Conventional comment decoration (${rawDecorations.trim()})`;
    } else if (nonBlockingSet.has(rawLabel)) {
      severity = "non_blocking";
      label = rawLabel;
      reason = `Non-blocking prefix '${rawLabel}:'`;
    } else if (blockingSet.has(rawLabel)) {
      severity = "blocking";
      label = rawLabel;
      reason = `Blocking prefix '${rawLabel}:'`;
    }
  }
  if (!severity) {
    const bracketMatch = firstLine.match(BRACKET_RE);
    if (bracketMatch) {
      const tag = (bracketMatch[1] ?? "").trim().toLowerCase();
      const tagDec = parseExplicitDecorations(tag);
      if (tagDec) {
        severity = tagDec;
        label = tag;
        reason = `Bracket tag '[${tag}]'`;
      } else if (nonBlockingSet.has(tag)) {
        severity = "non_blocking";
        label = tag;
        reason = `Bracket tag '[${tag}]'`;
      } else if (blockingSet.has(tag)) {
        severity = "blocking";
        label = tag;
        reason = `Bracket tag '[${tag}]'`;
      }
    }
  }
  if (!severity) {
    const bodyLower = signalBody.toLowerCase();
    if (/\((?:non-?blocking|optional)\)/i.test(signalBody) || /\bfeel free to ignore\b/i.test(bodyLower)) {
      severity = "non_blocking";
      label = "non-blocking";
      reason = "Explicitly marked non-blocking/optional";
    } else if (/\(blocking\)/i.test(signalBody) || /\bmust fix\b/i.test(bodyLower)) {
      severity = "blocking";
      label = "blocking";
      reason = "Explicitly marked blocking/must-fix";
    }
  }
  if (isBotOrigin && config.ai_bot_policy.enabled) {
    if (severity === "blocking" || severity === "non_blocking") {
    } else {
      const aiBadge = classifyAiBotComment(root.authorLogin, root.body);
      if (aiBadge?.severity === "blocking") {
        severity = "blocking";
        label = aiBadge.label;
        reason = aiBadge.reason;
      } else if (originRound > config.ai_bot_policy.max_rounds) {
        return {
          severity: "non_blocking",
          label: "ai-capped",
          reason: `AI reviewer exceeded max_rounds (${config.ai_bot_policy.max_rounds})`,
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || void 0,
          suppressedByAiCap: true,
          summary
        };
      } else if (aiBadge?.severity === "non_blocking") {
        if (config.ai_bot_policy.downgrade_nits) {
          return {
            severity: "non_blocking",
            label: aiBadge.label,
            reason: aiBadge.reason,
            isBotOrigin: true,
            isDeferred: false,
            deferPending: deferPending || void 0,
            suppressedByAiCap: false,
            summary
          };
        }
        return {
          severity: "needs_triage",
          label: aiBadge.label,
          reason: aiBadge.reason,
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || void 0,
          suppressedByAiCap: false,
          summary
        };
      } else if (aiBadge?.severity === "needs_triage" && config.ai_bot_policy.medium === "collapse") {
        return {
          severity: "non_blocking",
          label: AI_SUGGESTION_MEDIUM_LABEL,
          reason: `${aiBadge.reason.replace(/ — confirm if blocking$/, "")} \u2014 listed under AI suggestions; reply /blocking to promote`,
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || void 0,
          suppressedByAiCap: false,
          summary
        };
      } else if (aiBadge?.severity === "needs_triage") {
        return {
          severity: "needs_triage",
          label: aiBadge.label,
          reason: aiBadge.reason,
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || void 0,
          suppressedByAiCap: false,
          summary
        };
      } else if (config.ai_bot_policy.unrated === "collapse") {
        return {
          severity: "non_blocking",
          label: AI_SUGGESTION_UNRATED_LABEL,
          reason: "AI reviewer gave no severity rating \u2014 listed under AI suggestions (unrated); reply /blocking to promote",
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || void 0,
          suppressedByAiCap: false,
          summary
        };
      } else {
        return {
          severity: "needs_triage",
          label: "needs-triage",
          reason: "AI reviewer comment without a recognized severity badge \u2014 reply /blocking or /non-blocking to confirm",
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || void 0,
          suppressedByAiCap: false,
          summary
        };
      }
    }
  }
  if (!severity) {
    const mode = config.classification.unlabeled_mode;
    if (mode === "blocking") {
      severity = "blocking";
      reason = "Unlabeled comment (default policy: blocking)";
    } else if (mode === "non_blocking") {
      severity = "non_blocking";
      reason = "Unlabeled comment (default policy: non_blocking)";
    } else if (mode === "review_state") {
      if (root.reviewState === "CHANGES_REQUESTED") {
        severity = "blocking";
        reason = "Submitted under CHANGES_REQUESTED review";
      } else if (root.reviewState === "COMMENTED" || root.reviewState === "APPROVED") {
        severity = "non_blocking";
        reason = `Submitted under ${root.reviewState} review`;
      } else {
        severity = "blocking";
        reason = "Unlabeled review thread";
      }
    } else {
      if (root.reviewState === "CHANGES_REQUESTED") {
        severity = "blocking";
        reason = "Submitted under CHANGES_REQUESTED review";
      } else if (root.reviewState === "APPROVED") {
        severity = "non_blocking";
        reason = "Submitted under APPROVED review";
      } else {
        severity = "needs_triage";
        label = "needs-triage";
        reason = "Unlabeled comment \u2014 reply /blocking or /non-blocking to confirm";
      }
    }
  }
  return {
    severity,
    label,
    reason,
    isBotOrigin,
    isDeferred: false,
    deferPending: deferPending || void 0,
    suppressedByAiCap: false,
    summary
  };
}

// src/core/rounds.ts
function toMs(iso) {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}
function buildPushTimestamps(pr) {
  const entries = [];
  for (const c of pr.commits) {
    const at = c.pushedAt ?? c.committedAt;
    entries.push({ at, ms: toMs(at) });
  }
  for (const at of pr.pushEvents ?? []) {
    entries.push({ at, ms: toMs(at) });
  }
  entries.sort((a, b) => a.ms - b.ms);
  return entries;
}
function humanRequestedReviewers(pr, config) {
  const authorLower = pr.authorLogin.toLowerCase();
  return pr.requestedReviewers.filter(
    (r) => r.toLowerCase() !== authorLower && !isBotAccount(r, false) && !isKnownBot(r, false, config)
  );
}
function isSoloReviewPr(pr, config) {
  const authorLower = pr.authorLogin.toLowerCase();
  const isHuman = (login, isBot) => login.toLowerCase() !== authorLower && !isBotAccount(login, isBot) && !isKnownBot(login, isBot, config);
  if (humanRequestedReviewers(pr, config).length > 0) return false;
  if (pr.reviews.some((r) => isHuman(r.authorLogin, r.authorIsBot))) return false;
  return !pr.threads.some((t) => t.comments.some((c) => isHuman(c.authorLogin, c.authorIsBot)));
}
function computeRoundMilestones(pr, config) {
  const authorLower = pr.authorLogin.toLowerCase();
  const fromAiReviewers = isSoloReviewPr(pr, config);
  const countsAsReviewer = (login, isBot) => fromAiReviewers ? isKnownBot(login, isBot, config) : !isBotAccount(login, isBot) && !isKnownBot(login, isBot, config);
  const feedbackEvents = [];
  for (const review of pr.reviews) {
    if (review.authorLogin.toLowerCase() === authorLower) continue;
    if (review.state === "PENDING" || review.state === "DISMISSED") continue;
    if (!countsAsReviewer(review.authorLogin, review.authorIsBot)) {
      continue;
    }
    if (fromAiReviewers && isBotReviewFailureNotice(review.body) && !pr.threads.some((t) => t.comments.some((c) => c.reviewId === review.id))) {
      continue;
    }
    feedbackEvents.push({
      id: review.id,
      at: review.submittedAt,
      ms: toMs(review.submittedAt),
      authorLogin: review.authorLogin,
      commitOid: review.commitOid
    });
  }
  for (const thread of pr.threads) {
    const root = thread.comments[0];
    if (!root) continue;
    if (root.authorLogin.toLowerCase() === authorLower) continue;
    if (!countsAsReviewer(root.authorLogin, root.authorIsBot)) {
      continue;
    }
    const ms = toMs(root.createdAt);
    const nearExisting = feedbackEvents.some(
      (ev) => ev.authorLogin.toLowerCase() === root.authorLogin.toLowerCase() && Math.abs(ev.ms - ms) <= 1e4
    );
    if (!nearExisting) {
      feedbackEvents.push({
        id: root.id,
        at: root.createdAt,
        ms,
        authorLogin: root.authorLogin
      });
    }
  }
  feedbackEvents.sort((a, b) => a.ms - b.ms);
  const pushes = buildPushTimestamps(pr);
  const milestones = [];
  let lastRoundStartedMs = -1;
  let lastPushAfterRoundMs = -1;
  let lastRoundCommitOid;
  for (const fb of feedbackEvents) {
    if (milestones.length === 0) {
      milestones.push({
        round: 1,
        startedAt: fb.at,
        triggerReviewId: fb.id,
        reviewerLogin: fb.authorLogin
      });
      lastRoundStartedMs = fb.ms;
      lastRoundCommitOid = fb.commitOid;
      continue;
    }
    const pushBetween = pushes.find((p) => p.ms > lastRoundStartedMs && p.ms < fb.ms);
    const hasDistinctPush = Boolean(pushBetween && pushBetween.ms > lastPushAfterRoundMs);
    const hasDistinctCommitOid = Boolean(
      lastRoundCommitOid && fb.commitOid && fb.commitOid !== lastRoundCommitOid
    );
    if (hasDistinctPush || hasDistinctCommitOid) {
      const prev = milestones[milestones.length - 1];
      if (prev && !prev.authorPushAfterAt && pushBetween) {
        prev.authorPushAfterAt = pushBetween.at;
      }
      if (pushBetween) {
        lastPushAfterRoundMs = pushBetween.ms;
      }
      milestones.push({
        round: milestones.length + 1,
        startedAt: fb.at,
        triggerReviewId: fb.id,
        reviewerLogin: fb.authorLogin
      });
      lastRoundStartedMs = fb.ms;
      if (fb.commitOid) {
        lastRoundCommitOid = fb.commitOid;
      }
    } else if (!lastRoundCommitOid && fb.commitOid) {
      lastRoundCommitOid = fb.commitOid;
    }
  }
  if (milestones.length > 0) {
    const last = milestones[milestones.length - 1];
    const lastMs = toMs(last.startedAt);
    const laterPush = pushes.find((p) => p.ms > lastMs);
    if (laterPush) {
      last.authorPushAfterAt = laterPush.at;
    }
  }
  return milestones;
}
function resolveThreadOriginRound(createdAt, milestones) {
  if (milestones.length === 0) return 1;
  const threadMs = toMs(createdAt);
  let assigned = 1;
  for (const m of milestones) {
    if (threadMs + 1e4 >= toMs(m.startedAt)) {
      assigned = m.round;
    } else {
      break;
    }
  }
  return assigned;
}
function computeAttentionState(pr, milestones, unresolvedBlocking, config, unresolvedNeedsTriage = [], bodyOnlyChangeRequestsCount = 0) {
  if (pr.isDraft) {
    return {
      waitingOn: "draft",
      actors: [pr.authorLogin],
      reason: "PR is in draft mode"
    };
  }
  const authorLower = pr.authorLogin.toLowerCase();
  if (isSoloReviewPr(pr, config)) {
    const mustFix = unresolvedBlocking.length + bodyOnlyChangeRequestsCount;
    if (mustFix > 0) {
      return {
        waitingOn: "author",
        actors: [pr.authorLogin],
        reason: `${mustFix} must-fix item(s) from AI review`
      };
    }
    if (unresolvedNeedsTriage.length > 0) {
      return {
        waitingOn: "author",
        actors: [pr.authorLogin],
        reason: `${unresolvedNeedsTriage.length} AI comment(s) to confirm \u2014 fix them, or reply /non-blocking`
      };
    }
    return {
      waitingOn: "ready",
      actors: [pr.authorLogin],
      reason: milestones.length > 0 ? "Nothing blocking left from AI review; no human reviewer requested" : "No reviewer requested and nothing blocking"
    };
  }
  const latestDecisionByReviewer = /* @__PURE__ */ new Map();
  const humanReviewersSet = /* @__PURE__ */ new Set();
  for (const r of pr.reviews) {
    if (r.authorLogin.toLowerCase() === authorLower) continue;
    if (isBotAccount(r.authorLogin, r.authorIsBot) || isKnownBot(r.authorLogin, r.authorIsBot, config)) {
      continue;
    }
    if (r.state === "PENDING" || r.state === "DISMISSED") continue;
    humanReviewersSet.add(r.authorLogin);
    if (r.state === "APPROVED" || r.state === "CHANGES_REQUESTED") {
      const ms = toMs(r.submittedAt);
      const reviewerKey = r.authorLogin.toLowerCase();
      const prev = latestDecisionByReviewer.get(reviewerKey);
      if (!prev || ms >= prev.at) {
        latestDecisionByReviewer.set(reviewerKey, { state: r.state, at: ms });
      }
    }
  }
  const humanReviewers = Array.from(humanReviewersSet);
  const requestedReviewers = humanRequestedReviewers(pr, config);
  const pendingRequestedReviewers = requestedReviewers.filter(
    (r) => latestDecisionByReviewer.get(r.toLowerCase())?.state !== "APPROVED"
  );
  const loginByLower = new Map(humanReviewers.map((r) => [r.toLowerCase(), r]));
  const changeRequesters = Array.from(latestDecisionByReviewer.entries()).filter(([, d]) => d.state === "CHANGES_REQUESTED").map(([key]) => loginByLower.get(key) ?? key);
  const blockingThreadOwners = unresolvedBlocking.map((ct) => ct.thread.comments[0]).filter(
    (c) => Boolean(c) && c.authorLogin.toLowerCase() !== authorLower && !isBotAccount(c.authorLogin, c.authorIsBot) && !isKnownBot(c.authorLogin, c.authorIsBot, config)
  ).map((c) => c.authorLogin);
  const uniqueLogins = (logins) => {
    const seen = /* @__PURE__ */ new Set();
    return logins.filter((l) => !seen.has(l.toLowerCase()) && Boolean(seen.add(l.toLowerCase())));
  };
  const accountable = uniqueLogins([...changeRequesters, ...blockingThreadOwners]);
  const candidateReviewers = accountable.length > 0 ? accountable : pendingRequestedReviewers.length > 0 ? pendingRequestedReviewers : requestedReviewers.length > 0 ? requestedReviewers : humanReviewers.length > 0 ? humanReviewers : [];
  const approvalCount = Array.from(latestDecisionByReviewer.values()).filter(
    (r) => r.state === "APPROVED"
  ).length;
  const hasEnoughApprovals = approvalCount >= config.required_approvals;
  const hasActiveRequestChanges = changeRequesters.length > 0;
  if (hasEnoughApprovals && unresolvedBlocking.length === 0 && unresolvedNeedsTriage.length === 0 && !hasActiveRequestChanges) {
    const optional = pendingRequestedReviewers.map((r) => `\`@${r}\``).join(", ");
    return {
      waitingOn: "ready",
      actors: [pr.authorLogin],
      reason: optional ? `Approved with 0 blocking items remaining (also requested, optional: ${optional})` : "Approved with 0 blocking items remaining"
    };
  }
  if (milestones.length === 0) {
    if (unresolvedBlocking.length > 0) {
      return {
        waitingOn: "author",
        actors: [pr.authorLogin],
        nextActors: candidateReviewers,
        reason: `${unresolvedBlocking.length} must-fix item(s) waiting on author (before initial human review)`
      };
    }
    if (unresolvedNeedsTriage.length > 0) {
      const authorRepliedLastOnTriage = unresolvedNeedsTriage.every((ct) => {
        const lastComment = ct.thread.comments[ct.thread.comments.length - 1];
        return lastComment?.authorLogin.toLowerCase() === authorLower;
      });
      if (authorRepliedLastOnTriage) {
        return {
          waitingOn: "reviewer",
          actors: candidateReviewers,
          reason: "Author replied on unconfirmed thread(s); awaiting reviewer confirmation"
        };
      }
      return {
        waitingOn: "author",
        actors: [pr.authorLogin],
        nextActors: candidateReviewers,
        reason: `${unresolvedNeedsTriage.length} unconfirmed thread(s) need response or classification`
      };
    }
    return {
      waitingOn: "reviewer",
      actors: candidateReviewers,
      reason: candidateReviewers.length > 0 ? "Waiting for initial review" : "No reviewer assigned yet"
    };
  }
  const lastMilestone = milestones[milestones.length - 1];
  const lastFeedbackMs = toMs(lastMilestone.startedAt);
  const latestCommitMs = Math.max(
    pr.commits.reduce((max, c) => Math.max(max, toMs(c.pushedAt ?? c.committedAt)), 0),
    (pr.pushEvents ?? []).reduce((max, at) => Math.max(max, toMs(at)), 0)
  );
  const actionable = [...unresolvedBlocking, ...unresolvedNeedsTriage];
  const authorRepliedLastOnAllActionable = actionable.every((ct) => {
    const lastComment = ct.thread.comments[ct.thread.comments.length - 1];
    return lastComment?.authorLogin.toLowerCase() === authorLower;
  });
  if (latestCommitMs > lastFeedbackMs && (actionable.length === 0 || authorRepliedLastOnAllActionable)) {
    return {
      waitingOn: "reviewer",
      actors: candidateReviewers,
      reason: `Author pushed updates after Round ${lastMilestone.round}; awaiting re-review`
    };
  }
  const totalBlockingCount = unresolvedBlocking.length + bodyOnlyChangeRequestsCount;
  if (totalBlockingCount > 0 || hasActiveRequestChanges) {
    return {
      waitingOn: "author",
      actors: [pr.authorLogin],
      nextActors: candidateReviewers,
      reason: totalBlockingCount > 0 ? `${totalBlockingCount} must-fix item(s) waiting on author` : "Changes requested by reviewer"
    };
  }
  if (unresolvedNeedsTriage.length > 0) {
    const authorRepliedLastOnTriage = unresolvedNeedsTriage.every((ct) => {
      const lastComment = ct.thread.comments[ct.thread.comments.length - 1];
      return lastComment?.authorLogin.toLowerCase() === authorLower;
    });
    if (authorRepliedLastOnTriage) {
      return {
        waitingOn: "reviewer",
        actors: candidateReviewers,
        reason: "Author replied on unconfirmed thread(s); awaiting reviewer confirmation"
      };
    }
    return {
      waitingOn: "author",
      actors: [pr.authorLogin],
      nextActors: candidateReviewers,
      reason: `${unresolvedNeedsTriage.length} unconfirmed thread(s) need response or classification`
    };
  }
  return {
    waitingOn: "reviewer",
    actors: candidateReviewers,
    reason: config.required_approvals > 1 ? `Waiting on reviewer sign-off (${approvalCount}/${config.required_approvals} approvals)` : "Waiting on reviewer sign-off"
  };
}

// src/core/engine.ts
var SYNC_RESOLVED_RE = /(?:^|\r?\n)\s*\/sync-resolved(?:\s+(.*))?/i;
var MAINTAINER_ASSOCIATIONS2 = /* @__PURE__ */ new Set(["OWNER", "MEMBER", "COLLABORATOR"]);
function toMs2(iso) {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}
function findLatestSyncResolution(pr, config) {
  const authorLower = pr.authorLogin.toLowerCase();
  const humanReviewers = /* @__PURE__ */ new Set();
  for (const r of pr.reviews) {
    if (r.authorLogin.toLowerCase() === authorLower) continue;
    if (r.state === "PENDING" || r.state === "DISMISSED") continue;
    if (isBotAccount(r.authorLogin, r.authorIsBot) || isKnownBot(r.authorLogin, r.authorIsBot, config)) {
      continue;
    }
    humanReviewers.add(r.authorLogin.toLowerCase());
  }
  let latest = null;
  for (const comment of pr.issueComments) {
    if (isBotAccount(comment.authorLogin, comment.authorIsBot)) continue;
    const commenterLower = comment.authorLogin.toLowerCase();
    if (commenterLower === authorLower) continue;
    const isMaintainer = Boolean(
      comment.authorAssociation && MAINTAINER_ASSOCIATIONS2.has(comment.authorAssociation.toUpperCase())
    );
    const isReviewer = humanReviewers.has(commenterLower);
    if (!isMaintainer && !isReviewer) continue;
    const match = stripQuotedAndFenced(comment.body).match(SYNC_RESOLVED_RE);
    if (match) {
      const ms = toMs2(comment.createdAt);
      if (!latest || ms > latest.ms) {
        latest = {
          at: comment.createdAt,
          ms,
          note: match[1]?.trim() || void 0
        };
      }
    }
  }
  return latest;
}
function latestHumanDecisions(pr, config) {
  const authorLower = pr.authorLogin.toLowerCase();
  const latest = /* @__PURE__ */ new Map();
  for (const r of pr.reviews) {
    if (r.authorLogin.toLowerCase() === authorLower) continue;
    if (isBotAccount(r.authorLogin, r.authorIsBot) || isKnownBot(r.authorLogin, r.authorIsBot, config)) {
      continue;
    }
    if (r.state !== "APPROVED" && r.state !== "CHANGES_REQUESTED") continue;
    const ms = toMs2(r.submittedAt);
    const key = r.authorLogin.toLowerCase();
    const prev = latest.get(key);
    if (!prev || ms >= prev.at) latest.set(key, { review: r, at: ms });
  }
  return latest;
}
function evaluateConvergence(pr, config, options = {}) {
  const milestones = computeRoundMilestones(pr, config);
  const soloReview = isSoloReviewPr(pr, config);
  const currentRound = milestones.length;
  const completeness = pr.completeness ?? {
    complete: true,
    truncatedSections: []
  };
  const checkedAt = pr.fetchedAt ?? (/* @__PURE__ */ new Date()).toISOString();
  const authorLower = pr.authorLogin.toLowerCase();
  const latestDecisiveReviewByReviewer = latestHumanDecisions(pr, config);
  const classifiedThreads = pr.threads.map((rawThread) => {
    const root = rawThread.comments[0];
    const originRound = root ? resolveThreadOriginRound(root.createdAt, milestones) : Math.max(1, currentRound);
    const cls = classifyThread(rawThread, originRound, config, pr.authorLogin, options);
    let resolvedByApproval;
    if (root && !rawThread.isResolved && !cls.isDeferred && cls.severity !== "non_blocking") {
      const reviewerLower = root.authorLogin.toLowerCase();
      const decision = latestDecisiveReviewByReviewer.get(reviewerLower);
      if (reviewerLower !== authorLower && !isBotAccount(root.authorLogin, root.authorIsBot) && decision?.review.state === "APPROVED") {
        const reviewerLastCommentMs = Math.max(
          ...rawThread.comments.filter((c) => c.authorLogin.toLowerCase() === reviewerLower).map((c) => toMs2(c.createdAt))
        );
        const postedWithApproval = rawThread.comments.some((c) => c.reviewId && c.reviewId === decision.review.id);
        if (decision.at > reviewerLastCommentMs && !postedWithApproval) {
          resolvedByApproval = decision.review.authorLogin;
        }
      }
    }
    const thread = resolvedByApproval ? { ...rawThread, isResolved: true } : rawThread;
    const isPostRoundOne = originRound > config.lock_contract_round;
    const isLockedContractItem = cls.severity === "blocking" && originRound <= config.lock_contract_round;
    const humanReplies = thread.comments.filter((c) => {
      const body = c.body ?? "";
      return !isBotAccount(c.authorLogin, c.authorIsBot) && !body.includes(DEFER_ERROR_MARKER) && !body.includes("<!-- pr-truce:deferred");
    }).length;
    const replyCount = thread.comments.length;
    const isPingPongThread = !thread.isResolved && !cls.isDeferred && cls.severity !== "non_blocking" && humanReplies >= config.max_thread_replies;
    return {
      thread,
      severity: cls.severity,
      label: cls.label,
      reason: cls.reason,
      originRound,
      isBotOrigin: cls.isBotOrigin,
      suppressedByAiCap: cls.suppressedByAiCap,
      isDeferred: cls.isDeferred,
      deferredIssueNumber: cls.deferredIssueNumber,
      deferredIssueUrl: cls.deferredIssueUrl,
      deferPending: cls.deferPending,
      isPostRoundOne,
      isLockedContractItem,
      isPingPongThread,
      replyCount,
      humanReplyCount: humanReplies,
      summary: cls.summary,
      url: root?.url,
      resolvedByApproval
    };
  });
  const unresolvedBlocking = classifiedThreads.filter(
    (t) => t.severity === "blocking" && !t.thread.isResolved
  );
  const unresolvedNeedsTriage = classifiedThreads.filter(
    (t) => t.severity === "needs_triage" && !t.thread.isResolved && !t.isDeferred
  );
  const resolvedBlocking = classifiedThreads.filter(
    (t) => t.severity === "blocking" && t.thread.isResolved
  );
  const resolvedThreads = classifiedThreads.filter((t) => t.thread.isResolved && !t.isDeferred);
  const unresolvedNonBlockingAll = classifiedThreads.filter(
    (t) => t.severity === "non_blocking" && !t.thread.isResolved && !t.isDeferred
  );
  const unresolvedAiSuggestions = unresolvedNonBlockingAll.filter((t) => isAiSuggestionLabel(t.label));
  const unresolvedNonBlocking = unresolvedNonBlockingAll.filter((t) => !isAiSuggestionLabel(t.label));
  const deferredThreads = classifiedThreads.filter((t) => t.isDeferred);
  const postRoundOneThreads = classifiedThreads.filter((t) => t.isPostRoundOne);
  const lockedContractItems = classifiedThreads.filter((t) => t.isLockedContractItem);
  const pingPongThreads = classifiedThreads.filter((t) => t.isPingPongThread);
  const aiSuppressedThreads = classifiedThreads.filter((t) => t.suppressedByAiCap);
  let circuitBreaker = {
    tripped: false,
    clearedBySync: false,
    reasons: []
  };
  if (config.circuit_breaker.enabled) {
    const cbReasons = [];
    if (currentRound > config.max_rounds && unresolvedBlocking.length > 0) {
      cbReasons.push(
        `Exceeded max review rounds (${currentRound} / ${config.max_rounds}) with ${unresolvedBlocking.length} unresolved blocking item(s)`
      );
    }
    if (pingPongThreads.length > 0) {
      cbReasons.push(
        `${pingPongThreads.length} unresolved thread(s) bounced ${config.max_thread_replies}+ replies`
      );
    }
    const syncRes = findLatestSyncResolution(pr, config);
    const latestTriggerMs = Math.max(
      milestones.length > 0 ? toMs2(milestones[milestones.length - 1].startedAt) : 0,
      ...pingPongThreads.map((t) => {
        const last = t.thread.comments[t.thread.comments.length - 1];
        return last ? toMs2(last.createdAt) : 0;
      })
    );
    const clearedBySync = Boolean(cbReasons.length > 0 && syncRes && syncRes.ms >= latestTriggerMs);
    circuitBreaker = {
      tripped: cbReasons.length > 0 && !clearedBySync,
      clearedBySync,
      syncClearedAt: clearedBySync ? syncRes?.at : void 0,
      syncNote: clearedBySync ? syncRes?.note : void 0,
      reasons: cbReasons
    };
  }
  const activeChangeRequests = [];
  for (const entry of latestDecisiveReviewByReviewer.values()) {
    if (entry.review.state === "CHANGES_REQUESTED") {
      activeChangeRequests.push(entry.review);
    }
  }
  const blockingThreadIds = new Set(
    classifiedThreads.filter((ct) => ct.severity === "blocking" || ct.isDeferred).map((ct) => ct.thread.id)
  );
  const bodyOnlyChangeRequests = activeChangeRequests.filter((rev) => {
    if (rev.body.trim().length === 0) return false;
    const revAuthorLower = rev.authorLogin.toLowerCase();
    const revMs = toMs2(rev.submittedAt);
    const coveredByBlockingThread = pr.threads.some((t) => {
      const root = t.comments[0];
      if (!root || !blockingThreadIds.has(t.id)) return false;
      if (root.reviewId) return root.reviewId === rev.id;
      return root.authorLogin.toLowerCase() === revAuthorLower && toMs2(root.createdAt) <= revMs + 6e4 && revMs - toMs2(root.createdAt) <= 24 * 60 * 6e4;
    });
    return !coveredByBlockingThread;
  });
  const attention = computeAttentionState(
    pr,
    milestones,
    unresolvedBlocking,
    config,
    unresolvedNeedsTriage,
    bodyOnlyChangeRequests.length
  );
  const blockingCount = unresolvedBlocking.length + bodyOnlyChangeRequests.length;
  const blockingClear = blockingCount === 0;
  const triageBlocksGate = config.gate.fail_on_needs_triage && unresolvedNeedsTriage.length > 0;
  const breakerBlocksGate = config.circuit_breaker.enabled && config.gate.fail_on_circuit_breaker && circuitBreaker.tripped;
  const gatePassed = completeness.complete && blockingClear && !triageBlocksGate && !breakerBlocksGate;
  const roundLabel = currentRound === 0 ? "Waiting for initial review" : `Round ${currentRound}/${config.max_rounds}`;
  const roundPrefix = currentRound === 0 ? "" : `Round ${currentRound}/${config.max_rounds} \xB7 `;
  const notes = [];
  if (unresolvedNeedsTriage.length > 0) {
    notes.push(`${unresolvedNeedsTriage.length} awaiting confirmation`);
  }
  if (unresolvedNonBlocking.length > 0) {
    notes.push(
      `${unresolvedNonBlocking.length} non-blocking ${unresolvedNonBlocking.length === 1 ? "nit" : "nits"} ignored`
    );
  }
  if (unresolvedAiSuggestions.length > 0) {
    notes.push(
      `${unresolvedAiSuggestions.length} AI ${unresolvedAiSuggestions.length === 1 ? "suggestion" : "suggestions"} folded`
    );
  }
  if (deferredThreads.length > 0) {
    notes.push(`${deferredThreads.length} deferred`);
  }
  let statusHeadline;
  let gateTitle;
  let gateSummary;
  if (pr.isDraft && !completeness.complete) {
    statusHeadline = "### PR Truce \xB7 Draft \xB7 Incomplete data";
    gateTitle = `Incomplete PR data (${completeness.truncatedSections.join(", ")}) \xB7 Draft \u2014 comment /truce to retry`;
    gateSummary = "PR is in draft mode, and PR Truce could not fetch the full review history because one or more GitHub API sections were truncated. Comment `/truce` to retry before relying on this gate.";
  } else if (pr.isDraft) {
    statusHeadline = "### PR Truce \xB7 Draft";
    gateTitle = blockingClear ? "Draft PR" : `${blockingCount} blocking item(s) left \xB7 Draft`;
    gateSummary = blockingClear ? "PR is in draft mode." : `PR is in draft mode with ${blockingCount} blocking item(s) remaining.`;
  } else if (!completeness.complete) {
    statusHeadline = "### PR Truce \xB7 Incomplete data";
    gateTitle = `Incomplete PR data (${completeness.truncatedSections.join(", ")}) \u2014 comment /truce to retry`;
    gateSummary = "PR Truce could not fetch the full review history because one or more GitHub API sections were truncated. Comment `/truce` to retry before relying on this gate.";
  } else if (!blockingClear) {
    statusHeadline = config.circuit_breaker.enabled && circuitBreaker.tripped ? `### PR Truce \xB7 ${roundPrefix}Sync recommended` : `### PR Truce \xB7 ${roundPrefix}${blockingCount} blocking left`;
    const extra = unresolvedNeedsTriage.length > 0 ? ` \xB7 ${unresolvedNeedsTriage.length} to confirm` : "";
    const gateRoundSuffix = currentRound === 0 ? "Pre-review" : roundLabel;
    gateTitle = `${blockingCount} blocking item(s) left${extra} \xB7 ${gateRoundSuffix}`;
    gateSummary = bodyOnlyChangeRequests.length > 0 && unresolvedBlocking.length === 0 ? "Address the reviewer's requested changes and request re-review." : `Resolve the remaining ${blockingCount} blocking item(s) \u2014 or reply \`/defer\` / \`/non-blocking\` where appropriate.`;
  } else if (config.circuit_breaker.enabled && circuitBreaker.tripped) {
    statusHeadline = `### PR Truce \xB7 ${roundPrefix}Sync recommended`;
    if (breakerBlocksGate) {
      gateTitle = `Circuit breaker tripped \xB7 Sync needed (${roundLabel})`;
      gateSummary = "Sync alignment is required to clear the circuit breaker (`fail_on_circuit_breaker` is enabled).";
    } else {
      gateTitle = notes.length > 0 ? `0 blocking left (${notes.join(", ")}) \xB7 ${roundLabel}` : `Sync recommended \xB7 ${roundLabel}`;
      gateSummary = "No blocking items remain, though the optional review circuit breaker tripped; post `/sync-resolved` after aligning.";
    }
  } else if (unresolvedNeedsTriage.length > 0) {
    statusHeadline = `### PR Truce \xB7 ${roundPrefix}${unresolvedNeedsTriage.length} to confirm`;
    const gateRoundSuffix = currentRound === 0 ? "Pre-review" : roundLabel;
    if (triageBlocksGate) {
      gateTitle = `${unresolvedNeedsTriage.length} thread(s) awaiting confirmation \xB7 ${gateRoundSuffix}`;
      gateSummary = `Confirm the remaining ${unresolvedNeedsTriage.length} unlabeled thread(s) with \`/blocking\` or \`/non-blocking\` (\`fail_on_needs_triage\` is enabled).`;
    } else {
      gateTitle = `0 blocking left (${notes.join(", ")}) \xB7 ${gateRoundSuffix}`;
      gateSummary = `No confirmed blocking items remain, though ${unresolvedNeedsTriage.length} unlabeled thread(s) still await confirmation.`;
    }
  } else if (currentRound === 0 && soloReview) {
    statusHeadline = "### PR Truce \xB7 No reviews yet";
    gateTitle = "No reviews yet \xB7 nothing blocking";
    gateSummary = "No reviewer is requested and no AI reviewer has commented yet; nothing blocks merging.";
  } else if (currentRound === 0) {
    statusHeadline = "### PR Truce \xB7 Waiting for initial review";
    gateTitle = "Waiting for initial review";
    gateSummary = pr.reviews.length > 0 || pr.threads.length > 0 ? "Waiting for initial human review (automated bot feedback only so far)." : "No human or bot review has been submitted yet.";
  } else if (attention.waitingOn === "ready") {
    statusHeadline = `### PR Truce \xB7 Round ${currentRound}/${config.max_rounds} \xB7 Ready to merge`;
    gateTitle = notes.length > 0 ? `0 blocking left (${notes.join(", ")}) \xB7 ${roundLabel}` : `Ready to converge \xB7 ${roundLabel}`;
    gateSummary = "All blocking review items are resolved. Non-blocking suggestions and nits do not block merging.";
  } else if (attention.waitingOn === "author") {
    statusHeadline = `### PR Truce \xB7 Round ${currentRound}/${config.max_rounds} \xB7 Changes requested`;
    gateTitle = `0 blocking threads left (changes requested) \xB7 ${roundLabel}`;
    gateSummary = "No open blocking threads remain, but a reviewer still has an active request for changes.";
  } else {
    statusHeadline = `### PR Truce \xB7 Round ${currentRound}/${config.max_rounds} \xB7 Waiting on reviewer`;
    gateTitle = notes.length > 0 ? `0 blocking left (${notes.join(", ")}) \xB7 ${roundLabel}` : `0 blocking left \xB7 Waiting on reviewer \xB7 ${roundLabel}`;
    gateSummary = "All blocking review items are resolved; waiting on reviewer sign-off.";
  }
  const gate = {
    passed: gatePassed,
    checkName: config.gate.check_name,
    title: gateTitle,
    summary: gateSummary
  };
  return {
    prNumber: pr.number,
    prTitle: pr.title,
    prUrl: pr.url,
    authorLogin: pr.authorLogin,
    currentRound,
    maxRounds: config.max_rounds,
    checkedAt,
    completeness,
    milestones,
    attention,
    classifiedThreads,
    unresolvedBlocking,
    unresolvedNeedsTriage,
    resolvedBlocking,
    resolvedThreads,
    unresolvedNonBlocking,
    unresolvedAiSuggestions,
    deferredThreads,
    postRoundOneThreads,
    lockedContractItems,
    pingPongThreads,
    aiSuppressedThreads,
    activeChangeRequests,
    bodyOnlyChangeRequests,
    soloReview,
    copilotReviewPending: pr.requestedReviewers.some(isCopilotReviewer),
    statusHeadline,
    circuitBreaker,
    gate
  };
}

// src/core/dashboard.ts
var DASHBOARD_MARKER = "<!-- pr-truce:dashboard -->";
function formatSummaryText(ct) {
  if (!ct.label) return ct.summary;
  const stripped = ct.summary.replace(/^(?:\[[^\]]+\]\s*[:\-]?\s*|[a-zA-Z][a-zA-Z0-9_-]{1,20}(?:\s*\([^)]+\))?\s*[:\-]\s*)/, "").trim();
  return stripped.length > 0 ? stripped : ct.summary;
}
function formatLocation(ct) {
  const loc = ct.thread.line ? `\`${ct.thread.path}:${ct.thread.line}\`` : `\`${ct.thread.path}\``;
  return ct.url ? `[${loc}](${ct.url})` : loc;
}
function formatActorList(actors) {
  return actors.length > 0 ? actors.map((a) => `\`@${a}\``).join(", ") : "**TBD**";
}
function formatUtcTimestamp(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}
function dashboardContentKey(body) {
  return body.split(/\r?\n/).filter((line) => !line.startsWith("_Last checked:")).join("\n").trim();
}
function formatNextLine(state) {
  const { waitingOn, actors, nextActors, reason } = state.attention;
  const mentions = formatActorList(actors);
  switch (waitingOn) {
    case "draft":
      return `**Next:** Draft (${mentions}) \u2014 _Mark ready for review when you want reviewers notified_`;
    case "ready":
      if (state.soloReview && state.currentRound === 0) {
        return `**Next:** Nothing blocking yet (${mentions}) \u2014 _No reviews yet; this summary updates when an AI reviewer posts_`;
      }
      return `**Next:** Ready to merge (${mentions}) \u2014 _${reason}_`;
    case "author": {
      const handoff = nextActors && nextActors.length > 0 ? `; then ${formatActorList(nextActors)} re-reviews` : "";
      return `**Next:** Waiting on author (${mentions}) \u2014 _${reason}${handoff}_`;
    }
    case "reviewer":
      return `**Next:** Waiting on reviewer (${mentions}) \u2014 _${reason}_`;
  }
}
function renderDashboard(state, config) {
  const lines = [DASHBOARD_MARKER];
  lines.push(state.statusHeadline);
  lines.push("");
  const metaLines = [formatNextLine(state)];
  if (config.mode === "gate") {
    metaLines.push(`**Gate (\`${state.gate.checkName}\`):** ${state.gate.title}`);
  }
  lines.push(metaLines.join("  \n"));
  lines.push("");
  if (!state.completeness.complete) {
    lines.push("> [!WARNING]");
    lines.push(
      `> **Partial PR snapshot** \u2014 truncated section(s): \`${state.completeness.truncatedSections.join(", ")}\`. Some comments or rounds may be missing. Comment \`/truce\` to retry.`
    );
    lines.push("");
  }
  if (config.circuit_breaker.enabled && state.circuitBreaker.tripped) {
    lines.push("> [!WARNING]");
    lines.push("> **Review circuit breaker tripped \u2014 switch from async comments to sync.**");
    for (const reason of state.circuitBreaker.reasons) {
      lines.push(`> - ${reason}`);
    }
    lines.push(">");
    lines.push("> Next step (pick one):");
    lines.push("> 1. Run a 5-minute call, align, and post `/sync-resolved <decision>` here.");
    lines.push("> 2. Reviewer pushes a direct commit to this branch instead of requesting another round.");
    lines.push("> 3. Reply `/defer` on non-essential threads to track them as follow-up issues.");
    if (config.circuit_breaker.escalate_to.length > 0) {
      const pings = config.circuit_breaker.escalate_to.map((h) => h.startsWith("@") ? h : `@${h}`).join(" ");
      lines.push(`> 4. Escalation: ${pings}`);
    }
    lines.push("");
  } else if (config.circuit_breaker.enabled && state.circuitBreaker.clearedBySync) {
    const noteSuffix = state.circuitBreaker.syncNote ? `: _${state.circuitBreaker.syncNote}_` : "";
    lines.push(`> Circuit breaker cleared via \`/sync-resolved\`${noteSuffix}`);
    lines.push("");
  }
  const mustFixCount = state.unresolvedBlocking.length + state.bodyOnlyChangeRequests.length;
  if (mustFixCount > 0) {
    lines.push(`#### Must fix (${mustFixCount})`);
    for (const item of state.unresolvedBlocking) {
      const tag = item.label ? `\`${item.label}\` ` : "";
      const roundBadge = item.originRound > 1 ? ` _(Round ${item.originRound})_` : "";
      const pingPong = item.isPingPongThread ? ` _(${item.replyCount} replies)_` : "";
      const deferNote = item.deferPending ? " _(defer pending \u2014 retry `/defer`)_" : "";
      lines.push(
        `- [ ] ${tag}${formatSummaryText(item)} \u2014 ${formatLocation(item)}${roundBadge}${pingPong}${deferNote}`
      );
    }
    for (const rev of state.bodyOnlyChangeRequests) {
      lines.push(
        `- [ ] \`changes-requested\` ${extractSummary(rev.body)} \u2014 review by \`@${rev.authorLogin}\``
      );
    }
    lines.push("");
  }
  if (state.unresolvedNeedsTriage.length > 0) {
    lines.push(`#### Needs confirmation (${state.unresolvedNeedsTriage.length})`);
    lines.push(
      "_Unlabeled review comments \u2014 reply `/blocking` or `/non-blocking` in the thread to confirm._"
    );
    for (const item of state.unresolvedNeedsTriage) {
      const roundBadge = item.originRound > 1 ? ` _(Round ${item.originRound})_` : "";
      const deferNote = item.deferPending ? " _(defer pending \u2014 retry `/defer`)_" : "";
      lines.push(
        `- [ ] ${formatSummaryText(item)} \u2014 ${formatLocation(item)}${roundBadge}${deferNote}`
      );
    }
    lines.push("");
  }
  if (state.unresolvedAiSuggestions.length > 0) {
    lines.push(
      `<details><summary>AI suggestions \u2014 medium / unrated (${state.unresolvedAiSuggestions.length})</summary>`
    );
    lines.push("");
    lines.push(
      "_The AI reviewer rated these medium or gave no severity, so they don't block. A maintainer can reply `/blocking` in a thread to promote one._"
    );
    lines.push("");
    for (const item of state.unresolvedAiSuggestions) {
      const bot = (item.thread.comments[0]?.authorLogin ?? "bot").replace(/\[bot\]$/, "");
      const rating = item.label === "ai-medium" ? "medium" : "unrated";
      lines.push(`- \`${bot}\` _(${rating})_ ${formatSummaryText(item)} \u2014 ${formatLocation(item)}`);
    }
    lines.push("");
    lines.push("</details>");
    lines.push("");
  }
  if (state.deferredThreads.length > 0) {
    lines.push(
      `<details><summary>Deferred to follow-up issues (${state.deferredThreads.length})</summary>`
    );
    lines.push("");
    for (const item of state.deferredThreads) {
      const issueRef = item.deferredIssueNumber && item.deferredIssueUrl ? ` \u2192 [#${item.deferredIssueNumber}](${item.deferredIssueUrl})` : "";
      lines.push(`- [x] ${formatSummaryText(item)} \u2014 ${formatLocation(item)}${issueRef}`);
    }
    lines.push("");
    lines.push("</details>");
    lines.push("");
  }
  if (state.unresolvedNonBlocking.length > 0) {
    lines.push(
      `<details><summary>Non-blocking / nits (${state.unresolvedNonBlocking.length})</summary>`
    );
    lines.push("");
    for (const item of state.unresolvedNonBlocking) {
      const badge = item.isBotOrigin ? "`bot` " : "";
      const tag = item.label && item.label !== "non-blocking" ? `\`${item.label}\` ` : "";
      lines.push(`- ${badge}${tag}${formatSummaryText(item)} \u2014 ${formatLocation(item)}`);
    }
    lines.push("");
    lines.push("</details>");
    lines.push("");
  }
  if (state.resolvedThreads.length > 0) {
    lines.push(`<details><summary>Resolved (${state.resolvedThreads.length})</summary>`);
    lines.push("");
    for (const item of state.resolvedThreads) {
      const tag = item.label && item.label !== "non-blocking" ? `\`${item.label}\` ` : "";
      const approvedNote = item.resolvedByApproval ? ` _(settled by \`@${item.resolvedByApproval}\`'s approval)_` : "";
      lines.push(`- [x] ${tag}${formatSummaryText(item)} \u2014 ${formatLocation(item)}${approvedNote}`);
    }
    lines.push("");
    lines.push("</details>");
    lines.push("");
  }
  if (state.aiSuppressedThreads.length > 0) {
    lines.push(
      `_AI bot policy capped **${state.aiSuppressedThreads.length}** non-critical bot comment(s) after Round ${config.ai_bot_policy.max_rounds}._`
    );
    lines.push("");
  }
  if (state.copilotReviewPending) {
    lines.push(
      "> Copilot review requested. GitHub holds workflow runs that Copilot triggers for approval, so after it posts, comment `/truce` (or click **Approve and run workflows**) to refresh this summary."
    );
    lines.push("");
  }
  const completenessNote = state.completeness.complete ? "Data: complete" : `Data: partial (${state.completeness.truncatedSections.join(", ")})`;
  lines.push(
    `_Last checked: ${formatUtcTimestamp(state.checkedAt)} \xB7 ${completenessNote} \xB7 Comment \`/truce\` to refresh (resolving a thread alone does not re-trigger GitHub Actions)._`
  );
  lines.push("");
  lines.push("<details><summary>Commands</summary>");
  lines.push("");
  lines.push("| Command | Where | Effect |");
  lines.push("| :--- | :--- | :--- |");
  lines.push("| `/defer [title]` | Review thread reply | Creates a follow-up issue and marks thread deferred once confirmed |");
  lines.push("| `/non-blocking` | Review thread reply | Downgrades thread to non-blocking |");
  lines.push("| `/blocking` | Review thread reply | Marks thread as must-fix blocking |");
  if (config.circuit_breaker.enabled) {
    lines.push("| `/sync-resolved [note]` | PR comment | Logs sync decision and clears circuit breaker |");
  }
  lines.push("| `/truce` | PR comment | Refreshes this status comment |");
  lines.push("");
  lines.push("</details>");
  if (config.dashboard.show_footer) {
    lines.push("");
    lines.push('<sub>Generated by <a href="https://github.com/LL333111/pr-truce">pr-truce</a></sub>');
  }
  return lines.join("\n");
}

// src/core/audit.ts
function round1(n) {
  return Math.round(n * 10) / 10;
}
function pct(part, total) {
  if (total === 0) return 0;
  return round1(part / total * 100);
}
function percentile(sortedAsc, p) {
  if (sortedAsc.length === 0) return 0;
  const idx = Math.min(
    sortedAsc.length - 1,
    Math.max(0, Math.ceil(p / 100 * sortedAsc.length) - 1)
  );
  return sortedAsc[idx] ?? 0;
}
function daysBetween(startIso, endIso) {
  const start = Date.parse(startIso);
  const end = endIso ? Date.parse(endIso) : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return round1((end - start) / (1e3 * 60 * 60 * 24));
}
function generateAuditReport(repository, prs, config) {
  const summaries = [];
  const postRoundOneCandidates = [];
  let totalThreads = 0;
  let totalPostRoundOne = 0;
  let totalNonBlocking = 0;
  let totalPingPongThreads = 0;
  let totalAiBotThreads = 0;
  for (const pr of prs) {
    const state = evaluateConvergence(pr, config);
    const totalComments = pr.threads.reduce((sum, t) => sum + t.comments.length, 0);
    const postRoundOneThreads = state.classifiedThreads.filter(
      (t) => t.originRound > config.lock_contract_round
    );
    const postRoundOneCount = postRoundOneThreads.length;
    const nonBlockingCount = state.classifiedThreads.filter(
      (t) => t.severity === "non_blocking"
    ).length;
    const pingPongCount = state.classifiedThreads.filter(
      (t) => t.severity !== "non_blocking" && !t.isDeferred && t.humanReplyCount >= config.max_thread_replies
    ).length;
    const aiBotCount = state.classifiedThreads.filter((t) => t.isBotOrigin).length;
    for (const t of postRoundOneThreads) {
      postRoundOneCandidates.push({
        prNumber: pr.number,
        path: t.thread.line ? `${t.thread.path}:${t.thread.line}` : t.thread.path,
        summary: t.summary,
        url: t.url ?? pr.url,
        round: t.originRound,
        prRounds: state.currentRound
      });
    }
    totalThreads += state.classifiedThreads.length;
    totalPostRoundOne += postRoundOneCount;
    totalNonBlocking += nonBlockingCount;
    totalPingPongThreads += pingPongCount;
    totalAiBotThreads += aiBotCount;
    summaries.push({
      number: pr.number,
      title: pr.title,
      url: pr.url,
      authorLogin: pr.authorLogin,
      state: pr.state,
      rounds: state.currentRound,
      daysOpen: daysBetween(pr.createdAt, pr.mergedAt ?? pr.closedAt),
      totalThreads: state.classifiedThreads.length,
      totalComments,
      postRoundOneThreads: postRoundOneCount,
      nonBlockingThreads: nonBlockingCount,
      pingPongThreads: pingPongCount,
      aiBotThreads: aiBotCount
    });
  }
  const roundsList = summaries.map((s) => s.rounds).sort((a, b) => a - b);
  const avgRounds = summaries.length > 0 ? round1(roundsList.reduce((a, b) => a + b, 0) / summaries.length) : 0;
  const avgDays = summaries.length > 0 ? round1(summaries.reduce((a, s) => a + s.daysOpen, 0) / summaries.length) : 0;
  const pingPongPrs = summaries.filter((s) => s.rounds > config.max_rounds);
  const worstOffenders = [...summaries].sort((a, b) => b.rounds - a.rounds || b.totalComments - a.totalComments).slice(0, 5);
  const samplePostRoundOneThreads = postRoundOneCandidates.sort((a, b) => b.prRounds - a.prRounds || b.round - a.round).slice(0, 5).map(({ prNumber, path, summary, url, round }) => ({
    prNumber,
    path,
    summary,
    url,
    round
  }));
  const postRoundOnePct = pct(totalPostRoundOne, totalThreads);
  return {
    repository,
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    prsAnalyzed: summaries.length,
    maxRoundsThreshold: config.max_rounds,
    maxThreadRepliesThreshold: config.max_thread_replies,
    averageRounds: avgRounds,
    medianRounds: percentile(roundsList, 50),
    p90Rounds: percentile(roundsList, 90),
    maxRoundsObserved: roundsList[roundsList.length - 1] ?? 0,
    pingPongPrCount: pingPongPrs.length,
    pingPongRatePct: pct(pingPongPrs.length, summaries.length),
    averageDaysOpen: avgDays,
    totalThreads,
    postRoundOnePct,
    nonBlockingPct: pct(totalNonBlocking, totalThreads),
    pingPongThreadPct: pct(totalPingPongThreads, totalThreads),
    aiBotThreadPct: pct(totalAiBotThreads, totalThreads),
    samplePostRoundOneThreads,
    worstOffenders,
    allPrs: summaries
  };
}
function bar(percent, width = 20) {
  const filled = Math.round(Math.min(100, Math.max(0, percent)) / 100 * width);
  return "\u2588".repeat(filled) + "\u2591".repeat(width - filled);
}
function renderAuditTerminal(report, useColor = true) {
  const c = useColor ? {
    bold: "\x1B[1m",
    dim: "\x1B[2m",
    red: "\x1B[31m",
    green: "\x1B[32m",
    yellow: "\x1B[33m",
    cyan: "\x1B[36m",
    reset: "\x1B[0m"
  } : { bold: "", dim: "", red: "", green: "", yellow: "", cyan: "", reset: "" };
  const healthColor = report.pingPongRatePct >= 25 ? c.red : report.pingPongRatePct >= 10 ? c.yellow : c.green;
  const replyLabel = `${report.maxThreadRepliesThreshold}+ reply threads`.padEnd(20);
  const lines = [
    "",
    `${c.bold}pr-truce audit${c.reset}  ${c.dim}${report.repository} \xB7 ${report.prsAnalyzed} PRs \xB7 threshold >${report.maxRoundsThreshold} rounds${c.reset}`,
    `${c.dim}${"\u2500".repeat(72)}${c.reset}`,
    "",
    `${c.bold}Summary${c.reset}`,
    `  Avg rounds / PR   : ${c.bold}${report.averageRounds}${c.reset}   (P50: ${report.medianRounds} \xB7 P90: ${report.p90Rounds} \xB7 Max: ${c.red}${report.maxRoundsObserved}${c.reset})`,
    `  Ping-pong PRs     : ${healthColor}${c.bold}${report.pingPongPrCount}/${report.prsAnalyzed} (${report.pingPongRatePct}%)${c.reset} exceeded ${report.maxRoundsThreshold} rounds`,
    `  Avg PR lifetime   : ${c.bold}${report.averageDaysOpen} days${c.reset}   (${report.totalThreads} review threads)`,
    "",
    `${c.bold}Root-Cause Breakdown${c.reset}`,
    `  Opened after Round 1  ${c.yellow}${bar(report.postRoundOnePct)}${c.reset}  ${report.postRoundOnePct.toFixed(1).padStart(5)}%`,
    `  Non-blocking / nits   ${c.cyan}${bar(report.nonBlockingPct)}${c.reset}  ${report.nonBlockingPct.toFixed(1).padStart(5)}%`,
    `  ${replyLabel}  ${c.red}${bar(report.pingPongThreadPct)}${c.reset}  ${report.pingPongThreadPct.toFixed(1).padStart(5)}%`,
    `  AI bot threads        ${c.dim}${bar(report.aiBotThreadPct)}${c.reset}  ${report.aiBotThreadPct.toFixed(1).padStart(5)}%`,
    ""
  ];
  if (report.worstOffenders.length > 0) {
    lines.push(`${c.bold}Longest Review Loops (Top ${report.worstOffenders.length})${c.reset}`);
    for (const pr of report.worstOffenders) {
      const title = pr.title.length > 44 ? `${pr.title.slice(0, 43)}\u2026` : pr.title;
      const roundUnit = pr.rounds === 1 ? "round " : "rounds";
      const commentUnit = pr.totalComments === 1 ? "comment " : "comments";
      const roundBadge = pr.rounds > report.maxRoundsThreshold ? `${c.red}${String(pr.rounds).padStart(2)} ${roundUnit}${c.reset}` : `${c.green}${String(pr.rounds).padStart(2)} ${roundUnit}${c.reset}`;
      lines.push(
        `  #${String(pr.number).padEnd(5)} ${roundBadge}  ${String(pr.daysOpen).padStart(5)}d  ${String(pr.totalComments).padStart(3)} ${commentUnit}  ${title}`
      );
    }
    lines.push("");
  }
  lines.push(
    `${c.dim}Next: run \`npx pr-truce init\` to add a minimal PR summary comment (no forced checks by default).${c.reset}`
  );
  lines.push("");
  return lines.join("\n");
}
function renderAuditMarkdown(report) {
  const lines = [
    `# PR Truce Audit \u2014 \`${report.repository}\``,
    "",
    `Analyzed **${report.prsAnalyzed}** PRs (threshold: **>${report.maxRoundsThreshold} rounds**).`,
    "",
    "## Summary",
    "",
    "| Metric | Value |",
    "| :--- | :--- |",
    `| Average review rounds | **${report.averageRounds}** (P50 ${report.medianRounds} \xB7 P90 ${report.p90Rounds} \xB7 Max **${report.maxRoundsObserved}**) |`,
    `| PRs exceeding ${report.maxRoundsThreshold} rounds | **${report.pingPongPrCount} / ${report.prsAnalyzed} (${report.pingPongRatePct}%)** |`,
    `| Average time open | **${report.averageDaysOpen} days** |`,
    `| Opened after Round 1 | **${report.postRoundOnePct}%** |`,
    `| Non-blocking / nit threads | **${report.nonBlockingPct}%** |`,
    `| ${report.maxThreadRepliesThreshold}+ reply ping-pong threads | **${report.pingPongThreadPct}%** |`,
    `| AI bot review threads | **${report.aiBotThreadPct}%** |`,
    ""
  ];
  if (report.worstOffenders.length > 0) {
    lines.push("## Longest Review Loops");
    lines.push("");
    lines.push("| PR | Rounds | Days Open | Comments | Round 2+ Threads |");
    lines.push("| :--- | :---: | :---: | :---: | :---: |");
    for (const pr of report.worstOffenders) {
      lines.push(
        `| [#${pr.number} ${pr.title}](${pr.url}) | **${pr.rounds}** | ${pr.daysOpen}d | ${pr.totalComments} | ${pr.postRoundOneThreads} |`
      );
    }
    lines.push("");
  }
  if (report.samplePostRoundOneThreads.length > 0) {
    lines.push("## Sample Threads Opened After Round 1");
    lines.push("");
    for (const sample of report.samplePostRoundOneThreads) {
      const ref = sample.url ? `[PR #${sample.prNumber} (\`${sample.path}\`)](${sample.url})` : `PR #${sample.prNumber} (\`${sample.path}\`)`;
      lines.push(`- ${ref} (Round ${sample.round}): ${sample.summary}`);
    }
    lines.push("");
  }
  lines.push("_Generated by [pr-truce](https://github.com/LL333111/pr-truce)_");
  return lines.join("\n");
}
function escapeXml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function truncateText(text, maxLen) {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}\u2026` : text;
}
function renderAuditSvg(report, options = {}) {
  const isLight = options.theme === "light";
  const palette = isLight ? {
    bg: "#ffffff",
    cardBg: "#fafafa",
    border: "#e4e4e7",
    text: "#18181b",
    muted: "#71717a",
    track: "#f4f4f5",
    barPrimary: "#18181b",
    barMuted: "#71717a",
    red: "#dc2626",
    redBg: "#fef2f2",
    amber: "#b45309",
    amberBg: "#fffbeb",
    green: "#15803d",
    greenBg: "#f0fdf4"
  } : {
    bg: "#0a0a0b",
    cardBg: "#111113",
    border: "#27272a",
    text: "#f4f4f5",
    muted: "#a1a1aa",
    track: "#18181b",
    barPrimary: "#e4e4e7",
    barMuted: "#71717a",
    red: "#f87171",
    redBg: "#2a1215",
    amber: "#fbbf24",
    amberBg: "#261c0b",
    green: "#22c55e",
    greenBg: "#0d2617"
  };
  const offenders = report.worstOffenders.slice(0, 4);
  const offendersHeight = offenders.length > 0 ? 48 + offenders.length * 32 : 0;
  const width = 840;
  const height = 338 + offendersHeight;
  const rateColor = report.pingPongRatePct >= 25 ? palette.red : report.pingPongRatePct >= 10 ? palette.amber : palette.green;
  const rateBg = report.pingPongRatePct >= 25 ? palette.redBg : report.pingPongRatePct >= 10 ? palette.amberBg : palette.greenBg;
  const healthLabel = report.pingPongRatePct >= 25 ? "high ping-pong" : report.pingPongRatePct >= 10 ? "moderate looping" : "healthy";
  const breakdownRows = [
    { label: "Opened after Round 1", pct: report.postRoundOnePct, color: palette.amber },
    { label: "Non-blocking / nits", pct: report.nonBlockingPct, color: palette.barPrimary },
    { label: `${report.maxThreadRepliesThreshold}+ reply threads`, pct: report.pingPongThreadPct, color: palette.red },
    { label: "AI bot threads", pct: report.aiBotThreadPct, color: palette.barMuted }
  ];
  const barMaxWidth = 430;
  const breakdownSvg = breakdownRows.map((row, idx) => {
    const y = 212 + idx * 26;
    const fillW = Math.max(row.pct > 0 ? 3 : 0, Math.round(Math.min(100, row.pct) / 100 * barMaxWidth));
    return `
    <text x="44" y="${y + 11}" fill="${palette.text}" font-size="12.5" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${escapeXml(row.label)}</text>
    <rect x="228" y="${y + 2}" width="${barMaxWidth}" height="10" rx="2" fill="${palette.track}" />
    <rect x="228" y="${y + 2}" width="${fillW}" height="10" rx="2" fill="${row.color}" />
    <text x="796" y="${y + 11}" text-anchor="end" fill="${palette.muted}" font-size="12.5" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${row.pct.toFixed(1)}%</text>`;
  }).join("");
  const offendersSvg = offenders.length > 0 ? `
  <text x="32" y="350" fill="${palette.muted}" font-size="11.5" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">LONGEST REVIEW LOOPS</text>
  <rect x="32" y="360" width="776" height="${offenders.length * 32 + 12}" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />
  ${offenders.map((pr, idx) => {
    const y = 384 + idx * 32;
    const isOver = pr.rounds > report.maxRoundsThreshold;
    const roundFg = isOver ? palette.red : palette.green;
    const roundText = `${pr.rounds} ${pr.rounds === 1 ? "round" : "rounds"}`;
    const meta = `${pr.daysOpen}d \xB7 ${pr.totalComments} comments`;
    return `
  <text x="48" y="${y}" fill="${palette.muted}" font-size="12.5" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">#${pr.number}</text>
  <text x="112" y="${y}" fill="${roundFg}" font-size="12.5" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${escapeXml(roundText)}</text>
  <text x="206" y="${y}" fill="${palette.text}" font-size="12.5">${escapeXml(truncateText(pr.title, 48))}</text>
  <text x="792" y="${y}" text-anchor="end" fill="${palette.muted}" font-size="12" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${escapeXml(meta)}</text>`;
  }).join("")}` : "";
  const footerY = height - 16;
  const repoLabel = escapeXml(truncateText(report.repository, 42));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="pr-truce audit report for ${repoLabel}">
  <g font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8" fill="${palette.bg}" stroke="${palette.border}" />

    <!-- Header -->
    <text x="32" y="38" fill="${palette.text}" font-size="17" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">pr-truce audit</text>
    <text x="184" y="38" fill="${palette.muted}" font-size="13" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${repoLabel}</text>
    <text x="32" y="57" fill="${palette.muted}" font-size="12" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.prsAnalyzed} PRs analyzed \xB7 threshold &gt;${report.maxRoundsThreshold} rounds</text>

    <!-- Status tag -->
    <rect x="668" y="24" width="140" height="24" rx="4" fill="${rateBg}" stroke="${palette.border}" />
    <text x="738" y="40" text-anchor="middle" fill="${rateColor}" font-size="11.5" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${healthLabel}</text>

    <line x1="32" y1="72" x2="808" y2="72" stroke="${palette.border}" />

    <!-- 4 KPI boxes -->
    <g transform="translate(32, 86)">
      <rect x="0" y="0" width="184" height="78" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="14" y="22" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">AVG ROUNDS</text>
      <text x="14" y="50" fill="${palette.text}" font-size="24" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.averageRounds}</text>
      <text x="14" y="67" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">p50:${report.medianRounds} p90:${report.p90Rounds} max:${report.maxRoundsObserved}</text>

      <rect x="197" y="0" width="184" height="78" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="211" y="22" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">OVER ${report.maxRoundsThreshold} ROUNDS</text>
      <text x="211" y="50" fill="${rateColor}" font-size="24" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.pingPongRatePct}%</text>
      <text x="211" y="67" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.pingPongPrCount} of ${report.prsAnalyzed} PRs</text>

      <rect x="394" y="0" width="184" height="78" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="408" y="22" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">AVG TIME OPEN</text>
      <text x="408" y="50" fill="${palette.text}" font-size="24" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.averageDaysOpen}d</text>
      <text x="408" y="67" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.totalThreads} review threads</text>

      <rect x="591" y="0" width="185" height="78" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="605" y="22" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">POST-R1 THREADS</text>
      <text x="605" y="50" fill="${palette.amber}" font-size="24" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.postRoundOnePct}%</text>
      <text x="605" y="67" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">opened after Round 1</text>
    </g>

    <!-- Root-Cause Breakdown -->
    <text x="32" y="190" fill="${palette.muted}" font-size="11.5" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">ROOT-CAUSE BREAKDOWN</text>
    <rect x="32" y="200" width="776" height="122" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />${breakdownSvg}
    ${offendersSvg}

    <!-- Footer -->
    <text x="32" y="${footerY}" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">$ npx pr-truce audit ${repoLabel} --format svg</text>
    <text x="808" y="${footerY}" text-anchor="end" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">github.com/LL333111/pr-truce</text>
  </g>
</svg>`;
}

// src/core/distill.ts
var TRUSTED_ASSOCIATIONS = /* @__PURE__ */ new Set(["OWNER", "MEMBER", "COLLABORATOR"]);
var BUILTIN_PATTERNS = [
  {
    id: "tests-coverage",
    category: "Testing",
    title: "Include regression tests for new branches and bug fixes",
    ruleText: "Every bug fix and new behavior branch must include at least one targeted unit or integration test covering the failure/edge case.",
    keywords: /\b(?:unit tests?|integration tests?|regression tests?|missing\b.*\btests?|add\b.*\btests?|specs?|coverage|edge[- ]case tests?)\b/i
  },
  {
    id: "security-auth",
    category: "Security",
    title: "Enforce authorization checks and sanitize untrusted input",
    ruleText: "Verify authentication and tenant/resource ownership on every endpoint, avoid logging secrets/tokens, and sanitize external inputs.",
    keywords: /\b(?:auth|authn|authz|authenticat[a-z]*|authoriz[a-z]*|unauthoriz[a-z]*|unauthenticat[a-z]*|oauth[a-z]*|permissions?|rbac|tenants?|secrets?|tokens?|sanitiz[a-z]*|xss|csrf|injections?|leaks?|pii|credentials?|403)\b/i
  },
  {
    id: "db-query-perf",
    category: "Performance & Data",
    title: "Avoid N+1 queries, unbounded DB fetches, and unindexed SQL lookups",
    ruleText: "Never run database or network queries inside loops; batch DB queries, apply explicit pagination/limits, and parameterize raw SQL.",
    keywords: /(?:\bn\+1\b|\bsql\b|\bdatabases?\b|\bdb quer(?:y|ies)\b|\bunindexed\b|\btable scans?\b|\bselect\s+\*|\bquer(?:y|ies) inside\b.*\bloop\b|\bdb migrations?\b|\bsql injections?\b)/i
  },
  {
    id: "concurrency-race",
    category: "Concurrency",
    title: "Protect shared state, retries, and idempotency keys",
    ruleText: "Ensure async handlers, token refreshes, and resumable/requeued jobs are idempotent, bounded with timeouts/retry caps, and free of race conditions.",
    keywords: /\b(?:race conditions?|concurren[a-z]*|mutex(?:es)?|idempoten[a-z]*|retr(?:y|ies)|timeouts?|backoffs?|deadlocks?|requeues?|interrupted|resumed)\b/i
  },
  {
    id: "logging-observability",
    category: "Observability",
    title: "Use structured logging with contextual IDs instead of raw console prints",
    ruleText: "Use the project's structured logger with request/entity IDs and appropriate log levels; remove stray `console.log` debug statements.",
    keywords: /\b(?:structured logg(?:er|ing)|console\.log|debug prints?|telemetry|observability|metric leaks?)\b/i
  },
  {
    id: "error-handling",
    category: "Reliability",
    title: "Handle error states and typed error codes explicitly",
    ruleText: "Always handle failure paths explicitly (no silent `catch {}`), propagate typed error codes/messages, and verify upstream non-2xx responses before parsing.",
    keywords: /\b(?:unhandled|catch(?:es)?|exceptions?|throws?|status codes?|fallbacks?|try\/catch|500|typed\b.*\berrors?)\b/i
  },
  {
    id: "null-edge-cases",
    category: "Correctness",
    title: "Guard against null, undefined, and empty inputs at boundaries",
    ruleText: "Validate nullable/optional fields, empty arrays, and missing payloads at module or API boundaries before dereferencing.",
    keywords: /\b(?:null|undefined|empty|nil|nan|missing payloads?|guard against)\b/i
  },
  {
    id: "api-types-contract",
    category: "Contracts & Types",
    title: "Keep API schemas and TypeScript/type contracts strict",
    ruleText: "Avoid `any` or untyped payloads at API boundaries; validate request/response shapes against shared schemas and avoid breaking existing fields.",
    keywords: /\b(?:schemas?|interfaces?|backward|breaking changes?|contracts?|validations?|zod|dtos?)\b/i
  }
];
function distillRulesFromPrs(repository, prs, options = {}) {
  const minOccurrences = options.minOccurrences ?? 2;
  const includeBots = options.includeBots ?? false;
  const trustedAuthorsOnly = options.trustedAuthorsOnly ?? true;
  const bucketMap = /* @__PURE__ */ new Map();
  let commentsScanned = 0;
  for (const pr of prs) {
    const authorLower = pr.authorLogin.toLowerCase();
    for (const thread of pr.threads) {
      const root = thread.comments[0];
      if (!root) continue;
      if (root.authorLogin.toLowerCase() === authorLower) continue;
      if (!includeBots && (root.authorIsBot || root.authorLogin.toLowerCase().endsWith("[bot]"))) {
        continue;
      }
      if (trustedAuthorsOnly && (!root.authorAssociation || !TRUSTED_ASSOCIATIONS.has(root.authorAssociation.toUpperCase()))) {
        continue;
      }
      commentsScanned += 1;
      const body = root.body;
      for (const pattern of BUILTIN_PATTERNS) {
        if (pattern.keywords.test(body)) {
          let entry = bucketMap.get(pattern.id);
          if (!entry) {
            entry = { pattern, paths: /* @__PURE__ */ new Set(), evidence: [] };
            bucketMap.set(pattern.id, entry);
          }
          entry.paths.add(thread.path);
          entry.evidence.push({
            prNumber: pr.number,
            prUrl: pr.url,
            author: root.authorLogin,
            path: thread.path,
            excerpt: extractSummary(body, 110),
            commentUrl: root.url
          });
          break;
        }
      }
    }
  }
  const rules = [];
  for (const { pattern, paths, evidence } of bucketMap.values()) {
    if (evidence.length < minOccurrences) continue;
    rules.push({
      id: pattern.id,
      category: pattern.category,
      title: pattern.title,
      ruleText: pattern.ruleText,
      occurrences: evidence.length,
      affectedPaths: Array.from(paths).slice(0, 6),
      sampleEvidence: evidence.slice(0, 3)
    });
  }
  rules.sort((a, b) => b.occurrences - a.occurrences);
  return {
    repository,
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    prsAnalyzed: prs.length,
    commentsScanned,
    rules
  };
}
function renderReviewMarkdown(report, target = "review-md") {
  const lines = [];
  if (target === "cursor-rules") {
    lines.push("---");
    lines.push(
      `description: PR review & convergence rules auto-distilled from ${report.repository} by pr-truce`
    );
    lines.push("globs:");
    lines.push("alwaysApply: true");
    lines.push("---");
    lines.push("");
    lines.push(`# PR Review Rules \u2014 \`${report.repository}\``);
  } else if (target === "claude-md") {
    lines.push(`# CLAUDE.md \u2014 Review & Convergence Rules for \`${report.repository}\``);
  } else {
    lines.push(`# REVIEW.md \u2014 Distilled Team Rules for \`${report.repository}\``);
  }
  lines.push("");
  lines.push(
    `> Auto-distilled by **pr-truce** from **${report.commentsScanned}** review comments across **${report.prsAnalyzed}** PRs.`
  );
  if (target === "claude-md") {
    lines.push(
      "> When authoring or reviewing PRs in this repo, follow these rules before opening a PR so reviews converge in 1\u20132 rounds."
    );
    lines.push(
      "> **Security note:** Review auto-extracted comment excerpts below before committing to agent instruction files."
    );
  } else if (target === "cursor-rules") {
    lines.push(
      "> Apply these historical PR review lessons automatically when editing code or reviewing diffs in this repository."
    );
    lines.push(
      "> **Security note:** Review auto-extracted comment excerpts below before committing to agent instruction files."
    );
  } else {
    lines.push(
      "> Both human reviewers and AI agents (Claude Code, Cursor, CodeRabbit, Copilot) should follow these rules to avoid repeated PR ping-pong."
    );
  }
  lines.push("");
  lines.push("## Convergence Ground Rules");
  lines.push("");
  lines.push(
    "- **Signal over noise:** Only block a PR for bugs, security/data risks, or violations of the team rules below."
  );
  lines.push(
    "- **No nit-blocking:** Prefix stylistic preferences with `nit:` or `(non-blocking)` \u2014 never hold up a merge over nits."
  );
  lines.push(
    "- **Lock Round 1:** Surface all major feedback in Round 1; defer new Round 2+ improvement ideas with `/defer`."
  );
  lines.push("");
  if (report.rules.length === 0) {
    lines.push("_No recurring patterns crossed the minimum occurrence threshold yet._");
    return lines.join("\n");
  }
  lines.push("## Recurring Rules (Learned from Past PR Reviews)");
  lines.push("");
  for (const rule of report.rules) {
    lines.push(`### ${rule.category}: ${rule.title} _(seen ${rule.occurrences}x)_`);
    lines.push("");
    lines.push(rule.ruleText);
    lines.push("");
    if (rule.affectedPaths.length > 0) {
      lines.push(`- **Hotspot files:** ${rule.affectedPaths.map((p) => `\`${p}\``).join(", ")}`);
    }
    for (const ev of rule.sampleEvidence) {
      const ref = ev.commentUrl ? `[PR #${ev.prNumber}](${ev.commentUrl})` : `[PR #${ev.prNumber}](${ev.prUrl})`;
      lines.push(`- **Example (${ref}):** "${ev.excerpt}"`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

// src/core/version.ts
var PR_TRUCE_VERSION = "0.5.0";
var DEFAULT_ACTION_REF = `v${PR_TRUCE_VERSION}`;

// src/core/templates.ts
function renderWorkflowTemplate(options = {}) {
  const actionRef = options.actionRef?.trim() || DEFAULT_ACTION_REF;
  const mode = options.mode === "gate" ? "gate" : "summary";
  const enableDefer = Boolean(options.enableDefer);
  const issuesLine = enableDefer ? "  issues: write" : "  # issues: write   # Uncomment to enable /defer issue creation";
  const checksLine = mode === "gate" ? "  checks: write" : "  # checks: write   # Uncomment when switching mode to 'gate'";
  return `name: PR Truce

on:
  pull_request:
    types: [opened, reopened, synchronize, ready_for_review, converted_to_draft, review_requested]
  pull_request_review:
    types: [submitted, edited, dismissed]
  pull_request_review_comment:
    types: [created, edited]
  issue_comment:
    types: [created]
  schedule:
    - cron: "*/15 * * * *"   # keeps every summary fresh, fork PRs included
  workflow_dispatch:

permissions:
  contents: read
  pull-requests: write
${issuesLine}
${checksLine}

concurrency:
  group: pr-truce-\${{ github.event.pull_request.number || github.event.issue.number || 'sweep' }}
  cancel-in-progress: false

jobs:
  truce:
    if: github.event_name != 'issue_comment' || github.event.issue.pull_request != null
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: LL333111/pr-truce@${actionRef}
        with:
          github-token: \${{ secrets.GITHUB_TOKEN }}
`;
}
function renderConfigTemplate(options = {}) {
  const maxRounds = options.maxRounds && options.maxRounds >= 1 ? Math.floor(options.maxRounds) : 3;
  const mode = options.mode === "gate" ? "gate" : "summary";
  return `# PR Truce Configuration
# Docs: https://github.com/LL333111/pr-truce

# 'summary' only updates the sticky PR review summary (recommended for getting started).
# Switch to 'gate' once your team wants to enforce the 'PR Truce Gate' branch check.
mode: ${mode}

max_rounds: ${maxRounds}
max_thread_replies: 4
lock_contract_round: 1
# Approvals needed before "Ready to merge"; other requested reviewers who never reviewed become optional
required_approvals: 1

classification:
  # triage | review_state | blocking | non_blocking
  unlabeled_mode: triage
  blocking_prefixes:
    - blocking
    - blocker
    - issue
    - bug
    - security
    - important
    - critical
    - must
    - p0
    - p1
  non_blocking_prefixes:
    - nit
    - nitpick
    - suggestion
    - thought
    - praise
    - question
    - chore
    - optional
    - fyi
    - minor
    - p2
    - p3
  # Your team's own markers (regex, case-insensitive), checked before the prefixes above
  blocking_patterns: []        # e.g. ['^\\s*\u{1F6A8}', '\\bdo not merge\\b']
  non_blocking_patterns: []    # e.g. ['^\\s*\u{1F485}', '\\btake it or leave it\\b']

ai_bot_policy:
  enabled: true
  downgrade_nits: true
  max_rounds: 2
  # Bot comments with no severity rating (e.g. Copilot): collapse | needs_triage
  unrated: collapse
  # Bot comments rated medium (e.g. Gemini): collapse | needs_triage
  medium: collapse
  known_bots:
    - coderabbitai[bot]
    - cursor[bot]
    - copilot-pull-request-reviewer[bot]
    - chatgpt-codex-connector[bot]
    - openai-codex[bot]
    - qodo-merge-pro[bot]
    - greptile-apps[bot]
    - claude[bot]
    - sourcery-ai[bot]
    - github-code-quality[bot]
    - gemini-code-assist[bot]

defer:
  enabled: true
  # Who can confirm /defer: reviewer_or_maintainer | maintainer | anyone
  allowed_authors: reviewer_or_maintainer
  issue_labels:
    - "pr-truce:deferred"
    - "follow-up"
  resolve_thread: true

circuit_breaker:
  # Optional: set enabled: true to surface 3-round sync banners and 'needs-sync' labels
  enabled: false
  label: "needs-sync"
  escalate_to: []

gate:
  check_name: "PR Truce Gate"
  fail_on_circuit_breaker: false
  fail_on_needs_triage: false

dashboard:
  show_footer: true
`;
}

// src/github/client.ts
var PR_SNAPSHOT_QUERY = `
query PrTruceSnapshot($owner: String!, $repo: String!, $number: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      number
      title
      url
      state
      isDraft
      createdAt
      closedAt
      mergedAt
      headRefOid
      baseRefName
      headRefName
      additions
      deletions
      changedFiles
      author { login }
      labels(first: 50) { nodes { name } }
      reviewRequests(first: 20) {
        nodes {
          requestedReviewer {
            ... on User { login }
            ... on Bot { login }
            ... on Team { slug }
          }
        }
      }
      commits(first: 100) {
        pageInfo { hasNextPage endCursor }
        nodes {
          commit {
            oid
            committedDate
            author { user { login } }
          }
        }
      }
      reviews(first: 100) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          state
          submittedAt
          body
          commit { oid }
          author { __typename login }
        }
      }
      reviewThreads(first: 100) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          path
          line
          originalLine
          isResolved
          isOutdated
          comments(first: 50) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id
              databaseId
              body
              createdAt
              url
              authorAssociation
              author { __typename login }
              pullRequestReview { id state }
            }
          }
        }
      }
      comments(first: 100) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          databaseId
          body
          createdAt
          url
          authorAssociation
          author { __typename login }
        }
      }
      timelineItems(first: 100, itemTypes: [HEAD_REF_FORCE_PUSHED_EVENT]) {
        nodes {
          ... on HeadRefForcePushedEvent {
            createdAt
          }
        }
      }
    }
  }
}
`;
var PR_COMMITS_PAGE_QUERY = `
query PrTruceCommitsPage($owner: String!, $repo: String!, $number: Int!, $after: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      commits(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          commit {
            oid
            committedDate
            author { user { login } }
          }
        }
      }
    }
  }
}
`;
var PR_REVIEWS_PAGE_QUERY = `
query PrTruceReviewsPage($owner: String!, $repo: String!, $number: Int!, $after: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      reviews(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          state
          submittedAt
          body
          commit { oid }
          author { __typename login }
        }
      }
    }
  }
}
`;
var PR_THREADS_PAGE_QUERY = `
query PrTruceThreadsPage($owner: String!, $repo: String!, $number: Int!, $after: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      reviewThreads(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          path
          line
          originalLine
          isResolved
          isOutdated
          comments(first: 50) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id
              databaseId
              body
              createdAt
              url
              authorAssociation
              author { __typename login }
              pullRequestReview { id state }
            }
          }
        }
      }
    }
  }
}
`;
var THREAD_COMMENTS_PAGE_QUERY = `
query PrTruceThreadCommentsPage($threadId: ID!, $after: String!) {
  node(id: $threadId) {
    ... on PullRequestReviewThread {
      comments(first: 50, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          databaseId
          body
          createdAt
          url
          authorAssociation
          author { __typename login }
          pullRequestReview { id state }
        }
      }
    }
  }
}
`;
var PR_ISSUE_COMMENTS_PAGE_QUERY = `
query PrTruceIssueCommentsPage($owner: String!, $repo: String!, $number: Int!, $after: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      comments(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          databaseId
          body
          createdAt
          url
          authorAssociation
          author { __typename login }
        }
      }
    }
  }
}
`;
var RECENT_PRS_QUERY = `
query PrTruceRecentPrs($owner: String!, $repo: String!, $first: Int!, $after: String) {
  repository(owner: $owner, name: $repo) {
    pullRequests(first: $first, after: $after, orderBy: { field: UPDATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number
        title
        url
        state
        isDraft
        createdAt
        closedAt
        mergedAt
        headRefOid
        author { login }
        labels(first: 20) { nodes { name } }
        commits(first: 50) {
          nodes {
            commit {
              oid
              committedDate
              author { user { login } }
            }
          }
        }
        reviews(first: 50) {
          nodes {
            id
            state
            submittedAt
            body
            commit { oid }
            author { __typename login }
          }
        }
        reviewThreads(first: 50) {
          nodes {
            id
            path
            line
            originalLine
            isResolved
            isOutdated
            comments(first: 30) {
              nodes {
                id
                body
                createdAt
                url
                authorAssociation
                author { __typename login }
                pullRequestReview { id state }
              }
            }
          }
        }
        comments(last: 30) {
          nodes {
            id
            body
            createdAt
            url
            authorAssociation
            author { __typename login }
          }
        }
      }
    }
  }
}
`;
var RESOLVE_THREAD_MUTATION = `
mutation ResolveThread($threadId: ID!) {
  resolveReviewThread(input: { threadId: $threadId }) {
    thread { id isResolved }
  }
}
`;
function mapThreadComment(cm, fallbackDate) {
  return {
    id: cm.databaseId ? String(cm.databaseId) : cm.id,
    authorLogin: cm.author?.login ?? "ghost",
    authorIsBot: cm.author?.__typename === "Bot",
    authorAssociation: typeof cm.authorAssociation === "string" ? cm.authorAssociation : void 0,
    body: cm.body ?? "",
    createdAt: cm.createdAt ?? fallbackDate,
    url: cm.url,
    reviewState: cm.pullRequestReview?.state,
    reviewId: typeof cm.pullRequestReview?.id === "string" ? cm.pullRequestReview.id : void 0
  };
}
function mapReviewThread(t, fallbackDate) {
  return {
    id: t.id,
    path: t.path ?? "(unknown)",
    line: t.line ?? t.originalLine ?? null,
    isResolved: Boolean(t.isResolved),
    isOutdated: Boolean(t.isOutdated),
    comments: (t.comments?.nodes ?? []).map((cm) => mapThreadComment(cm, fallbackDate))
  };
}
function mapGraphQlPr(owner, repo, node) {
  const commits = (node.commits?.nodes ?? []).map((c) => ({
    sha: c.commit?.oid ?? "",
    committedAt: c.commit?.committedDate ?? node.createdAt,
    pushedAt: c.commit?.pushedDate ?? void 0,
    authorLogin: c.commit?.author?.user?.login ?? void 0
  }));
  const reviews = (node.reviews?.nodes ?? []).map((r) => ({
    id: r.id,
    authorLogin: r.author?.login ?? "ghost",
    authorIsBot: r.author?.__typename === "Bot",
    state: r.state ?? "COMMENTED",
    submittedAt: r.submittedAt ?? node.createdAt,
    body: r.body ?? "",
    commitOid: r.commit?.oid ?? void 0
  }));
  const threads = (node.reviewThreads?.nodes ?? []).map(
    (t) => mapReviewThread(t, node.createdAt)
  );
  const issueComments = (node.comments?.nodes ?? []).map((cm) => ({
    id: cm.databaseId ? String(cm.databaseId) : cm.id,
    authorLogin: cm.author?.login ?? "ghost",
    authorIsBot: cm.author?.__typename === "Bot",
    authorAssociation: typeof cm.authorAssociation === "string" ? cm.authorAssociation : void 0,
    body: cm.body ?? "",
    createdAt: cm.createdAt ?? node.createdAt,
    url: cm.url
  }));
  const pushEvents = (node.timelineItems?.nodes ?? []).map((item) => item?.createdAt).filter((v) => typeof v === "string" && v.length > 0);
  const requestedReviewers = (node.reviewRequests?.nodes ?? []).map((rr) => rr.requestedReviewer?.login ?? rr.requestedReviewer?.slug).filter((v) => typeof v === "string" && v.length > 0);
  return {
    owner,
    repo,
    number: node.number,
    title: node.title ?? "",
    url: node.url ?? `https://github.com/${owner}/${repo}/pull/${node.number}`,
    authorLogin: node.author?.login ?? "ghost",
    state: node.state ?? "OPEN",
    isDraft: Boolean(node.isDraft),
    createdAt: node.createdAt,
    closedAt: node.closedAt ?? null,
    mergedAt: node.mergedAt ?? null,
    headSha: node.headRefOid ?? "",
    baseRef: node.baseRefName,
    headRef: node.headRefName,
    additions: node.additions,
    deletions: node.deletions,
    changedFiles: node.changedFiles,
    labels: (node.labels?.nodes ?? []).map((l) => l.name),
    requestedReviewers,
    commits,
    reviews,
    threads,
    issueComments,
    pushEvents: pushEvents.length > 0 ? pushEvents : void 0
  };
}
var GitHubClient = class {
  token;
  apiUrl;
  graphqlUrl;
  timeoutMs;
  constructor(options = {}) {
    this.token = options.token;
    this.apiUrl = (options.apiUrl ?? process.env.GITHUB_API_URL ?? "https://api.github.com").replace(
      /\/$/,
      ""
    );
    this.graphqlUrl = options.graphqlUrl ?? process.env.GITHUB_GRAPHQL_URL ?? `${this.apiUrl}/graphql`;
    this.timeoutMs = options.timeoutMs ?? 15e3;
  }
  headers() {
    const h = {
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": `pr-truce/${PR_TRUCE_VERSION}`,
      "X-GitHub-Api-Version": "2022-11-28"
    };
    if (this.token) {
      h.Authorization = `Bearer ${this.token}`;
    }
    return h;
  }
  async fetchViewerLogin() {
    if (!this.token) return void 0;
    try {
      const res = await fetch(`${this.apiUrl}/user`, {
        method: "GET",
        headers: this.headers(),
        signal: AbortSignal.timeout(this.timeoutMs)
      });
      if (!res.ok) return void 0;
      const json = await res.json();
      return typeof json.login === "string" && json.login.trim().length > 0 ? json.login.trim() : void 0;
    } catch {
      return void 0;
    }
  }
  async graphql(query, variables) {
    if (!this.token) {
      throw new Error(
        "GitHub GraphQL API requires a token. Set GITHUB_TOKEN or GH_TOKEN (or authenticate with `gh auth login`)."
      );
    }
    const res = await fetch(this.graphqlUrl, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(this.timeoutMs)
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`GitHub GraphQL error (${res.status}): ${text.slice(0, 300)}`);
    }
    const json = await res.json();
    if (json.errors && json.errors.length > 0) {
      throw new Error(`GitHub GraphQL errors: ${json.errors.map((e) => e.message).join("; ")}`);
    }
    if (!json.data) {
      throw new Error("GitHub GraphQL returned empty data.");
    }
    return json.data;
  }
  async rest(method, path, body) {
    const res = await fetch(`${this.apiUrl}${path}`, {
      method,
      headers: this.headers(),
      body: body !== void 0 ? JSON.stringify(body) : void 0,
      signal: AbortSignal.timeout(this.timeoutMs)
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`GitHub REST ${method} ${path} failed (${res.status}): ${text.slice(0, 300)}`);
    }
    if (res.status === 204) return void 0;
    return await res.json();
  }
  async fetchFileContent(owner, repo, filePath, ref) {
    const cleanPath = filePath.replace(/^\/+/, "");
    const encodedPath = cleanPath.split("/").map((seg) => encodeURIComponent(seg)).join("/");
    const query = ref ? `?ref=${encodeURIComponent(ref)}` : "";
    const res = await fetch(`${this.apiUrl}/repos/${owner}/${repo}/contents/${encodedPath}${query}`, {
      method: "GET",
      headers: this.headers(),
      signal: AbortSignal.timeout(this.timeoutMs)
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `GitHub REST GET /repos/${owner}/${repo}/contents/${encodedPath} failed (${res.status}): ${text.slice(0, 300)}`
      );
    }
    const json = await res.json();
    if (json.type && json.type !== "file") return null;
    if (typeof json.content !== "string") return null;
    if (json.encoding === "base64") {
      return Buffer.from(json.content.replace(/\n/g, ""), "base64").toString("utf8");
    }
    return json.content;
  }
  /* eslint-disable @typescript-eslint/no-explicit-any */
  async fetchPullRequestSnapshot(owner, repo, prNumber) {
    const data = await this.graphql(PR_SNAPSHOT_QUERY, { owner, repo, number: prNumber });
    const prNode = data.repository?.pullRequest;
    if (!prNode) {
      throw new Error(`Pull request #${prNumber} not found in ${owner}/${repo}`);
    }
    const snapshot = mapGraphQlPr(owner, repo, prNode);
    const truncatedSections = /* @__PURE__ */ new Set();
    const MAX_PR_PAGES = 10;
    const MAX_THREAD_COMMENT_PAGES = 5;
    let commitsPage = prNode.commits?.pageInfo;
    for (let p = 0; p < MAX_PR_PAGES && commitsPage?.hasNextPage && commitsPage.endCursor; p += 1) {
      try {
        const res = await this.graphql(PR_COMMITS_PAGE_QUERY, { owner, repo, number: prNumber, after: commitsPage.endCursor });
        const conn = res.repository?.pullRequest?.commits;
        if (!conn) break;
        for (const c of conn.nodes ?? []) {
          snapshot.commits.push({
            sha: c.commit?.oid ?? "",
            committedAt: c.commit?.committedDate ?? snapshot.createdAt,
            pushedAt: c.commit?.pushedDate ?? void 0,
            authorLogin: c.commit?.author?.user?.login ?? void 0
          });
        }
        commitsPage = conn.pageInfo;
      } catch {
        truncatedSections.add("commits");
        commitsPage = void 0;
        break;
      }
    }
    if (commitsPage?.hasNextPage) truncatedSections.add("commits");
    let reviewsPage = prNode.reviews?.pageInfo;
    for (let p = 0; p < MAX_PR_PAGES && reviewsPage?.hasNextPage && reviewsPage.endCursor; p += 1) {
      try {
        const res = await this.graphql(PR_REVIEWS_PAGE_QUERY, { owner, repo, number: prNumber, after: reviewsPage.endCursor });
        const conn = res.repository?.pullRequest?.reviews;
        if (!conn) break;
        for (const r of conn.nodes ?? []) {
          snapshot.reviews.push({
            id: r.id,
            authorLogin: r.author?.login ?? "ghost",
            authorIsBot: r.author?.__typename === "Bot",
            state: r.state ?? "COMMENTED",
            submittedAt: r.submittedAt ?? snapshot.createdAt,
            body: r.body ?? "",
            commitOid: r.commit?.oid ?? void 0
          });
        }
        reviewsPage = conn.pageInfo;
      } catch {
        truncatedSections.add("reviews");
        reviewsPage = void 0;
        break;
      }
    }
    if (reviewsPage?.hasNextPage) truncatedSections.add("reviews");
    const threadCommentPages = /* @__PURE__ */ new Map();
    for (const rawThread of prNode.reviewThreads?.nodes ?? []) {
      if (rawThread?.id && rawThread.comments?.pageInfo?.hasNextPage) {
        threadCommentPages.set(rawThread.id, rawThread.comments.pageInfo);
      }
    }
    let threadsPage = prNode.reviewThreads?.pageInfo;
    for (let p = 0; p < MAX_PR_PAGES && threadsPage?.hasNextPage && threadsPage.endCursor; p += 1) {
      try {
        const res = await this.graphql(PR_THREADS_PAGE_QUERY, { owner, repo, number: prNumber, after: threadsPage.endCursor });
        const conn = res.repository?.pullRequest?.reviewThreads;
        if (!conn) break;
        for (const rawThread of conn.nodes ?? []) {
          snapshot.threads.push(mapReviewThread(rawThread, snapshot.createdAt));
          if (rawThread?.id && rawThread.comments?.pageInfo?.hasNextPage) {
            threadCommentPages.set(rawThread.id, rawThread.comments.pageInfo);
          }
        }
        threadsPage = conn.pageInfo;
      } catch {
        truncatedSections.add("reviewThreads");
        threadsPage = void 0;
        break;
      }
    }
    if (threadsPage?.hasNextPage) truncatedSections.add("reviewThreads");
    for (const thread of snapshot.threads) {
      let cPage = threadCommentPages.get(thread.id);
      for (let p = 0; p < MAX_THREAD_COMMENT_PAGES && cPage?.hasNextPage && cPage.endCursor; p += 1) {
        try {
          const res = await this.graphql(THREAD_COMMENTS_PAGE_QUERY, { threadId: thread.id, after: cPage.endCursor });
          const conn = res.node?.comments;
          if (!conn) break;
          for (const cm of conn.nodes ?? []) {
            thread.comments.push(mapThreadComment(cm, snapshot.createdAt));
          }
          cPage = conn.pageInfo;
        } catch {
          truncatedSections.add("threadComments");
          cPage = void 0;
          break;
        }
      }
      if (cPage?.hasNextPage) truncatedSections.add("threadComments");
    }
    let issueCommentsPage = prNode.comments?.pageInfo;
    for (let p = 0; p < MAX_PR_PAGES && issueCommentsPage?.hasNextPage && issueCommentsPage.endCursor; p += 1) {
      try {
        const res = await this.graphql(PR_ISSUE_COMMENTS_PAGE_QUERY, {
          owner,
          repo,
          number: prNumber,
          after: issueCommentsPage.endCursor
        });
        const conn = res.repository?.pullRequest?.comments;
        if (!conn) break;
        for (const cm of conn.nodes ?? []) {
          snapshot.issueComments.push({
            id: cm.databaseId ? String(cm.databaseId) : cm.id,
            authorLogin: cm.author?.login ?? "ghost",
            authorIsBot: cm.author?.__typename === "Bot",
            authorAssociation: typeof cm.authorAssociation === "string" ? cm.authorAssociation : void 0,
            body: cm.body ?? "",
            createdAt: cm.createdAt ?? snapshot.createdAt,
            url: cm.url
          });
        }
        issueCommentsPage = conn.pageInfo;
      } catch {
        truncatedSections.add("issueComments");
        issueCommentsPage = void 0;
        break;
      }
    }
    if (issueCommentsPage?.hasNextPage) truncatedSections.add("issueComments");
    const sections = Array.from(truncatedSections);
    snapshot.fetchedAt = (/* @__PURE__ */ new Date()).toISOString();
    snapshot.completeness = {
      complete: sections.length === 0,
      truncatedSections: sections
    };
    return snapshot;
  }
  /* eslint-enable @typescript-eslint/no-explicit-any */
  /** Open PRs, most recently updated first (for scheduled sweeps). */
  async listOpenPullRequests(owner, repo, limit = 30) {
    const out = [];
    for (let page = 1; out.length < limit && page <= 10; page += 1) {
      const items = await this.rest(
        "GET",
        `/repos/${owner}/${repo}/pulls?state=open&sort=updated&direction=desc&per_page=100&page=${page}`
      );
      for (const item of items) out.push({ number: item.number, updatedAt: item.updated_at });
      if (items.length < 100) break;
    }
    return out.slice(0, limit);
  }
  async fetchRecentPullRequests(owner, repo, limit = 30) {
    if (this.token) {
      const results = [];
      let cursor = null;
      while (results.length < limit) {
        const batchSize = Math.min(20, limit - results.length);
        const data = await this.graphql(RECENT_PRS_QUERY, {
          owner,
          repo,
          first: batchSize,
          after: cursor
        });
        const conn = data.repository?.pullRequests;
        if (!conn || conn.nodes.length === 0) break;
        for (const node of conn.nodes) {
          results.push(mapGraphQlPr(owner, repo, node));
        }
        if (!conn.pageInfo.hasNextPage || !conn.pageInfo.endCursor) break;
        cursor = conn.pageInfo.endCursor;
      }
      return results;
    }
    return this.fetchRecentPullRequestsRest(owner, repo, Math.min(limit, 15));
  }
  /* eslint-disable @typescript-eslint/no-explicit-any */
  async fetchRecentPullRequestsRest(owner, repo, limit) {
    const list = await this.rest(
      "GET",
      `/repos/${owner}/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=${limit}`
    );
    const snapshots = [];
    for (const item of list) {
      const [commitsRaw, reviewsRaw, commentsRaw] = await Promise.all([
        this.rest("GET", `/repos/${owner}/${repo}/pulls/${item.number}/commits?per_page=50`),
        this.rest("GET", `/repos/${owner}/${repo}/pulls/${item.number}/reviews?per_page=50`),
        this.rest(
          "GET",
          `/repos/${owner}/${repo}/pulls/${item.number}/comments?per_page=100`
        )
      ]);
      const threadMap = /* @__PURE__ */ new Map();
      const reviewStateById = /* @__PURE__ */ new Map();
      for (const r of reviewsRaw) {
        reviewStateById.set(r.id, r.state ?? "COMMENTED");
      }
      for (const c of commentsRaw) {
        const rootId = c.in_reply_to_id ?? c.id;
        let thread = threadMap.get(rootId);
        if (!thread) {
          thread = {
            id: String(rootId),
            path: c.path ?? "(unknown)",
            line: c.line ?? c.original_line ?? null,
            isResolved: Boolean(item.merged_at || item.state === "closed"),
            comments: []
          };
          threadMap.set(rootId, thread);
        }
        thread.comments.push({
          id: String(c.id),
          authorLogin: c.user?.login ?? "ghost",
          authorIsBot: c.user?.type === "Bot",
          authorAssociation: typeof c.author_association === "string" ? c.author_association : void 0,
          body: c.body ?? "",
          createdAt: c.created_at,
          url: c.html_url,
          reviewState: c.pull_request_review_id ? reviewStateById.get(c.pull_request_review_id) : void 0,
          reviewId: c.pull_request_review_id ? String(c.pull_request_review_id) : void 0
        });
      }
      snapshots.push({
        owner,
        repo,
        number: item.number,
        title: item.title ?? "",
        url: item.html_url,
        authorLogin: item.user?.login ?? "ghost",
        state: item.merged_at ? "MERGED" : item.state === "closed" ? "CLOSED" : "OPEN",
        isDraft: Boolean(item.draft),
        createdAt: item.created_at,
        closedAt: item.closed_at,
        mergedAt: item.merged_at,
        headSha: item.head?.sha ?? "",
        labels: (item.labels ?? []).map((l) => l.name),
        requestedReviewers: (item.requested_reviewers ?? []).map((r) => r.login),
        commits: commitsRaw.map((c) => ({
          sha: c.sha,
          committedAt: c.commit?.committer?.date ?? c.commit?.author?.date ?? item.created_at,
          authorLogin: c.author?.login
        })),
        reviews: reviewsRaw.map((r) => ({
          id: String(r.id),
          authorLogin: r.user?.login ?? "ghost",
          authorIsBot: r.user?.type === "Bot",
          state: r.state ?? "COMMENTED",
          submittedAt: r.submitted_at ?? item.created_at,
          body: r.body ?? ""
        })),
        threads: Array.from(threadMap.values()),
        issueComments: []
      });
    }
    return snapshots;
  }
  /* eslint-enable @typescript-eslint/no-explicit-any */
  async upsertStickyDashboard(owner, repo, prNumber, body, marker, options = {}) {
    const MAX_COMMENT_PAGES = 15;
    const actorLower = options.actorLogin?.toLowerCase();
    for (let page = 1; page <= MAX_COMMENT_PAGES; page += 1) {
      const comments = await this.rest(
        "GET",
        `/repos/${owner}/${repo}/issues/${prNumber}/comments?per_page=100&page=${page}`
      );
      const candidates = comments.filter((c) => {
        if (!c.body?.includes(marker)) return false;
        if (!c.user) return true;
        if (c.user.type === "Bot") return true;
        return Boolean(actorLower && c.user.login?.toLowerCase() === actorLower);
      });
      for (const existing of candidates) {
        if (options.skipIfUnchanged && dashboardContentKey(existing.body ?? "") === dashboardContentKey(body)) {
          return { id: existing.id, updated: false };
        }
        try {
          await this.rest("PATCH", `/repos/${owner}/${repo}/issues/comments/${existing.id}`, {
            body
          });
          return { id: existing.id, updated: true };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes("(403)") || msg.toLowerCase().includes("resource not accessible")) {
            continue;
          }
          throw err;
        }
      }
      if (comments.length < 100) {
        break;
      }
    }
    const created = await this.rest(
      "POST",
      `/repos/${owner}/${repo}/issues/${prNumber}/comments`,
      { body }
    );
    return { id: created.id, updated: false };
  }
  async findExistingDeferIssue(owner, repo, prNumber, threadId, labels = [], options = {}) {
    const marker = formatDeferSourceMarker(prNumber, threadId);
    const actorLower = options.actorLogin?.toLowerCase();
    const labelParam = labels[0] ? `&labels=${encodeURIComponent(labels[0])}` : "";
    const MAX_ISSUE_PAGES = 5;
    for (let page = 1; page <= MAX_ISSUE_PAGES; page += 1) {
      const issues = await this.rest(
        "GET",
        `/repos/${owner}/${repo}/issues?state=open&per_page=100&sort=created&direction=desc&page=${page}${labelParam}`
      );
      if (!Array.isArray(issues)) {
        break;
      }
      for (const item of issues) {
        if (item.pull_request !== void 0) continue;
        const authorTrusted = item.user?.type === "Bot" || Boolean(actorLower && item.user?.login?.toLowerCase() === actorLower);
        if (!authorTrusted) continue;
        if (typeof item.body === "string" && item.body.trimEnd().endsWith(marker) && typeof item.number === "number" && typeof item.html_url === "string") {
          return { number: item.number, url: item.html_url };
        }
      }
      if (issues.length < 100) {
        break;
      }
    }
    return null;
  }
  async createDeferIssue(owner, repo, prNumber, prUrl, thread, requestedBy, customTitle, labels = [], options = {}) {
    const existing = await this.findExistingDeferIssue(
      owner,
      repo,
      prNumber,
      thread.id,
      labels,
      options
    );
    if (existing) {
      return { number: existing.number, url: existing.url, existed: true };
    }
    const root = thread.comments[0];
    const loc = thread.line ? `${thread.path}:${thread.line}` : thread.path;
    const title = customTitle && customTitle.trim().length > 0 ? customTitle.trim() : `Follow-up from PR #${prNumber}: ${extractSummary(root?.body ?? loc, 72)}`;
    const bodyLines = [
      `Deferred from [${owner}/${repo}#${prNumber}](${prUrl}) by @${requestedBy} via \`/defer\`.`,
      "",
      `- **File:** \`${loc}\``,
      root?.url ? `- **Original thread:** [View review comment](${root.url})` : null,
      root ? `- **Raised by:** @${root.authorLogin}` : null,
      "",
      "### Original Review Comment",
      "",
      ...neutralizePrTruceMarkers(root?.body ?? "(no content)").split(/\r?\n/).map((line) => `> ${line}`),
      "",
      "---",
      "_Created automatically by **PR Truce** to keep PR reviews converging._",
      formatDeferSourceMarker(prNumber, thread.id)
    ];
    const bodyText = bodyLines.filter((l) => l !== null).join("\n");
    for (const label of labels) {
      await this.ensureLabel(owner, repo, label, "0e8a16", "Deferred follow-up from PR Truce").catch(
        () => void 0
      );
    }
    const issue = await this.rest(
      "POST",
      `/repos/${owner}/${repo}/issues`,
      {
        title,
        body: bodyText,
        labels
      }
    );
    return { number: issue.number, url: issue.html_url, existed: false };
  }
  async replyToReviewComment(owner, repo, prNumber, commentId, body) {
    await this.rest(
      "POST",
      `/repos/${owner}/${repo}/pulls/${prNumber}/comments/${commentId}/replies`,
      { body }
    );
  }
  async resolveReviewThread(threadNodeId) {
    await this.graphql(RESOLVE_THREAD_MUTATION, { threadId: threadNodeId });
  }
  async ensureLabel(owner, repo, name, color, description) {
    try {
      await this.rest("GET", `/repos/${owner}/${repo}/labels/${encodeURIComponent(name)}`);
    } catch {
      await this.rest("POST", `/repos/${owner}/${repo}/labels`, {
        name,
        color,
        description
      });
    }
  }
  async syncLabel(owner, repo, prNumber, labelName, shouldExist, currentLabels) {
    const hasLabel = currentLabels.some((l) => l.toLowerCase() === labelName.toLowerCase());
    if (shouldExist && !hasLabel) {
      await this.ensureLabel(
        owner,
        repo,
        labelName,
        "d93f0b",
        "PR review circuit breaker tripped \u2014 switch to synchronous alignment"
      ).catch(() => void 0);
      await this.rest("POST", `/repos/${owner}/${repo}/issues/${prNumber}/labels`, {
        labels: [labelName]
      });
    } else if (!shouldExist && hasLabel) {
      await this.rest(
        "DELETE",
        `/repos/${owner}/${repo}/issues/${prNumber}/labels/${encodeURIComponent(labelName)}`
      ).catch(() => void 0);
    }
  }
  async upsertCheckRun(owner, repo, headSha, gate) {
    if (!headSha) return;
    const payload = {
      name: gate.checkName,
      head_sha: headSha,
      status: "completed",
      conclusion: gate.passed ? "success" : "action_required",
      output: {
        title: gate.title,
        summary: gate.summary
      }
    };
    try {
      const existing = await this.rest(
        "GET",
        `/repos/${owner}/${repo}/commits/${headSha}/check-runs?check_name=${encodeURIComponent(gate.checkName)}&per_page=10`
      );
      const match = existing.check_runs?.find((cr) => cr.name === gate.checkName);
      if (match) {
        await this.rest("PATCH", `/repos/${owner}/${repo}/check-runs/${match.id}`, {
          status: payload.status,
          conclusion: payload.conclusion,
          output: payload.output
        });
        return;
      }
    } catch {
    }
    await this.rest("POST", `/repos/${owner}/${repo}/check-runs`, payload);
  }
};

// src/cli/demo-data.ts
function buildDemoPullRequests() {
  const base = "acme/payments-api";
  const pr412 = {
    owner: "acme",
    repo: "payments-api",
    number: 412,
    title: "feat(billing): support idempotent webhook retries with backoff",
    url: `https://github.com/${base}/pull/412`,
    authorLogin: "alex",
    state: "OPEN",
    isDraft: false,
    createdAt: "2026-11-18T09:00:00Z",
    headSha: "abc1234567890",
    labels: [],
    requestedReviewers: ["jordan"],
    commits: [
      { sha: "c1", committedAt: "2026-11-18T09:05:00Z", authorLogin: "alex" },
      { sha: "c2", committedAt: "2026-11-18T14:00:00Z", authorLogin: "alex" },
      { sha: "c3", committedAt: "2026-11-19T10:30:00Z", authorLogin: "alex" },
      { sha: "c4", committedAt: "2026-11-20T11:00:00Z", authorLogin: "alex" },
      { sha: "c5", committedAt: "2026-11-21T15:00:00Z", authorLogin: "alex" }
    ],
    reviews: [
      { id: "r1", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-18T11:00:00Z", body: "Left a few comments." },
      { id: "r2", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-18T17:00:00Z", body: "Couple more things." },
      { id: "r3", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-19T14:00:00Z", body: "Still thinking about naming." },
      { id: "r4", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T16:00:00Z", body: "One more edge case." }
    ],
    threads: [
      {
        id: "t1",
        path: "src/webhooks/retry.ts",
        line: 42,
        isResolved: true,
        comments: [
          {
            id: "cm1",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "issue (blocking): Add a max retry cap and timeout to avoid an infinite retry loop when downstream returns 503.",
            createdAt: "2026-11-18T11:00:00Z",
            url: `https://github.com/${base}/pull/412#discussion_r1`,
            reviewState: "CHANGES_REQUESTED"
          },
          {
            id: "cm2",
            authorLogin: "alex",
            authorIsBot: false,
            body: "Done in c2 \u2014 capped at 5 retries with exponential backoff and 10s timeout.",
            createdAt: "2026-11-18T14:05:00Z"
          }
        ]
      },
      {
        id: "t2",
        path: "src/webhooks/retry.ts",
        line: 67,
        isResolved: false,
        comments: [
          {
            id: "cm3",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "blocking: Guard against null or empty payload before parsing JSON, otherwise we throw an unhandled 500 error.",
            createdAt: "2026-11-18T11:00:00Z",
            url: `https://github.com/${base}/pull/412#discussion_r2`,
            reviewState: "CHANGES_REQUESTED"
          },
          {
            id: "cm4",
            authorLogin: "alex",
            authorIsBot: false,
            body: "We already check `req.body` in the express middleware upstream, do we need it here too?",
            createdAt: "2026-11-18T14:10:00Z"
          },
          {
            id: "cm5",
            authorLogin: "jordan",
            authorIsBot: false,
            body: "Yes, the retry worker can be invoked directly from the queue without going through Express.",
            createdAt: "2026-11-18T17:01:00Z"
          },
          {
            id: "cm6",
            authorLogin: "alex",
            authorIsBot: false,
            body: "Good point, should it return a typed 400 error code or drop silently?",
            createdAt: "2026-11-19T10:35:00Z"
          },
          {
            id: "cm7",
            authorLogin: "jordan",
            authorIsBot: false,
            body: "Let's throw a typed `InvalidWebhookPayloadError` so dead-letter metrics capture it.",
            createdAt: "2026-11-19T14:02:00Z"
          }
        ]
      },
      {
        id: "t3",
        path: "src/webhooks/handler.ts",
        line: 19,
        isResolved: false,
        comments: [
          {
            id: "cm8",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "suggestion (non-blocking): While we're in this file, maybe extract the signature verifier into a separate helper class?",
            createdAt: "2026-11-19T14:03:00Z",
            url: `https://github.com/${base}/pull/412#discussion_r3`,
            reviewState: "CHANGES_REQUESTED"
          }
        ]
      },
      {
        id: "t4",
        path: "src/webhooks/retry.ts",
        line: 12,
        isResolved: false,
        comments: [
          {
            id: "cm9",
            authorLogin: "coderabbitai[bot]",
            authorIsBot: true,
            body: "_\u{1F9F9} Nitpick (assertive)_: Consider renaming `delayMs` to `backoffDelayMilliseconds` for readability.",
            createdAt: "2026-11-20T16:05:00Z",
            url: `https://github.com/${base}/pull/412#discussion_r4`,
            reviewState: "COMMENTED"
          }
        ]
      },
      {
        id: "t5",
        path: "src/webhooks/retry.ts",
        line: 98,
        isResolved: false,
        comments: [
          {
            id: "cm10",
            authorLogin: "coderabbitai[bot]",
            authorIsBot: true,
            body: "_\u{1F6E0}\uFE0F Refactor suggestion_: You could use optional chaining here instead of an explicit `if` check.",
            createdAt: "2026-11-20T16:06:00Z",
            url: `https://github.com/${base}/pull/412#discussion_r5`,
            reviewState: "COMMENTED"
          }
        ]
      }
    ],
    issueComments: []
  };
  const pr409 = {
    owner: "acme",
    repo: "payments-api",
    number: 409,
    title: "fix(invoices): prevent N+1 query when exporting monthly PDFs",
    url: `https://github.com/${base}/pull/409`,
    authorLogin: "sam",
    state: "MERGED",
    isDraft: false,
    createdAt: "2026-11-10T10:00:00Z",
    mergedAt: "2026-11-15T16:00:00Z",
    headSha: "def456",
    labels: [],
    requestedReviewers: [],
    commits: [
      { sha: "d1", committedAt: "2026-11-10T10:10:00Z", authorLogin: "sam" },
      { sha: "d2", committedAt: "2026-11-11T09:00:00Z", authorLogin: "sam" },
      { sha: "d3", committedAt: "2026-11-12T11:00:00Z", authorLogin: "sam" },
      { sha: "d4", committedAt: "2026-11-14T15:00:00Z", authorLogin: "sam" }
    ],
    reviews: [
      { id: "r409-1", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-10T15:00:00Z", body: "" },
      { id: "r409-2", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-11T14:00:00Z", body: "" },
      { id: "r409-3", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-13T10:00:00Z", body: "" },
      { id: "r409-4", authorLogin: "jordan", authorIsBot: false, state: "APPROVED", submittedAt: "2026-11-15T15:00:00Z", body: "LGTM" }
    ],
    threads: [
      {
        id: "t409-1",
        path: "src/invoices/export.ts",
        line: 55,
        isResolved: true,
        comments: [
          {
            id: "c409-1",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "issue: Batch the SQL query outside the loop to eliminate the N+1 query and add pagination limits.",
            createdAt: "2026-11-10T15:00:00Z",
            url: `https://github.com/${base}/pull/409#discussion_r1`,
            reviewState: "CHANGES_REQUESTED"
          }
        ]
      },
      {
        id: "t409-2",
        path: "src/invoices/export.ts",
        line: 88,
        isResolved: true,
        comments: [
          {
            id: "c409-2",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "blocking: Missing unit test covering the empty invoice edge case.",
            createdAt: "2026-11-11T14:00:00Z",
            url: `https://github.com/${base}/pull/409#discussion_r2`,
            reviewState: "CHANGES_REQUESTED"
          }
        ]
      },
      {
        id: "t409-3",
        path: "src/invoices/export.ts",
        line: 102,
        isResolved: true,
        comments: [
          {
            id: "c409-3",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "nit: Replace console.log with the structured logger.",
            createdAt: "2026-11-13T10:00:00Z",
            url: `https://github.com/${base}/pull/409#discussion_r3`,
            reviewState: "COMMENTED"
          }
        ]
      }
    ],
    issueComments: []
  };
  const pr405 = {
    owner: "acme",
    repo: "payments-api",
    number: 405,
    title: "feat(auth): verify tenant RBAC before issuing refund tokens",
    url: `https://github.com/${base}/pull/405`,
    authorLogin: "alex",
    state: "MERGED",
    isDraft: false,
    createdAt: "2026-11-05T08:00:00Z",
    mergedAt: "2026-11-06T12:00:00Z",
    headSha: "ghi789",
    labels: [],
    requestedReviewers: [],
    commits: [
      { sha: "e1", committedAt: "2026-11-05T08:15:00Z", authorLogin: "alex" },
      { sha: "e2", committedAt: "2026-11-05T16:00:00Z", authorLogin: "alex" }
    ],
    reviews: [
      { id: "r405-1", authorLogin: "maya", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-05T11:00:00Z", body: "" },
      { id: "r405-2", authorLogin: "maya", authorIsBot: false, state: "APPROVED", submittedAt: "2026-11-06T11:00:00Z", body: "Ship it!" }
    ],
    threads: [
      {
        id: "t405-1",
        path: "src/auth/refund.ts",
        line: 30,
        isResolved: true,
        comments: [
          {
            id: "c405-1",
            authorLogin: "maya",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "security: Handle null tenantId explicitly and return 403 instead of throwing an unhandled error.",
            createdAt: "2026-11-05T11:00:00Z",
            url: `https://github.com/${base}/pull/405#discussion_r1`,
            reviewState: "CHANGES_REQUESTED"
          }
        ]
      },
      {
        id: "t405-2",
        path: "src/auth/refund.ts",
        line: 74,
        isResolved: true,
        comments: [
          {
            id: "c405-2",
            authorLogin: "maya",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "issue: Please add a regression unit test for unauthorized cross-tenant refund attempts.",
            createdAt: "2026-11-05T11:01:00Z",
            url: `https://github.com/${base}/pull/405#discussion_r2`,
            reviewState: "CHANGES_REQUESTED"
          }
        ]
      },
      {
        id: "t405-3",
        path: "src/auth/refund.ts",
        line: 14,
        isResolved: true,
        comments: [
          {
            id: "c405-3",
            authorLogin: "cursor[bot]",
            authorIsBot: true,
            body: "nitpick: Consider sorting imports alphabetically.",
            createdAt: "2026-11-05T11:02:00Z",
            url: `https://github.com/${base}/pull/405#discussion_r3`,
            reviewState: "COMMENTED"
          }
        ]
      }
    ],
    issueComments: []
  };
  const pr401 = {
    owner: "acme",
    repo: "payments-api",
    number: 401,
    title: "chore(ci): cache node_modules across workflow runs",
    url: `https://github.com/${base}/pull/401`,
    authorLogin: "maya",
    state: "MERGED",
    isDraft: false,
    createdAt: "2026-11-01T10:00:00Z",
    mergedAt: "2026-11-01T14:00:00Z",
    headSha: "jkl012",
    labels: [],
    requestedReviewers: [],
    commits: [{ sha: "f1", committedAt: "2026-11-01T10:05:00Z", authorLogin: "maya" }],
    reviews: [
      { id: "r401-1", authorLogin: "alex", authorIsBot: false, state: "APPROVED", submittedAt: "2026-11-01T13:30:00Z", body: "praise: Super clean!" }
    ],
    threads: [
      {
        id: "t401-1",
        path: "src/db/pool.ts",
        line: 22,
        isResolved: true,
        comments: [
          {
            id: "c401-1",
            authorLogin: "alex",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "nit: Remember to guard empty connection strings and log with structured logger instead of console.log.",
            createdAt: "2026-11-01T13:30:00Z",
            url: `https://github.com/${base}/pull/401#discussion_r1`,
            reviewState: "APPROVED"
          }
        ]
      }
    ],
    issueComments: []
  };
  return [pr412, pr409, pr405, pr401];
}

// src/cli/index.ts
function writeOutFile(outFile, content, force) {
  const absPath = resolve(outFile);
  if (existsSync(absPath) && !force) {
    throw new Error(`Refusing to overwrite existing file '${outFile}'. Pass --force to overwrite.`);
  }
  mkdirSync(dirname(absPath), { recursive: true });
  writeFileSync(absPath, content, "utf8");
}
function printHelp() {
  console.log(`
pr-truce \u2014 one Must-fix list from AI and human PR review comments

Usage:
  pr-truce audit <owner/repo> [options]     Diagnose PR review ping-pong in a GitHub repo
  pr-truce distill <owner/repo> [options]   Distill recurring PR review comments into team rules
  pr-truce init [options]                   Scaffold .github/workflows/pr-truce.yml & config
  pr-truce demo [options]                   Run an offline showcase (audit + dashboard + distill)

Audit Options:
  --limit <n>          Number of recent PRs to analyze (default: 30, or 100 with --since)
  --since <when>       Only PRs created in a window: 30d, 2w, or a date like 2026-11-01
  --max-rounds <n>     Ping-pong threshold in rounds (default: repo config or 3)
  --format <type>      Output format: terminal | markdown | svg | json (default: terminal)
  --theme <mode>       SVG card theme: dark | light (default: dark)
  --out <file>         Save report to a file
  --force              Overwrite existing output file
  --no-color           Disable ANSI colors in terminal output

Distill Options:
  --limit <n>          Number of recent PRs to scan (default: 50, or 100 with --since)
  --since <when>       Only PRs created in a window: 30d, 2w, or a date like 2026-11-01
  --min-occurrences <n> Minimum times a pattern must appear (default: 2)
  --target <format>    Target format: review-md | claude-md | cursor-rules (default: review-md)
  --include-bots       Include AI/bot comments when distilling rules
  --include-external   Include comments from non-member/external commenters
  --out <file>         Write generated rules file to disk
  --force              Overwrite existing output file

Init Options:
  --dir <path>         Target repository directory (default: current directory)
  --mode <mode>        Action mode: summary | gate (default: summary)
  --defer              Also grant issues:write in workflow for /defer issue creation
  --max-rounds <n>     Circuit breaker threshold in rounds (default: 3)
  --ref <tag>          GitHub Action version tag (default: ${DEFAULT_ACTION_REF})
  --force              Overwrite existing workflow/config files

Demo Options:
  --format <type>      terminal | svg (default: terminal)
  --theme <mode>       dark | light (for --format svg)
  --out <file>         Save demo SVG output to a file
  --force              Overwrite existing output file
  --no-color           Disable ANSI colors in terminal output

Auth:
  Uses GITHUB_TOKEN, GH_TOKEN, or \`gh auth token\` automatically.
  Public repos also work without a token (up to 15 recent PRs via REST fallback).
`);
}
function resolveToken() {
  const envToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (envToken && envToken.trim().length > 0) return envToken.trim();
  try {
    const out = execSync("gh auth token", {
      stdio: ["ignore", "pipe", "ignore"],
      encoding: "utf8",
      timeout: 3e3
    }).trim();
    if (out.length > 0) return out;
  } catch {
  }
  return void 0;
}
var BOOLEAN_FLAGS = /* @__PURE__ */ new Set([
  "force",
  "no-color",
  "include-bots",
  "include-external",
  "defer",
  "help"
]);
function parsePositiveInt(raw, fallback) {
  if (typeof raw !== "string") return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}
function parseSince(raw, now = Date.now()) {
  if (raw === void 0) return void 0;
  const value = typeof raw === "string" ? raw.trim() : "";
  const rel = value.match(/^(\d+)\s*([dw])$/i);
  if (rel && Number(rel[1]) > 0) {
    const days = Number(rel[1]) * (rel[2].toLowerCase() === "w" ? 7 : 1);
    return now - days * 24 * 60 * 60 * 1e3;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const ms = Date.parse(`${value}T00:00:00Z`);
    if (!Number.isNaN(ms)) return ms;
  }
  throw new Error(`Invalid --since value '${typeof raw === "string" ? raw : ""}'. Use e.g. 30d, 2w, or 2026-11-01.`);
}
function filterPrsSince(prs, cutoffMs) {
  if (cutoffMs === void 0) return prs;
  return prs.filter((pr) => Date.parse(pr.createdAt) >= cutoffMs);
}
function describeSince(cutoffMs) {
  return `created since ${new Date(cutoffMs).toISOString().slice(0, 10)}`;
}
function parseArgs(argv) {
  const args = argv.slice(2);
  const command = args[0] ?? "help";
  const flags = {};
  let target;
  for (let i = 1; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-h") {
      flags.help = true;
    } else if (arg.startsWith("--")) {
      const eqIdx = arg.indexOf("=");
      if (eqIdx !== -1) {
        flags[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1);
      } else {
        const key = arg.slice(2);
        const next = args[i + 1];
        if (!BOOLEAN_FLAGS.has(key) && next && !next.startsWith("--")) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else if (!target) {
      target = arg;
    }
  }
  return { command, target, flags };
}
function parseRepoSlug(slug) {
  if (!slug || !slug.includes("/")) {
    throw new Error("Expected repository in <owner/repo> format, e.g. `pr-truce audit vercel/next.js`");
  }
  const clean = slug.replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").replace(/\/$/, "");
  const parts = clean.split("/");
  if (parts.length < 2 || !parts[0] || !parts[1]) {
    throw new Error(`Invalid repository slug: "${slug}". Expected <owner/repo>.`);
  }
  return { owner: parts[0], repo: parts[1] };
}
async function runAudit(target, flags) {
  const { owner, repo } = parseRepoSlug(target);
  const since = parseSince(flags.since);
  const limit = parsePositiveInt(flags.limit, since === void 0 ? 30 : 100);
  const maxRoundsFlag = flags["max-rounds"];
  const explicitMaxRounds = typeof maxRoundsFlag === "string" ? parsePositiveInt(maxRoundsFlag, 0) : void 0;
  const format = String(flags.format ?? "terminal").toLowerCase();
  const theme = String(flags.theme ?? "dark").toLowerCase() === "light" ? "light" : "dark";
  const useColor = flags["no-color"] !== true && Boolean(process.stdout.isTTY);
  const outFile = typeof flags.out === "string" ? flags.out : void 0;
  const force = flags.force === true;
  const token = resolveToken();
  if (!token) {
    console.error(
      "note: no GITHUB_TOKEN detected; using unauthenticated REST fallback (capped at 15 PRs). Set GITHUB_TOKEN or run `gh auth login` for full audits."
    );
  }
  const client = new GitHubClient({ token });
  console.error(
    `Auditing up to ${limit} recent PRs${since === void 0 ? "" : ` ${describeSince(since)}`} in ${owner}/${repo}...`
  );
  const [fetchedPrs, repoConfigRaw] = await Promise.all([
    client.fetchRecentPullRequests(owner, repo, limit),
    client.fetchFileContent(owner, repo, ".github/pr-truce.yml").catch(() => null)
  ]);
  const prs = filterPrsSince(fetchedPrs, since);
  let config = repoConfigRaw ? parseConfigYaml(repoConfigRaw) : mergeConfig();
  if (explicitMaxRounds && Number.isFinite(explicitMaxRounds) && explicitMaxRounds >= 1) {
    config = { ...config, max_rounds: explicitMaxRounds };
  }
  const report = generateAuditReport(`${owner}/${repo}`, prs, config);
  let output;
  if (format === "markdown" || format === "md") {
    output = renderAuditMarkdown(report);
  } else if (format === "svg") {
    output = renderAuditSvg(report, { theme });
  } else if (format === "json") {
    output = JSON.stringify(report, null, 2);
  } else {
    output = renderAuditTerminal(report, useColor);
  }
  if (outFile) {
    writeOutFile(outFile, output, force);
    console.error(`Saved audit report to ${outFile}`);
  } else {
    console.log(output);
  }
}
function parseDistillTarget(raw) {
  const normalized = String(raw ?? "review-md").toLowerCase().trim();
  if (normalized === "claude-md" || normalized === "claude") return "claude-md";
  if (normalized === "cursor-rules" || normalized === "cursor" || normalized === "mdc") {
    return "cursor-rules";
  }
  return "review-md";
}
async function runDistill(target, flags) {
  const { owner, repo } = parseRepoSlug(target);
  const since = parseSince(flags.since);
  const limit = parsePositiveInt(flags.limit, since === void 0 ? 50 : 100);
  const minOccurrences = parsePositiveInt(flags["min-occurrences"], 2);
  const includeBots = flags["include-bots"] === true;
  const trustedAuthorsOnly = flags["include-external"] !== true;
  const distillTarget = parseDistillTarget(flags.target);
  const outFile = typeof flags.out === "string" ? flags.out : void 0;
  const force = flags.force === true;
  const token = resolveToken();
  const client = new GitHubClient({ token });
  console.error(
    `Scanning up to ${limit} recent PRs${since === void 0 ? "" : ` ${describeSince(since)}`} in ${owner}/${repo} for recurring review rules...`
  );
  const prs = filterPrsSince(await client.fetchRecentPullRequests(owner, repo, limit), since);
  const report = distillRulesFromPrs(`${owner}/${repo}`, prs, {
    minOccurrences,
    includeBots,
    trustedAuthorsOnly
  });
  const markdown = renderReviewMarkdown(report, distillTarget);
  if (outFile) {
    writeOutFile(outFile, markdown, force);
    console.error(`Distilled ${report.rules.length} recurring rule(s) into ${outFile}`);
  } else {
    console.log(markdown);
  }
}
function runInit(flags) {
  const targetDir = resolve(typeof flags.dir === "string" ? flags.dir : process.cwd());
  const maxRounds = parsePositiveInt(flags["max-rounds"], 3);
  const actionRef = typeof flags.ref === "string" ? flags.ref : DEFAULT_ACTION_REF;
  const mode = String(flags.mode ?? "summary").toLowerCase() === "gate" ? "gate" : "summary";
  const enableDefer = flags.defer === true;
  const force = flags.force === true;
  const files = [
    {
      relPath: ".github/workflows/pr-truce.yml",
      content: renderWorkflowTemplate({ actionRef, maxRounds, mode, enableDefer })
    },
    {
      relPath: ".github/pr-truce.yml",
      content: renderConfigTemplate({ actionRef, maxRounds, mode, enableDefer })
    }
  ];
  let written = 0;
  for (const file of files) {
    const absPath = join(targetDir, file.relPath);
    if (existsSync(absPath) && !force) {
      console.log(`skip  ${file.relPath} (already exists; pass --force to overwrite)`);
      continue;
    }
    mkdirSync(dirname(absPath), { recursive: true });
    writeFileSync(absPath, file.content, "utf8");
    console.log(`write ${file.relPath}`);
    written += 1;
  }
  console.log("");
  if (written > 0) {
    console.log(`Initialized pr-truce (mode: ${mode}). Next steps:`);
  } else {
    console.log("pr-truce files already present. Next steps:");
  }
  console.log("  1. Commit and push .github/workflows/pr-truce.yml and .github/pr-truce.yml.");
  console.log("  2. Comment `/truce` on any open PR to see your first review summary immediately.");
  if (mode === "summary") {
    console.log(
      "  3. Optional later: uncomment `issues: write` for `/defer`, or set `mode: gate` + require `PR Truce Gate`."
    );
  } else {
    console.log(
      "  3. In GitHub Settings -> Branches -> Branch protection rules, require status check `PR Truce Gate`."
    );
  }
}
function runDemo(flags) {
  const format = String(flags.format ?? "terminal").toLowerCase();
  const theme = String(flags.theme ?? "dark").toLowerCase() === "light" ? "light" : "dark";
  const outFile = typeof flags.out === "string" ? flags.out : void 0;
  const force = flags.force === true;
  const useColor = flags["no-color"] !== true && Boolean(process.stdout.isTTY);
  const prs = buildDemoPullRequests();
  const config = DEFAULT_CONFIG;
  const auditReport = generateAuditReport("acme/payments-api", prs, config);
  if (format === "svg") {
    const svg = renderAuditSvg(auditReport, { theme });
    if (outFile) {
      writeOutFile(outFile, svg, force);
      console.error(`Saved demo audit SVG card to ${outFile}`);
    } else {
      console.log(svg);
    }
    return;
  }
  console.log(renderAuditTerminal(auditReport, useColor));
  const pr412 = prs[0];
  const state = evaluateConvergence(pr412, config);
  console.log("\u2500".repeat(72));
  console.log("Sample PR Status Comment (PR #412 \u2014 Must-fix summary)");
  console.log("\u2500".repeat(72));
  console.log(renderDashboard(state, config));
  const distilled = distillRulesFromPrs("acme/payments-api", prs, { minOccurrences: 2 });
  console.log("\u2500".repeat(72));
  console.log(`Sample Distilled REVIEW.md (${distilled.rules.length} recurring rules)`);
  console.log("\u2500".repeat(72));
  console.log(renderReviewMarkdown(distilled));
}
async function main() {
  const { command, target, flags } = parseArgs(process.argv);
  if (flags.help) {
    printHelp();
    return;
  }
  switch (command) {
    case "audit":
      await runAudit(target, flags);
      break;
    case "distill":
      await runDistill(target, flags);
      break;
    case "init":
      runInit(flags);
      break;
    case "demo":
      runDemo(flags);
      break;
    case "help":
    case "--help":
    case "-h":
      printHelp();
      break;
    default:
      console.error(`Unknown command: "${command}"`);
      printHelp();
      process.exitCode = 1;
  }
}
function canonicalPath(p) {
  try {
    return typeof realpathSync.native === "function" ? realpathSync.native(p) : realpathSync(p);
  } catch {
    return resolve(p);
  }
}
function isDirectEntrypoint() {
  if (typeof process.argv[1] !== "string") return false;
  const entry = canonicalPath(process.argv[1]);
  const self = canonicalPath(fileURLToPath(import.meta.url));
  return process.platform === "win32" ? entry.toLowerCase() === self.toLowerCase() : entry === self;
}
if (isDirectEntrypoint()) {
  main().catch((err) => {
    console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  });
}
export {
  filterPrsSince,
  parseArgs,
  parsePositiveInt,
  parseSince
};
