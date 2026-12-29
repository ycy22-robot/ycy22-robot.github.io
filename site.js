/* ==========================================================================
   Changyu Yue — Personal Research Homepage Interactive Controller
   Pure vanilla JS, zero external dependencies
   ========================================================================== */

const SITE_CONFIG = {
  // Single-flag blind-review gate: flip to false to hide ongoing working manuscripts
  SHOW_WORKING_PREPRINTS: true,
  DEFAULT_LANG: "en"
};

const BIBTEX_ENTRIES = {
  yue2026modeling: `@article{yue2026modeling,
  title   = {Modeling and mechanism analysis of robotic grinding with tilted flexible discs on curved surfaces},
  author  = {Yue, Changyu and Han, Jihui and Liu, Bokai and Liu, Boming and Guan, Liwen},
  journal = {Journal of Manufacturing Processes},
  volume  = {172},
  pages   = {1272--1288},
  year    = {2026},
  doi     = {10.1016/j.jmapro.2026.06.017}
}`,
  yue2025stewart: `@article{yue2025stewart,
  title   = {Accurate and robust state estimation for Stewart platform via error state Kalman filter with IMU and leg length fusion},
  author  = {Yue, Changyu and Liu, Jinzheng and Guan, Liwen},
  journal = {Mechanism and Machine Theory},
  volume  = {218},
  pages   = {106297},
  year    = {2025},
  doi     = {10.1016/j.mechmachtheory.2025.106297}
}`,
  yue2026icmae: `@inproceedings{yue2026icmae,
  title     = {Contact Model Assisted Force Tracking Control for Robotic Grinding on Curved Surfaces},
  author    = {Yue, Changyu and Guan, Liwen},
  booktitle = {Proceedings of the 17th IEEE International Conference on Mechanical and Aerospace Engineering (ICMAE)},
  pages     = {263--268},
  year      = {2026},
  doi       = {10.1109/ICMAE70752.2026.11709391},
  note      = {Best Paper Award and Best Oral Presentation}
}`,
  yue2026redundancy: `@article{yue2026redundancy,
  title   = {Redundancy optimization for robotic grinding on complex surfaces via hierarchical dynamic programming},
  author  = {Yue, Changyu and Liu, Boming and Liu, Bokai and Guan, Liwen},
  journal = {Machines},
  volume  = {14},
  number  = {5},
  pages   = {473},
  year    = {2026},
  doi     = {10.3390/machines14050473}
}`,
  yue2025pinn: `@article{yue2025pinn,
  title   = {Grinding surface roughness prediction model based on physics-informed neural networks},
  author  = {Yue, Changyu and Liu, Bokai and Guan, Liwen and Li, Zhiyong and Yao, Yanbin},
  journal = {Journal of Tsinghua University (Science and Technology)},
  volume  = {65},
  number  = {11},
  pages   = {2324--2333},
  year    = {2025},
  doi     = {10.16511/j.cnki.qhdxxb.2025.21.029}
}`
};

(function initSite() {
  const html = document.documentElement;

  function detectInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const q = (params.get("lang") || "").toLowerCase();
    if (q === "en" || q === "zh") return q;
    try {
      const saved = localStorage.getItem("ycy_lang");
      if (saved === "en" || saved === "zh") return saved;
    } catch (_) {}
    return SITE_CONFIG.DEFAULT_LANG;
  }

  function applyLang(lang, updateUrl) {
    const valid = lang === "zh" ? "zh" : "en";
    html.setAttribute("data-lang", valid);
    html.setAttribute("lang", valid === "zh" ? "zh-CN" : "en");
    try {
      localStorage.setItem("ycy_lang", valid);
    } catch (_) {}

    const body = document.body;
    if (body) {
      const nextTitle = body.getAttribute(valid === "zh" ? "data-title-zh" : "data-title-en");
      if (nextTitle) document.title = nextTitle;
    }

    document.querySelectorAll("[data-set-lang]").forEach((btn) => {
      const isMatch = btn.getAttribute("data-set-lang") === valid;
      btn.classList.toggle("active", isMatch);
      btn.setAttribute("aria-pressed", String(isMatch));
    });

    if (updateUrl && window.history && window.history.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set("lang", valid);
      window.history.replaceState({}, "", url.toString());
    }
  }

  function applyPreprintGate() {
    if (!SITE_CONFIG.SHOW_WORKING_PREPRINTS) {
      document.querySelectorAll("[data-preprint-gate]").forEach((el) => {
        el.setAttribute("data-preprint-hidden", "true");
      });
    }
  }

  function initTabs() {
    document.querySelectorAll("[data-tabs]").forEach((container) => {
      const buttons = container.querySelectorAll("[data-tab-btn]");
      const panels = container.querySelectorAll("[data-tab-panel]");
      buttons.forEach((btn) => {
        btn.addEventListener("click", () => {
          const target = btn.getAttribute("data-tab-btn");
          buttons.forEach((b) => {
            const on = b === btn;
            b.classList.toggle("active", on);
            b.setAttribute("aria-selected", String(on));
          });
          panels.forEach((panel) => {
            const on = panel.getAttribute("data-tab-panel") === target;
            panel.classList.toggle("active", on);
            if (!on) {
              panel.querySelectorAll("video").forEach((v) => {
                try { v.pause(); } catch (_) {}
              });
            }
          });
        });
      });
    });
  }

  function ensureModals() {
    let bibModal = document.getElementById("bib-modal");
    if (!bibModal) {
      bibModal = document.createElement("div");
      bibModal.id = "bib-modal";
      bibModal.className = "modal-backdrop";
      bibModal.innerHTML = `
        <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="bib-modal-title">
          <div class="modal-head">
            <h4 id="bib-modal-title">BibTeX Citation</h4>
            <button type="button" class="modal-close" data-close-modal>ESC / Close</button>
          </div>
          <div class="modal-body">
            <pre class="bib-pre" id="bib-modal-code"></pre>
            <div style="display:flex;align-items:center;gap:10px;justify-content:flex-end;">
              <span id="bib-copy-status" style="font-size:12.5px;color:#047857;font-weight:600;"></span>
              <button type="button" class="btn btn-primary btn-sm" id="bib-copy-btn">Copy BibTeX</button>
            </div>
          </div>
        </div>`;
      document.body.appendChild(bibModal);
    }

    let lightbox = document.getElementById("img-lightbox");
    if (!lightbox) {
      lightbox = document.createElement("div");
      lightbox.id = "img-lightbox";
      lightbox.className = "modal-backdrop";
      lightbox.innerHTML = `
        <div class="lightbox-box" role="dialog" aria-modal="true">
          <img id="lightbox-img" src="" alt="">
          <div class="lightbox-bar">
            <span id="lightbox-cap"></span>
            <button type="button" class="modal-close" data-close-modal>Close</button>
          </div>
        </div>`;
      document.body.appendChild(lightbox);
    }

    function closeAll() {
      bibModal.classList.remove("open");
      lightbox.classList.remove("open");
    }

    [bibModal, lightbox].forEach((m) => {
      m.addEventListener("click", (e) => {
        if (e.target === m || e.target.hasAttribute("data-close-modal")) closeAll();
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAll();
    });

    const copyBtn = document.getElementById("bib-copy-btn");
    const copyStatus = document.getElementById("bib-copy-status");
    const bibCode = document.getElementById("bib-modal-code");

    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        const text = bibCode.textContent || "";
        const done = () => {
          const isZh = html.getAttribute("data-lang") === "zh";
          copyStatus.textContent = isZh ? "已复制到剪贴板" : "Copied to clipboard";
          setTimeout(() => { copyStatus.textContent = ""; }, 2200);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
        } else {
          fallbackCopy(text, done);
        }
      });
    }

    function fallbackCopy(str, cb) {
      const ta = document.createElement("textarea");
      ta.value = str;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (_) {}
      document.body.removeChild(ta);
      cb();
    }

    document.querySelectorAll("[data-bib-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-bib-key");
        const entry = BIBTEX_ENTRIES[key];
        if (!entry) return;
        bibCode.textContent = entry;
        copyStatus.textContent = "";
        bibModal.classList.add("open");
      });
    });

    document.querySelectorAll("img[data-lightbox], img.fig-img").forEach((img) => {
      img.addEventListener("click", () => {
        const lbImg = document.getElementById("lightbox-img");
        const lbCap = document.getElementById("lightbox-cap");
        lbImg.src = img.getAttribute("src") || "";
        lbImg.alt = img.getAttribute("alt") || "";
        const isZh = html.getAttribute("data-lang") === "zh";
        const cap =
          img.getAttribute(isZh ? "data-cap-zh" : "data-cap-en") ||
          img.getAttribute("alt") ||
          "";
        lbCap.textContent = cap;
        lightbox.classList.add("open");
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    applyPreprintGate();
    applyLang(detectInitialLang(), false);

    document.querySelectorAll("[data-set-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyLang(btn.getAttribute("data-set-lang"), true);
      });
    });

    initTabs();
    ensureModals();
  });
})();
