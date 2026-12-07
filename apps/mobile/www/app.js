(function () {
  var main = document.getElementById("main");
  var team = document.getElementById("team");

  HOP_PORTAL.all.forEach(function (p) {
    var b = document.createElement("button");
    b.type = "button";
    if (p.main) {
      b.className = "choice";
      b.style.setProperty("--accent", p.color);
      b.innerHTML =
        '<span class="who"></span><span class="name"></span><span class="line"></span><span class="go" aria-hidden="true">›</span>';
      b.querySelector(".who").textContent = p.who;
      b.querySelector(".name").textContent = p.name;
      b.querySelector(".line").textContent = p.line;
      main.appendChild(b);
    } else {
      b.className = "team-link";
      b.textContent = p.name;
      team.appendChild(b);
    }
    b.addEventListener("click", function () {
      if (navigator.onLine === false) return showOffline(true);
      HOP_PORTAL.open(p.id);
    });
  });

  function showOffline(on) {
    document.getElementById("offline").hidden = !on;
  }
  showOffline(navigator.onLine === false);
  window.addEventListener("online", function () {
    showOffline(false);
  });
  window.addEventListener("offline", function () {
    showOffline(true);
  });
})();
