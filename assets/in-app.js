(function () {
  var KEY = "tomorrow-in-app-bar-dismissed";
  var ua = navigator.userAgent || "";

  function isInAppBrowser(agent) {
    return /LinkedInApp|FBAN|FBAV|Instagram|Twitter/i.test(agent);
  }

  function dismissed() {
    try {
      return localStorage.getItem(KEY) === "1";
    } catch (error) {
      return false;
    }
  }

  function rememberDismissal() {
    try {
      localStorage.setItem(KEY, "1");
    } catch (error) {
      // Private mode can block storage. The bar can still be closed for this page.
    }
  }

  function androidIntentUrl() {
    var path = location.host + location.pathname + location.search + location.hash;
    return "intent://" + path + "#Intent;scheme=https;package=com.android.chrome;end";
  }

  function safariUrl() {
    return "x-safari-https://" + location.host + location.pathname + location.search + location.hash;
  }

  function openAndroid(event) {
    event.preventDefault();
    var fallback = location.href;
    var started = Date.now();
    window.location.href = androidIntentUrl();
    setTimeout(function () {
      if (Date.now() - started < 2500) {
        window.location.href = fallback;
      }
    }, 900);
  }

  if (!isInAppBrowser(ua) || dismissed()) {
    return;
  }

  var bar = document.createElement("div");
  bar.className = "in-app-bar";
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Open in your browser");

  var text = document.createElement("p");
  var isAndroid = /Android/i.test(ua);
  var isApple = /iPhone|iPad|iPod/i.test(ua);

  if (isAndroid) {
    text.appendChild(document.createTextNode("Open in your browser for the best reading experience. "));
    var androidLink = document.createElement("a");
    androidLink.href = androidIntentUrl();
    androidLink.textContent = "Open in your browser";
    androidLink.addEventListener("click", openAndroid);
    text.appendChild(androidLink);
  } else if (isApple) {
    text.appendChild(document.createTextNode("For the best reading experience, tap ••• and choose Open in browser. "));
    var safariLink = document.createElement("a");
    safariLink.href = safariUrl();
    safariLink.textContent = "Open in Safari";
    text.appendChild(safariLink);
  } else {
    text.appendChild(document.createTextNode("Open in your browser for the best reading experience. "));
    var plainLink = document.createElement("a");
    plainLink.href = location.href;
    plainLink.textContent = "Open in your browser";
    text.appendChild(plainLink);
  }

  var dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.className = "in-app-dismiss";
  dismiss.setAttribute("aria-label", "Dismiss");
  dismiss.textContent = "×";
  dismiss.addEventListener("click", function () {
    rememberDismissal();
    bar.remove();
  });

  bar.appendChild(text);
  bar.appendChild(dismiss);
  document.body.insertBefore(bar, document.body.firstChild);
})();
