(function () {
  const themeBtn = document.getElementById("theme-toggle");
  const savedTheme = localStorage.getItem("autoship-theme");
  if (savedTheme) {
    document.documentElement.setAttribute("data-theme", savedTheme);
  }
  themeBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("autoship-theme", next);
  });

  function showError(msg) {
    const el = document.getElementById("error-banner");
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function statusClass(result) {
    const r = String(result || "").toLowerCase();
    if (r === "success" || r === "ok") return "ok";
    if (r === "failure" || r === "failed" || r === "error") return "fail";
    return "warn";
  }

  function metricRow(label, value) {
    const row = document.createElement("div");
    row.className = "metric-row";
    const l = document.createElement("span");
    l.className = "muted";
    l.textContent = label;
    const v = document.createElement("strong");
    v.textContent = value === null || value === undefined ? "—" : String(value);
    row.append(l, v);
    return row;
  }

  function setLink(id, url) {
    const el = document.getElementById(id);
    if (url) {
      el.href = url;
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
  }

  let liveHealthUrl = "";

  async function checkLiveHealth() {
    const dot = document.getElementById("health-dot");
    const statusEl = document.getElementById("health-status");
    const latencyEl = document.getElementById("health-latency");
    const metaEl = document.getElementById("health-meta");

    if (!liveHealthUrl) {
      dot.className = "dot dot-unknown";
      statusEl.textContent = "Unconfigured";
      latencyEl.textContent = "";
      metaEl.textContent = "Live site URL not yet published in status.json";
      return;
    }

    const start = performance.now();
    try {
      const res = await fetch(liveHealthUrl, { cache: "no-store" });
      const ms = Math.round(performance.now() - start);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.json();
      dot.className = "dot dot-up";
      statusEl.textContent = "UP";
      latencyEl.textContent = `${ms} ms`;
      metaEl.textContent = `Version: ${body.version || "unknown"} • Checked ${new Date().toLocaleTimeString()}`;
    } catch (err) {
      const ms = Math.round(performance.now() - start);
      dot.className = "dot dot-down";
      statusEl.textContent = "DOWN / Unreachable";
      latencyEl.textContent = `${ms} ms`;
      metaEl.textContent = `Failed to reach ${liveHealthUrl} (${err.message})`;
    }
  }

  function renderStatus(data) {
    document.getElementById("generated-at").textContent =
      `Last updated: ${data.generatedAt || "—"}`;

    document.getElementById("version-sha").textContent = data.version?.sha || "—";
    document.getElementById("version-message").textContent = data.version?.message || "—";
    document.getElementById("version-meta").textContent =
      `${data.version?.author || "—"} • ${data.version?.deployedAt || "—"}`;

    const runBadge = document.getElementById("run-summary");
    runBadge.textContent = `${data.run?.result || "unknown"}${data.rolledBack ? " (rolled back)" : ""}`;
    runBadge.className = `badge ${statusClass(data.run?.result)}`;

    const liveSite = data.links?.liveSite || "";
    setLink("link-live", liveSite);
    setLink("link-repo", data.links?.repository || "");
    setLink("link-run", data.run?.url || "");

    if (liveSite) {
      liveHealthUrl = `${liveSite.replace(/\/+$/, "")}/api/health`;
    }

    const stagesEl = document.getElementById("stages-list");
    stagesEl.replaceChildren();
    for (const s of data.stages || []) {
      const pill = document.createElement("div");
      pill.className = "stage-pill";
      const name = document.createElement("span");
      name.textContent = s.name;
      const res = document.createElement("strong");
      res.className = statusClass(s.result);
      res.textContent = s.result || "—";
      pill.append(name, res);
      stagesEl.appendChild(pill);
    }

    const secEl = document.getElementById("security-summary");
    secEl.replaceChildren(
      metricRow("Critical", data.security?.critical),
      metricRow("High", data.security?.high),
      metricRow("Medium", data.security?.medium),
      metricRow("Low", data.security?.low),
    );

    const testsEl = document.getElementById("tests-summary");
    testsEl.replaceChildren(
      metricRow("Passed", data.tests?.passed),
      metricRow("Failed", data.tests?.failed),
      metricRow(
        "Coverage",
        data.tests?.coveragePct !== null && data.tests?.coveragePct !== undefined
          ? `${data.tests.coveragePct}%`
          : "—",
      ),
    );

    const lhEl = document.getElementById("lighthouse-summary");
    const fmtScore = (n) => (typeof n === "number" ? Math.round(n * 100) : "—");
    lhEl.replaceChildren(
      metricRow("Performance", fmtScore(data.lighthouse?.performance)),
      metricRow("Accessibility", fmtScore(data.lighthouse?.accessibility)),
      metricRow("Best Practices", fmtScore(data.lighthouse?.bestPractices)),
      metricRow("SEO", fmtScore(data.lighthouse?.seo)),
    );

    const histBody = document.getElementById("history-body");
    histBody.replaceChildren();
    for (const h of data.history || []) {
      const tr = document.createElement("tr");
      const tdSha = document.createElement("td");
      tdSha.className = "mono";
      tdSha.textContent = h.sha || "—";
      const tdRes = document.createElement("td");
      tdRes.className = statusClass(h.result);
      tdRes.textContent = h.result || "—";
      const tdRb = document.createElement("td");
      tdRb.textContent = h.rolledBack ? "Yes" : "No";
      const tdAt = document.createElement("td");
      tdAt.className = "muted";
      tdAt.textContent = h.at || "—";
      tr.append(tdSha, tdRes, tdRb, tdAt);
      histBody.appendChild(tr);
    }
  }

  async function init() {
    try {
      const res = await fetch("./status.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      renderStatus(data);
    } catch (err) {
      showError(`Could not load status.json (${err.message}). Run the CI/CD pipeline to publish status data.`);
    }
    await checkLiveHealth();
    setInterval(checkLiveHealth, 30000);
  }

  init();
})();
