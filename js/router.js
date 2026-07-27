// Minimal hash router. Each route maps a path pattern (e.g. "/customers/:id")
// to a view module exporting an async render(container, params) function.

let routes = [];
let container = null;
let onNavigate = null; // called with the matched path, for nav-link highlighting

function compile(pattern) {
  const paramNames = [];
  const regexStr = pattern
    .split("/")
    .map((seg) => {
      if (seg.startsWith(":")) {
        paramNames.push(seg.slice(1));
        return "([^/]+)";
      }
      return seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  return { regex: new RegExp("^" + regexStr + "$"), paramNames };
}

export function registerRoutes(routeList) {
  routes = routeList.map((r) => ({ ...r, ...compile(r.path) }));
}

export function setContainer(containerEl) {
  container = containerEl;
}

export function onRouteChange(fn) {
  onNavigate = fn;
}

export function navigate(hashPath) {
  if (location.hash.slice(1) !== hashPath) {
    location.hash = hashPath;
  } else {
    handleRoute();
  }
}

function currentPath() {
  const hash = location.hash.slice(1) || "/dashboard";
  return hash.split("?")[0];
}

function currentQuery() {
  const hash = location.hash.slice(1);
  const qIndex = hash.indexOf("?");
  return qIndex === -1 ? new URLSearchParams() : new URLSearchParams(hash.slice(qIndex + 1));
}

async function handleRoute() {
  const path = currentPath();
  const query = currentQuery();

  for (const route of routes) {
    const match = path.match(route.regex);
    if (!match) continue;
    const params = {};
    route.paramNames.forEach((name, i) => { params[name] = decodeURIComponent(match[i + 1]); });
    params.query = query;

    container.innerHTML = "";
    if (onNavigate) onNavigate(path);
    try {
      await route.render(container, params);
    } catch (err) {
      console.error(err);
      container.innerHTML = `<div class="card"><p>Something went wrong loading this page.</p><p class="text-muted">${err.message || err}</p></div>`;
    }
    return;
  }

  container.innerHTML = `<div class="card"><p>Page not found.</p></div>`;
}

let started = false;

export function startRouter() {
  if (!started) {
    window.addEventListener("hashchange", handleRoute);
    started = true;
  }
  handleRoute();
}

// Re-renders the current route without touching the hashchange listener.
export function rerender() {
  handleRoute();
}
