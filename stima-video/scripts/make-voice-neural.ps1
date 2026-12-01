# Genera la voce narrante con Edge Neural TTS (Diego) e converte in WAV
$ErrorActionPreference = "Stop"
$out = Join-Path $PSScriptRoot "..\assets"
New-Item -ItemType Directory -Force -Path $out | Out-Null

$lines = @(
  "Stima è il gestionale semplice per artigiani che vogliono fare presto.",
  "Incassi, preventivi e scadenze: tutto sotto controllo, in una schermata.",
  "Crei un preventivo in un minuto. Il cliente accetta e firma dal link.",
  "Cronometri il lavoro, e le ore diventano una voce del preventivo.",
  "Magazzino sempre aggiornato: sai subito quando un materiale sta finendo.",
  "I clienti prenotano da soli, scegliendo giorno e orario. Tu pensi al lavoro.",
  "La fattura elettronica è pronta. P D F ed export per il commercialista.",
  "Lavora in team e inizia gratis. Stima: il preventivo diventa semplice."
)

$voice = "it-IT-DiegoNeural"
$rate = "+10%"
$pitch = "+0Hz"

for ($i = 0; $i -lt $lines.Count; $i++) {
  $n = $i + 1
  $mp3 = Join-Path $out ("vo{0}.mp3" -f $n)
  $wav = Join-Path $out ("vo{0}.wav" -f $n)
  python -m edge_tts --voice $voice --rate=$rate --pitch=$pitch --text $lines[$i] --write-media $mp3
  ffmpeg -y -loglevel error -i $mp3 -ar 44100 -ac 1 -sample_fmt s16 $wav
  Remove-Item $mp3 -ErrorAction SilentlyContinue
  Write-Output ("OK vo{0}: {1}" -f $n, $lines[$i])
}
