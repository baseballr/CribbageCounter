// Offline support: register the service worker and save the card reader on request.
(() => {
  const button = document.getElementById("offlineBtn"), note = document.getElementById("offlineNote");
  if (!("serviceWorker" in navigator) || !window.caches) { button.hidden = true; return; }
  const ready = navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready)
    .then(() => navigator.serviceWorker.controller ||
      new Promise(ok => navigator.serviceWorker.addEventListener("controllerchange", ok, { once: true })));

  ready.catch(() => {}); // reported when the button is tapped

  async function saved() {
    const urls = [MODEL_URL + "model.onnx", MODEL_URL + "model.classes.json",
      ORT_URL + "ort.min.js"];
    const hits = await Promise.all(urls.map(u => caches.match(u)));
    return hits.every(Boolean) && (await caches.keys()).includes("cards-ready-v1");
  }

  function done() {
    button.textContent = "✓ Ready to use offline";
    button.disabled = true;
    note.textContent = "";
  }

  saved().then(yes => yes && done());
  button.onclick = async () => {
    button.disabled = true;
    note.textContent = "Saving the card reader, about 50 MB. Keep this page open…";
    try {
      await ready;
      await loadModel(); // the service worker and model cache keep what this downloads
      await caches.open("cards-ready-v1");
      await navigator.storage?.persist?.();
      if (!await saved()) throw new Error("not saved");
      done();
    } catch (err) {
      console.error(err);
      button.disabled = false;
      note.textContent = "Couldn't save it. Check your connection, reload the page and try again.";
    }
  };
})();
