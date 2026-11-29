// Festool-Bluetooth-Geräte (Akkus, Sauger, Schleifer, Sägen …) passiv mithören – nichts senden, nicht koppeln.
// Format der Werbedaten nach tiehfood/ha-festool-connected (MIT-Lizenz, Home-Assistant-Integration):
//   Dienstdaten zur UUID 0xFE39 (Hersteller-ID 0x044F), Byte 0 = Gerätefamilie (0x01 Akku alt, 0x06 Akku neu);
//   Ladestand: alt Byte 1, neu Byte 1 & 0x7F; neu zusätzlich Byte 3 Lade-, 4 Entladezustand, 5 Softwarestand,
//   6–9 Materialnummer (uint32 LE), 10–13 Seriennummer (uint32 LE), 15 Fähigkeiten.
// Andere Geräte (ETSC, CSC SYS 50, CT …) werden erkannt, ihre Werte sind nicht entschlüsselt.
// Nicht von Festool dokumentiert.

/** Materialnummer → [Typbezeichnung, Gerätegruppe] (aus derselben Quelle) */
const CATALOG = {
  201916: ['CTL MINI I CH', 'CTCompact'],
  201917: ['CTL MINI I DK', 'CTCompact'],
  201918: ['CTL MINI I GB 230V', 'CTCompact'],
  201919: ['CTL MINI I GB 110V', 'CTCompact'],
  201920: ['CT MINI I HEPA USA', 'CTCompact'],
  201921: ['CT MINI I HEPA AUS', 'CTCompact'],
  201922: ['CTL MIDI I', 'CTCompact'],
  201923: ['CTL MIDI I CH', 'CTCompact'],
  201924: ['CTL MIDI I DK', 'CTCompact'],
  201925: ['CTL MIDI I GB 230V', 'CTCompact'],
  201926: ['CTL MIDI I GB 110V', 'CTCompact'],
  201927: ['CT MIDI I HEPA USA', 'CTCompact'],
  201928: ['CT MIDI I HEPA AUS', 'CTCompact'],
  201929: ['CTL MIDI I KR', 'CTCompact'],
  201931: ['CTL MINI I', 'CTCompact'],
  201932: ['CTM MIDI I CH', 'CTCompact'],
  201933: ['CTM MIDI I DK', 'CTCompact'],
  201934: ['CTM MIDI I GB 110V', 'CTCompact'],
  201935: ['CTM MIDI I GB 230V', 'CTCompact'],
  202425: ['CTL 36 E AC-LHS CH FL', 'Planex'],
  202448: ['CTM 36 E AC-LHS FL', 'Planex'],
  202449: ['CTM36 E AC-LHS GB110V FL', 'Planex'],
  202451: ['CTM 36 E AC-LHS DK FL', 'Planex'],
  203449: ['CTL MIDI', 'CTCompact'],
  203944: ['CTL MIDI CN', 'CTCompact'],
  204069: ['CTM 36 E AC LHS GB 230V', 'Planex'],
  204379: ['CTL MIDI I (3M)', 'CTCompact'],
  204821: ['CTL MIDI I AUS', 'CTCompact'],
  204907: ['TDC18/4 KR', 'TDC'],
  204967: ['TPC 18/4 US', 'TPC'],
  205045: ['TPC 18/4 KR', 'TPC'],
  205212: ['LHS 2 225 EQ', 'Planex'],
  205213: ['LHS 2 225 EQI US', 'Planex'],
  205214: ['LHS 2 225 EQI GB 110V', 'Planex'],
  205419: ['SCA 16', 'SCA'],
  205508: ['CTMC MIDI I', 'CTC'],
  205509: ['CTLC MIDI I', 'CTC'],
  205510: ['CTC MIDI I HEPA US', 'CTC'],
  205512: ['CTLC MINI I', 'CTC'],
  205712: ['CSC SYS 50', 'CSCSys'],
  205713: ['CSC SYS 50 US', 'CSCSys'],
  10019662: ['CTM MIDI I', 'CTCompact'],
  10026515: ['BLUETOOTH CT-F I/M', 'CTModule'],
  10028062: ['BP 18 LI6,2 ASI', 'BatteryPack'],
  10029918: ['CT-F I', 'CTRemote'],
  10030310: ['BP 18 LI 3,1 ERGO I', 'BatteryPack'],
  10031138: ['BP 18 LI 5,2 ASI', 'BatteryPack'],
  10037419: ['CTMC SYS I', 'CTCSys'],
  10038106: ['TPC18/4 EU', 'TPC'],
  10039318: ['TDC18/4', 'TDC'],
  10041366: ['BP 18 LI 3,1 CI', 'BatteryPack'],
  10044087: ['LHS 2 225 EQI', 'Planex'],
  10220377: ['BP18 LI 4,0HPC-ASI', 'BatteryPack'],
  10262545: ['BP 18 LI 8,0 HP-ASI', 'BatteryPack'],
  10288953: ['CTM MIDI I AU', 'CTCompact'],
  10334821: ['EXO 18', 'EXO'],
  10363213: ['CXS 18 EU', 'CXS'],
  10363217: ['CXS 18 KR', 'CXS'],
  10363218: ['CXS 18 US', 'CXS'],
  10363225: ['TXS 18 EU', 'TXS'],
  10363229: ['TXS 18 CJK', 'TXS'],
  10363230: ['TXS 18 US', 'TXS'],
  10419326: ['CTLC SYS I', 'CTCSys'],
  10419330: ['CTC SYS I HEPA (USA)', 'CTCSys'],
  10423617: ['SCA 16 US', 'SCA'],
  10423618: ['SCA 16 CN', 'SCA'],
  10423619: ['SCA 16 KR', 'SCA'],
  10425151: ['SCA 16 GB 240 V', 'SCA'],
  10425152: ['SCA 16 AU', 'SCA'],
  10469354: ['PSC 500', 'PSC'],
  10469355: ['PSBC 500', 'PSC'],
  10471979: ['HLC 82', 'HLC'],
  10473577: ['BP 18 LI 5,2 ASI', 'BatteryPack'],
  10480614: ['PSC 500 US', 'PSC'],
  10480615: ['PSBC 500 US', 'PSC'],
  10487030: ['ETSC 2 150', 'ETSC'],
  10508785: ['CTLC MIDI I (KR)', 'CTCompact'],
  10521912: ['CXS 18 GB', 'CXS'],
  10521913: ['TXS 18 GB', 'TXS'],
  10570666: ['BP 18 LI 4,0 HPC-ASI BLE', 'BatteryPack'],
  10651878: ['BP 18 LI 5,2 ASI', 'BatteryPack'],
  10657253: ['BP 18 LI 5,0 ASI', 'BatteryPack'],
  10676334: ['CTM MIDI I CH', 'CTCompact'],
  10676335: ['CTL MIDI I CH', 'CTCompact'],
  10676336: ['CTL MINI I CH', 'CTCompact'],
  10676782: ['BP 18 LI 3,0 ERGO-I', 'BatteryPack'],
  10679061: ['ETSC 2 125', 'ETSC'],
  10679062: ['DTSC 200', 'DTSC'],
  10679096: ['ETSC 2 150 US', 'ETSC'],
  10679097: ['ETSC 2 125 US', 'ETSC'],
  10679102: ['ETSC 2 150 KR', 'ETSC'],
  10679103: ['ETSC 2 125 KR', 'ETSC'],
  10679104: ['DTSC 200 KR', 'DTSC'],
  10685270: ['OFKC 500 EU', 'OFKC'],
  10695020: ['HKC 55 KEB EU', 'HKC'],
  10704054: ['CTM MIDI I CH', 'CTCompact'],
  10704056: ['CTL MIDI I CH', 'CTCompact'],
  10704057: ['CTL MINI I CH', 'CTCompact'],
  10712299: ['SD I-CT26-48 FR/BE', 'DLSSocketModule'],
  10715513: ['EXO 18 (US)', 'EXO'],
  10723145: ['MFKC 700 EU', 'MFKC'],
  10723146: ['MFKC 700 KA EU', 'MFKC'],
  10723815: ['BP 18 LI 5,0 ASI', 'BatteryPack'],
  10723905: ['BP 18 LI 3,0 ERGO-I', 'BatteryPack'],
  10734278: ['TSC 55 KSEB EU', 'TSC'],
  10743173: ['CTM 26 EI AC 230V', 'CTEI'],
  10743174: ['CTM 26 EI AC GB 110V', 'CTEI'],
  10743175: ['CTM 26 EI AC DK 230 V', 'CTEI'],
  10743176: ['CTM 26 EI AC GB 230V', 'CTEI'],
  10743177: ['CTM 26 EI AC CH 230 V', 'CTEI'],
  10743798: ['CTM 36 EI AC', 'CTEI'],
  10743800: ['CTM 36 EI AC GB 110V', 'CTEI'],
  10743801: ['CTM 36 EI AC DK 230V', 'CTEI'],
  10743803: ['CTM 36 EI AC (AU)', 'CTEI'],
  10743806: ['CTM 36 EI AC GB 230V', 'CTEI'],
  10743807: ['CTM 48 EI AC 230V', 'CTEI'],
  10743821: ['CTH 26 EI 230V', 'CTEI'],
  10743822: ['CTH 26 EI DK 230V', 'CTEI'],
  10743823: ['CTH 26 EI CH 230V', 'CTEI'],
  10743825: ['CTH 26 EI AU 240V', 'CTEI'],
  10743834: ['CT 26 EI HEPA US 120V', 'CTEI'],
  10743835: ['CT 36 EI HEPA US 120V', 'CTEI'],
  10743837: ['CT 36 EI AC HEPA US 120V', 'CTEI'],
  10743845: ['CT 48 EI AC HEPA US 120V', 'CTEI'],
  10743849: ['CTL 26 EI AC CH 230V', 'CTEI'],
  10743850: ['CTL 26 EI AC GB 230V', 'CTEI'],
  10743851: ['CTL 26 EI AC 230V', 'CTEI'],
  10743856: ['CTL 36 EI AC 230V', 'CTEI'],
  10743858: ['CTL 36 EI AC CH 230V', 'CTEI'],
  10743862: ['CTL 36 EI AC KR 220V', 'CTEI'],
  10744044: ['CTL 26 EI KR 220V', 'CTEI'],
  10744045: ['CTL 26 EI 230V', 'CTEI'],
  10744046: ['CTL 26 EI DK 230V', 'CTEI'],
  10744047: ['CTL 26 EI GB 110V', 'CTEI'],
  10744048: ['CTL 26 EI GB 230V', 'CTEI'],
  10744052: ['CTL 26 EI CH 230V', 'CTEI'],
  10744053: ['CTL 36 EI 230V', 'CTEI'],
  10744054: ['CTL 36 EI GB 230V', 'CTEI'],
  10744056: ['CTL 36 EI KR 220V', 'CTEI'],
  10744057: ['CTL 36 EI CH 230V', 'CTEI'],
  10744062: ['CTL 48 EI 230V', 'CTEI'],
  10744063: ['CTM 26 EI 230V', 'CTEI'],
  10744064: ['CTM 26 EI DK 230V', 'CTEI'],
  10744142: ['CTM 26 EI GB 230V', 'CTEI'],
  10744143: ['CTM 26 EI AU 240V', 'CTEI'],
  10744146: ['CTM 36 EI 230V', 'CTEI'],
  10744147: ['CTM 36 EI AU 240V', 'CTEI'],
  10744149: ['CTM 48 EI 230V', 'CTEI'],
  10752007: ['DFC 500 EU', 'DFC'],
  10774624: ['BG SD I-CT26-48', 'DLSSocketModule'],
  10774927: ['BG DL I-CT26-48', 'DLSAirModule'],
  10779819: ['EXO 18 (GB)', 'EXO'],
  10784420: ['HLC 82 EB-BASIC US', 'HLC'],
  10785542: ['PSC 500 CJK', 'PSC'],
  10786941: ['BP 18 LI 3,0 ERGO I', 'BatteryPack'],
  10796090: ['HPP2P AKKUPACK', 'BatteryPack'],
  10796768: ['LHS 2 225 EQI KR', 'Planex'],
  10802634: ['EXO 18-BASIC', 'EXO'],
  10813628: ['BP 18 LI 5,0 HP-ASI', 'BatteryPack'],
  10815628: ['CTL 26 EI-FLR', 'CTEI'],
  10815629: ['CTM 26 EI-FLR', 'CTEI'],
  10816154: ['SD I-CT26-48 DK', 'DLSSocketModule'],
  10816157: ['SD I-CT26-48 CH', 'DLSSocketModule'],
  10816158: ['SD I-CT26-48 GB', 'DLSSocketModule'],
  10816159: ['SD I-CT26-48 US', 'DLSSocketModule'],
  10816160: ['SD I-CT26-48 KR', 'DLSSocketModule'],
  10829528: ['TSC 55 KSEB US', 'TSC'],
  10829534: ['TSC 55 KSEB KR', 'TSC'],
  10829893: ['HKC 55 KEB US', 'HKC'],
  10829895: ['HKC 55 KEB KR', 'HKC'],
  10830351: ['CTL MINI I 230V FL', 'CTCompactV2'],
  10830352: ['CTL MINI I CH 230V FL', 'CTCompactV2'],
  10830353: ['CTL MINI I DK 230V FL', 'CTCompactV2'],
  10830354: ['CTL MINI I GB 110V FL', 'CTCompactV2'],
  10830355: ['CTL MINI I GB 230V FL', 'CTCompactV2'],
  10830356: ['CTL MIDI I EU 230V FL', 'CTCompactV2'],
  10830357: ['CTL MIDI I CN 230V FL', 'CTCompactV2'],
  10830607: ['CTL MIDI I CH 230V FL', 'CTCompactV2'],
  10830608: ['CTL MIDI I DK 230V FL', 'CTCompactV2'],
  10830609: ['CTL MIDI I GB 110V FL', 'CTCompactV2'],
  10830610: ['CTL MIDI I GB 230V FL', 'CTCompactV2'],
  10830611: ['CTL MIDI I KR 220V FL', 'CTCompactV2'],
  10830612: ['CTM MIDI I EU 230V FL', 'CTCompactV2'],
  10830613: ['CTM MIDI I AU 240V FL', 'CTCompactV2'],
  10830614: ['CTM MIDI I CH 230V FL', 'CTCompactV2'],
  10830615: ['CTM MIDI I DK 230V FL', 'CTCompactV2'],
  10830616: ['CTM MIDI I GB 110V FL', 'CTCompactV2'],
  10830617: ['CTM MIDI I GB 230V FL', 'CTCompactV2'],
  10830618: ['CT MIDI I HEPA US 120V F', 'CTCompactV2'],
  10830628: ['OFKC 500 US', 'OFKC'],
  10830629: ['OFKC 500 KR', 'OFKC'],
  10830632: ['MFKC 700 US', 'MFKC'],
  10830633: ['MFKC 700 KA US', 'MFKC'],
  10885063: ['PSBC 500 CJK', 'PSC'],
  10893202: ['DFC 500 US', 'DFC'],
  10893207: ['DFC 500 KR', 'DFC'],
  10966595: ['CTL MIDI I AC EU 230V', 'CTCompactV2'],
  10966596: ['CTL MIDI I AC GB 110V', 'CTCompactV2'],
  10966597: ['CTL MIDI I AC GB 230V', 'CTCompactV2'],
  10966598: ['CTL MIDI I AC KR 220V', 'CTCompactV2'],
  10966599: ['CTL MIDI I AC CN 230V', 'CTCompactV2'],
  10966600: ['CTM MIDI I AC EU 230V', 'CTCompactV2'],
  10966601: ['CTM MIDI I AC CH 230V', 'CTCompactV2'],
  10966602: ['CTM MIDI I AC GB 110V', 'CTCompactV2'],
  10966603: ['CTM MIDI I AC GB 230V', 'CTCompactV2'],
  10966604: ['CTM MIDI I AC DK 230V', 'CTCompactV2'],
  10966605: ['CTM MIDI I AC AU 240V', 'CTCompactV2'],
  10966606: ['CTH MIDI I AC EU 230V', 'CTCompactV2'],
  10966607: ['CTH MIDI I AC DK 230V', 'CTCompactV2'],
  10966608: ['CTH MIDI I AC AU 240V', 'CTCompactV2'],
  11013968: ['BP 18 TBX 4 C-ASI', 'BatteryPack'],
  11020161: ['CT MIDI I HEPA US120V FL', 'CTCompactV2'],
  11057924: ['BP 18 TBX 8 ASI', 'BatteryPack'],
  11088984: ['CTL MIDI I AC CH 230V FL', 'CTCompactV2'],
  11118825: ['SYSLITE DUO-H EU+US', 'DuoH'],
  11118829: ['SYSLITE DUO-H KR', 'DuoH']
};

const hexToBytes = (h) => { const s = String(h || '').replace(/[^0-9a-f]/gi, ''); const out = []; for (let i = 0; i + 1 < s.length; i += 2) out.push(parseInt(s.slice(i, i + 2), 16)); return out; };
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

/** Dienstdaten FE39 (ohne die zwei UUID-Bytes) entschlüsseln. */
function decodeFestool(bytes) {
  const b = Array.isArray(bytes) ? bytes : hexToBytes(bytes);
  if (b.length < 2) return null;
  const fam = b[0];
  const out = { family: fam, kind: fam === 0x01 || fam === 0x06 ? 'akku' : 'geraet', soc: null, material: null, serial: null, model: null, group: null, charge: null, discharge: null, sw: null, raw: b.map((x) => x.toString(16).padStart(2, '0')).join(' ') };
  if (fam === 0x01) out.soc = b[1] <= 100 ? b[1] : null;
  if (fam === 0x06) {
    const v = b[1] & 0x7f; out.soc = v <= 100 ? v : null;
    if (b.length >= 16) {
      out.charge = b[3]; out.discharge = b[4]; out.sw = b[5];
      out.material = u32(b, 6); out.serial = u32(b, 10);
    }
  }
  if (out.material && CATALOG[out.material]) { out.model = CATALOG[out.material][0]; out.group = CATALOG[out.material][1]; }
  return out;
}

/** Eine Zeile vom Windows-Scanner (JSON) in einen Geräteeintrag umwandeln – null, wenn kein Festool-Gerät. */
function parseScanLine(line, now = Date.now()) {
  let j; try { j = JSON.parse(line); } catch { return null; }
  if (!j || typeof j !== 'object' || !j.addr) return null;
  const sds = [].concat(j.sd || []).map(String);
  const fe = sds.find((s) => /^39fe/i.test(s));
  const md = [].concat(j.md || []).map(String);
  if (!fe && !md.length) return null;
  const d = fe ? decodeFestool(fe.slice(4)) : null;
  return { id: String(j.addr), rssi: Number.isFinite(j.rssi) ? j.rssi : null, name: typeof j.name === 'string' ? j.name : '', seen: now, ...(d || { kind: 'geraet', family: null, soc: null, material: null, serial: null, model: null, group: null, charge: null, discharge: null, sw: null, raw: '' }), mfg: md[0] || '' };
}

/** PowerShell-Skript: Windows-Bluetooth-Werbung mithören (WinRT BluetoothLEAdvertisementWatcher), nur Festool-Geräte ausgeben. */
function scanScript(seconds = 30) {
  const s = Math.max(5, Math.min(300, Math.round(seconds)));
  return `$ErrorActionPreference = 'Stop'
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Devices.Bluetooth.Advertisement.BluetoothLEAdvertisementWatcher, Windows.Devices.Bluetooth, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $w = New-Object Windows.Devices.Bluetooth.Advertisement.BluetoothLEAdvertisementWatcher
  $w.ScanningMode = [Windows.Devices.Bluetooth.Advertisement.BluetoothLEScanningMode]::Active
  function Hex($buf) { if ($null -eq $buf -or $buf.Length -eq 0) { return '' }; $r = [Windows.Storage.Streams.DataReader]::FromBuffer($buf); $b = New-Object byte[] $buf.Length; $r.ReadBytes($b); return (($b | ForEach-Object { $_.ToString('x2') }) -join '') }
  Register-ObjectEvent -InputObject $w -EventName Received -SourceIdentifier wpad | Out-Null
  $w.Start()
  [Console]::Out.WriteLine('{"status":"scan"}'); [Console]::Out.Flush()
  $end = (Get-Date).AddSeconds(${s})
  while ((Get-Date) -lt $end) {
    $e = Wait-Event -SourceIdentifier wpad -Timeout 1
    while ($e) {
      $a = $e.SourceEventArgs
      Remove-Event -EventIdentifier $e.EventIdentifier
      try {
        $sd = @(); foreach ($x in $a.Advertisement.DataSections) { if ($x.DataType -eq 0x16) { $sd += (Hex $x.Data) } }
        $md = @(); foreach ($m in $a.Advertisement.ManufacturerData) { if ($m.CompanyId -eq 0x044F) { $md += (Hex $m.Data) } }
        $hit = @($sd | Where-Object { $_.StartsWith('39fe') })
        if ($hit.Count -gt 0 -or $md.Count -gt 0) {
          $o = [ordered]@{ addr = $a.BluetoothAddress.ToString('x12'); rssi = [int]$a.RawSignalStrengthInDBm; name = [string]$a.Advertisement.LocalName; sd = $sd; md = $md }
          [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 3)); [Console]::Out.Flush()
        }
      } catch { }
      $e = Get-Event -SourceIdentifier wpad -ErrorAction SilentlyContinue | Select-Object -First 1
    }
  }
  $w.Stop()
  [Console]::Out.WriteLine('{"status":"ende"}')
} catch {
  [Console]::Out.WriteLine((@{ status = 'fehler'; message = $_.Exception.Message } | ConvertTo-Json -Compress))
}
`;
}
/** PowerShell -EncodedCommand erwartet UTF-16LE in Base64. */
const encodeCommand = (script) => Buffer.from(script, 'utf16le').toString('base64');

module.exports = { CATALOG, decodeFestool, parseScanLine, scanScript, encodeCommand, hexToBytes };
