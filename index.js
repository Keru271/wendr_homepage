(() => {
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (t) => {
    const x = clamp(t);
    return x * x * (3 - 2 * x);
  };

  const hexToRgb = (hex) => {
    const h = hex.replace("#", "");
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  const mixRgb = (a, b, t) => [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];

  // Palette used by JS
  const RGB_WHITE = [255, 255, 255];
  const RGB_NAVY = hexToRgb("#0b1d3a");
  const RGB_HL = hexToRgb("#5b7cf0");
  const RGB_REVEAL_BLUE = hexToRgb("#3f7cff");
  const RGB_DARK_GHOST = hexToRgb("#5c6f92");
  const RGB_DARK_ACCENT = hexToRgb("#8fe6f4");
  const RGB_BOWL_CORE = hexToRgb("#8fd5f1");
  const RGB_BOWL_RIM = hexToRgb("#d2daff");

  // 1. Split text blocks into per-character spans (preserving word wrap & <br>)
  function splitChars(el) {
    if (!el) return [];
    const chars = [];
    const walk = (node, inHl) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        const parts = node.textContent.split(/(\s+)/);
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
          } else {
            const w = document.createElement("span");
            w.className = "w";
            for (const ch of part) {
              const s = document.createElement("span");
              s.className = "c";
              s.textContent = ch;
              s._hl = inHl;
              w.appendChild(s);
              chars.push(s);
            }
            frag.appendChild(w);
          }
        }
        return frag;
      }
      if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.tagName === "BR") {
          return document.createElement("br");
        }
        const nextHl = inHl || node.classList.contains("hl");
        const clone = document.createElement(node.tagName.toLowerCase());
        if (node.className) clone.className = node.className;
        for (const child of Array.from(node.childNodes)) {
          clone.appendChild(walk(child, nextHl));
        }
        return clone;
      }
      return document.createDocumentFragment();
    };

    const next = document.createDocumentFragment();
    for (const child of Array.from(el.childNodes)) {
      next.appendChild(walk(child, false));
    }
    el.innerHTML = "";
    el.appendChild(next);
    return chars;
  }

  function paint(chars, p, spread, finalRgb, accentRgb, ghostRgb) {
    const n = chars.length || 1;
    for (let i = 0; i < n; i++) {
      const ch = chars[i];
      const t = clamp((p * (1 + spread) - i / n) / spread);

      if (t <= 0) {
        ch.style.opacity = "0";
        ch.style.color = `rgba(${ghostRgb[0]},${ghostRgb[1]},${ghostRgb[2]},0)`;
        ch.style.filter = "blur(8px)";
      } else if (t < 0.35) {
        const k = t / 0.35;
        const blur = 8 - 6.5 * k;
        ch.style.opacity = k.toFixed(3);
        ch.style.color = `rgb(${ghostRgb[0]},${ghostRgb[1]},${ghostRgb[2]})`;
        ch.style.filter = `blur(${blur.toFixed(2)}px)`;
      } else if (t < 0.7) {
        const k = (t - 0.35) / 0.35;
        const blur = 1.5 * (1 - k);
        const col = mixRgb(ghostRgb, accentRgb, k);
        ch.style.opacity = "1";
        ch.style.color = `rgb(${col[0]},${col[1]},${col[2]})`;
        ch.style.filter = blur > 0.02 ? `blur(${blur.toFixed(2)}px)` : "none";
      } else {
        const k = (t - 0.7) / 0.3;
        const target = ch._hl ? RGB_HL : finalRgb;
        const col = mixRgb(accentRgb, target, k);
        ch.style.opacity = "1";
        ch.style.color = `rgb(${col[0]},${col[1]},${col[2]})`;
        ch.style.filter = "none";
      }
    }
  }

  const h1El = document.getElementById("h1");
  const stmtEl = document.getElementById("stmt");
  const h2El = document.getElementById("h2");
  const navEl = document.getElementById("nav");
  const splitEl = document.getElementById("split");
  const rowEl = document.getElementById("row");
  const shipEl = document.getElementById("ship");
  const canvas = document.getElementById("bg");
  const ctx = canvas ? canvas.getContext("2d") : null;

  const h1Chars = splitChars(h1El);
  const stmtChars = splitChars(stmtEl);
  const h2Chars = splitChars(h2El);

  // Paint all blocks at p=0 initially
  paint(h1Chars, 0, 0.35, RGB_NAVY, RGB_REVEAL_BLUE, RGB_WHITE);
  paint(stmtChars, 0, 0.16, RGB_NAVY, RGB_REVEAL_BLUE, RGB_WHITE);
  paint(h2Chars, 0, 0.35, RGB_WHITE, RGB_DARK_ACCENT, RGB_DARK_GHOST);

  // 2. Bowl glow scroll table & renderer (96x60)
  const KEYS = [
    [0.0, 0.3, 0.34, 0.22],
    [0.03, 0.45, 0.38, 0.26],
    [0.08, 0.65, 0.38, 0.22],
    [0.18, 0.8, 0.38, 0.22],
    [0.4, 0.95, 0.38, 0.19],
    [0.66, 1.05, 0.46, 0.16],
    [0.87, 1.05, 0.66, 0.13],
    [1.15, 1.1, 0.9, 0.1],
    [1.43, 1.3, 1.6, 0.1],
    [1.8, 2.4, 3.0, 0.1],
  ];

  function sampleBowlKeys(q) {
    if (q <= KEYS[0][0]) {
      return { tip: KEYS[0][1], half: KEYS[0][2], soft: KEYS[0][3] };
    }
    const last = KEYS[KEYS.length - 1];
    if (q >= last[0]) {
      return { tip: last[1], half: last[2], soft: last[3] };
    }
    for (let i = 0; i < KEYS.length - 1; i++) {
      const a = KEYS[i];
      const b = KEYS[i + 1];
      if (q >= a[0] && q <= b[0]) {
        const t = (q - a[0]) / (b[0] - a[0]);
        return {
          tip: lerp(a[1], b[1], t),
          half: lerp(a[2], b[2], t),
          soft: lerp(a[3], b[3], t),
        };
      }
    }
    return { tip: KEYS[0][1], half: KEYS[0][2], soft: KEYS[0][3] };
  }

  const cur = { tip: -0.3, half: 0.3, soft: 0.1 };
  const tgt = { tip: 0.3, half: 0.34, soft: 0.22 };

  const W = 96;
  const H = 60;
  const imgData = ctx ? ctx.createImageData(W, H) : null;
  const CX = new Float32Array(48);
  const CY = new Float32Array(48);

  function distToSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    let u = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    if (u < 0) u = 0;
    else if (u > 1) u = 1;
    const cx = ax + u * dx - px;
    const cy = ay + u * dy - py;
    return Math.sqrt(cx * cx + cy * cy);
  }

  function drawBowl(t) {
    if (!ctx || !imgData) return;
    const aspect = (window.innerWidth || 1440) / Math.max(window.innerHeight || 900, 1);
    const tipD = cur.tip + Math.sin(t * 0.00033 + 1.3) * 0.02;
    const halfD = cur.half + Math.sin(t * 0.0005) * 0.015;
    const soft = Math.max(cur.soft, 0.02);

    // Taper rounding during intro below tip=0 so initial state at tip=-0.3 is pure white
    const rnd = 0.25 * clamp((tipD + 0.3) / 0.3);

    const data = imgData.data;
    if (tipD <= -0.295) {
      data.fill(255);
      ctx.putImageData(imgData, 0, 0);
      return;
    }

    const useBand = tipD <= 0.02;
    if (!useBand) {
      for (let k = 0; k < 48; k++) {
        const u = k / 47;
        const yy = -0.3 + u * (tipD + 0.3);
        const ratio = Math.max(0, 1 - yy / tipD);
        CX[k] = halfD * aspect * Math.pow(ratio, 0.72);
        CY[k] = yy;
      }
    }

    for (let y = 0; y < H; y++) {
      const py = (y + 0.5) / H;
      for (let x = 0; x < W; x++) {
        const px = Math.abs((x + 0.5) / W - 0.5) * aspect;
        let d;
        let inside = false;

        if (useBand) {
          d = distToSeg(px, py, halfD * aspect, tipD, 0, tipD);
          inside = py < tipD && px < halfD * aspect;
        } else {
          d = 1e9;
          for (let k = 0; k < 47; k++) {
            const segD = distToSeg(px, py, CX[k], CY[k], CX[k + 1], CY[k + 1]);
            if (segD < d) d = segD;
          }
          if (py < tipD) {
            const wallX = halfD * aspect * Math.pow(Math.max(0, 1 - py / tipD), 0.72);
            if (px < wallX) inside = true;
          }
        }

        const sd = (inside ? -d : d) - rnd;
        const g = 1 - smoothstep((sd + soft) / (2 * soft));

        let r, gr, b;
        if (g <= 0) {
          r = 255;
          gr = 255;
          b = 255;
        } else if (g < 0.38) {
          const m = smoothstep(g / 0.38);
          r = Math.round(lerp(255, RGB_BOWL_RIM[0], m));
          gr = Math.round(lerp(255, RGB_BOWL_RIM[1], m));
          b = Math.round(lerp(255, RGB_BOWL_RIM[2], m));
        } else {
          const m = smoothstep((g - 0.38) / 0.62);
          r = Math.round(lerp(RGB_BOWL_RIM[0], RGB_BOWL_CORE[0], m));
          gr = Math.round(lerp(RGB_BOWL_RIM[1], RGB_BOWL_CORE[1], m));
          b = Math.round(lerp(RGB_BOWL_RIM[2], RGB_BOWL_CORE[2], m));
        }

        const idx = (y * W + x) * 4;
        data[idx] = r;
        data[idx + 1] = gr;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // 3. Scroll choreography
  function onScroll() {
    const ih = Math.max(window.innerHeight, 1);
    const q = window.scrollY / ih;

    // Bowl targets
    const k = sampleBowlKeys(q);
    tgt.tip = k.tip;
    tgt.half = k.half;
    tgt.soft = k.soft;

    // Statement rise & letter reveal
    const s = clamp((q - 0.69) / 0.74);
    const riseY = 0.205 * (1 - s) * (1 - s) * ih;
    if (stmtEl) {
      stmtEl.style.transform = `translateY(${riseY.toFixed(2)}px)`;
    }

    const p = clamp((q - 0.56) / 2.03);
    paint(stmtChars, p, 0.16, RGB_NAVY, RGB_REVEAL_BLUE, RGB_WHITE);

    if (navEl) {
      navEl.classList.toggle("on", p > 0.4);
    }

    // Dark split reveal, row & ship zoom
    if (splitEl) {
      const splitTop = splitEl.getBoundingClientRect().top;
      const p2 = clamp((0.8 - splitTop / ih) / 0.65);
      paint(h2Chars, p2, 0.35, RGB_WHITE, RGB_DARK_ACCENT, RGB_DARK_GHOST);
      if (rowEl) rowEl.classList.toggle("on", p2 > 0.92);
      if (shipEl) {
        const scale = 1.08 - 0.08 * clamp(1 - splitTop / ih);
        shipEl.style.transform = `scale(${scale.toFixed(4)})`;
      }
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  // 4. First animation frame: body.ready, intro + canvas loop
  let startTime = null;
  let introDone = false;

  function tick(now) {
    if (startTime === null) {
      startTime = now;
      document.body.classList.add("ready");
      onScroll();
    }

    const elapsed = (now - startTime) / 1000;

    // Hero headline reveal over 1.25s from load
    const h1p = clamp(elapsed / 1.25);
    if (elapsed <= 1.45) {
      paint(h1Chars, h1p, 0.35, RGB_NAVY, RGB_REVEAL_BLUE, RGB_WHITE);
    } else if (!h1El._paintedFull) {
      paint(h1Chars, 1, 0.35, RGB_NAVY, RGB_REVEAL_BLUE, RGB_WHITE);
      h1El._paintedFull = true;
    }

    // Bowl intro: 0.25s wait, 1.05s smoothstep to target
    if (!introDone) {
      onScroll();
      if (elapsed < 0.25) {
        cur.tip = -0.3;
        cur.half = 0.3;
        cur.soft = 0.1;
      } else {
        const ip = smoothstep((elapsed - 0.25) / 1.05);
        cur.tip = lerp(-0.3, tgt.tip, ip);
        cur.half = lerp(0.3, tgt.half, ip);
        cur.soft = lerp(0.1, tgt.soft, ip);
        if (elapsed >= 1.3) {
          introDone = true;
        }
      }
    } else {
      cur.tip += (tgt.tip - cur.tip) * 0.12;
      cur.half += (tgt.half - cur.half) * 0.12;
      cur.soft += (tgt.soft - cur.soft) * 0.12;
    }

    drawBowl(now);
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);

  // 5. Live Store Console Ticker Simulation
  const salesTickerEl = document.getElementById("live-sales-ticker");
  const feedListEl = document.getElementById("live-feed-list");
  let currentSales = 48920.0;

  if (salesTickerEl && feedListEl) {
    const samplePurchases = [
      { item: "Luxe Wool Overcoat", store: "luxe-atelier", location: "London, UK", amount: 320.0 },
      { item: "Mechanical Studio Keyboard", store: "mincom-tech", location: "Berlin, DE", amount: 165.0 },
      { item: "Artisan Ceramic Cup Set", store: "artisan-goods", location: "Kyoto, JP", amount: 84.0 },
      { item: "Wireless ANC Headphones", store: "nova-tech", location: "New York, US", amount: 249.0 },
      { item: "Minimalist Leather Backpack", store: "nova-horizon", location: "Toronto, CA", amount: 195.0 },
    ];

    setInterval(() => {
      const pick = samplePurchases[Math.floor(Math.random() * samplePurchases.length)];
      currentSales += pick.amount;
      salesTickerEl.textContent = `$${currentSales.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

      const newRow = document.createElement("div");
      newRow.className = "feed-row";
      newRow.innerHTML = `
        <div>
          <div>${pick.item}</div>
          <div class="feed-sub">${pick.store} • ${pick.location}</div>
        </div>
        <div class="feed-amt">+$${pick.amount.toFixed(2)}</div>
      `;

      if (feedListEl.children.length >= 3) {
        feedListEl.removeChild(feedListEl.lastElementChild);
      }
      feedListEl.insertBefore(newRow, feedListEl.firstChild);
    }, 4500);
  }

  // 6. Pricing Tier Switcher
  const switcherBtns = document.querySelectorAll(".switcher-btn");
  const priceFree = document.getElementById("price-free");
  const pricePro = document.getElementById("price-pro");
  const priceTeam = document.getElementById("price-team");
  const priceProSub = document.getElementById("price-pro-sub");
  const priceTeamSub = document.getElementById("price-team-sub");

  const pricingData = {
    monthly: {
      free: "$0",
      pro: "$29",
      team: "$199",
      proSub: "Billed monthly • Cancel anytime",
      teamSub: "Billed monthly for fleets",
    },
    annual: {
      free: "$0",
      pro: "$19",
      team: "$119",
      proSub: "$228 billed annually (Save 40%)",
      teamSub: "$1,428 billed annually (Save 40%)",
    },
    lifetime: {
      free: "$0",
      pro: "$299",
      team: "$999",
      proSub: "Pay once • Lifetime single license",
      teamSub: "Pay once • Lifetime fleet license",
    },
  };

  switcherBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      switcherBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const period = btn.getAttribute("data-period") || "monthly";
      const data = pricingData[period] || pricingData.monthly;

      if (priceFree) priceFree.textContent = data.free;
      if (pricePro) pricePro.textContent = data.pro;
      if (priceTeam) priceTeam.textContent = data.team;
      if (priceProSub) priceProSub.textContent = data.proSub;
      if (priceTeamSub) priceTeamSub.textContent = data.teamSub;
    });
  });

  // 7. Interactive FAQ Accordion
  const faqItems = document.querySelectorAll(".faq-item");
  faqItems.forEach((item) => {
    const question = item.querySelector(".faq-q");
    if (question) {
      question.addEventListener("click", () => {
        const isActive = item.classList.contains("active");
        faqItems.forEach((i) => i.classList.remove("active"));
        if (!isActive) {
          item.classList.add("active");
        }
      });
    }
  });

  // 8. Dynamic Production Link Rewriter for Cloud Deployments
  const isLocal = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  if (!isLocal) {
    const protocol = window.location.protocol;
    const host = window.location.host;
    document.querySelectorAll("a[href^='http://localhost:3000']").forEach((link) => {
      const original = link.getAttribute("href") || "";
      const path = original.replace("http://localhost:3000", "");
      link.setAttribute("href", `${protocol}//cms.${host.replace(/^www\./, "")}${path}`);
    });
  }
})();
