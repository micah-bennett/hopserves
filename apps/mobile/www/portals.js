// The portals the HOP Portal app can open. Every address must be on hopserves.com, because the app
// only keeps *.hopserves.com pages inside itself (capacitor.config.json → server.allowNavigation);
// anything else opens in the phone's browser.
window.HOP_PORTAL = (function () {
  var KEY = "hop.portal";
  var portals = [
    {
      id: "client",
      name: "HOP Client",
      who: "For healthcare professionals",
      line: "Ask HOP for anything. We take care of the errands.",
      url: "https://hop-client.hopserves.com",
      start: "/",
      color: "#012f6c",
      main: true
    },
    {
      id: "concierge",
      name: "Concierge Portal",
      who: "For personal guests",
      line: "Tell us what you need, we handle the rest.",
      url: "https://concierge.hopserves.com",
      start: "/",
      color: "#04a6a8",
      main: true
    },
    {
      id: "rep",
      name: "Rep App",
      who: "For HOP concierge reps",
      line: "Your jobs from HOP dispatch.",
      url: "https://concierge-rep-app.hopserves.com",
      start: "/",
      color: "#4ea1e3",
      main: true
    },
    { id: "console", name: "Concierge Console", url: "https://hop-console.hopserves.com", start: "/", main: false },
    { id: "facility", name: "Facility View", url: "https://hop-facility.hopserves.com", start: "/", main: false }
  ];

  function byId(id) {
    for (var i = 0; i < portals.length; i++) if (portals[i].id === id) return portals[i];
    return null;
  }
  function read() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }
  return {
    all: portals,
    remembered: function () {
      return byId(read());
    },
    remember: function (id) {
      try {
        localStorage.setItem(KEY, id);
      } catch (e) {}
    },
    forget: function () {
      try {
        localStorage.removeItem(KEY);
      } catch (e) {}
    },
    open: function (id) {
      var p = byId(id);
      if (!p) return;
      this.remember(id);
      // replace, not href: the chooser leaves the back history, so Android's back button at a
      // portal's first screen closes the app instead of bouncing back through the chooser.
      location.replace(p.url + p.start);
    }
  };
})();
