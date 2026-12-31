import { colors } from "@/constants/theme";

import type { CallMay, CallSide, IceServer } from "./types";

/**
 * A small web page that holds the picture and the sound of one call. The phones talk to each other directly,
 * and what they say is locked between them. The app around it carries only the words that let them find each other.
 *
 * The helper has the camera, so the helper always starts: they make an offer to each new session of the owner, and the owner answers.
 * When the line breaks, the side that notices it takes a new session, and the same steps bring them together again.
 */
export function callHtml(side: CallSide, iceServers: readonly IceServer[], may: CallMay): string {
    const data = JSON.stringify({ side, iceServers, may }).replace(/</g, "\\u003c");
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{height:100%;margin:0;background:${colors.shade};overflow:hidden}video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:${colors.shade}}video::-webkit-media-controls{display:none!important}</style></head>
<body><video id="v" autoplay playsinline disablepictureinpicture></video><script>${ENGINE}
start(${data});</script></body></html>`;
}

/** Plain JavaScript, because it runs in the web page and not in the app. */
const ENGINE = `
const tell = (message) => { const words = JSON.stringify(message); window.ReactNativeWebView ? window.ReactNativeWebView.postMessage(words) : parent.postMessage({ ttakaCall: words }, "*"); };
function start({ side, iceServers, may }) {
  const video = document.getElementById("v");
  const helper = side === "helper";
  const LOST_MS = 6000, GATHER_MS = 4000, JOIN_MS = 25000;
  let session = newId(), pc = null, channel = null, stream = null, facing = "environment", muted = false;
  let metSession = null, other = null, working = false, over = false, timer = 0;

  function newId() {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
    return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
  }
  const publish = (to, sdp) => tell({ is: "self", session, to: to || null, sdp: sdp || null });
  const state = (now) => tell({ is: "state", state: now });

  // The camera and the microphone. The owner can watch without a microphone. A helper can show the land without one too.
  async function media() {
    if (!navigator.mediaDevices || !(helper ? may.camera : may.mic)) return tell({ is: helper ? "no_camera" : "no_mic" });
    const picture = { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } };
    try {
      if (!may.mic) throw new Error("no mic");
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: helper ? picture : false });
    } catch (e) {
      if (!helper) return tell({ is: "no_mic" });
      try { stream = await navigator.mediaDevices.getUserMedia({ video: picture }); tell({ is: "no_mic" }); } catch (e2) { return tell({ is: "no_camera" }); }
    }
    if (over) return stop();
    if (helper) { video.muted = true; video.srcObject = stream; }
    mute(muted);
  }
  function mute(on) { muted = on; if (stream) stream.getAudioTracks().forEach((t) => (t.enabled = !on)); }
  function stop() { if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; }

  function drop() {
    clearTimeout(timer);
    if (pc) { pc.onconnectionstatechange = pc.ontrack = pc.ondatachannel = null; pc.close(); }
    pc = channel = null; metSession = null;
  }
  // Begin again. A new session tells the other side that the old line is gone.
  function again() {
    drop(); session = newId(); publish();
    state(other ? "joining" : "waiting");
    if (other) meet();
  }
  const soon = (ms, failed) => { clearTimeout(timer); timer = setTimeout(() => { if (over) return; if (failed) state("failed"); again(); }, ms); };

  function line() {
    drop();
    pc = new RTCPeerConnection({ iceServers });
    const mine = pc;
    if (helper && stream) stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.onconnectionstatechange = () => {
      if (mine !== pc || over) return;
      if (pc.connectionState === "connected") { clearTimeout(timer); state("live"); }
      else if (pc.connectionState === "disconnected") { state("lost"); soon(LOST_MS); }
      else if (pc.connectionState === "failed") { state("failed"); again(); }
    };
    pc.ontrack = (e) => { if (!helper || e.track.kind === "audio") play(e.streams[0] || new MediaStream([e.track])); };
    if (helper) hear(pc.createDataChannel("ttaka")); else pc.ondatachannel = (e) => hear(e.channel);
    soon(JOIN_MS, true);
    state("joining");
    return pc;
  }
  // The owner does not wait for the microphone. Their voice joins the line when the phone gives it.
  async function voice() {
    const place = !helper && pc && pc.getTransceivers().find((t) => t.receiver.track.kind === "audio");
    if (!place) return;
    place.direction = "sendrecv";
    if (stream) await place.sender.replaceTrack(stream.getAudioTracks()[0] || null);
  }
  function play(from) {
    if (!helper) { video.srcObject = from; video.play().catch(() => {}); return; }
    // The helper sees their own camera, so the voice of the owner needs a place of its own.
    let sound = document.getElementById("a");
    if (!sound) { sound = document.createElement("audio"); sound.id = "a"; sound.autoplay = true; document.body.append(sound); }
    sound.srcObject = from; sound.play().catch(() => {});
  }
  function hear(from) {
    channel = from;
    channel.onmessage = (e) => {
      let words; try { words = JSON.parse(e.data); } catch (x) { return; }
      if (helper && words.ask === "photo") return photo();
      tell({ is: "heard", words });
    };
  }
  // All ways to reach this phone are put in one message, so each side writes only once.
  const gathered = (of) => new Promise((done) => {
    if (of.iceGatheringState === "complete") return done();
    const end = setTimeout(done, GATHER_MS);
    of.onicegatheringstatechange = () => { if (of.iceGatheringState === "complete") { clearTimeout(end); done(); } };
  });

  async function meet() {
    if (working || over || !other) return;
    working = true;
    const now = other;
    try {
      if (helper) {
        if (stream && metSession !== now.session) {
          const mine = line();
          metSession = now.session;
          await mine.setLocalDescription(await mine.createOffer({ offerToReceiveAudio: true }));
          await gathered(mine);
          if (mine === pc) publish(now.session, mine.localDescription.sdp);
        } else if (pc && now.sdp && now.to === session && pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription({ type: "answer", sdp: now.sdp });
        }
      } else if (now.sdp && now.to === session && metSession !== now.session) {
        const mine = line();
        metSession = now.session;
        await mine.setRemoteDescription({ type: "offer", sdp: now.sdp });
        await voice();
        await mine.setLocalDescription(await mine.createAnswer());
        await gathered(mine);
        if (mine === pc) publish(now.session, mine.localDescription.sdp);
      }
    } catch (e) { soon(1500); }
    working = false;
    // Something newer came in the meantime.
    if (other && other !== now) meet();
  }

  // One picture out of the camera, in its full size.
  function photo() {
    if (!video.videoWidth) return tell({ is: "photo", data: null });
    const page = document.createElement("canvas");
    page.width = video.videoWidth; page.height = video.videoHeight;
    page.getContext("2d").drawImage(video, 0, 0);
    tell({ is: "photo", data: page.toDataURL("image/jpeg", 0.82).split(",")[1] });
  }
  async function turn() {
    facing = facing === "environment" ? "user" : "environment";
    const before = stream && stream.getVideoTracks()[0];
    // Many phones open only one camera at a time.
    if (before) { stream.removeTrack(before); before.stop(); }
    try {
      const next = (await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } } })).getVideoTracks()[0];
      if (over || !stream) return next.stop();
      stream.addTrack(next);
      video.srcObject = stream;
      const sender = pc && pc.getSenders().find((s) => s.track === before || (s.track && s.track.kind === "video"));
      if (sender) await sender.replaceTrack(next);
    } catch (e) { tell({ is: "no_camera" }); }
  }

  window.ttaka = async (order) => {
    if (order.do === "other") {
      const was = other; other = order.other;
      if (!other && was && !(pc && pc.connectionState === "connected")) { drop(); state("waiting"); }
      if (other) meet();
    } else if (order.do === "mute") mute(order.on);
    else if (order.do === "turn") turn();
    else if (order.do === "say") { if (channel && channel.readyState === "open") channel.send(JSON.stringify(order.words)); }
    else if (order.do === "end") { over = true; drop(); stop(); }
  };
  window.addEventListener("message", (e) => { if (e.source === parent && e.data && e.data.ttakaCall) window.ttaka(e.data.ttakaCall); });
  window.addEventListener("pagehide", () => window.ttaka({ do: "end" }));
  state("waiting");
  if (helper) media().then(() => { if (!over) { publish(); meet(); } });
  else { publish(); media().then(voice).catch(() => {}); }
}`;
