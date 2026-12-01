/* Viareggio 3D — strumenti di sviluppo
 * Aprendo la pagina con #dev in fondo al link compare un pulsante che impacchetta
 * i modelli 3D (città, monumenti, vegetazione) in un unico .zip da salvare,
 * così si possono modificare in Blender.
 */
(function () {
  'use strict';
  if (location.hash !== '#dev') return;

  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

  // zip "store" (senza compressione: i .glb sono già compressi)
  function makeZip(files) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = f.data, crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var csize = central.reduce(function (s, p) { return s + p.length; }, 0);
    var e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, csize, true); e.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: 'application/zip' });
  }

  var box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:50%;top:calc(80px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:50;display:flex;flex-direction:column;align-items:center;gap:8px;max-width:92vw';
  var btn = document.createElement('button');
  btn.textContent = 'Scarica modelli 3D (.zip)';
  btn.style.cssText = 'min-height:48px;padding:0 20px;border:0;border-radius:14px;background:#ffc23d;color:#0e2a42;font:800 17px Outfit,system-ui,sans-serif;box-shadow:0 5px 0 #b88200;cursor:pointer';
  var msg = document.createElement('div');
  msg.style.cssText = 'padding:6px 12px;border-radius:10px;background:rgba(14,42,66,.9);color:#fff;font:600 14px Outfit,system-ui,sans-serif;text-align:center';
  msg.textContent = 'Modalità sviluppo';
  box.append(btn, msg);
  function mount() { document.body.appendChild(box); }
  document.body ? mount() : addEventListener('DOMContentLoaded', mount);

  var zipBlob = null;
  async function build() {
    var A = window.ASSETS || {}, list = [['city', 'viareggio.glb'], ['monuments', 'monuments.glb'], ['veg', 'vegetation.glb'], ['char', 'michelle.glb'], ['anims', 'anims.glb']];
    var files = [];
    for (var i = 0; i < list.length; i++) {
      var k = list[i][0];
      if (!A[k]) continue;
      msg.textContent = 'Scarico ' + list[i][1] + '…';
      var r = await fetch(A[k]);
      if (!r.ok) throw new Error(list[i][1] + ': HTTP ' + r.status);
      files.push({ name: list[i][1], data: new Uint8Array(await r.arrayBuffer()) });
    }
    msg.textContent = 'Preparo lo zip…';
    return makeZip(files);
  }

  btn.addEventListener('click', async function () {
    btn.disabled = true;
    try {
      var dl = window.claude && await window.claude.use('downloads');
      if (!dl) { msg.textContent = 'Il salvataggio dei file non è disponibile in questa vista.'; return; }
      if (!zipBlob) zipBlob = await build();
      msg.textContent = 'Conferma il salvataggio (' + Math.round(zipBlob.size / 1048576) + ' MB)…';
      await dl.save({ filename: 'viareggio-modelli.zip', data: zipBlob });
      msg.textContent = 'Fatto: viareggio-modelli.zip è nei Download.';
    } catch (e) {
      msg.textContent = e && e.code === 'declined' ? 'Salvataggio annullato. Puoi riprovare.' : 'Errore: ' + (e && (e.code || e.message) || e);
    } finally { btn.disabled = false; }
  });
})();
