Add-Type -AssemblyName System.Speech
$out = Join-Path $PSScriptRoot "..\assets"
New-Item -ItemType Directory -Force -Path $out | Out-Null

$lines = @(
  "Stima è il C R M semplice per artigiani e professionisti.",
  "Hai tutto sotto controllo: incassi, preventivi e scadenze.",
  "Crei un preventivo in un minuto. Il cliente lo accetta e firma dal link.",
  "Cronometri il lavoro, e le ore diventano una voce del preventivo.",
  "Il magazzino si aggiorna da solo e ti avvisa quando un materiale sta finendo.",
  "I clienti prenotano online, scegliendo giorno e orario liberi.",
  "Fatture, P D F e X M L per lo S D I, con export per il commercialista.",
  "Lavora in team e inizia gratis. Stima: il preventivo diventa semplice."
)

$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SelectVoice("Microsoft Elsa Desktop")
$synth.Rate = -1
$synth.Volume = 100

for ($i = 0; $i -lt $lines.Count; $i++) {
  $file = Join-Path $out ("vo{0}.wav" -f ($i + 1))
  $synth.SetOutputToWaveFile($file)
  $synth.Speak($lines[$i])
  $synth.SetOutputToNull()
  Write-Output ("OK vo{0}: {1}" -f ($i + 1), $lines[$i])
}
$synth.Dispose()
