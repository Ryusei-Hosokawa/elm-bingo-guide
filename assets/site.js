/* ============================================================
   Elm × ビンゴ 完全ガイド — 共通スクリプト
   1) モバイル用ナビ開閉
   2) シンタックスハイライト(自前・依存なし)
   3) サイドバーの現在ページ強調
   4) コードのコピー機能
   関数型スタイル(純粋なトークナイザ + 適用部の分離)で記述
   ============================================================ */

(function () {
  "use strict";

  /* ---- 1. ナビ開閉 ---- */

  var menuButton = document.querySelector(".menu-button");
  if (menuButton) {
    menuButton.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      menuButton.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* ---- 2. シンタックスハイライト ---- */

  // 言語ごとの規則: [トークン種別, 先頭一致の正規表現] の並び。
  // 上から順に試し、最初に一致した規則を採用する純粋な仕組み。
  var RULES = {
    elm: [
      ["comment", /^--[^\n]*/],
      ["comment", /^\{-[\s\S]*?-\}/],
      ["string", /^"""[\s\S]*?"""/],
      ["string", /^"(?:\\.|[^"\\\n])*"/],
      ["string", /^'(?:\\.|[^'\\\n])'/],
      ["keyword", /^(?:port\s+module|module|import|exposing|type\s+alias|type|port|let|in|case|of|if|then|else|as)\b/],
      ["number", /^\d+(?:\.\d+)?/],
      ["type", /^[A-Z][A-Za-z0-9_]*/],
      ["operator", /^(?:\|>|<\||>>|<<|->|::|\+\+|==|\/=|<=|>=|\|\||&&|\|(?!\|)|[=+\-*/<>^:])/],
      ["plain", /^[a-z_][A-Za-z0-9_]*/],
      ["plain", /^[\s\S]/]
    ],
    js: [
      ["comment", /^\/\/[^\n]*/],
      ["comment", /^\/\*[\s\S]*?\*\//],
      ["string", /^"(?:\\.|[^"\\\n])*"/],
      ["string", /^'(?:\\.|[^'\\\n])*'/],
      ["string", /^`(?:\\.|[^`\\])*`/],
      ["keyword", /^(?:var|let|const|function|return|if|else|try|catch|finally|new|typeof|null|undefined|true|false|this)\b/],
      ["type", /^(?:JSON|Elm|window|document|localStorage|console|Math|Date)\b/],
      ["number", /^\d+(?:\.\d+)?/],
      ["operator", /^(?:=>|===|!==|==|!=|<=|>=|&&|\|\||[=+\-*/<>!?:.])/],
      ["plain", /^[A-Za-z_$][A-Za-z0-9_$]*/],
      ["plain", /^[\s\S]/]
    ],
    json: [
      ["attr", /^"(?:\\.|[^"\\])*"(?=\s*:)/],
      ["string", /^"(?:\\.|[^"\\])*"/],
      ["number", /^-?\d+(?:\.\d+)?/],
      ["keyword", /^(?:true|false|null)\b/],
      ["plain", /^[\s\S]/]
    ],
    html: [
      ["comment", /^<!--[\s\S]*?-->/],
      ["string", /^"[^"]*"/],
      ["tag", /^<\/?[A-Za-z][A-Za-z0-9-]*|^\/?>|^<!DOCTYPE/],
      ["attr", /^[a-zA-Z-]+(?==)/],
      ["plain", /^[\s\S]/]
    ],
    css: [
      ["comment", /^\/\*[\s\S]*?\*\//],
      ["string", /^"[^"]*"/],
      ["number", /^-?\d+(?:\.\d+)?(?:px|rem|em|vw|vh|dvh|%|s|ms)?/],
      ["keyword", /^@[a-z-]+/],
      ["attr", /^--[a-z-]+|^[a-z-]+(?=\s*:)/],
      ["type", /^\.[A-Za-z0-9_-]+|^#[A-Za-z0-9_-]+|^:[a-z-]+/],
      ["plain", /^[\s\S]/]
    ],
    bash: [
      ["comment", /^#[^\n]*/],
      ["string", /^"(?:\\.|[^"\\])*"/],
      ["string", /^'[^']*'/],
      ["keyword", /^(?:npm|npx|elm|node|git|cd|mkdir|python3|wrangler|brew)\b/],
      ["operator", /^(?:--?[A-Za-z-]+)/],
      ["plain", /^[\s\S]/]
    ]
  };

  // 純粋関数: ソース文字列 → トークンの配列
  function tokenize(rules, source) {
    var tokens = [];
    var rest = source;
    while (rest.length > 0) {
      var matched = null;
      for (var i = 0; i < rules.length && matched === null; i++) {
        var m = rules[i][1].exec(rest);
        if (m !== null) {
          matched = { type: rules[i][0], text: m[0] };
        }
      }
      if (matched === null) {
        matched = { type: "plain", text: rest.charAt(0) };
      }
      // 同種の plain トークンはまとめる(ノード数削減)
      var last = tokens[tokens.length - 1];
      if (last && last.type === matched.type) {
        last.text += matched.text;
      } else {
        tokens.push(matched);
      }
      rest = rest.slice(matched.text.length);
    }
    return tokens;
  }

  // トークン配列 → DocumentFragment(textContent 経由なので安全)
  function render(tokens) {
    return tokens.reduce(function (fragment, token) {
      if (token.type === "plain") {
        fragment.appendChild(document.createTextNode(token.text));
      } else {
        var span = document.createElement("span");
        span.className = "tok-" + token.type;
        span.textContent = token.text;
        fragment.appendChild(span);
      }
      return fragment;
    }, document.createDocumentFragment());
  }

  Array.prototype.forEach.call(
    document.querySelectorAll("pre > code[class*='language-']"),
    function (block) {
      var lang = (block.className.match(/language-([a-z]+)/) || [])[1];
      var rules = RULES[lang];
      if (!rules) {
        return;
      }
      var fragment = render(tokenize(rules, block.textContent));
      block.textContent = "";
      block.appendChild(fragment);
    }
  );

  /* ---- 3. 現在ページの強調 ---- */

  var here = location.pathname.split("/").pop() || "index.html";
  Array.prototype.forEach.call(
    document.querySelectorAll(".sidebar a[href]"),
    function (link) {
      var target = link.getAttribute("href").split("/").pop();
      if (target === here) {
        link.classList.add("current");
      }
    }
  );

  /* ---- 4. コードのコピー ---- */

  Array.prototype.forEach.call(document.querySelectorAll("pre"), function (pre) {
    var code = pre.querySelector("code");
    if (!code || !navigator.clipboard) {
      return;
    }
    // 横スクロールしない外側ラッパーを作り、ボタンの位置基準にする
    var wrap = document.createElement("div");
    wrap.className = "code-wrap";
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);

    var button = document.createElement("button");
    button.type = "button";
    button.className = "copy-button";
    button.textContent = "copy";
    button.addEventListener("click", function () {
      navigator.clipboard.writeText(code.textContent).then(function () {
        button.textContent = "done!";
        setTimeout(function () {
          button.textContent = "copy";
        }, 1200);
      });
    });
    wrap.appendChild(button);
  });
})();
