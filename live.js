// Live scan: read the camera feed until the same cards keep showing up.
const WINDOW = 5; // one full pass: the whole frame plus four close-ups

// Cards seen in at least two of the recent frames, surest first.
function settle(frames, names) {
  const hits = {};
  for (const boxes of frames)
    for (const c of toCards(boxes, names)) hits[c.name] = (hits[c.name] || 0) + 1;
  return toCards(frames.flat(), names).filter(c => hits[c.name] >= 2);
}

// onDone receives the cards; wanted() is how many the current tab can take.
async function liveScan(wanted, onDone) {
  const el = id => document.getElementById(id);
  const dialog = el("liveDlg"), video = el("liveVideo"), note = el("liveNote"), use = el("liveUse");
  let stream, running = true, found = [];
  const stop = () => {
    running = false;
    stream?.getTracks().forEach(t => t.stop());
    video.srcObject = null;
    if (dialog.open) dialog.close();
  };
  dialog.onclose = () => running && stop();
  el("liveCancel").onclick = stop;
  use.onclick = () => { stop(); onDone(found); };
  use.disabled = true;
  el("liveCards").textContent = "";
  note.textContent = "Starting the camera…";
  dialog.showModal();

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
    if (!running) return stream.getTracks().forEach(t => t.stop());
    video.srcObject = stream;
    await video.play();
    note.textContent = "Loading the card reader…";
    const { session, names } = await loadModel();
    note.textContent = "Hold the phone still over the cards.";

    const frames = [], canvas = document.createElement("canvas");
    let last = "", same = 0;
    for (let i = 0; running; i++) {
      const w = canvas.width = video.videoWidth, h = canvas.height = video.videoHeight;
      canvas.getContext("2d").drawImage(video, 0, 0);
      const tile = tiles(w, h)[i % WINDOW]; // one look per frame, taking turns
      const boxes = await detectBoxes(session, canvas, tile, w, h);
      if (!running) return;
      frames.push(boxes);
      if (frames.length > WINDOW) frames.shift();

      const [min, max] = wanted();
      found = settle(frames, names).slice(0, max);
      el("liveCards").textContent = found.map(c => show(c.name)).join("  ");
      use.disabled = !found.length;
      const key = found.map(c => c.name).sort().join();
      same = key === last ? same + 1 : 0;
      last = key;
      // Lock once steady. Wait longer if more cards could still turn up.
      if (found.length >= min && same >= (found.length === max ? WINDOW : WINDOW * 2)) {
        navigator.vibrate?.(80);
        stop();
        return onDone(found);
      }
      await new Promise(r => setTimeout(r, 30)); // keep the preview smooth
    }
  } catch (err) {
    console.error(err);
    if (running) note.textContent = err.name === "NotAllowedError"
      ? "Camera access is blocked. Allow it in your browser settings, or use Take photo."
      : "Live scan didn't work on this device. Use Take photo instead.";
  }
}

if (typeof module !== "undefined") module.exports = { settle };
