/* ============================================================
   Elm × ビンゴ 完全ガイド — インタラクティブ・ウィジェット
   依存なし。純粋な計算関数(judgeStatus / pick / generateCard 等)と
   描画関数を分離した関数型スタイルで記述。
   ページ内の <div class="widget" data-widget="名前"> を探して初期化する。
   ============================================================ */

(function () {
  "use strict";

  /* ================= 共通ヘルパー ================= */

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function button(label, cls, onClick) {
    var b = el("button", cls || "w-btn", label);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }

  function range(n) {
    var a = [];
    for (var i = 0; i < n; i++) a.push(i);
    return a;
  }

  /* ---- Judge.elm のJS移植(純粋) ---- */

  var LINES = (function () {
    var rows = range(5).map(function (r) {
      return range(5).map(function (c) { return r * 5 + c; });
    });
    var cols = range(5).map(function (c) {
      return range(5).map(function (r) { return r * 5 + c; });
    });
    return rows.concat(cols, [[0, 6, 12, 18, 24], [4, 8, 12, 16, 20]]);
  })();

  var LINE_NAMES = [
    "横 1行目", "横 2行目", "横 3行目", "横 4行目", "横 5行目",
    "縦 B列", "縦 I列", "縦 N列", "縦 G列", "縦 O列",
    "斜め ↘", "斜め ↙"
  ];

  function judgeStatus(punched) {
    var counts = LINES.map(function (line) {
      return line.filter(function (i) { return punched[i]; }).length;
    });
    var bingo = counts.filter(function (c) { return c === 5; }).length;
    var reach = counts.filter(function (c) { return c === 4; }).length;
    return {
      kind: bingo > 0 ? "bingo" : reach > 0 ? "reach" : "playing",
      bingo: bingo,
      reach: reach,
      counts: counts
    };
  }

  function statusText(st) {
    if (st.kind === "bingo") return "BINGO!" + (st.bingo > 1 ? " ×" + st.bingo : "");
    if (st.kind === "reach") return "リーチ" + (st.reach > 1 ? " ×" + st.reach : "");
    return "通常";
  }

  function statusBadge(st) {
    return el("span", "w-status w-status--" + st.kind, statusText(st));
  }

  /* ---- Card.elm のJS移植(純粋 + 乱数) ---- */

  function columnRange(c) {
    return range(15).map(function (i) { return c * 15 + i + 1; });
  }

  function pickN(n, items) {
    var rest = items.slice();
    var out = [];
    while (out.length < n && rest.length > 0) {
      out.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
    }
    return out;
  }

  function generateCard() {
    var cols = range(5).map(function (c) { return pickN(5, columnRange(c)); });
    return range(25).map(function (i) {
      return cols[i % 5][Math.floor(i / 5)];
    });
  }

  function emptyPunched() {
    return range(25).map(function () { return false; });
  }

  /* ================= 02 パイプライン ================= */

  function initPipeline(body) {
    var punched = [true, false, true, true, false];
    var step = 0;
    var root = el("div");
    body.appendChild(root);

    function render() {
      root.textContent = "";

      var row = el("div", "w-row");
      row.appendChild(el("span", "w-mono w-dim", "row0のマス(タップで開閉):"));
      punched.forEach(function (on, i) {
        var c = button(String(i), "w-cell w-cell--fixed" + (on ? " w-cell--on" : ""), function () {
          punched[i] = !punched[i];
          step = 0;
          render();
        });
        row.appendChild(c);
      });
      root.appendChild(row);

      var kept = range(5).filter(function (i) { return punched[i]; });
      var stages = [
        { label: "line(入力)", value: "[0, 1, 2, 3, 4]" },
        { label: "|> List.filter isPunched", value: "[" + kept.join(", ") + "]   … 開いているマスのindexだけ残る" },
        { label: "|> List.length", value: String(kept.length) + "   … このラインの開栓数(countPunchedの答え)" }
      ];
      stages.forEach(function (s, i) {
        if (i > 0) root.appendChild(el("div", "w-arrowline", "↓"));
        var cls = "w-stage" + (i === step ? " w-stage--active" : i > step ? " w-stage--future" : "");
        var box = el("div", cls);
        box.appendChild(el("div", "w-mono w-dim", s.label));
        box.appendChild(el("div", "w-mono w-stage__val", s.value));
        root.appendChild(box);
      });

      var ctrl = el("div", "w-row");
      ctrl.appendChild(button(step < 2 ? "1ステップ進む" : "最初から", "w-btn w-btn--primary", function () {
        step = step < 2 ? step + 1 : 0;
        render();
      }));
      root.appendChild(ctrl);
    }
    render();
  }

  /* ================= 03 Maybe探索機 ================= */

  function initMaybe(body) {
    var punched = emptyPunched();
    [0, 3, 7, 12, 18, 22].forEach(function (i) { punched[i] = true; });
    var idx = 12;
    var root = el("div");
    body.appendChild(root);

    function render() {
      root.textContent = "";

      var grid = el("div", "w-grid w-grid--mini");
      range(25).forEach(function (i) {
        var cls = "w-cell w-cell--mini" + (punched[i] ? " w-cell--on" : "") + (i === idx ? " w-cell--sel" : "");
        grid.appendChild(button(String(i), cls, function () {
          punched[i] = !punched[i];
          render();
        }));
      });
      root.appendChild(grid);

      var ctrl = el("div", "w-row");
      ctrl.appendChild(button("−1", "w-btn", function () { idx = Math.max(-3, idx - 1); render(); }));
      ctrl.appendChild(el("span", "w-mono", "index = " + idx));
      ctrl.appendChild(button("+1", "w-btn", function () { idx = Math.min(29, idx + 1); render(); }));
      root.appendChild(ctrl);

      var inRange = idx >= 0 && idx <= 24;
      var result = inRange ? (punched[idx] ? "Just True" : "Just False") : "Nothing";
      var resCls = inRange ? (punched[idx] ? "w-res--jtrue" : "w-res--jfalse") : "w-res--nothing";

      var panel = el("div", "w-panel");
      var line = el("div", "w-mono");
      line.appendChild(el("span", "w-dim", "Array.get " + idx + " punched  =  "));
      line.appendChild(el("strong", "w-res " + resCls, result));
      panel.appendChild(line);
      if (!inRange) {
        panel.appendChild(el("div", "w-dim w-small", "0〜24 の外なので値は存在しない。でも例外ではなく Nothing という「値」が返る"));
      }
      root.appendChild(panel);

      var steps = el("div", "w-steps");
      var b1 = el("div", "w-step" + (inRange ? " w-step--active" : " w-step--future"));
      b1.appendChild(el("span", "w-mono", "Just isPunched -> Array.set index (not isPunched) punched"));
      var b2 = el("div", "w-step" + (!inRange ? " w-step--active" : " w-step--future"));
      b2.appendChild(el("span", "w-mono", "Nothing -> punched   -- 何もしない"));
      steps.appendChild(el("div", "w-dim w-small", "toggle関数の case はこちらの枝を選ぶ:"));
      steps.appendChild(b1);
      steps.appendChild(b2);
      root.appendChild(steps);
    }
    render();
  }

  /* ================= 04 インデックス変換 ================= */

  function initGridIndex(body) {
    var sel = 12;
    var root = el("div");
    body.appendChild(root);
    var COLS = ["B", "I", "N", "G", "O"];

    function render() {
      root.textContent = "";
      var r = Math.floor(sel / 5);
      var c = sel % 5;

      var head = el("div", "w-grid w-grid--head");
      COLS.forEach(function (l, i) {
        head.appendChild(el("div", "w-collabel" + (i === c ? " w-collabel--on" : ""), l));
      });
      root.appendChild(head);

      var grid = el("div", "w-grid");
      range(25).forEach(function (i) {
        var cls = "w-cell";
        if (Math.floor(i / 5) === r) cls += " w-cell--hlrow";
        if (i % 5 === c) cls += " w-cell--hlcol";
        if (i === sel) cls += " w-cell--sel";
        grid.appendChild(button(String(i), cls, function () { sel = i; render(); }));
      });
      root.appendChild(grid);

      var ctrl = el("div", "w-row");
      ctrl.appendChild(button("−1", "w-btn", function () { sel = (sel + 24) % 25; render(); }));
      ctrl.appendChild(button("+1", "w-btn", function () { sel = (sel + 1) % 25; render(); }));
      root.appendChild(ctrl);

      var panel = el("div", "w-panel w-mono");
      panel.appendChild(el("div", null, "row = " + r + " , col = " + c + "(" + COLS[c] + "列)"));
      panel.appendChild(el("div", "w-hl", "index = row * 5 + col = " + r + " * 5 + " + c + " = " + sel));
      panel.appendChild(el("div", null, "逆変換: " + sel + " // 5 = " + r + "   /   modBy 5 " + sel + " = " + c));
      root.appendChild(panel);
    }
    render();
  }

  /* ================= 05 TEAサイクル・シミュレータ ================= */

  function initTeaSim(body) {
    var count = 0;
    var animating = false;
    var root = el("div");
    body.appendChild(root);

    var counter = el("div", "w-row w-center");
    var minus = button("−", "w-btn", function () { fire(-1); });
    var plus = button("+", "w-btn w-btn--primary", function () { fire(1); });
    var countEl = el("span", "w-count", "0");
    counter.appendChild(minus);
    counter.appendChild(countEl);
    counter.appendChild(plus);
    root.appendChild(counter);
    root.appendChild(el("p", "w-dim w-small w-center", "↑ これが view が描いた画面。押すとサイクルが一周します"));

    var nodes = {};
    var flow = el("div", "w-noderow");
    [["view", "view"], ["msg", "Msg"], ["update", "update"], ["model", "Model"]].forEach(function (def, i) {
      if (i > 0) flow.appendChild(el("span", "w-flowarrow", "→"));
      var n = el("div", "w-node");
      n.appendChild(el("div", "t", def[1]));
      var v = el("div", "v", def[0] === "model" ? "0" : "…");
      n.appendChild(v);
      nodes[def[0]] = { box: n, val: v };
      flow.appendChild(n);
    });
    root.appendChild(flow);

    var log = el("div", "w-panel w-log w-mono w-small");
    log.appendChild(el("div", "w-dim", "-- ログ --"));
    root.appendChild(log);

    function highlight(key) {
      Object.keys(nodes).forEach(function (k) {
        nodes[k].box.className = "w-node" + (k === key ? " w-node--active" : "");
      });
    }

    function fire(delta) {
      if (animating) return;
      animating = true;
      minus.disabled = true;
      plus.disabled = true;
      var msg = delta > 0 ? "Increment" : "Decrement";
      var next = count + delta;
      var seq = [
        ["view", "onClick " + msg + " と宣言済み"],
        ["msg", msg + " が発生"],
        ["update", msg === "Increment" ? "model + 1 を計算" : "model - 1 を計算"],
        ["model", count + " → " + next],
        ["view", "新しいModelで再描画"]
      ];
      seq.forEach(function (s, i) {
        setTimeout(function () {
          highlight(s[0]);
          nodes[s[0]].val.textContent = s[1];
          if (i === 3) nodes.model.val.textContent = count + " → " + next;
          if (i === seq.length - 1) {
            count = next;
            countEl.textContent = String(count);
            nodes.model.val.textContent = String(count);
            var entry = el("div", null, "Msg: " + msg + "  /  Model: " + (next - delta) + " → " + next);
            log.insertBefore(entry, log.children[1] || null);
            setTimeout(function () {
              highlight(null);
              animating = false;
              minus.disabled = false;
              plus.disabled = false;
            }, 500);
          }
        }, 480 * i);
      });
    }
  }

  /* ================= 06 境界シーケンス ================= */

  var PORT_SCENARIOS = [
    {
      key: "boot_ok",
      name: "起動(保存あり)",
      steps: [
        { f: "js", t: "ls", l: 'localStorage.getItem("bingo-card-v1")', d: "グルーJSが前回の保存データを読みに行く。" },
        { f: "ls", t: "js", l: "JSON文字列が返る", d: "この時点ではまだ「ただの文字列」。中身は信用できない。" },
        { f: "js", t: "elm", l: "Elm.Main.init({ flags: 保存データ })", d: "起動引数(flags)として生のJSON値をElmへ渡す。" },
        { f: "elm", t: "elm", l: "Storage.decoder で検証 → Ok saved", d: "門番を通過。型付きの Saved に変換され、城内に入れる。" },
        { f: "elm", t: "elm", l: "同じカード・同じ穴あけで再開", d: "init が Ok の道を選び Cmd.none。FR-03(復元)成立。" }
      ]
    },
    {
      key: "boot_err",
      name: "起動(初回/破損)",
      steps: [
        { f: "js", t: "ls", l: "getItem → null(または壊れた文字列)", d: "初回アクセス、もしくはデータが壊れているケース。" },
        { f: "js", t: "js", l: "JSON.parse 失敗 → try/catch で null に", d: "グルーJSは例外を握りつぶして null に潰すだけ。判断はしない。" },
        { f: "js", t: "elm", l: "init({ flags: null })", d: "「何もなかった」という事実をそのまま渡す。" },
        { f: "elm", t: "elm", l: "decoder → Err", d: "門番が拒否。ただしクラッシュではなく Err という値。" },
        { f: "elm", t: "elm", l: "Random.generate + Task.perform を発注", d: "init が Err の道を選び、新カード生成のCmdをランタイムへ。" },
        { f: "elm", t: "js", l: "GotCard 完成 → saveState(ports)", d: "新しい盤面ができたら即保存を依頼。次回からは boot_ok の道になる。" }
      ]
    },
    {
      key: "save",
      name: "タップして保存",
      steps: [
        { f: "elm", t: "elm", l: "CellTapped 7 → update", d: "マスのタップがMsgとして届き、新Modelを計算する。" },
        { f: "elm", t: "elm", l: "update が ( 新Model, saveState(JSON) ) を返す", d: "保存はCmd(依頼書)。updateは実行しない。" },
        { f: "elm", t: "js", l: "ports.saveState.subscribe(...) が受信", d: "ランタイムがportの向こう側(JS)へ値を届ける。" },
        { f: "js", t: "ls", l: 'localStorage.setItem(key, JSON.stringify(state))', d: "グルーJSが書き込んで完了。Elmは結果を待たない(片道)。" }
      ]
    }
  ];

  function initPortsSeq(body) {
    var scenario = 0;
    var cur = -1;
    var root = el("div");
    body.appendChild(root);
    var LANE = { js: ["w-lane w-lane--js", "グルーJS"], elm: ["w-lane w-lane--elm", "Elm"], ls: ["w-lane w-lane--ls", "localStorage"] };

    function render() {
      root.textContent = "";
      var sc = PORT_SCENARIOS[scenario];

      var tabs = el("div", "w-row");
      PORT_SCENARIOS.forEach(function (s, i) {
        tabs.appendChild(button(s.name, "w-btn" + (i === scenario ? " w-btn--tab-on" : ""), function () {
          scenario = i;
          cur = -1;
          render();
        }));
      });
      root.appendChild(tabs);

      var list = el("div", "w-steps");
      sc.steps.forEach(function (s, i) {
        var cls = "w-step" + (i === cur ? " w-step--active" : i > cur ? " w-step--future" : " w-step--done");
        var row = el("div", cls);
        row.appendChild(el("span", "no", String(i + 1)));
        row.appendChild(el("span", LANE[s.f][0], LANE[s.f][1]));
        row.appendChild(el("span", "w-dim", s.f === s.t ? "内部" : "→"));
        if (s.f !== s.t) row.appendChild(el("span", LANE[s.t][0], LANE[s.t][1]));
        row.appendChild(el("span", "w-mono w-small", s.l));
        list.appendChild(row);
      });
      root.appendChild(list);

      var desc = el("div", "w-panel w-small");
      desc.textContent = cur < 0 ? "「次へ」で1手順ずつ進みます。" : sc.steps[cur].d;
      root.appendChild(desc);

      var ctrl = el("div", "w-row");
      var last = cur >= sc.steps.length - 1;
      ctrl.appendChild(button(last ? "最初から" : "次へ →", "w-btn w-btn--primary", function () {
        cur = last ? -1 : cur + 1;
        render();
      }));
      root.appendChild(ctrl);
    }
    render();
  }

  /* ================= 08 pick と カード生成 ================= */

  function initCardGen(body) {
    var root = el("div");
    body.appendChild(root);

    /* --- part A: pick ステッパー --- */
    var candidates = columnRange(0).map(function (v) { return { v: v, picked: false }; });
    var picks = [];
    var lastMsg = "B列の候補15個から、重複なしで5個選びます。";

    /* --- part B: カード生成 --- */
    var card = null;

    function checkCard(c) {
      var ok = c.length === 25;
      range(5).forEach(function (col) {
        var vals = range(5).map(function (row) { return c[row * 5 + col]; });
        var lo = col * 15 + 1;
        var hi = col * 15 + 15;
        if (!vals.every(function (v) { return lo <= v && v <= hi; })) ok = false;
        if (new Set(vals).size !== 5) ok = false;
      });
      return ok;
    }

    function render() {
      root.textContent = "";

      root.appendChild(el("h4", "w-h", "A. pick 5 (columnRange 0) を手動実行"));
      var candRow = el("div", "w-row w-chips");
      candRow.appendChild(el("span", "w-dim w-small", "候補:"));
      candidates.forEach(function (c) {
        candRow.appendChild(el("span", "w-chip" + (c.picked ? " w-chip--gone" : ""), String(c.v)));
      });
      root.appendChild(candRow);

      var pickRow = el("div", "w-row w-chips");
      pickRow.appendChild(el("span", "w-dim w-small", "結果:"));
      picks.forEach(function (v) {
        pickRow.appendChild(el("span", "w-chip w-chip--picked", String(v)));
      });
      range(5 - picks.length).forEach(function () {
        pickRow.appendChild(el("span", "w-chip w-chip--empty", "?"));
      });
      root.appendChild(pickRow);

      root.appendChild(el("div", "w-panel w-mono w-small", lastMsg));

      var ctrlA = el("div", "w-row");
      var pickBtn = button("1個選ぶ", "w-btn w-btn--primary", function () {
        var rest = candidates.filter(function (c) { return !c.picked; });
        var i = Math.floor(Math.random() * rest.length);
        rest[i].picked = true;
        picks.push(rest[i].v);
        lastMsg = "Random.int 0 " + (rest.length - 1) + " → " + i +
          "  … 残り" + rest.length + "個の" + i + "番目(値 " + rest[i].v + ")を選び、候補から除外。再帰で pick " + (5 - picks.length) + " へ。";
        if (picks.length === 5) lastMsg += "  n が 0 になったので Random.constant [] で終端。";
        render();
      });
      pickBtn.disabled = picks.length >= 5;
      ctrlA.appendChild(pickBtn);
      ctrlA.appendChild(button("リセット", "w-btn", function () {
        candidates.forEach(function (c) { c.picked = false; });
        picks = [];
        lastMsg = "B列の候補15個から、重複なしで5個選びます。";
        render();
      }));
      root.appendChild(ctrlA);

      root.appendChild(el("h4", "w-h", "B. generator を丸ごと実行(5列ぶん + 行優先変換)"));
      var ctrlB = el("div", "w-row");
      ctrlB.appendChild(button(card ? "もう1枚生成" : "カードを丸ごと生成", "w-btn w-btn--primary", function () {
        card = generateCard();
        render();
      }));
      root.appendChild(ctrlB);

      if (card) {
        var head = el("div", "w-grid w-grid--head");
        ["B", "I", "N", "G", "O"].forEach(function (l) {
          head.appendChild(el("div", "w-collabel", l));
        });
        root.appendChild(head);
        var grid = el("div", "w-grid");
        card.forEach(function (v, i) {
          grid.appendChild(el("div", "w-cell w-cell--static w-col" + (i % 5), String(v)));
        });
        root.appendChild(grid);
        root.appendChild(el("div", "w-panel w-small " + (checkCard(card) ? "w-panel--ok" : "w-panel--err"),
          checkCard(card)
            ? "検証OK: 25マス / 各列が正しい範囲(B:1-15 … O:61-75) / 列内重複なし — Verify.elm と同じチェックです"
            : "検証NG(バグ発見!)"));
      }
    }
    render();
  }

  /* ================= 09 判定プレイグラウンド ================= */

  function initJudge(body) {
    var punched = emptyPunched();
    var root = el("div");
    body.appendChild(root);
    var flashTimer = null;

    var PRESETS = [
      ["全消し", []],
      ["リーチ", [0, 1, 2, 3]],
      ["ダブルリーチ", [0, 1, 2, 3, 5, 6, 7, 8]],
      ["ビンゴ", [4, 8, 12, 16, 20]],
      ["Wビンゴ", [0, 1, 2, 3, 4, 5, 10, 15, 20]]
    ];

    function render(flashLine) {
      root.textContent = "";
      var st = judgeStatus(punched);

      var top = el("div", "w-row");
      top.appendChild(statusBadge(st));
      top.appendChild(el("span", "w-dim w-small", "Judge.status punched の結果(タップのたびに再計算)"));
      root.appendChild(top);

      var cols = el("div", "w-cols");

      var left = el("div");
      var grid = el("div", "w-grid");
      range(25).forEach(function (i) {
        var cls = "w-cell" + (punched[i] ? " w-cell--on" : "");
        if (flashLine && flashLine.indexOf(i) >= 0) cls += " w-cell--flash";
        grid.appendChild(button(String(i), cls, function () {
          punched[i] = !punched[i];
          render();
        }));
      });
      left.appendChild(grid);
      var presets = el("div", "w-row");
      PRESETS.forEach(function (p) {
        presets.appendChild(button(p[0], "w-btn w-btn--sm", function () {
          punched = emptyPunched();
          p[1].forEach(function (i) { punched[i] = true; });
          render();
        }));
      });
      left.appendChild(presets);
      cols.appendChild(left);

      var right = el("div");
      right.appendChild(el("div", "w-dim w-small", "12ラインの開栓数(行をタップで対象マスを表示):"));
      var list = el("div", "w-lines");
      LINES.forEach(function (line, li) {
        var cnt = st.counts[li];
        var cls = "w-line-row" + (cnt === 5 ? " w-line-row--bingo" : cnt === 4 ? " w-line-row--reach" : "");
        var row = button("", cls, function () {
          if (flashTimer) clearTimeout(flashTimer);
          render(line);
          flashTimer = setTimeout(function () { render(); }, 1200);
        });
        row.appendChild(el("span", "nm", LINE_NAMES[li]));
        range(5).forEach(function (d) {
          row.appendChild(el("span", "w-dot" + (d < cnt ? " w-dot--on" : "")));
        });
        row.appendChild(el("span", "w-mono w-small", cnt + "/5"));
        list.appendChild(row);
      });
      right.appendChild(list);
      cols.appendChild(right);

      root.appendChild(cols);
    }
    render();
  }

  /* ================= 10 デコーダ実験室 ================= */

  function initDecoder(body) {
    var root = el("div");
    body.appendChild(root);

    function sampleSaved() {
      var punched = emptyPunched();
      [0, 7, 12].forEach(function (i) { punched[i] = true; });
      return { version: 1, createdAt: "2026-07-06T12:00:00Z", grid: generateCard(), punched: punched };
    }

    var PRESETS = [
      ["正常データ", function () { return JSON.stringify(sampleSaved(), null, 1); }],
      ["version: 2", function () { var s = sampleSaved(); s.version = 2; return JSON.stringify(s, null, 1); }],
      ["gridが24個", function () { var s = sampleSaved(); s.grid = s.grid.slice(0, 24); return JSON.stringify(s, null, 1); }],
      ["punchedが文字列", function () { var s = sampleSaved(); s.punched = "全部開いてるよ"; return JSON.stringify(s, null, 1); }],
      ["createdAt欠落", function () { var s = sampleSaved(); delete s.createdAt; return JSON.stringify(s, null, 1); }],
      ["壊れたJSON", function () { return '{"version": 1, "grid": ['; }]
    ];

    var tabs = el("div", "w-row");
    var ta = el("textarea", "w-json");
    ta.value = PRESETS[0][1]();
    ta.setAttribute("aria-label", "検証するJSON");
    ta.spellcheck = false;
    PRESETS.forEach(function (p) {
      tabs.appendChild(button(p[0], "w-btn w-btn--sm", function () {
        ta.value = p[1]();
        out.textContent = "";
      }));
    });
    root.appendChild(tabs);
    root.appendChild(ta);

    var ctrl = el("div", "w-row");
    ctrl.appendChild(button("デコード実行", "w-btn w-btn--primary", run));
    root.appendChild(ctrl);

    var out = el("div");
    root.appendChild(out);

    function evaluate(text) {
      var gates = [];
      function gate(name, ok, msg) {
        gates.push({ name: name, ok: ok, msg: msg });
        return ok;
      }
      var v;
      try {
        v = JSON.parse(text);
        gate("JSONとしてパース(グルーJS相当)", true);
      } catch (e) {
        gate("JSONとしてパース(グルーJS相当)", false, "パース失敗 → try/catch で null → decoder には null が渡り Err");
        return { gates: gates, ok: false, err: "null をデコード → Err" };
      }
      if (v === null || typeof v !== "object" || Array.isArray(v)) {
        gate("オブジェクトである", false, "オブジェクトではない");
        return { gates: gates, ok: false, err: "Expecting an OBJECT" };
      }
      gate("オブジェクトである", true);
      if (typeof v.version !== "number") {
        gate("version フィールド(Int)", false, "version が無い/数値でない");
        return { gates: gates, ok: false, err: 'Expecting an INT at "version"' };
      }
      gate("version フィールド(Int)", true);
      if (v.version !== 1) {
        gate("version == 1", false);
        return { gates: gates, ok: false, err: "未対応の保存バージョンです: " + v.version };
      }
      gate("version == 1", true);
      var typesOk =
        typeof v.createdAt === "string" &&
        Array.isArray(v.grid) && v.grid.every(function (x) { return typeof x === "number"; }) &&
        Array.isArray(v.punched) && v.punched.every(function (x) { return typeof x === "boolean"; });
      if (!typesOk) {
        gate("createdAt:String / grid:Array Int / punched:Array Bool", false);
        var why = typeof v.createdAt !== "string" ? 'createdAt が STRING でない'
          : !Array.isArray(v.grid) || !v.grid.every(function (x) { return typeof x === "number"; }) ? '"grid" が Int の配列でない'
          : '"punched" が Bool の配列でない';
        return { gates: gates, ok: false, err: why };
      }
      gate("createdAt:String / grid:Array Int / punched:Array Bool", true);
      if (v.grid.length !== 25 || v.punched.length !== 25) {
        var bad = v.grid.length !== 25 ? v.grid.length : v.punched.length;
        gate("exactLength 25(grid・punched)", false);
        return { gates: gates, ok: false, err: "長さが 25 であるべきところ " + bad + " でした" };
      }
      gate("exactLength 25(grid・punched)", true);
      var opened = v.punched.filter(Boolean).length;
      return { gates: gates, ok: true, summary: "Ok Saved — 開いたマス " + opened + " 個 / createdAt " + v.createdAt + " のカードとして再開" };
    }

    function run() {
      out.textContent = "";
      var res = evaluate(ta.value);
      var list = el("div", "w-panel");
      res.gates.forEach(function (g) {
        var row = el("div", "w-gate " + (g.ok ? "w-gate--pass" : "w-gate--fail"));
        row.appendChild(el("span", "ic", g.ok ? "✓" : "✗"));
        row.appendChild(el("span", null, g.name));
        list.appendChild(row);
        if (!g.ok && g.msg) list.appendChild(el("div", "w-dim w-small", "　" + g.msg));
      });
      out.appendChild(list);
      if (res.ok) {
        var okp = el("div", "w-panel w-panel--ok");
        okp.appendChild(el("div", "w-mono", res.summary));
        okp.appendChild(el("div", "w-dim w-small", "→ init は Ok の道: 同じカードを復元して Cmd.none"));
        out.appendChild(okp);
      } else {
        var errp = el("div", "w-panel w-panel--err");
        errp.appendChild(el("div", "w-mono", "Err: " + res.err));
        errp.appendChild(el("div", "w-dim w-small", "→ init は Err の道: 新規カード発行にフォールバック(クラッシュしない)"));
        out.appendChild(errp);
      }
    }
  }

  /* ================= 11 タップの一生インスペクタ ================= */

  function initLifecycle(body) {
    var card = generateCard();
    var punched = emptyPunched();
    var animating = false;
    var root = el("div");
    body.appendChild(root);

    var badgeWrap = el("div", "w-row");
    root.appendChild(badgeWrap);

    var cols = el("div", "w-cols");
    root.appendChild(cols);
    var left = el("div");
    var gridWrap = el("div");
    left.appendChild(gridWrap);
    var ctrl = el("div", "w-row");
    ctrl.appendChild(button("新しいカードにリセット(ResetConfirmed相当)", "w-btn w-btn--sm", function () {
      if (animating) return;
      card = generateCard();
      punched = emptyPunched();
      renderBoard();
      renderSteps([], -1);
      jsonPanel.textContent = "(まだ保存されていません)";
    }));
    left.appendChild(ctrl);
    cols.appendChild(left);

    var right = el("div");
    right.appendChild(el("div", "w-dim w-small", "タップ1回で起きること:"));
    var stepsWrap = el("div", "w-steps");
    right.appendChild(stepsWrap);
    right.appendChild(el("div", "w-dim w-small", "saveState で送られる JSON(要約):"));
    var jsonPanel = el("div", "w-panel w-mono w-small", "(まだ保存されていません)");
    right.appendChild(jsonPanel);
    cols.appendChild(right);

    function renderBoard() {
      badgeWrap.textContent = "";
      var st = judgeStatus(punched);
      badgeWrap.appendChild(statusBadge(st));
      badgeWrap.appendChild(el("span", "w-dim w-small", "celebrating は「非ビンゴ→ビンゴ」の瞬間だけ true"));

      gridWrap.textContent = "";
      var grid = el("div", "w-grid");
      card.forEach(function (v, i) {
        var cls = "w-cell" + (punched[i] ? " w-cell--on" : "");
        grid.appendChild(button(String(v), cls, function () { tap(i); }));
      });
      gridWrap.appendChild(grid);
    }

    function renderSteps(texts, active) {
      stepsWrap.textContent = "";
      var defs = texts.length ? texts : [
        "Msg 発生: CellTapped …",
        "update: 判定の before / after を計算",
        "新Model: punched を差し替え",
        "Cmd: saveState(JSON) → JS → localStorage",
        "view 再描画: マスとステータスが更新"
      ];
      defs.forEach(function (t, i) {
        var cls = "w-step" + (i === active ? " w-step--active" : active < 0 || i > active ? " w-step--future" : " w-step--done");
        var row = el("div", cls);
        row.appendChild(el("span", "no", String(i + 1)));
        row.appendChild(el("span", "w-small", t));
        stepsWrap.appendChild(row);
      });
    }

    function jsonSummary(p) {
      var opened = p.filter(Boolean).length;
      return '{ "version": 1, "createdAt": "2026-07-06T12:00:00Z",\n  "grid": [' +
        card.slice(0, 4).join(", ") + ", …全25個],\n  \"punched\": [true×" + opened + " / false×" + (25 - opened) + "] }";
    }

    function tap(i) {
      if (animating) return;
      animating = true;
      var before = judgeStatus(punched);
      var next = punched.slice();
      next[i] = !next[i];
      var after = judgeStatus(next);
      var became = before.kind !== "bingo" && after.kind === "bingo";
      var texts = [
        "Msg 発生: CellTapped " + i + "(数字 " + card[i] + " のマス)",
        "update: statusBefore = " + statusText(before) + " → statusAfter = " + statusText(after) +
          " / becameBingo = " + (became ? "True" : "False"),
        "新Model: punched[" + i + "] を反転" + (became ? ", celebrating = True 🎉" : ", celebrating = False"),
        "Cmd: saveState(下のJSON) → subscribe → localStorage.setItem",
        "view 再描画: マス" + (next[i] ? "が開き" : "が閉じ") + "、ステータスは「" + statusText(after) + "」に"
      ];
      texts.forEach(function (t, s) {
        setTimeout(function () {
          renderSteps(texts, s);
          if (s === 3) jsonPanel.textContent = jsonSummary(next);
          if (s === texts.length - 1) {
            punched = next;
            renderBoard();
            animating = false;
          }
        }, 550 * s);
      });
    }

    renderBoard();
    renderSteps([], -1);
  }

  /* ================= 初期化 ================= */

  var WIDGETS = {
    "pipeline": initPipeline,
    "maybe": initMaybe,
    "grid-index": initGridIndex,
    "tea-sim": initTeaSim,
    "ports-seq": initPortsSeq,
    "card-gen": initCardGen,
    "judge-playground": initJudge,
    "decoder-lab": initDecoder,
    "lifecycle": initLifecycle
  };

  Array.prototype.forEach.call(document.querySelectorAll("[data-widget]"), function (node) {
    var init = WIDGETS[node.getAttribute("data-widget")];
    var bodyEl = node.querySelector(".widget__body");
    if (init && bodyEl) {
      try {
        init(bodyEl);
      } catch (e) {
        bodyEl.appendChild(el("p", "w-dim", "ウィジェットの初期化に失敗しました: " + e.message));
      }
    }
  });
})();
