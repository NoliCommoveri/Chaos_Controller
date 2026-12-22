// Reads a QR code with the camera, where the phone's browser can. Nothing leaves the phone.
// Plan: docs/plan/09-keys-and-phones.md (The recovery code)
export const canScan = () => 'BarcodeDetector' in globalThis && Boolean(navigator.mediaDevices?.getUserMedia);

export async function scan(app, found) {
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); } catch { app.toast('Camera is not available'); return; }
  app.sheet('Scan QR code', '<video class="scan" playsinline muted autoplay></video>', (body, close) => {
    const video = body.querySelector('video'), reader = new BarcodeDetector({ formats: ['qr_code'] });
    video.srcObject = stream;
    video.play().catch(() => {});
    const look = async () => {
      if (!video.isConnected) { stream.getTracks().forEach((t) => t.stop()); return; } // closed
      const [code] = await reader.detect(video).catch(() => []);
      if (code) { close(); found(code.rawValue); stream.getTracks().forEach((t) => t.stop()); return; }
      setTimeout(look, 200);
    };
    look();
  });
}
