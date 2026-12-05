# Regenerate exercise JPGs from ViaLongeVita sheets.
# - male-panels-v1.jpg → squat/hinge/bridge/calf/abduct/zone2/walk/thoracic heroes
# - day3.jpg / day4.jpg → 1–4 step sequences for arms / back / balance
# Usage: .\scripts\crop-protocol-sheets.ps1
param(
  [string]$SheetsDir = "$PSScriptRoot\..\public\assets\vialongevita\protocols\sheets",
  [string]$DestDir   = "$PSScriptRoot\..\public\assets\vialongevita\protocols\exercises"
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path $DestDir | Out-Null

$cs = @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;

public static class ProtocolSheetCropper {
  static readonly int[] DigitX0 = { 403, 640, 879, 1120 };
  static readonly int[] DigitX1 = { 416, 656, 895, 1138 };
  static readonly int[,] DigitY = {
    { 147, 166 },
    { 310, 328 },
    { 437, 456 },
    { 585, 604 },
    { 738, 757 }
  };

  static ImageCodecInfo JpegCodec() {
    return ImageCodecInfo.GetImageEncoders().First(c => c.MimeType == "image/jpeg");
  }

  static EncoderParameters JpegParams(long quality) {
    var ep = new EncoderParameters(1);
    ep.Param[0] = new EncoderParameter(Encoder.Quality, quality);
    return ep;
  }

  static bool IsInk(byte[] buf, int stride, int x, int y, int threshold = 245) {
    int i = y * stride + x * 3;
    return buf[i + 2] < threshold || buf[i + 1] < threshold || buf[i] < threshold;
  }

  static bool IsArrowCyan(byte b, byte g, byte r) {
    return r < 200 && g > 160 && b > 180 && (g - r) > 25 && (b - r) > 30;
  }

  static void SaveFitted(Bitmap cleanBmp, Rectangle srcRect, string destPath, int outW = 520, int outH = 560, int margin = 28) {
    using (var canvas = new Bitmap(outW, outH, PixelFormat.Format24bppRgb))
    using (var g = Graphics.FromImage(canvas)) {
      g.Clear(Color.White);
      g.InterpolationMode = InterpolationMode.HighQualityBicubic;
      g.PixelOffsetMode = PixelOffsetMode.HighQuality;
      g.SmoothingMode = SmoothingMode.HighQuality;
      g.CompositingQuality = CompositingQuality.HighQuality;

      double maxW = outW - 2.0 * margin;
      double maxH = outH - 2.0 * margin;
      double scale = Math.Min(maxW / srcRect.Width, maxH / srcRect.Height);
      int dw = Math.Max(1, (int)Math.Round(srcRect.Width * scale));
      int dh = Math.Max(1, (int)Math.Round(srcRect.Height * scale));
      int dx = (outW - dw) / 2;
      int dy = (outH - dh) / 2;

      using (var attrs = new ImageAttributes()) {
        attrs.SetWrapMode(WrapMode.TileFlipXY);
        g.DrawImage(cleanBmp, new Rectangle(dx, dy, dw, dh),
          srcRect.X, srcRect.Y, srcRect.Width, srcRect.Height, GraphicsUnit.Pixel, attrs);
      }

      using (var ep = JpegParams(93)) {
        canvas.Save(destPath, JpegCodec(), ep);
      }
    }
  }

  static Rectangle? TightBBox(byte[] buf, int stride, int x0, int y0, int x1, int y1, int threshold = 244) {
    int minX = x1, minY = y1, maxX = x0, maxY = y0;
    bool found = false;
    for (int y = y0; y <= y1; y++) {
      for (int x = x0; x <= x1; x++) {
        if (IsInk(buf, stride, x, y, threshold)) {
          found = true;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (!found) return null;
    int bx0 = Math.Max(x0, minX - 2);
    int by0 = Math.Max(y0, minY - 2);
    int bx1 = Math.Min(x1, maxX + 2);
    int by1 = Math.Min(y1, maxY + 2);
    return new Rectangle(bx0, by0, bx1 - bx0 + 1, by1 - by0 + 1);
  }

  static Rectangle PanelAwareRect(byte[] buf, int stride, int px0, int ry0, int px1, int ry1) {
    var tight = TightBBox(buf, stride, px0, ry0, px1, ry1, 244);
    int padY = Math.Max(10, (ry1 - ry0) / 14);
    int padX = Math.Max(6, (px1 - px0) / 30);
    int x0 = px0 + 2;
    int x1 = px1 - 2;
    int y0 = ry0 + 2;
    int y1 = ry1 - 2;
    if (tight.HasValue) {
      y0 = Math.Max(ry0 + 1, tight.Value.Y - padY);
      y1 = Math.Min(ry1 - 1, tight.Value.Y + tight.Value.Height - 1 + padY);
      x0 = Math.Max(px0 + 1, Math.Min(tight.Value.X - padX, px0 + (px1 - px0) / 8));
      x1 = Math.Min(px1 - 1, Math.Max(tight.Value.X + tight.Value.Width - 1 + padX, px1 - (px1 - px0) / 8));
      int minW = (int)((px1 - px0) * 0.88);
      if ((x1 - x0 + 1) < minW) {
        x0 = px0 + 2;
        x1 = px1 - 2;
      }
    }
    return new Rectangle(x0, y0, Math.Max(1, x1 - x0 + 1), Math.Max(1, y1 - y0 + 1));
  }

  static void WipeCyan(byte[] buf, int stride, int x0, int y0, int x1, int y1, int w, int h) {
    for (int y = y0; y <= y1 && y < h; y++) {
      for (int x = x0; x <= x1 && x < w; x++) {
        int i = y * stride + x * 3;
        if (IsArrowCyan(buf[i], buf[i + 1], buf[i + 2])) {
          buf[i] = 255; buf[i + 1] = 255; buf[i + 2] = 255;
        }
      }
    }
  }

  public static string ProcessMalePanels(string sheetPath, string destDir) {
    // 2x4 overview: SQUAT HINGE BRIDGE CALF / ABDUCT ZONE2 WALK THORACIC
    // Content window skips title labels + Czech caption bands.
    int[] colX0 = { 40, 400, 745, 1090 };
    int[] colX1 = { 350, 695, 1040, 1370 };
    int topY0 = 95, topY1 = 310;
    int botY0 = 430, botY1 = 680;

    using (var srcBmp = new Bitmap(sheetPath))
    using (var work = new Bitmap(srcBmp.Width, srcBmp.Height, PixelFormat.Format24bppRgb)) {
      using (var g = Graphics.FromImage(work)) g.DrawImage(srcBmp, 0, 0, srcBmp.Width, srcBmp.Height);
      int w = work.Width, h = work.Height;
      var data = work.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format24bppRgb);
      int stride = Math.Abs(data.Stride);
      byte[] buf = new byte[stride * h];
      Marshal.Copy(data.Scan0, buf, 0, buf.Length);
      WipeCyan(buf, stride, 0, 0, w - 1, h - 1, w, h);
      Marshal.Copy(buf, 0, data.Scan0, buf.Length);
      work.UnlockBits(data);

      string[] topIds = { "squat", "hinge", "bridge", "calf" };
      string[] botIds = { "abduct", "zone2", "walk", "thoracic" };
      var log = new System.Text.StringBuilder();
      log.AppendLine("Sheet: " + Path.GetFileName(sheetPath));

      // Heroes only — never overwrite day-sheet 1–4 phase crops.
      for (int c = 0; c < 4; c++) {
        var rect = PanelAwareRect(buf, stride, colX0[c], topY0, colX1[c], topY1);
        string hero = Path.Combine(destDir, topIds[c] + "-panel.jpg");
        SaveFitted(work, rect, hero);
        log.AppendFormat("  Top {0} -> {1} {2}x{3}\n", c + 1, topIds[c], rect.Width, rect.Height);
      }

      for (int c = 0; c < 4; c++) {
        string id = botIds[c];
        if (id == "zone2") {
          int mid = (colX0[c] + colX1[c]) / 2;
          var walkRect = PanelAwareRect(buf, stride, colX0[c], botY0, mid - 4, botY1);
          var bikeRect = PanelAwareRect(buf, stride, mid + 4, botY0, colX1[c], botY1);
          string walkHero = Path.Combine(destDir, "zone2-walk-panel.jpg");
          string bikeHero = Path.Combine(destDir, "zone2-bike.jpg");
          SaveFitted(work, walkRect, walkHero);
          SaveFitted(work, bikeRect, bikeHero);
          log.AppendFormat("  Bot ZONE2 walk {0}x{1} bike {2}x{3}\n", walkRect.Width, walkRect.Height, bikeRect.Width, bikeRect.Height);
          continue;
        }
        var rect = PanelAwareRect(buf, stride, colX0[c], botY0, colX1[c], botY1);
        string hero = Path.Combine(destDir, id + "-panel.jpg");
        SaveFitted(work, rect, hero);
        log.AppendFormat("  Bot {0} -> {1} {2}x{3}\n", c + 1, id, rect.Width, rect.Height);
      }
      return log.ToString();
    }
  }

  public static string ProcessDaySheet(string sheetPath, string destDir, string[] rowIds) {
    using (var srcBmp = new Bitmap(sheetPath))
    using (var cleanBmp = new Bitmap(srcBmp.Width, srcBmp.Height, PixelFormat.Format24bppRgb)) {
      using (var g = Graphics.FromImage(cleanBmp)) {
        g.DrawImage(srcBmp, 0, 0, srcBmp.Width, srcBmp.Height);
      }

      int w = cleanBmp.Width, h = cleanBmp.Height;
      var data = cleanBmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format24bppRgb);
      int stride = Math.Abs(data.Stride);
      byte[] buf = new byte[stride * h];
      Marshal.Copy(data.Scan0, buf, 0, buf.Length);

      for (int r = 0; r < 5; r++) {
        for (int c = 0; c < 4; c++) {
          for (int y = DigitY[r, 0]; y <= DigitY[r, 1] && y < h; y++) {
            for (int x = DigitX0[c]; x <= DigitX1[c] && x < w; x++) {
              int i = y * stride + x * 3;
              buf[i] = 255; buf[i + 1] = 255; buf[i + 2] = 255;
            }
          }
        }
      }
      Marshal.Copy(buf, 0, data.Scan0, buf.Length);
      cleanBmp.UnlockBits(data);

      int[] approxSplits = { 174, 336, 441, 606 };
      int[] rowBounds = new int[6];
      rowBounds[0] = 0;
      rowBounds[5] = h - 1;
      for (int s = 0; s < 4; s++) {
        int center = approxSplits[s];
        int bestY = center, bestInk = int.MaxValue;
        for (int y = center - 10; y <= center + 10; y++) {
          int ink = 0;
          for (int x = 400; x < w; x++) {
            if (IsInk(buf, stride, x, y, 245)) ink++;
          }
          if (ink < bestInk) { bestInk = ink; bestY = y; }
        }
        rowBounds[s + 1] = bestY;
      }

      var log = new System.Text.StringBuilder();
      log.AppendLine("Sheet: " + Path.GetFileName(sheetPath));

      for (int r = 0; r < Math.Min(5, rowIds.Length); r++) {
        string id = rowIds[r];
        if (string.IsNullOrEmpty(id)) continue;

        int ry0 = rowBounds[r] + (r == 0 ? 0 : 1);
        int ry1 = rowBounds[r + 1];

        int[] splitCenters = { 635, 875, 1118 };
        int[] xBounds = new int[5];
        xBounds[0] = 400;
        xBounds[4] = w - 1;
        for (int s = 0; s < 3; s++) {
          int center = splitCenters[s];
          int bestX = center, bestInk = int.MaxValue;
          for (int x = center - 30; x <= center + 30; x++) {
            int ink = 0;
            for (int y = ry0; y <= ry1; y++) {
              if (IsInk(buf, stride, x, y, 245)) ink++;
            }
            if (ink < bestInk) { bestInk = ink; bestX = x; }
          }
          xBounds[s + 1] = bestX;
        }

        log.AppendFormat("  Row {0} -> {1} (y={2}..{3}): ", r + 1, id, ry0, ry1);
        for (int c = 0; c < 4; c++) {
          int px0 = xBounds[c] + (c == 0 ? 0 : 1);
          int px1 = xBounds[c + 1];
          var rect = PanelAwareRect(buf, stride, px0, ry0, px1, ry1);
          string outFile = Path.Combine(destDir, string.Format("{0}-{1}.jpg", id, c + 1));
          SaveFitted(cleanBmp, rect, outFile);
          log.AppendFormat("{0}x{1} ", rect.Width, rect.Height);
        }
        log.AppendLine();
      }
      return log.ToString();
    }
  }
}
"@

Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing

$panels = Join-Path $SheetsDir 'male-panels-v1.jpg'
if (-not (Test-Path $panels)) { $panels = Join-Path $SheetsDir 'part1.jpg' }
Write-Output ([ProtocolSheetCropper]::ProcessMalePanels($panels, $DestDir))

# Day 1 — legs/core 1–4 sequences (authoritative phases for squat..abduct)
Write-Output ([ProtocolSheetCropper]::ProcessDaySheet(
  (Join-Path $SheetsDir 'day1.jpg'), $DestDir,
  [string[]]@('squat', 'hinge', 'bridge', 'calf', 'abduct')
))

# Day 2 — walk / thoracic 1–4 (skip bad abduct row; calf already from day1)
Write-Output ([ProtocolSheetCropper]::ProcessDaySheet(
  (Join-Path $SheetsDir 'day2.jpg'), $DestDir,
  [string[]]@('zone2-walk', 'walk', 'thoracic', '', '')
))

# Day 3 — arms/grip 1–4 sequences
Write-Output ([ProtocolSheetCropper]::ProcessDaySheet(
  (Join-Path $SheetsDir 'day3.jpg'), $DestDir,
  [string[]]@('press', 'row', 'wallslide', 'grip', 'carry')
))

# Day 4 — back/balance 1–4 sequences
Write-Output ([ProtocolSheetCropper]::ProcessDaySheet(
  (Join-Path $SheetsDir 'day4.jpg'), $DestDir,
  [string[]]@('catcamel', 'bird', 'deadbug', 'balance', 'balance-front')
))

Write-Output "All protocol exercise JPGs written to $DestDir"
