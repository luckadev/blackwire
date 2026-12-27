# Render the same two strokes as mark.svg. Modern ICO entries can contain PNGs.
Add-Type -AssemblyName System.Drawing
$images = foreach ($size in 16, 24, 32, 48, 64, 128, 256) {
    $bitmap = [Drawing.Bitmap]::new($size, $size)
    $canvas = [Drawing.Graphics]::FromImage($bitmap)
    $pen = [Drawing.Pen]::new([Drawing.Color]::White, 6)
    $memory = [System.IO.MemoryStream]::new()
    try {
        $canvas.Clear([Drawing.Color]::Black)
        $canvas.ScaleTransform($size / 64, $size / 64)
        $canvas.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $pen.StartCap = $pen.EndCap = [Drawing.Drawing2D.LineCap]::Round
        $pen.LineJoin = [Drawing.Drawing2D.LineJoin]::Round
        $canvas.DrawLines($pen, [Drawing.Point[]]@(
            [Drawing.Point]::new(7,15), [Drawing.Point]::new(19,49), [Drawing.Point]::new(32,20),
            [Drawing.Point]::new(45,49), [Drawing.Point]::new(57,15)))
        $canvas.DrawLines($pen, [Drawing.Point[]]@(
            [Drawing.Point]::new(26,49), [Drawing.Point]::new(32,36), [Drawing.Point]::new(38,49)))
        $bitmap.Save($memory, [Drawing.Imaging.ImageFormat]::Png)
        [pscustomobject]@{ Size = $size; Png = $memory.ToArray() }
    } finally {
        $memory.Dispose()
        $pen.Dispose()
        $canvas.Dispose()
        $bitmap.Dispose()
    }
}
$writer = [System.IO.BinaryWriter]::new([System.IO.File]::Create("$PSScriptRoot\obj\mark.ico"))
try {
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]$images.Count)
    $offset = 6 + 16 * $images.Count
    foreach ($entry in $images) {
        $writer.Write([byte]($entry.Size % 256))
        $writer.Write([byte]($entry.Size % 256))
        $writer.Write([uint16]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]32)
        $writer.Write([uint32]$entry.Png.Length)
        $writer.Write([uint32]$offset)
        $offset += $entry.Png.Length
    }
    foreach ($entry in $images) { $writer.Write([byte[]]$entry.Png) }
} finally { $writer.Dispose() }
