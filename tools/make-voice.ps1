# Records every word's Chinese / Japanese form into small audio files (audio/zh/*.m4a, audio/ja/*.m4a)
# using Windows' own voices, so players hear the words without installing anything on their phone.
#
# Needs the Windows voices for the language:
#   Settings -> Time & Language -> Speech -> Add voices -> Chinese (Simplified, China) / Japanese
#
# Usage:  powershell -ExecutionPolicy Bypass -File tools\make-voice.ps1 -Lang zh   (or ja, or test)
param([ValidateSet("zh", "ja", "test")][string]$Lang = "test", [switch]$Force)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime]
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.RandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]

# --- helpers to wait for WinRT async calls from PowerShell ---
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 }
function Await($op, [Type]$result) {
  $m = $asTask | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
  $t = $m.MakeGenericMethod($result).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result
}
function AwaitProgress($op, [Type]$progress) {
  $m = $asTask | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' } | Select-Object -First 1
  $t = $m.MakeGenericMethod($progress).Invoke($null, @($op)); $t.Wait(-1) | Out-Null
}
function AwaitAction($op) {
  $m = $asTask | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
  $t = $m.Invoke($null, @($op)); $t.Wait(-1) | Out-Null
}

$root = Join-Path (Split-Path -Parent $PSScriptRoot) "public"   # the game files (packs/, audio/) live in public/
$culture = @{ zh = "zh-CN"; ja = "ja-JP"; test = "en-US" }[$Lang]
$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$voices = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.Language -eq $culture }
# clearest standard voices first (female, standard accent); otherwise whatever is installed
$voice = ($voices | Where-Object { $_.DisplayName -match "Haruka|Huihui|Xiaoxiao" } | Select-Object -First 1)
if (-not $voice) { $voice = $voices | Select-Object -First 1 }
if (-not $voice) { Write-Error "No Windows voice for $culture. Add it in Settings -> Time & Language -> Speech -> Add voices."; exit 1 }
$synth.Voice = $voice
$synth.Options.SpeakingRate = 0.9
Write-Host "Voice: $($voice.DisplayName)"

# words: id|text pairs from the game packs (written form for Chinese, written form for Japanese)
function Read-Words {
  $words = @{}
  if ($Lang -eq "test") { $words["hello"] = "hello"; $words["thank you"] = "thank you"; return $words }
  $files = if ($Lang -eq "zh") { Get-ChildItem "$root\packs\extra-[0-9].js" } else { Get-ChildItem "$root\packs\extra-ja-*.js" }
  foreach ($f in $files) {
    $txt = [IO.File]::ReadAllText($f.FullName, [Text.Encoding]::UTF8)
    foreach ($m in [regex]::Matches($txt, '"((?:[^"\\]|\\.)+)"\s*:\s*"([^"]+)"')) {
      $parts = $m.Groups[2].Value.Split("|")
      # Chinese: the characters. Japanese: the kana reading, so kanji are never misread.
      $words[$m.Groups[1].Value] = if ($Lang -eq "ja" -and $parts.Count -gt 1 -and $parts[1]) { $parts[1] } else { $parts[0] }
    }
  }
  return $words
}
# file name for a word id (same rule as js/app.js audioName)
function FileName([string]$id) { ($id.ToLower() -replace "[^a-z0-9]+", "-").Trim("-") }

$outDir = Join-Path $root "audio\$Lang"
New-Item -ItemType Directory -Force $outDir | Out-Null
$profile = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateM4a([Windows.Media.MediaProperties.AudioEncodingQuality]::Low)
$profile.Audio.ChannelCount = 1; $profile.Audio.SampleRate = 22050; $profile.Audio.Bitrate = 32000
$transcoder = New-Object Windows.Media.Transcoding.MediaTranscoder

$words = Read-Words
$i = 0; $made = 0
foreach ($id in ($words.Keys | Sort-Object)) {
  $i++
  $name = FileName $id
  if (-not $name) { continue }
  $dest = Join-Path $outDir "$name.m4a"
  if ((Test-Path $dest) -and -not $Force) { continue }
  $stream = Await ($synth.SynthesizeTextToStreamAsync($words[$id])) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
  New-Item -ItemType File -Force $dest | Out-Null
  $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($dest)) ([Windows.Storage.StorageFile])
  $out = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::ReadWrite)) ([Windows.Storage.Streams.IRandomAccessStream])
  $prep = Await ($transcoder.PrepareStreamTranscodeAsync($stream, $out, $profile)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $prep.CanTranscode) { Write-Warning "cannot encode $id ($($prep.FailureReason))"; $out.Dispose(); continue }
  AwaitProgress ($prep.TranscodeAsync()) ([double])
  $out.Dispose(); $stream.Dispose()
  $made++
  if ($made % 50 -eq 0) { Write-Host "$i / $($words.Count)" }
}
Write-Host "Done: $made new files in $outDir ($($words.Count) words)"
