(function (global) {
  "use strict";

  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function fillGrad(ctx, x0, y0, x1, y1, stops) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    ctx.fillStyle = g;
  }

  function drawStillLife(ctx, w, h) {
    fillGrad(ctx, 0, 0, 0, h * 0.64, [
      [0, "#6a665e"],
      [0.5, "#3e3b36"],
      [1, "#2a2824"]
    ]);
    ctx.fillRect(0, 0, w, h);

    fillGrad(ctx, 0, h * 0.58, 0, h, [
      [0, "#2c2924"],
      [1, "#0e0d0b"]
    ]);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.lineTo(w, h * 0.58);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(w * 0.28, h * 0.8, w * 0.14, h * 0.034, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.52, h * 0.81, w * 0.13, h * 0.03, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.74, h * 0.79, w * 0.1, h * 0.026, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#d9d1c2";
    ctx.beginPath();
    ctx.ellipse(w * 0.14, h * 0.72, w * 0.065, h * 0.02, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a1814";
    ctx.fillRect(w * 0.075, h * 0.72, w * 0.13, h * 0.014);

    var sx = w * 0.28;
    var sy = h * 0.5;
    var sr = Math.min(w, h) * 0.165;
    var sphere = ctx.createRadialGradient(sx - sr * 0.4, sy - sr * 0.42, sr * 0.05, sx + sr * 0.12, sy + sr * 0.1, sr * 1.08);
    sphere.addColorStop(0, "#fffaf0");
    sphere.addColorStop(0.25, "#d8cdb8");
    sphere.addColorStop(0.58, "#6e675c");
    sphere.addColorStop(1, "#161410");
    ctx.fillStyle = sphere;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();

    var cx = w * 0.52;
    var top = h * 0.3;
    var mid = h * 0.48;
    var bot = h * 0.74;
    var left = w * 0.4;
    var right = w * 0.64;
    ctx.fillStyle = "#f3ecde";
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.lineTo(right, h * 0.38);
    ctx.lineTo(cx, mid);
    ctx.lineTo(left, h * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#3f3c36";
    ctx.beginPath();
    ctx.moveTo(left, h * 0.38);
    ctx.lineTo(cx, mid);
    ctx.lineTo(cx, bot);
    ctx.lineTo(left, h * 0.66);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#9a9284";
    ctx.beginPath();
    ctx.moveTo(cx, mid);
    ctx.lineTo(right, h * 0.38);
    ctx.lineTo(right, h * 0.66);
    ctx.lineTo(cx, bot);
    ctx.closePath();
    ctx.fill();

    var kx = w * 0.75;
    var topY = h * 0.4;
    var botY = h * 0.74;
    var kr = w * 0.078;
    fillGrad(ctx, kx - kr, 0, kx + kr, 0, [
      [0, "#1c1b18"],
      [0.28, "#5c574e"],
      [0.46, "#f4eee2"],
      [0.7, "#7a7468"],
      [1, "#1a1916"]
    ]);
    ctx.fillRect(kx - kr, topY, kr * 2, botY - topY);
    ctx.beginPath();
    ctx.ellipse(kx, topY, kr, kr * 0.34, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#f7f1e6";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(kx, topY, kr * 0.58, kr * 0.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#b7b0a2";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(kx, botY, kr, kr * 0.34, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#2a2824";
    ctx.fill();

    var light = ctx.createRadialGradient(w * 0.16, h * 0.1, 10, w * 0.3, h * 0.32, w * 0.85);
    light.addColorStop(0, "rgba(255,255,255,0.12)");
    light.addColorStop(1, "rgba(0,0,0,0.18)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
  }

  function ridge(ctx, w, h, base, amp, freq, phase, color) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (var x = 0; x <= w; x += 2) {
      var n =
        Math.sin(x * freq + phase) * amp +
        Math.sin(x * freq * 2.3 + phase * 1.7) * amp * 0.38 +
        Math.sin(x * freq * 5.1 + phase * 0.4) * amp * 0.14;
      ctx.lineTo(x, base + n);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawMountains(ctx, w, h) {
    fillGrad(ctx, 0, 0, 0, h, [
      [0, "#ece6da"],
      [0.32, "#b7b4aa"],
      [0.58, "#6a6e72"],
      [1, "#16181a"]
    ]);
    ctx.fillRect(0, 0, w, h);

    var sun = ctx.createRadialGradient(w * 0.74, h * 0.2, 4, w * 0.74, h * 0.2, w * 0.2);
    sun.addColorStop(0, "#fffaf0");
    sun.addColorStop(0.16, "#f2e4c4");
    sun.addColorStop(0.42, "rgba(220,210,190,0.32)");
    sun.addColorStop(1, "rgba(220,210,190,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#f3ead6";
    ctx.beginPath();
    ctx.arc(w * 0.74, h * 0.2, Math.min(w, h) * 0.058, 0, Math.PI * 2);
    ctx.fill();

    ridge(ctx, w, h, h * 0.4, h * 0.08, 0.0075, 0.4, "#8b9094");
    ridge(ctx, w, h, h * 0.5, h * 0.1, 0.0105, 1.8, "#4a5054");
    ridge(ctx, w, h, h * 0.63, h * 0.09, 0.0135, 3.1, "#262a2d");
    ridge(ctx, w, h, h * 0.78, h * 0.055, 0.019, 0.9, "#0e1012");

    var haze = ctx.createLinearGradient(0, h * 0.32, 0, h * 0.68);
    haze.addColorStop(0, "rgba(230,226,216,0.0)");
    haze.addColorStop(0.45, "rgba(190,192,194,0.2)");
    haze.addColorStop(1, "rgba(20,22,24,0.0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, w, h);
  }

  function drawPortrait(ctx, w, h) {
    fillGrad(ctx, 0, 0, w, h, [
      [0, "#4a4a4a"],
      [0.55, "#1c1c1c"],
      [1, "#0a0a0a"]
    ]);
    ctx.fillRect(0, 0, w, h);

    var bg = ctx.createRadialGradient(w * 0.46, h * 0.34, 16, w * 0.5, h * 0.48, w * 0.58);
    bg.addColorStop(0, "rgba(210,210,210,0.22)");
    bg.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    fillGrad(ctx, w * 0.28, h * 0.7, w * 0.72, h, [
      [0, "#5a5a5a"],
      [1, "#161616"]
    ]);
    ctx.beginPath();
    ctx.moveTo(w * 0.24, h);
    ctx.quadraticCurveTo(w * 0.3, h * 0.7, w * 0.42, h * 0.66);
    ctx.lineTo(w * 0.58, h * 0.66);
    ctx.quadraticCurveTo(w * 0.7, h * 0.7, w * 0.76, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#3f3f3f";
    ctx.fillRect(w * 0.452, h * 0.56, w * 0.096, h * 0.14);

    var hx = w * 0.5;
    var hy = h * 0.39;
    var hw = w * 0.165;
    var hh = h * 0.245;
    var face = ctx.createRadialGradient(hx - hw * 0.38, hy - hh * 0.22, hw * 0.08, hx + hw * 0.08, hy + hh * 0.05, hw * 1.35);
    face.addColorStop(0, "#f2eee6");
    face.addColorStop(0.38, "#c2bbb0");
    face.addColorStop(0.72, "#6a655e");
    face.addColorStop(1, "#242220");
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.ellipse(hx, hy, hw, hh, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#101010";
    ctx.beginPath();
    ctx.ellipse(hx, hy - hh * 0.78, hw * 1.08, hh * 0.46, 0, Math.PI, 0, true);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(hx - hw * 0.98, hy + hh * 0.08, hw * 0.28, hh * 0.7, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(hx + hw * 0.98, hy + hh * 0.1, hw * 0.26, hh * 0.68, 0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(18,18,18,0.72)";
    ctx.beginPath();
    ctx.ellipse(hx - hw * 0.32, hy - hh * 0.04, hw * 0.15, hh * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(hx + hw * 0.34, hy - hh * 0.04, hw * 0.15, hh * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(50,46,42,0.4)";
    ctx.beginPath();
    ctx.ellipse(hx, hy + hh * 0.16, hw * 0.09, hh * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(36,32,28,0.55)";
    ctx.lineWidth = Math.max(1.6, w * 0.0045);
    ctx.beginPath();
    ctx.moveTo(hx - hw * 0.2, hy + hh * 0.38);
    ctx.quadraticCurveTo(hx, hy + hh * 0.45, hx + hw * 0.2, hy + hh * 0.38);
    ctx.stroke();

    var rim = ctx.createLinearGradient(hx - hw, hy, hx + hw, hy);
    rim.addColorStop(0, "rgba(255,255,255,0.0)");
    rim.addColorStop(0.72, "rgba(255,255,255,0.0)");
    rim.addColorStop(1, "rgba(255,255,255,0.2)");
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.ellipse(hx, hy, hw, hh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  var SAMPLES = [
    { id: "still", name: "Still life", draw: drawStillLife },
    { id: "ridge", name: "Ridge", draw: drawMountains },
    { id: "figure", name: "Figure", draw: drawPortrait }
  ];

  function renderSample(id, width, height) {
    var spec = SAMPLES[0];
    for (var i = 0; i < SAMPLES.length; i++) {
      if (SAMPLES[i].id === id) spec = SAMPLES[i];
    }
    var canvas = makeCanvas(width, height);
    spec.draw(canvas.getContext("2d", { willReadFrequently: true }), width, height);
    return canvas;
  }

  global.LumenSamples = {
    list: SAMPLES,
    render: renderSample
  };
})(window);
