(function (global) {
  "use strict";

  var BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];

  var BAYER8 = [
    [0, 32, 8, 40, 2, 34, 10, 42],
    [48, 16, 56, 24, 50, 18, 58, 26],
    [12, 44, 4, 36, 14, 46, 6, 38],
    [60, 28, 52, 20, 62, 30, 54, 22],
    [3, 35, 11, 43, 1, 33, 9, 41],
    [51, 19, 59, 27, 49, 17, 57, 25],
    [15, 47, 7, 39, 13, 45, 5, 37],
    [63, 31, 55, 23, 61, 29, 53, 21]
  ];

  var RAMPS = {
    sparse: " .:-=+*#%@",
    standard: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    dense: " .,:;irsXA253hMHGS#9B&@"
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function luminanceFromImageData(imageData) {
    var data = imageData.data;
    var n = imageData.width * imageData.height;
    var gray = new Float32Array(n);
    for (var i = 0, p = 0; p < n; i += 4, p++) {
      gray[p] = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    }
    return gray;
  }

  function adjustGray(gray, opts) {
    var out = new Float32Array(gray.length);
    var brightness = opts.brightness;
    var contrast = opts.contrast;
    var gamma = Math.max(0.05, opts.gamma);
    var invert = opts.invert;
    var factor = (259 * (contrast + 255)) / (255 * (259 - contrast));
    var invGamma = 1 / gamma;
    for (var i = 0; i < gray.length; i++) {
      var v = gray[i] + brightness * 2.55;
      v = factor * (v - 128) + 128;
      v = clamp(v, 0, 255);
      v = 255 * Math.pow(v / 255, invGamma);
      if (invert) v = 255 - v;
      out[i] = v;
    }
    return out;
  }

  function pixelateGray(gray, w, h, size) {
    size = Math.max(1, size | 0);
    if (size === 1) return { gray: gray, width: w, height: h };
    var nw = Math.max(1, Math.round(w / size));
    var nh = Math.max(1, Math.round(h / size));
    var out = new Float32Array(nw * nh);
    for (var y = 0; y < nh; y++) {
      var y0 = Math.floor((y * h) / nh);
      var y1 = Math.floor(((y + 1) * h) / nh);
      if (y1 <= y0) y1 = y0 + 1;
      for (var x = 0; x < nw; x++) {
        var x0 = Math.floor((x * w) / nw);
        var x1 = Math.floor(((x + 1) * w) / nw);
        if (x1 <= x0) x1 = x0 + 1;
        var sum = 0;
        var n = 0;
        for (var yy = y0; yy < y1 && yy < h; yy++) {
          var row = yy * w;
          for (var xx = x0; xx < x1 && xx < w; xx++) {
            sum += gray[row + xx];
            n++;
          }
        }
        out[y * nw + x] = n ? sum / n : 0;
      }
    }
    return { gray: out, width: nw, height: nh };
  }

  function grayToImageData(values, w, h) {
    var img = new ImageData(w, h);
    var d = img.data;
    for (var i = 0, p = 0; i < values.length; i++, p += 4) {
      var v = clamp(Math.round(values[i]), 0, 255);
      d[p] = v;
      d[p + 1] = v;
      d[p + 2] = v;
      d[p + 3] = 255;
    }
    return img;
  }

  function sampleGray(gray, w, h, x, y) {
    var ix = clamp(x | 0, 0, w - 1);
    var iy = clamp(y | 0, 0, h - 1);
    return gray[iy * w + ix];
  }

  function sampleDisk(gray, w, h, cx, cy, radius) {
    var r = Math.max(1, radius);
    var x0 = clamp(Math.floor(cx - r), 0, w - 1);
    var x1 = clamp(Math.ceil(cx + r), 0, w - 1);
    var y0 = clamp(Math.floor(cy - r), 0, h - 1);
    var y1 = clamp(Math.ceil(cy + r), 0, h - 1);
    var sum = 0;
    var n = 0;
    var r2 = r * r;
    for (var y = y0; y <= y1; y++) {
      var dy = y + 0.5 - cy;
      var row = y * w;
      for (var x = x0; x <= x1; x++) {
        var dx = x + 0.5 - cx;
        if (dx * dx + dy * dy <= r2) {
          sum += gray[row + x];
          n++;
        }
      }
    }
    if (!n) return sampleGray(gray, w, h, cx, cy);
    return sum / n;
  }

  function threshold(gray, w, h, level) {
    var out = new Float32Array(w * h);
    for (var i = 0; i < gray.length; i++) out[i] = gray[i] < level ? 0 : 255;
    return out;
  }

  function orderedDither(gray, w, h, matrix, bias) {
    var n = matrix.length;
    var denom = n * n;
    var out = new Float32Array(w * h);
    for (var y = 0; y < h; y++) {
      var row = matrix[y % n];
      for (var x = 0; x < w; x++) {
        var t = ((row[x % n] + 0.5) / denom) * 255 + bias;
        out[y * w + x] = gray[y * w + x] < t ? 0 : 255;
      }
    }
    return out;
  }

  function floydSteinberg(gray, w, h) {
    var buf = new Float32Array(gray);
    var out = new Float32Array(w * h);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = y * w + x;
        var old = buf[i];
        var neu = old < 128 ? 0 : 255;
        out[i] = neu;
        var err = old - neu;
        if (x + 1 < w) buf[i + 1] += err * (7 / 16);
        if (y + 1 < h) {
          if (x > 0) buf[i + w - 1] += err * (3 / 16);
          buf[i + w] += err * (5 / 16);
          if (x + 1 < w) buf[i + w + 1] += err * (1 / 16);
        }
      }
    }
    return out;
  }

  function atkinson(gray, w, h) {
    var buf = new Float32Array(gray);
    var out = new Float32Array(w * h);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = y * w + x;
        var old = buf[i];
        var neu = old < 128 ? 0 : 255;
        out[i] = neu;
        var err = (old - neu) / 8;
        if (x + 1 < w) buf[i + 1] += err;
        if (x + 2 < w) buf[i + 2] += err;
        if (y + 1 < h) {
          if (x > 0) buf[i + w - 1] += err;
          buf[i + w] += err;
          if (x + 1 < w) buf[i + w + 1] += err;
        }
        if (y + 2 < h) buf[i + w + w] += err;
      }
    }
    return out;
  }

  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function paintBinary(gray, w, h) {
    var canvas = makeCanvas(w, h);
    canvas.getContext("2d", { willReadFrequently: true }).putImageData(grayToImageData(gray, w, h), 0, 0);
    return canvas;
  }

  function renderHalftoneDots(gray, w, h, cell, angleDeg) {
    var canvas = makeCanvas(w, h);
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#000000";
    var rad = (angleDeg * Math.PI) / 180;
    var cos = Math.cos(rad);
    var sin = Math.sin(rad);
    var diag = Math.ceil(Math.hypot(w, h)) + cell * 2;
    var maxR = cell * 0.52;
    for (var v = -diag; v <= diag; v += cell) {
      for (var u = -diag; u <= diag; u += cell) {
        var cx = u * cos - v * sin + w * 0.5;
        var cy = u * sin + v * cos + h * 0.5;
        if (cx < -cell || cy < -cell || cx > w + cell || cy > h + cell) continue;
        var tone = sampleDisk(gray, w, h, cx, cy, cell * 0.42);
        var darkness = 1 - tone / 255;
        var r = maxR * Math.sqrt(clamp(darkness, 0, 1));
        if (r < 0.25) continue;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return canvas;
  }

  function renderHalftoneLines(gray, w, h, spacing, angleDeg) {
    var canvas = makeCanvas(w, h);
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#000000";
    var rad = (angleDeg * Math.PI) / 180;
    var cos = Math.cos(rad);
    var sin = Math.sin(rad);
    var diag = Math.ceil(Math.hypot(w, h)) + spacing * 2;
    var step = Math.max(1, spacing * 0.35);
    ctx.lineCap = "butt";
    for (var v = -diag; v <= diag; v += spacing) {
      var prevX = null;
      var prevY = null;
      var prevW = 0;
      for (var u = -diag; u <= diag; u += step) {
        var x = u * cos - v * sin + w * 0.5;
        var y = u * sin + v * cos + h * 0.5;
        if (x < -2 || y < -2 || x > w + 2 || y > h + 2) {
          prevX = null;
          continue;
        }
        var tone = sampleGray(gray, w, h, x, y);
        var thickness = spacing * (1 - tone / 255);
        if (prevX !== null && (thickness > 0.2 || prevW > 0.2)) {
          ctx.lineWidth = Math.max(0.2, (thickness + prevW) * 0.5);
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(x, y);
          ctx.strokeStyle = "#000000";
          ctx.stroke();
        }
        prevX = x;
        prevY = y;
        prevW = thickness;
      }
    }
    return canvas;
  }

  function renderAscii(gray, w, h, cols, rampName) {
    var ramp = RAMPS[rampName] || RAMPS.standard;
    cols = clamp(cols | 0, 16, 240);
    var canvas = makeCanvas(w, h);
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    var cellW = w / cols;
    var fontSize = Math.max(4, cellW / 0.6);
    ctx.font = fontSize + "px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#ffffff";
    var metrics = ctx.measureText("M");
    var charW = metrics.width || cellW;
    var scaleX = cellW / charW;
    var cellH = fontSize * 1.05;
    var rows = Math.max(1, Math.floor(h / cellH));
    var lines = [];
    var last = ramp.length - 1;
    for (var row = 0; row < rows; row++) {
      var line = "";
      var y = row * cellH;
      for (var col = 0; col < cols; col++) {
        var x = col * cellW;
        var tone = sampleDisk(gray, w, h, x + cellW * 0.5, y + cellH * 0.5, Math.max(cellW, cellH) * 0.45);
        var idx = clamp(Math.round((tone / 255) * last), 0, last);
        var ch = ramp.charAt(idx);
        line += ch;
        if (ch !== " ") {
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(scaleX, 1);
          ctx.fillText(ch, 0, 0);
          ctx.restore();
        }
      }
      lines.push(line);
    }
    return { canvas: canvas, text: lines.join("\n") };
  }

  function renderScanlines(gray, w, h, gap) {
    gap = Math.max(2, gap);
    var out = new Float32Array(w * h);
    out.fill(255);
    for (var y = 0; y < h; y++) {
      var band = y % gap;
      for (var x = 0; x < w; x++) {
        var darkness = 1 - gray[y * w + x] / 255;
        var thickness = darkness * gap;
        out[y * w + x] = band < thickness ? 0 : 255;
      }
    }
    return paintBinary(out, w, h);
  }

  function hatchLine(out, w, h, x0, y0, x1, y1) {
    var dx = Math.abs(x1 - x0);
    var dy = Math.abs(y1 - y0);
    var sx = x0 < x1 ? 1 : -1;
    var sy = y0 < y1 ? 1 : -1;
    var err = dx - dy;
    var x = x0;
    var y = y0;
    while (true) {
      if (x >= 0 && y >= 0 && x < w && y < h) out[y * w + x] = 0;
      if (x === x1 && y === y1) break;
      var e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
  }

  function renderCrosshatch(gray, w, h, spacing) {
    spacing = Math.max(2, spacing);
    var out = new Float32Array(w * h);
    out.fill(255);
    var dirs = [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, -1]
    ];
    var diag = Math.ceil(Math.hypot(w, h));
    for (var d = 0; d < dirs.length; d++) {
      var dx = dirs[d][0];
      var dy = dirs[d][1];
      var len = Math.hypot(dx, dy);
      var nx = -dy / len;
      var ny = dx / len;
      for (var o = -diag; o <= diag; o += spacing) {
        var xA = Math.round(w * 0.5 + nx * o - dx * diag);
        var yA = Math.round(h * 0.5 + ny * o - dy * diag);
        var xB = Math.round(w * 0.5 + nx * o + dx * diag);
        var yB = Math.round(h * 0.5 + ny * o + dy * diag);
        var steps = Math.max(Math.abs(xB - xA), Math.abs(yB - yA), 1);
        var run = false;
        var sx = 0;
        var sy = 0;
        for (var s = 0; s <= steps; s++) {
          var x = Math.round(xA + ((xB - xA) * s) / steps);
          var y = Math.round(yA + ((yB - yA) * s) / steps);
          var inside = x >= 0 && y >= 0 && x < w && y < h;
          var tone = inside ? gray[y * w + x] / 255 : 1;
          var needed = d === 0 ? 0.78 : d === 1 ? 0.58 : d === 2 ? 0.38 : 0.2;
          var ink = inside && tone < needed;
          if (ink && !run) {
            run = true;
            sx = x;
            sy = y;
          } else if (!ink && run) {
            hatchLine(out, w, h, sx, sy, x, y);
            run = false;
          }
        }
        if (run) hatchLine(out, w, h, sx, sy, xB, yB);
      }
    }
    return paintBinary(out, w, h);
  }

  function scaleCanvasNearest(src, dw, dh) {
    if (src.width === dw && src.height === dh) return src;
    var canvas = makeCanvas(dw, dh);
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, dw, dh);
    return canvas;
  }

  function applyPureBW(canvas) {
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    var d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      var v = y < 128 ? 0 : 255;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  function invertCanvas(canvas) {
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    var d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      d[i] = 255 - d[i];
      d[i + 1] = 255 - d[i + 1];
      d[i + 2] = 255 - d[i + 2];
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  function processImage(sourceCanvas, treatment, params, targetW, targetH) {
    var sw = sourceCanvas.width;
    var sh = sourceCanvas.height;
    var work = sourceCanvas;
    if (targetW && targetH && (targetW !== sw || targetH !== sh)) {
      work = makeCanvas(targetW, targetH);
      var wctx = work.getContext("2d", { willReadFrequently: true });
      wctx.imageSmoothingEnabled = true;
      wctx.imageSmoothingQuality = "high";
      wctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);
    }
    var w = work.width;
    var h = work.height;
    var imageData = work.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h);
    var gray = luminanceFromImageData(imageData);
    gray = adjustGray(gray, params);
    var pix = pixelateGray(gray, w, h, params.pixelSize);
    var gw = pix.width;
    var gh = pix.height;
    var g = pix.gray;
    var canvas;
    var asciiText = "";

    if (treatment === "threshold") {
      canvas = paintBinary(threshold(g, gw, gh, params.threshold), gw, gh);
    } else if (treatment === "bayer4") {
      canvas = paintBinary(orderedDither(g, gw, gh, BAYER4, params.bayerBias), gw, gh);
    } else if (treatment === "bayer8") {
      canvas = paintBinary(orderedDither(g, gw, gh, BAYER8, params.bayerBias), gw, gh);
    } else if (treatment === "floyd") {
      canvas = paintBinary(floydSteinberg(g, gw, gh), gw, gh);
    } else if (treatment === "atkinson") {
      canvas = paintBinary(atkinson(g, gw, gh), gw, gh);
    } else if (treatment === "dots") {
      canvas = renderHalftoneDots(g, gw, gh, params.dotCell, params.dotAngle);
    } else if (treatment === "lines") {
      canvas = renderHalftoneLines(g, gw, gh, params.lineSpacing, params.lineAngle);
    } else if (treatment === "ascii") {
      var ascii = renderAscii(g, gw, gh, params.asciiCols, params.asciiRamp);
      canvas = ascii.canvas;
      asciiText = ascii.text;
    } else if (treatment === "scanline") {
      canvas = renderScanlines(g, gw, gh, params.scanGap);
    } else if (treatment === "hatch") {
      canvas = renderCrosshatch(g, gw, gh, params.hatchSpacing);
    } else {
      canvas = paintBinary(threshold(g, gw, gh, 128), gw, gh);
    }

    if (gw !== w || gh !== h) canvas = scaleCanvasNearest(canvas, w, h);
    if (params.pureBW) applyPureBW(canvas);
    return { canvas: canvas, asciiText: asciiText, width: w, height: h };
  }

  function fitSize(sw, sh, maxEdge) {
    var edge = Math.max(sw, sh);
    if (edge <= maxEdge) return { width: sw, height: sh };
    var scale = maxEdge / edge;
    return {
      width: Math.max(1, Math.round(sw * scale)),
      height: Math.max(1, Math.round(sh * scale))
    };
  }

  global.LumenProcess = {
    RAMPS: RAMPS,
    processImage: processImage,
    fitSize: fitSize,
    invertCanvas: invertCanvas,
    luminanceFromImageData: luminanceFromImageData,
    threshold: threshold,
    floydSteinberg: floydSteinberg,
    atkinson: atkinson,
    orderedDither: orderedDither,
    BAYER4: BAYER4,
    BAYER8: BAYER8
  };
})(window);
