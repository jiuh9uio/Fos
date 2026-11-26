/** Markenprodukte – Zeilenformat: Marke | Produktname | Einheit |suchbegriffe (;)|Varianten (;) */
import type { Dept } from '../bauCatalog';
export const ROWS: [Dept, string, string][] = [
  // ───────────────────────── Schrauben, Dübel & Beschläge ─────────────────────────
  ['Schrauben, Dübel & Beschläge', 'Schrauben', `
SPAX|Universalschraube Senkkopf|Packung|spax schraube;spanplattenschraube;holzschraube;wirox;universalschraube;spacks|3,0 × 16 mm;3,5 × 30 mm;4,0 × 40 mm;4,5 × 50 mm;5,0 × 60 mm;6,0 × 80 mm
SPAX|Senkkopf Teilgewinde|Packung|spax teilgewinde;holzschraube teilgewinde;konstruktionsschraube|4,0 × 50 mm;5,0 × 70 mm;6,0 × 100 mm
SPAX|Senkkopf Edelstahl A2|Packung|spax edelstahl;spax rostfrei;v2a schraube;nirosta;edelstahlschraube|3,5 × 30 mm;4,0 × 40 mm;4,5 × 50 mm;5,0 × 60 mm
SPAX|Halbrundkopf|Packung|spax rundkopf;linsenkopf;spax halbrund|3,5 × 16 mm;4,0 × 20 mm;4,5 × 25 mm
SPAX|Rückwandschraube|Packung|spax rückwand;rueckwandschraube;schrankrückwand schraube|3,0 × 16 mm;3,5 × 20 mm
SPAX|Tellerkopf|Packung|holzbauschraube;tellerkopfschraube;dachlatten schraube|6 × 80 mm;8 × 120 mm;8 × 200 mm;10 × 300 mm
SPAX|Terrassenschraube Edelstahl|Packung|spax terrasse;dielenschraube;terrassenschrauben;terassenschraube|4,5 × 45 mm;5,0 × 50 mm;5,0 × 60 mm
SPAX|Fassadenschraube|Packung|spax fassade;fassadenbrett schraube;holzfassade|4,5 × 35 mm;4,5 × 50 mm
SPAX|Sechskantkopf|Packung|spax sechskant;schlüsselschraube spax|8 × 80 mm;10 × 120 mm
SPAX|Sortimentsbox|Set|spax set;spax box;schraubenkoffer spax;schraubensortiment
Würth|ASSY 4 Holzschraube Senkkopf|Packung|assy;assy 4;würth schraube;wuerth assy;holzschraube würth|3,5 × 30 mm;4,0 × 40 mm;4,5 × 50 mm;5,0 × 60 mm;6,0 × 80 mm
Würth|ASSY 4 Holzbauschraube Tellerkopf|Packung|assy tellerkopf;holzbauschraube würth;wuerth tellerkopf|6 × 100 mm;8 × 160 mm;10 × 240 mm
Würth|ASSY 4 Edelstahlschraube A2|Packung|assy edelstahl;assy a2;würth rostfrei|4,0 × 40 mm;5,0 × 50 mm
Würth|ASSY plus|Packung|assy plus;würth holzschraube vollgewinde|5 × 80 mm;6 × 120 mm;8 × 200 mm
Würth|Zebra Piasta Bohrschraube|Packung|zebra;piasta;würth bohrschraube;blech bohrschraube;wuerth zebra|4,2 × 19 mm;4,8 × 25 mm;5,5 × 32 mm
Würth|Zebra Schnellbauschraube|Packung|zebra trockenbau;gk schraube würth;rigipsschraube|3,5 × 25 mm;3,5 × 35 mm;3,9 × 45 mm
Würth|AMO III Fensterbauschraube|Packung|amo;amo 3;rahmenschraube würth;fensterschraube|7,5 × 72 mm;7,5 × 92 mm;7,5 × 112 mm;7,5 × 132 mm
Würth|Betonschraube W-BS|Packung|w-bs;würth betonschraube;schraubanker würth|6 × 50 mm;8 × 75 mm;10 × 100 mm
Würth|Sechskantschraube DIN 933|Packung|würth sechskant;maschinenschraube würth;din 933 verzinkt|M6 × 30;M8 × 40;M10 × 50;M12 × 60
Würth|Zylinderschraube DIN 912|Packung|würth inbus;imbusschraube würth;innensechskant würth|M4 × 20;M5 × 25;M6 × 30;M8 × 40
Würth|Gewindestange DIN 976|Stück|würth gewindestange;gewindestab würth|M6;M8;M10;M12;M16
Würth|Blechschraube Linsenkopf|Packung|würth blechschraube;blechtreibschraube würth|3,5 × 13 mm;4,2 × 16 mm;4,8 × 19 mm
Würth|Terrassenschraube Edelstahl A4|Packung|würth terrasse;dielenschraube a4;terrassenschraube v4a|5 × 50 mm;5 × 60 mm
Reisser|R2 Universalschraube|Packung|reisser;reißer;r2 schraube;holzschraube reisser|3,5 × 30 mm;4,0 × 40 mm;5,0 × 60 mm;6,0 × 80 mm
Reisser|Holzbauschraube|Packung|reisser holzbau;reißer holzbauschraube;tellerkopf reisser|6 × 100 mm;8 × 160 mm
Reisser|Terrassenschraube Edelstahl|Packung|reisser terrasse;dielenschraube reisser|5 × 50 mm;5 × 60 mm
Heco|Topix Senkkopf|Packung|heco topix;topix;heco schraube;holzschraube heco|3,5 × 30 mm;4,0 × 40 mm;4,5 × 50 mm;5,0 × 60 mm
Heco|Topix-plus|Packung|topix plus;heco topix plus;vollgewindeschraube|6 × 100 mm;8 × 160 mm;8 × 240 mm
Heco|Unix Vollgewindeschraube|Packung|heco unix;unix;vollgewinde;sparrenschraube|6 × 160 mm;8 × 240 mm
Heco|Multi-Monti Betonschraube|Packung|multi monti;mms;heco betonschraube;schraubanker|7,5 × 60 mm;10 × 80 mm;10 × 100 mm
Heco|Rahmenschraube|Packung|fensterschraube|7,5 × 92 mm;7,5 × 112 mm
fischer|Power-Fast II Spanplattenschraube|Packung|power fast;powerfast;fischer schraube;fpf;holzschraube fischer|3,5 × 30 mm;4,0 × 40 mm;4,5 × 50 mm;5,0 × 60 mm
fischer|Power-Full II Vollgewindeschraube|Packung|power full;fischer vollgewinde;holzbauschraube fischer|6 × 120 mm;8 × 200 mm
fischer|FFS Fensterrahmenschraube|Packung|fischer ffs;justierschraube;rahmenschraube fischer|7,5 × 92 mm;7,5 × 112 mm;7,5 × 152 mm
fischer|Gewindestange G|Stück|fischer gewindestange;gewindestab fischer|M8;M10;M12
Eurotec|KonstruX Vollgewindeschraube|Packung|eurotec;konstrux;vollgewinde eurotec|6,5 × 130 mm;8 × 220 mm;10 × 300 mm
Eurotec|Hobotec Terrassenschraube|Packung|hobotec;eurotec terrasse;dielenschraube|5 × 50 mm;5 × 60 mm
Hilti|S-MD Bohrschraube|Packung|hilti bohrschraube;s md;selbstbohrschraube|4,2 × 19 mm;5,5 × 25 mm
Hilti|HUS3 Betonschraube|Packung|hus3;hus 3;hilti betonschraube;hilti schraubanker|6 × 40 mm;8 × 60 mm;10 × 80 mm
Kreg|Taschenlochschrauben|Packung|kreg schraube;pocket hole;taschenloch;pocket screws|25 mm;32 mm;38 mm;63 mm
Dresselhaus|Spanplattenschraube|Packung|dresselhaus;holzschraube dresselhaus|3,5 × 30 mm;4,0 × 40 mm;5,0 × 50 mm
Dresselhaus|Sechskantschraube|Packung|dresselhaus sechskant;din 933 dresselhaus|M6 × 30;M8 × 40;M10 × 50
`],
  ['Schrauben, Dübel & Beschläge', 'Dübel & Anker', `
fischer|DuoPower|Packung|duo power;duopower;universaldübel;duebel;plug;fischer dübel;fischer duebel|5 × 25;6 × 30;8 × 40;10 × 50;12 × 60;14 × 70
fischer|DuoPower lang|Packung|duopower lang;duopower langversion;langer universaldübel
fischer|DuoHM|Packung|duo hm;duohm;hohlraum metalldübel fischer
fischer|Dämmstoffdübel FID|Packung|fid;dämmstoffdübel;daemmstoffduebel;wdvs dübel
fischer|Plattendübel PD|Packung|pd;plattendübel;plattenduebel
fischer|Porenbetonanker FPX-I|Packung|fpx;porenbetonanker;gasbetonanker
fischer|Nagelanker FNA II|Packung|fna;nagelanker;deckennagel
fischer|Einschlaganker EA II|Packung|ea ii;einschlaganker;deckenanker innengewinde
fischer|Zykon-Hinterschnittanker FZA|Packung|fza;zykon;hinterschnittanker
fischer|DuoPower mit Schraube|Packung|duopower set;duo power schraube;dübel mit schraube|5 × 25 S;6 × 30 S;8 × 40 S
fischer|DuoXpand|Packung|duo xpand;duoxpand;rahmendübel fischer;langschaftdübel|8 × 80;10 × 100;10 × 120;10 × 140;10 × 160
fischer|UX Universaldübel|Packung|ux;fischer ux;ux dübel;universal dübel;fischer universaldübel|5 × 30;6 × 35;8 × 50;10 × 60
fischer|UX R mit Rand|Packung|ux r;fischer ux rand;randdübel|6 × 35 R;8 × 50 R
fischer|SX Plus|Packung|sx;sx plus;spreizdübel fischer;nylondübel fischer|5 × 25;6 × 30;8 × 40;10 × 50;12 × 60
fischer|S Spreizdübel|Packung|fischer s;s dübel;klassischer dübel;graue dübel|5;6;8;10;12;14
fischer|DuoTec|Packung|duotec;duo tec;kippdübel fischer;plattenbaustoffe dübel|10;12
fischer|DuoBlade|Packung|duoblade;duo blade;gipskartondübel fischer;rigipsdübel fischer;selbstbohrend
fischer|DuoSeal|Packung|duoseal;duo seal;sanitärdübel;fliesen dübel;abdichtend|6 × 38;8 × 48
fischer|KD Kippdübel|Packung|fischer kd;kippdübel;klappdübel fischer|KD 4;KD 6;KD 8
fischer|GK Gipskartondübel|Packung|fischer gk;gk dübel;spiraldübel;rigipsdübel|ohne Schraube;mit Schraube
fischer|HM Hohlraum-Metalldübel|Packung|fischer hm;hohlraumdübel;metalldübel;hohlwanddübel|M4;M5;M6;M8
fischer|FUR Rahmendübel|Packung|fur;fischer fur;rahmendübel;fensterdübel|10 × 80;10 × 100;10 × 135;10 × 160
fischer|SXRL Langschaftdübel|Packung|sxrl;fischer sxrl;langschaft;rahmendübel lang|8 × 80;10 × 100;10 × 140
fischer|N Nageldübel|Packung|fischer nageldübel;schlagdübel fischer;einschlagdübel|5 × 40;6 × 60;8 × 80
fischer|GB Porenbetondübel|Packung|fischer gb;gasbetondübel;ytong dübel;porenbeton|8;10;14
fischer|Thermax|Packung|thermax;wdvs befestigung;dämmung montage;abstandsmontage|8/10;10/12;12/16;16/170
fischer|FAZ II Bolzenanker|Packung|faz;faz ii;fischer bolzenanker;schwerlastanker fischer|M8;M10;M12;M16
fischer|FBN II Bolzenanker|Packung|fbn;fbn ii;fischer anker;ankerbolzen|M8;M10;M12
fischer|FH II Schwerlastanker|Packung|fh ii;fischer fh;hochleistungsanker|10;12;15;18
fischer|Ultracut FBS II Betonschraube|Packung|ultracut;fbs;fbs ii;fischer betonschraube;ultra cut|6 × 40;8 × 65;10 × 80;12 × 100
fischer|FIS V 360 S Injektionsmörtel|Kartusche|fis v;fis v 360;fischer injektionsmörtel;chemischer dübel;verbundmörtel|300 ml;360 ml
fischer|FIS EM Plus Injektionsmörtel|Kartusche|fis em;fis em plus;epoxid injektionsmörtel|390 ml;585 ml
fischer|FIS VS Injektionsmörtel|Kartusche|fis vs;fischer styrolfrei|150 ml;300 ml
fischer|FIS H Siebhülse|Packung|fis h;siebhülse fischer;ankerhülse|12 × 50;16 × 85;20 × 85
fischer|FIS AM Auspresspistole|Stück|fis am;auspresspistole fischer;kartuschenpistole injektion
fischer|ABP Ausblaspumpe|Stück|abp;ausblaspumpe;bohrloch reinigen;blasebalg
fischer|Statikmischer FIS MR|Packung|mischer;statikmischer;mischdüse;fis mr
fischer|Gerüstöse GS|Packung|gerüstöse;fischer gs;ringöse|12 × 120;12 × 160
fischer|FixTainer Dübelbox|Set|fixtainer;fischer box;dübelset fischer;dübelsortiment fischer
Tox|Allzweckdübel Tri|Packung|tox;tox tri;tox dübel;allzweckdübel|5 × 31;6 × 36;8 × 51;10 × 61
Tox|Spiral Gipskartondübel|Packung|tox spiral;gk dübel tox;rigipsdübel tox|ohne Schraube;mit Schraube
Tox|Kippdübel|Packung|tox kipp;klappdübel tox|M4;M5;M6
Tox|Hohlraumdübel Metall|Packung|tox hohlraum;metalldübel tox|M4;M5;M6
Tox|Rahmendübel|Packung|fensterdübel tox|8 × 80;10 × 100;10 × 135
Tox|Dübelsortiment|Set|tox set;tox box;tox sortiment
Hilti|HST3 Bolzenanker|Packung|hst3;hst 3;hilti bolzenanker;hilti anker|M8;M10;M12;M16
Hilti|HIT-HY 200-A Injektionsmörtel|Kartusche|hit hy 200;hilti injektionsmörtel;hilti chemie|330 ml;500 ml
Hilti|HIT-RE 500 V4 Injektionsmörtel|Kartusche|hit re 500;re 500;hilti epoxid|330 ml;500 ml
Hilti|HRD Rahmendübel|Packung|hrd;hilti rahmendübel;hilti fensterdübel|8 × 80;10 × 100;10 × 140
Hilti|HUD-1 Universaldübel|Packung|hud;hud 1;hilti dübel;hilti universaldübel|6 × 30;8 × 40;10 × 50
Hilti|HHD-S Hohlraumdübel|Packung|hhd;hilti hohlraumdübel;hilti metalldübel|M4;M5;M6
Würth|W-UR Rahmendübel|Packung|w-ur;würth rahmendübel;wuerth duebel|8 × 80;10 × 100;10 × 140
Würth|Universaldübel|Packung|würth dübel|6 × 35;8 × 50;10 × 60
Würth|Hohlraumdübel Metall|Packung|würth hohlraumdübel;würth metalldübel|M4;M5;M6
Würth|WIT-VM 250 Injektionsmörtel|Kartusche|wit vm 250;würth injektionsmörtel;würth chemie|330 ml;420 ml
Würth|W-FAZ Bolzenanker|Packung|w-faz;würth bolzenanker;würth anker|M8;M10;M12
Mungo|Universaldübel MQ|Packung|mungo;mungo dübel;mq dübel|6;8;10
Mungo|Nylondübel MN|Packung|mungo mn;mn dübel;mungo nylon|5;6;8;10
Rawlplug|UNO Universaldübel|Packung|rawlplug;uno dübel;rawl|5;6;8;10
Rawlplug|Kippdübel|Packung|rawlplug kipp;federklappdübel rawlplug|M4;M5
`],
  ['Schrauben, Dübel & Beschläge', 'Muttern & Scheiben', `
Würth|Sechskantmutter DIN 934|Packung|würth mutter;muttern würth;din 934 würth|M5;M6;M8;M10;M12
Würth|Sicherungsmutter DIN 985|Packung|würth stoppmutter;nylonmutter würth|M6;M8;M10;M12
Würth|Unterlegscheibe DIN 125|Packung|würth scheibe;beilagscheibe würth|M5;M6;M8;M10;M12
Würth|Karosseriescheibe DIN 9021|Packung|würth große scheibe;kotflügelscheibe würth|M6;M8;M10
Würth|Hutmutter DIN 1587|Packung|würth hutmutter;abdeckmutter würth|M6;M8;M10
Würth|Flügelmutter DIN 315|Packung|würth flügelmutter;daumenmutter würth|M6;M8
Würth|Federring DIN 127|Packung|würth federring;federscheibe würth|M6;M8;M10
Dresselhaus|Sechskantmutter|Packung|dresselhaus mutter;muttern|M6;M8;M10
Dresselhaus|Unterlegscheibe|Packung|dresselhaus scheibe;beilagscheibe|M6;M8;M10
GAH Alberts|Gewindestange verzinkt|Stück|alberts gewindestange;gah gewindestange|M6;M8;M10;M12
GAH Alberts|Einschlagmutter|Packung|alberts einschlagmutter;krallenmutter|M6;M8
`],
  ['Schrauben, Dübel & Beschläge', 'Nägel & Klammern', `
Rapid|Tackerklammern 140|Packung|rapid;rapid klammern;klammern 140;tacker klammern;heftklammern|6 mm;8 mm;10 mm;12 mm;14 mm
Rapid|Tackerklammern 53|Packung|rapid 53;feindrahtklammern;klammern 53|6 mm;8 mm;10 mm;12 mm
Rapid|Handtacker|Stück|rapid tacker;handtacker;tacker
Novus|Tackerklammern Typ 53|Packung|novus;novus klammern;a 53|6 mm;8 mm;10 mm;12 mm
Novus|Tackerklammern Typ 11|Packung|novus 11;g 11;breitrückenklammer|8 mm;10 mm;12 mm
Novus|Handtacker|Stück|novus tacker;novus j;tacker novus
Arrow|T50 Klammern|Packung|arrow;t50;arrow tacker klammern|6 mm;8 mm;10 mm;12 mm;14 mm
Arrow|T50 Handtacker|Stück|arrow tacker;t50 tacker
BeA|Klammern|Packung|bea;druckluftklammern;drucklufttacker klammern|Typ 80;Typ 90;Typ 92
BeA|Streifennägel|Packung|bea nägel;nagler nägel;streifennagel|2,8 × 50 mm;3,1 × 75 mm;3,1 × 90 mm
BeA|Stauchkopfnägel|Packung|bea stauchkopf;stifte nagler;brads|25 mm;35 mm;50 mm
Bostitch|Streifennägel|Packung|bostitch;bostitch nägel;druckluftnägel|2,8 × 50 mm;3,1 × 90 mm
Bostitch|Tackerklammern|Packung|bostitch klammern;stcrp|8 mm;10 mm;12 mm
Würth|Drahtstift blank|Packung|würth nägel;würth drahtstift;würth nagel|1,6 × 30 mm;2,2 × 45 mm;3,1 × 80 mm
Würth|Stahlnagel|Packung|würth betonnagel;mauernagel würth|2,0 × 30 mm;2,5 × 40 mm
Würth|Kammnagel|Packung|würth ankernagel;rillennagel;kammnägel|4,0 × 40 mm;4,0 × 60 mm
Simpson Strong-Tie|Kammnägel CNA|Packung|simpson nagel;cna;ankernägel;rillennägel|4,0 × 35 mm;4,0 × 50 mm;4,0 × 60 mm
tesa|Bildernagel verstellbar|Packung|tesa bilderhaken;bildaufhänger tesa;tesa nagel
Heco|Drahtstift|Packung|heco nagel|2,2 × 45 mm;3,1 × 80 mm
`],
  ['Schrauben, Dübel & Beschläge', 'Möbelbeschläge', `
Blum|Clip top Topfscharnier|Stück|blum;clip top;cliptop;blum scharnier;topfscharnier blum;möbelscharnier|aufliegend;halb aufliegend;innenliegend;110°;155°
Blum|Clip top Blumotion|Stück|blumotion;clip top blumotion;softclose scharnier;gedämpftes scharnier|aufliegend;halb aufliegend;innenliegend
Blum|Blumotion Dämpfer für Scharniere|Stück|blumotion dämpfer;stoßdämpfer tür;soft close nachrüsten
Blum|Montageplatte Clip|Stück|blum montageplatte;kreuzmontageplatte;scharnier platte|0 mm;3 mm
Blum|Tandembox antaro|Set|tandembox;antaro;blum schublade;schubkasten blum|270 mm;350 mm;450 mm;500 mm
Blum|Legrabox|Set|legrabox;schubkasten blum edel|300 mm;400 mm;500 mm
Blum|Movento|Paar|movento;blum auszug;unterflurführung;vollauszug blum|300 mm;400 mm;500 mm
Blum|Tandem Unterflurführung|Paar|blum tandem;tandem führung;holzschubkasten führung|300 mm;400 mm;500 mm
Blum|Aventos HK|Set|aventos;aventos hk;klappenbeschlag;hochklappe|HK-S;HK-XS;HK top
Blum|Aventos HF|Set|aventos hf;faltklappe;klappenbeschlag blum
Blum|Aventos HL|Set|aventos hl;hochschwenkklappe
Blum|Tip-On|Stück|tip on;tipon;push to open blum;öffner grifflos
Blum|Servo-Drive|Set|servo drive;servodrive;elektrische schublade
Blum|Ecodrill Bohrlehre|Stück|ecodrill;bohrlehre blum;scharnierbohrlehre
Hettich|Sensys Topfscharnier|Stück|hettich;sensys;hettich scharnier;topfscharnier hettich|aufliegend;halb aufliegend;innenliegend
Hettich|Intermat Topfscharnier|Stück|intermat;hettich intermat;scharnier hettich|aufliegend;halb aufliegend;innenliegend
Hettich|ArciTech Schubkastensystem|Set|arcitech;hettich schublade;schubkasten hettich|350 mm;450 mm;500 mm
Hettich|InnoTech Atira|Set|innotech;atira;hettich innotech|350 mm;450 mm;500 mm
Hettich|Quadro Vollauszug|Paar|quadro;hettich quadro;vollauszug hettich;unterflur hettich|300 mm;400 mm;500 mm
Hettich|Actro Vollauszug|Paar|actro;hettich actro;schwerlastauszug|400 mm;500 mm;600 mm
Hettich|Kugelauszug|Paar|hettich kugelführung;teleskopschiene hettich;kugelschiene|300 mm;400 mm;500 mm
Hettich|Push to open|Stück|druckknopf öffner;grifflos hettich
Hettich|Schrankaufhänger|Paar|hängeschrankaufhänger;oberschrank aufhängung;schrankaufhängung|links;rechts
Hettich|Rastex Verbinder|Packung|rastex;exzenter hettich;möbelverbinder hettich|15 mm;25 mm
Hettich|TopLine Schiebetürbeschlag|Set|topline;schiebetür hettich;schiebetürbeschlag
Hettich|SlideLine Schiebetürbeschlag|Set|slideline;slide line;schiebetür möbel
Hettich|Magnetschnäpper|Packung|hettich magnet;magnetverschluss hettich|weiß;braun
Hettich|Möbelgriff|Stück|hettich griff;schrankgriff hettich|96 mm;128 mm;160 mm;192 mm
Häfele|Minifix Verbinder|Packung|minifix;häfele;haefele;exzenter;möbelverbinder häfele|12 mm;15 mm
Häfele|Metalla Topfscharnier|Stück|metalla;häfele scharnier;haefele scharnier|aufliegend;halb aufliegend;innenliegend
Häfele|Matrix Box|Set|matrix box;häfele schubkasten;haefele schublade|350 mm;450 mm;500 mm
Häfele|Free Flap Klappenbeschlag|Set|free flap;häfele klappe;klappenhalter häfele
Häfele|Loox LED-Leuchte|Stück|loox;häfele loox;möbelleuchte;schrankbeleuchtung
Häfele|Slido Schiebetürbeschlag|Set|slido;häfele schiebetür;schiebebeschlag
Häfele|Möbelgriff|Stück|häfele griff;haefele griff;bügelgriff häfele|96 mm;128 mm;160 mm;192 mm
Häfele|Möbelknopf|Stück|häfele knopf;knauf häfele
Häfele|Kleiderstangenhalter|Paar|häfele stangenhalter;garderobenstange halter|oval;rund
Häfele|Möbelfuß verstellbar|Stück|häfele sockelfuß;stellfuß häfele;justierfuß|100 mm;150 mm
Häfele|Bodenträger|Packung|regalbodenträger häfele|5 mm
Häfele|Klappenhalter|Stück|häfele klappenstütze;klappenbremse;deckelstütze
Kesseböhmer|LeMans Eckschrankauszug|Set|lemans;le mans;kesseböhmer;eckschrank;karussell
Kesseböhmer|Magic Corner|Set|magic corner;eckschrank auszug;kesseböhmer ecke
Kesseböhmer|Dispensa Apothekerauszug|Set|dispensa;apothekerschrank;hochschrankauszug|150 mm;200 mm;300 mm
Kesseböhmer|Convoy Hochschrankauszug|Set|convoy;hochschrank;vorratsschrank
Kesseböhmer|iMove Hängeschranklift|Set|imove;hängeschrank lift;oberschrank absenkbar
Kesseböhmer|YouBoxx Abfallsammler|Set|youboxx;mülleimer einbau;abfallsystem küche
Mepla|Topfscharnier|Stück|mepla;mepla scharnier;mepla alfit|aufliegend;halb aufliegend;innenliegend
Grass|Tiomos Topfscharnier|Stück|grass;tiomos;grass scharnier|aufliegend;halb aufliegend;innenliegend
Grass|Nova Pro Schubkasten|Set|nova pro;grass schublade|350 mm;450 mm;500 mm
Grass|Dynapro Unterflurführung|Paar|dynapro;grass auszug|300 mm;400 mm;500 mm
Salice|Topfscharnier|Stück|salice;salice scharnier|aufliegend;halb aufliegend;innenliegend
Element System|Wandschiene|Stück|element system;wandschiene;regalschiene;systemschiene|1 m;1,5 m;2 m
Element System|Regalträger|Stück|element system träger;regalkonsole;konsole schiene|150 mm;200 mm;250 mm;300 mm
GAH Alberts|Regalträger|Stück|alberts regalträger;konsole alberts;winkelkonsole|150 mm;200 mm;250 mm
GAH Alberts|Kleiderstange oval|Stück|alberts kleiderstange;schrankrohr alberts|1 m;1,5 m;2 m
Wagner|Filzgleiter|Packung|wagner system;wagner gleiter;filzpads;möbelfilz|rund;eckig;selbstklebend
Wagner|Möbelgleiter mit Nagel|Packung|wagner nagelgleiter;stuhlgleiter wagner|20 mm;24 mm;28 mm
Wagner|Stuhlgleiter mit Gewinde|Packung|wagner gewindegleiter;stellgleiter|M6;M8;M10
3M|Bumpon Elastikpuffer|Packung|bumpon;türpuffer klein;anschlagpuffer;3m puffer|transparent;schwarz
Kreg|Pocket-Hole Jig 720|Stück|kreg jig;kreg 720;taschenlochbohrer;pocket hole jig
`],
  ['Schrauben, Dübel & Beschläge', 'Türbeschläge & Schlösser', `
Hoppe|Amsterdam Drückergarnitur|Set|hoppe;hoppe amsterdam;türklinke edelstahl;drückergarnitur;türgriff|BB;PZ;WC;OB
Hoppe|Paris Drückergarnitur|Set|hoppe paris;türklinke hoppe|BB;PZ;WC
Hoppe|Tokyo Drückergarnitur|Set|hoppe tokyo;türklinke modern|BB;PZ;WC
Hoppe|Dallas Drückergarnitur|Set|hoppe dallas;türgriff hoppe|BB;PZ;WC
Hoppe|Atlanta Drückergarnitur|Set|hoppe atlanta;türklinke aluminium|BB;PZ;WC
Hoppe|London Drückergarnitur|Set|hoppe london;türdrücker hoppe|BB;PZ;WC
Hoppe|Rotterdam Drückergarnitur|Set|hoppe rotterdam;edelstahl drücker|BB;PZ;WC
Hoppe|Schutzbeschlag|Set|sicherheitsbeschlag;haustür beschlag|ES1;ES2
Hoppe|Fenstergriff Secustik|Stück|secustik;hoppe fenstergriff;fenstergriff;fensterolive|weiß;silber;edelstahl
Hoppe|Fenstergriff abschließbar|Stück|hoppe abschließbar;fenstergriff schloss;kindersicherung fenster|weiß;silber
Hoppe|Wechselgarnitur Haustür|Set|hoppe wechselgarnitur;knauf drücker;haustürgarnitur
FSB|Türdrücker Edelstahl|Set|fsb;fsb drücker;türklinke fsb|BB;PZ;WC
FSB|Rosettengarnitur|Set|fsb rosette;fsb garnitur|BB;PZ;WC
FSB|Türstopper|Stück|bodentürstopper fsb
dormakaba|TS 92 Türschließer|Stück|dorma;dormakaba;ts 92;türschließer dorma;gleitschiene|EN 2–4;EN 3–6
dormakaba|TS 93 Türschließer|Stück|ts 93;dorma ts93;obentürschließer dorma|EN 2–5;EN 5–7
dormakaba|TS 83 Türschließer|Stück|ts 83;dorma ts83;scherenarm türschließer|EN 3–6;EN 7
dormakaba|TS 90 Impulse Türschließer|Stück|ts 90;impulse;dorma impulse;türschließer günstig|EN 2–4
dormakaba|Gleitschiene|Stück|dorma gleitschiene;türschließer schiene;feststellung
dormakaba|BTS 80 Bodentürschließer|Stück|bts 80;bodentürschließer;pendeltür
dormakaba|Kaba expert Profilzylinder|Stück|kaba;kaba expert;sicherheitszylinder;schließanlage zylinder|30/30 mm;30/35 mm;35/35 mm;30/40 mm
GEZE|TS 4000 Türschließer|Stück|geze;ts 4000;geze türschließer;türzuzieher|EN 1–6
GEZE|TS 5000 Türschließer|Stück|ts 5000;geze ts5000;gleitschienen türschließer|EN 2–6
GEZE|TS 3000 Türschließer|Stück|ts 3000;geze ts3000|EN 1–4
GEZE|Boxer Türschließer|Stück|geze boxer;integrierter türschließer;verdeckter schließer
GEZE|Gleitschiene|Stück|geze schiene
Abus|EC550 Profilzylinder|Stück|abus;abus zylinder;ec550;schließzylinder abus;türzylinder|30/30 mm;30/35 mm;35/35 mm;30/40 mm;40/40 mm
Abus|EC660 Profilzylinder|Stück|ec660;abus ec 660;sicherheitszylinder abus|30/30 mm;30/35 mm;35/35 mm;30/40 mm
Abus|Bravus Profilzylinder|Stück|bravus;abus bravus;sicherheitszylinder|30/30 mm;30/35 mm;35/40 mm
Abus|Halbzylinder|Stück|schlüsselschalter abus|30/10 mm;40/10 mm
Abus|Granit Vorhängeschloss|Stück|granit;abus granit;bügelschloss abus;vorhängeschloss abus|37/55;37/80
Abus|Titalium Vorhängeschloss|Stück|titalium;abus titalium;leichtes vorhängeschloss|30 mm;40 mm;50 mm;60 mm
Abus|65 Messing Vorhängeschloss|Stück|abus 65;abus messing;vorhangschloss messing|20 mm;30 mm;40 mm;50 mm
Abus|Zahlenschloss|Stück|kombinationsschloss abus|30 mm;40 mm;50 mm
Abus|Briefkastenschloss|Stück|abus briefkasten;briefkastenzylinder abus
Abus|Möbelschloss|Stück|schrankschloss abus
Abus|Türspion|Stück|türgucker abus;spion
Basi|Profilzylinder|Stück|basi;basi zylinder;schließzylinder basi|30/30 mm;30/35 mm;35/35 mm
Basi|Schutzbeschlag|Set|basi beschlag
Basi|Türdrücker-Garnitur|Set|basi drücker;basi türklinke|BB;PZ;WC
IKON|Profilzylinder|Stück|ikon;ikon zylinder;assa abloy zylinder|30/30 mm;30/35 mm;35/35 mm
BKS|Einsteckschloss|Stück|bks;bks schloss;zimmertürschloss bks|BB;PZ;WC
BKS|Panikschloss|Stück|bks panik;panikschloss;notausgang schloss;fluchttür
KFV|Einsteckschloss|Stück|kfv;kfv schloss;türschloss kfv|BB;PZ;WC
Wilka|Einsteckschloss|Stück|wilka;wilka schloss|BB;PZ;WC
effeff|Elektro-Türöffner|Stück|effeff;eff eff;türöffner;summer tür;elektrotüröffner|links;rechts;DIN links;DIN rechts
Eco Schulte|Türdrücker-Garnitur|Set|eco schulte;eco;eco drücker|BB;PZ;WC
Häfele|Dialock Türterminal|Stück|dialock;hotelschloss;kartenschloss;transponderschloss;zimmerschloss
Simonswerk|Tectus Türband|Stück|tectus;simonswerk;verdecktes band;unsichtbares scharnier|TE 340 3D;TE 540 3D
Simonswerk|Variant Türband|Stück|variant;simonswerk variant;einbohrband;rahmenteil|VN;VX
Simonswerk|Baka Protect Türband|Stück|baka;baka protect;fensterband;türband simonswerk
Roto|Fenstergriff|Stück|roto;roto griff;fenstergriff roto|weiß;silber
Siegenia|Fenstergriff|Stück|siegenia;siegenia griff;fenstergriff siegenia|weiß;silber
Winkhaus|Fenstergriff|Stück|winkhaus;winkhaus griff;activpilot|weiß;silber
Hörmann|Handsender HSE 4 BS|Stück|hörmann;hoermann;handsender;garagentoröffner fernbedienung;fernbedienung tor|schwarz;weiß
Hörmann|Handsender HS 5 BS|Stück|hs 5;hörmann fernbedienung;5 tasten handsender
Hörmann|Funk-Codetaster FCT 3 BS|Stück|codetaster;fct;hörmann tastatur;zahlenschloss tor
Hörmann|SupraMatic Garagentorantrieb|Stück|supramatic;torantrieb;garagentorantrieb hörmann|E;P;H
Hörmann|ProMatic Garagentorantrieb|Stück|promatic;hörmann antrieb;garagentormotor
Hörmann|Notentriegelung|Stück|entriegelung garage;notöffnung tor
`],
  ['Schrauben, Dübel & Beschläge', 'Haken & Ösen', `
tesa|Powerstrips Haken|Packung|tesa haken;powerstrips;klebehaken tesa;power strips|small;large;deluxe
tesa|Powerstrips Strips|Packung|tesa strips;ersatzstrips;powerstrips nachfüll|small;large
3M|Command Haken|Packung|command;3m haken;klebehaken command;ablösbar|klein;mittel;groß
3M|Command Bildaufhänge-Strips|Packung|command strips;bilderstrips;bild aufhängen ohne bohren|klein;mittel;groß
Wenko|Turbo-Loc Haken|Stück|wenko;turbo loc;turboloc;haken ohne bohren
Wenko|Power-Loc Haken|Stück|power loc;powerloc;saughaken;saugnapfhaken
Würth|Ringschraube DIN 580|Stück|würth ringschraube;ösenschraube din 580;anschlagöse|M8;M10;M12
Würth|Ringmutter DIN 582|Stück|ringmutter;würth ringmutter;anschlagmutter|M8;M10;M12
GAH Alberts|Gerätehalter|Stück|alberts gerätehalter;stielhalter;besenhalter;werkzeughalter wand
GAH Alberts|Hakenleiste|Stück|alberts hakenleiste;garderobenleiste;hakenschiene
GAH Alberts|Hakenschraube|Packung|alberts schraubhaken;deckenhaken alberts|M6;M8
fischer|Bilderhaken mit Nagel|Packung|fischer bilderhaken;bildaufhänger fischer
`],
  ['Schrauben, Dübel & Beschläge', 'Sicherheitstechnik', `
Abus|FTS 88 Fenstersicherung|Stück|fts 88;abus fenstersicherung;fensterschloss;einbruchschutz fenster|weiß;braun;silber
Abus|FTS 96 Fensterschloss|Stück|fts 96;abus fensterschloss;fenster zusatzschloss|weiß;braun
Abus|PR2700 Panzerriegel|Stück|panzerriegel;pr2700;querriegel tür;einbruchschutz tür
Abus|2110 Tür-Zusatzschloss|Stück|abus 2110;zusatzschloss;türzusatzschloss;kastenschloss|weiß;braun;silber
Abus|Türkette|Stück|türsperre;kettenriegel
Abus|Türsperrbügel|Stück|abus sperrbügel;türspaltsperre;sperrbügel
Abus|KeyGarage 787 Schlüsselsafe|Stück|keygarage;schlüsselsafe abus;schlüsseltresor abus;schlüsselbox code
Abus|Schlüsselkasten|Stück|schlüsselschrank abus
Burg-Wächter|Karat Tresor|Stück|burg wächter;burg-waechter;karat;tresor;safe|klein;mittel;groß
Burg-Wächter|Pointsafe Tresor|Stück|pointsafe;burg wächter safe;möbeltresor
Burg-Wächter|Geldkassette|Stück|geldkassette;kasse;burg wächter kassette
Burg-Wächter|Schlüsselkasten|Stück|burg wächter schlüsselkasten;schlüsselschrank|20 Haken;50 Haken;100 Haken
Burg-Wächter|Schlüsseltresor|Stück|burg wächter schlüsselsafe;schlüsselsafe code
Burg-Wächter|Vorhängeschloss|Stück|burg wächter schloss;vorhangschloss burg|30 mm;40 mm;50 mm
Master Lock|Schlüsselsafe 5401|Stück|master lock;masterlock;schlüsselsafe;schlüsselbox
Master Lock|Vorhängeschloss Laminiert|Stück|master lock schloss;laminiertes schloss|40 mm;50 mm
Master Lock|Zahlenschloss|Stück|master lock zahlen;kombinationsschloss master lock|30 mm;40 mm
Master Lock|Kabelschloss|Stück|master lock kabel;stahlkabelschloss
`],

  // ───────────────────────── Werkzeug & Verbrauch ─────────────────────────
  ['Werkzeug & Verbrauch', 'Bohrer', `
Bosch Professional|GBH 18V-26 Akku-Bohrhammer|Stück|bosch bohrhammer;gbh 18v;bohrhammer akku;sds plus maschine;bosch blau|Solo;mit Akku;L-Boxx
Bosch Professional|GBH 2-26 Bohrhammer|Stück|gbh 2-26;bohrhammer kabel;bosch bohrhammer blau|DRE;DFR;F
Bosch Professional|GSB 18V-55 Akku-Schlagbohrschrauber|Stück|gsb 18v;schlagbohrschrauber bosch;bosch akkuschrauber|Solo;mit Akku;L-Boxx
Bosch Professional|Expert SDS plus-7X Bohrer|Stück|bosch expert;sds plus 7x;bosch hammerbohrer|6 × 165 mm;8 × 165 mm;10 × 165 mm;12 × 215 mm
Bosch Professional|SDS plus-5X Bohrer|Stück|sds plus 5x;bosch sds bohrer;hammerbohrer bosch|5 × 110 mm;6 × 110 mm;8 × 160 mm;10 × 160 mm
Bosch Professional|Multi Construction Bohrer|Stück|bosch multi construction;mehrzweckbohrer;universalbohrer|4 mm;5 mm;6 mm;8 mm;10 mm
Bosch Professional|HSS-G Metallbohrer|Stück|bosch hss;bosch metallbohrer;hss g|3 mm;4 mm;5 mm;6 mm;8 mm;10 mm
Bosch Professional|Lochsäge Progressor for Wood and Metal|Stück|progressor;bosch lochsäge;lochkreissäge bosch|35 mm;51 mm;68 mm;76 mm
Bosch Professional|Power Change Adapter|Stück|power change;lochsägen adapter;aufnahmeschaft
Bosch|CYL-3 Steinbohrer|Stück|cyl-3;bosch steinbohrer;betonbohrer bosch|5 mm;6 mm;8 mm;10 mm
Bosch|X-Line Bohrer-Set|Set|x-line;bosch bohrerset;bohrer koffer bosch|34-tlg.;50-tlg.;70-tlg.
Bosch|PBH 2100 RE Bohrhammer|Stück|pbh 2100;bosch grün bohrhammer;heimwerker bohrhammer
Bosch|UniversalImpact 18V Schlagbohrschrauber|Stück|universalimpact;bosch grün schlagbohrer|Solo;mit Akku
Makita|DHR242 Akku-Bohrhammer|Stück|makita;dhr242;makita bohrhammer;sds plus makita|Solo;mit Akku;Makpac
Makita|HR2470 Bohrhammer|Stück|hr2470;makita bohrhammer kabel
Makita|DHP485 Akku-Schlagbohrschrauber|Stück|dhp485;makita schlagbohrschrauber|Solo;mit Akku;Makpac
Makita|Nemesis SDS-plus Bohrer|Stück|nemesis;makita sds bohrer|6 × 160 mm;8 × 160 mm;10 × 210 mm
Metabo|KHA 18 LTX Akku-Bohrhammer|Stück|metabo;kha 18;metabo bohrhammer|Solo;mit Akku;MetaBOX
Metabo|SB 18 LTX Akku-Schlagbohrschrauber|Stück|sb 18;metabo schlagbohrschrauber|Solo;mit Akku;MetaBOX
Hilti|TE 2-A22 Akku-Bohrhammer|Stück|hilti;te 2;hilti bohrhammer;hilti akku|Solo;mit Akku
Hilti|TE 30-A36 Akku-Kombihammer|Stück|te 30;hilti kombihammer;meißelhammer hilti|Solo;mit Akku
Hilti|TE-CX Hammerbohrer|Stück|te-cx;hilti bohrer;sds plus hilti|6 × 170 mm;8 × 170 mm;10 × 210 mm;12 × 210 mm
Hilti|TE-YX Hammerbohrer|Stück|te-yx;sds max hilti;hilti großer bohrer|16 × 340 mm;20 × 520 mm
DeWalt|DCH273 Akku-Bohrhammer|Stück|dewalt;dch273;dewalt bohrhammer|Solo;mit Akku;TSTAK
DeWalt|DCD796 Akku-Schlagbohrschrauber|Stück|dcd796;dewalt schlagbohrschrauber|Solo;mit Akku;TSTAK
DeWalt|Extreme 2 Metallbohrer-Set|Set|dewalt extreme;dewalt bohrerset;metallbohrer dewalt
Milwaukee|M18 CHX Akku-Bohrhammer|Stück|milwaukee;m18 chx;milwaukee bohrhammer|Solo;mit Akku;HD-Box
Milwaukee|M18 FPD2 Akku-Schlagbohrschrauber|Stück|m18 fpd2;milwaukee fuel;milwaukee schlagbohrer|Solo;mit Akku;HD-Box
Milwaukee|SDS-plus MX4 Bohrer|Stück|mx4;milwaukee sds;hammerbohrer milwaukee|6 × 110 mm;8 × 160 mm;10 × 160 mm
Heller|SDS-plus Hammerbohrer|Stück|heller;heller bohrer;sds plus heller|6 × 110 mm;8 × 160 mm;10 × 160 mm
Heller|Steinbohrer|Stück|betonbohrer heller|5 mm;6 mm;8 mm;10 mm
Heller|HSS-G Metallbohrer|Stück|heller metallbohrer;heller hss|3 mm;4 mm;5 mm;6 mm;8 mm
Alpen|Steinbohrer|Stück|alpen;alpen bohrer|5 mm;6 mm;8 mm;10 mm;12 mm
Alpen|HSS-Metallbohrer|Stück|alpen metallbohrer;alpen hss|3 mm;4 mm;5 mm;6 mm;8 mm;10 mm
Alpen|Holzspiralbohrer|Stück|alpen holzbohrer;alpen holz|4 mm;6 mm;8 mm;10 mm
Alpen|Fliesenbohrer|Stück|glasbohrer alpen|6 mm;8 mm;10 mm
Diager|SDS-plus Bohrer|Stück|diager;diager bohrer;sds plus diager|6 × 110 mm;8 × 160 mm;10 × 160 mm
Diager|Steinbohrer|Stück|diager beton|5 mm;6 mm;8 mm;10 mm
Famag|Forstnerbohrer|Stück|famag;forstner;topfbohrer famag;scharnierbohrer|15 mm;20 mm;26 mm;35 mm
Irwin|Speedbor Holzflachfräsbohrer|Stück|speedbor;flachfräsbohrer;irwin bohrer|16 mm;20 mm;25 mm;32 mm
Wolfcraft|Bohrständer|Stück|wolfcraft;bohrständer;bohrmaschinenständer
Wolfcraft|Forstnerbohrer|Stück|wolfcraft forstner;topfbohrer wolfcraft|15 mm;20 mm;26 mm;35 mm
`],
  ['Werkzeug & Verbrauch', 'Bits & Schraubendreher', `
Bosch Professional|GSR 18V-55 Akku-Bohrschrauber|Stück|gsr 18v;bosch akkuschrauber;bohrschrauber bosch;akkuschrauber blau|Solo;mit Akku;L-Boxx
Bosch Professional|GDR 18V-200 Akku-Drehschlagschrauber|Stück|gdr 18v;schlagschrauber bosch;impact|Solo;mit Akku;L-Boxx
Bosch Professional|GDX 18V-200 Akku-Drehschlagschrauber|Stück|gdx 18v;bosch schlagschrauber bit nuss|Solo;mit Akku;L-Boxx
Bosch Professional|GSR 12V-15 Akku-Bohrschrauber|Stück|gsr 12v;kleiner akkuschrauber bosch|Solo;mit Akku
Bosch Professional|Akku ProCORE18V|Stück|procore;bosch akku;gba;akkupack bosch|kompakt;groß
Bosch Professional|Ladegerät GAL 18V|Stück|gal;bosch ladegerät;schnellladegerät bosch
Bosch Professional|Impact Control Bit-Set|Set|impact control;bosch bits;bitset bosch|31-tlg.;36-tlg.
Bosch Professional|Extra Hard Bits|Packung|extra hard;bosch bit;bosch torx bit|PH 2;PZ 2;TX 20;TX 25;TX 30
Bosch Professional|L-Boxx|Stück|l-boxx;lboxx;bosch koffer;systemkoffer bosch|102;136;238;374
Bosch|PSR 18 LI-2 Akku-Bohrschrauber|Stück|psr 18;bosch grün akkuschrauber;heimwerker akkuschrauber|Solo;mit Akku
Bosch|AdvancedDrill 18 Akku-Bohrschrauber|Stück|advanceddrill;bosch grün bohrschrauber|Solo;mit Akku
Bosch|EasyDrill 18V-40 Akku-Bohrschrauber|Stück|easydrill;bosch easy;einfacher akkuschrauber|Solo;mit Akku
Bosch|IXO Akkuschrauber|Stück|ixo;bosch ixo;stabschrauber;kleiner schrauber|Basic;Set;Full
Bosch|Pick and Click Bit-Set|Set|pick and click;bosch bitset grün|25-tlg.;46-tlg.
Makita|DDF485 Akku-Bohrschrauber|Stück|ddf485;makita akkuschrauber;makita bohrschrauber|Solo;mit Akku;Makpac
Makita|DTD153 Akku-Schlagschrauber|Stück|dtd153;makita schlagschrauber;impact makita|Solo;mit Akku;Makpac
Makita|Akku LXT|Stück|makita akku;lxt;bl1850b;akkupack makita|BL1830B;BL1850B;BL1860B
Makita|Ladegerät DC18RC|Stück|dc18rc;makita ladegerät;schnellladegerät makita
Makita|Makpac Systemkoffer|Stück|makpac;makita koffer;systemkoffer makita|Gr. 1;Gr. 2;Gr. 3;Gr. 4
Makita|Impact Black Bit-Set|Set|impact black;makita bits;makita bitset
Metabo|BS 18 LT Akku-Bohrschrauber|Stück|bs 18 lt;metabo akkuschrauber|Solo;mit Akku;MetaBOX
Metabo|MetaBOX Systemkoffer|Stück|metabox;metabo koffer|118;145;165;215
Festool|CXS 18 Akku-Bohrschrauber|Stück|festool;cxs;festool akkuschrauber;kleiner bohrschrauber|Basic;Set
Festool|TXS 18 Akku-Bohrschrauber|Stück|txs;festool txs|Basic;Set
Festool|C 18 Akku-Bohrschrauber|Stück|festool c 18;festool bohrschrauber|Basic;Set
Festool|T 18 Akku-Bohrschrauber|Stück|festool t 18;festool schrauber|Basic;Set
Festool|Systainer|Stück|systainer;festool koffer;sys|SYS3 M 112;SYS3 M 137;SYS3 M 187;SYS3 L 237
Hilti|SF 6H-A22 Akku-Schlagbohrschrauber|Stück|sf 6h;hilti akkuschrauber;hilti schrauber|Solo;mit Akku
Hilti|SID 4-A22 Akku-Schlagschrauber|Stück|sid 4;hilti schlagschrauber|Solo;mit Akku
DeWalt|DCD791 Akku-Bohrschrauber|Stück|dcd791;dewalt akkuschrauber|Solo;mit Akku;TSTAK
DeWalt|DCF887 Akku-Schlagschrauber|Stück|dcf887;dewalt schlagschrauber;impact dewalt|Solo;mit Akku;TSTAK
DeWalt|FlexTorq Bits|Packung|flextorq;dewalt bits;dewalt bit|PH 2;PZ 2;TX 20;TX 25;TX 30
DeWalt|TSTAK Box|Stück|tstak;dewalt koffer;dewalt box|I;II;VI
Milwaukee|M18 FID2 Akku-Schlagschrauber|Stück|m18 fid2;milwaukee schlagschrauber;fuel impact|Solo;mit Akku
Milwaukee|M12 FDD Akku-Bohrschrauber|Stück|m12 fdd;milwaukee m12;kleiner akkuschrauber milwaukee|Solo;mit Akku
Milwaukee|Shockwave Bit-Set|Set|shockwave;milwaukee bits;milwaukee bitset
Milwaukee|Packout Koffer|Stück|packout;milwaukee koffer;milwaukee box|klein;mittel;groß
Einhell|TE-CD 18/40 Li Akku-Bohrschrauber|Stück|einhell;te cd;einhell akkuschrauber;power x-change|Solo;mit Akku
Einhell|Power X-Change Akku|Stück|power x change;einhell akku;pxc|kompakt;groß
Ryobi|ONE+ Akku-Bohrschrauber|Stück|ryobi;one plus;ryobi akkuschrauber|Solo;mit Akku
Ryobi|ONE+ Akku|Stück|ryobi akku;one+ akku|kompakt;groß
Wera|Kraftform Plus Schraubendreher-Satz|Set|wera;kraftform;wera schraubendreher;schraubenzieher wera|6-tlg.;7-tlg.;12-tlg.
Wera|Kraftform Kompakt|Set|kraftform kompakt;wera bitset;wera kompakt|20;25;60
Wera|Tool-Check Plus|Set|tool check;wera tool-check;bit ratsche set
Wera|Bit-Check|Set|bit check;wera bit check;wera bits;bitbox wera|10;12;30
Wera|Zyklop Ratschensatz|Set|zyklop;wera ratsche;knarre wera|1/4";3/8";1/2"
Wera|Joker Maulringschlüssel-Satz|Set|joker;wera joker;ringmaulschlüssel wera|4-tlg.;11-tlg.
Wera|Hex-Plus Winkelschlüssel-Satz|Set|hex plus;wera inbus;innensechskant wera;imbus wera|metrisch;Multicolour
Wera|Kraftform VDE Schraubendreher-Satz|Set|wera vde;isoliert;elektriker schraubendreher|6-tlg.;7-tlg.
Wera|Impaktor Bits|Packung|impaktor;wera impact bits|PH 2;PZ 2;TX 20;TX 25;TX 30
Wera|Rapidaptor Bithalter|Stück|rapidaptor;wera bithalter;schnellwechsel bithalter
Wiha|SoftFinish Schraubendreher-Satz|Set|wiha;softfinish;wiha schraubendreher;schraubenzieher wiha|6-tlg.;8-tlg.
Wiha|SoftFinish electric slimFix|Set|slimfix;wiha vde;wiha elektriker|6-tlg.;7-tlg.
Wiha|SpeedE Elektro-Schraubendreher|Stück|speede;speed e;e-schraubendreher;wiha elektrisch
Wiha|PocketMax|Set|pocketmax;wiha pocket;taschenschraubendreher
Wiha|Winkelschlüssel-Satz|Set|wiha inbus;wiha winkelschlüssel;sechskant wiha|metrisch;Torx
PB Swiss Tools|SwissGrip Schraubendreher-Satz|Set|pb swiss;swissgrip;pb schraubendreher|6-tlg.;8-tlg.
Felo|Ergonic Schraubendreher-Satz|Set|felo;ergonic;felo schraubendreher|6-tlg.;10-tlg.
Witte|Schraubendreher-Satz|Set|witte;witte schraubendreher|6-tlg.;7-tlg.
Gedore|Steckschlüsselsatz|Set|gedore;gedore ratsche;nusskasten gedore;knarrenkasten|1/4";3/8";1/2"
Gedore red|Steckschlüsselsatz|Set|gedore red;gedore rot;ratschenkasten rot|1/4";1/2"
Hazet|Steckschlüsselsatz|Set|hazet;hazet ratsche;hazet nüsse|1/4";3/8";1/2"
Hazet|Drehmomentschlüssel|Stück|hazet drehmoment;drehmomentschlüssel;radmuttern|1/4";3/8";1/2"
Gedore|Drehmomentschlüssel Dremometer|Stück|dremometer;gedore drehmoment|1/4";3/8";1/2"
`],
  ['Werkzeug & Verbrauch', 'Sägen, Klingen & Trennen', `
Bosch Professional|GWS 18V-10 Akku-Winkelschleifer|Stück|gws 18v;bosch flex;winkelschleifer akku;flex bosch|Solo;mit Akku;L-Boxx
Bosch Professional|GWS 9-125 S Winkelschleifer|Stück|gws 9-125;bosch flex kabel;winkelschleifer 125
Bosch Professional|GST 18V-125 B Akku-Stichsäge|Stück|gst 18v;bosch stichsäge;stichsäge akku|Solo;mit Akku;L-Boxx
Bosch Professional|GSA 18V-32 Akku-Säbelsäge|Stück|gsa 18v;bosch säbelsäge;reciprosäge;fuchsschwanz elektrisch|Solo;mit Akku
Bosch Professional|GKS 18V-57 Akku-Handkreissäge|Stück|gks 18v;bosch kreissäge;handkreissäge akku|Solo;mit Akku;L-Boxx
Bosch Professional|GKT 18V-52 Akku-Tauchsäge|Stück|gkt;bosch tauchsäge;tauchkreissäge|Solo;mit Akku;L-Boxx
Bosch Professional|GOP 18V-28 Akku-Multi-Cutter|Stück|gop;bosch multitool;multicutter bosch;oszillierer|Solo;mit Akku;L-Boxx
Bosch Professional|GCM 8 SJL Kappsäge|Stück|gcm 8;bosch kappsäge;zugsäge;gehrungssäge
Bosch Professional|Stichsägeblatt T 101 B|Packung|t 101 b;t101b;bosch stichsägeblatt holz;sauberer schnitt|5 Stück;25 Stück
Bosch Professional|Stichsägeblatt T 144 D|Packung|t 144 d;t144d;stichsägeblatt grob;schneller schnitt|5 Stück;25 Stück
Bosch Professional|Stichsägeblatt T 118 A|Packung|t 118 a;t118a;stichsägeblatt metall bosch|5 Stück;25 Stück
Bosch Professional|Säbelsägeblatt S 922 EF|Packung|s 922 ef;säbelsägeblatt metall bosch|5 Stück;25 Stück
Bosch Professional|Säbelsägeblatt S 1122 BF|Packung|s 1122 bf;säbelsägeblatt holz metall|5 Stück;25 Stück
Bosch Professional|Trennscheibe Expert for Inox|Stück|bosch inox;bosch trennscheibe;edelstahl trennscheibe|115 mm;125 mm;230 mm
Bosch Professional|Diamanttrennscheibe Standard for Universal|Stück|bosch diamant;standard for universal;diamantscheibe bosch|115 mm;125 mm;230 mm
Bosch Professional|Kreissägeblatt Optiline Wood|Stück|optiline;bosch kreissägeblatt|160 mm;190 mm;210 mm;254 mm
Bosch Professional|Starlock Tauchsägeblatt|Stück|starlock;bosch multitool blatt;tauchsägeblatt bosch|AIZ 32 APB;AIZ 32 BSPB;PAII 65 APB
Bosch|PST 900 PEL Stichsäge|Stück|pst 900;bosch grün stichsäge
Bosch|PKS 18 LI Akku-Handkreissäge|Stück|pks 18;bosch grün kreissäge|Solo;mit Akku
Bosch|AdvancedMulti 18 Akku-Multifunktionswerkzeug|Stück|advancedmulti;bosch grün multitool|Solo;mit Akku
Bosch|EasySaw 18V-70 Akku-Säbelsäge|Stück|easysaw;bosch grün säbelsäge|Solo;mit Akku
Bosch|PWS 700-115 Winkelschleifer|Stück|pws 700;bosch grün flex
Bosch|UniversalGrind 18V-75 Akku-Winkelschleifer|Stück|universalgrind;bosch grün winkelschleifer|Solo;mit Akku
Makita|DGA504 Akku-Winkelschleifer|Stück|dga504;makita flex;makita winkelschleifer|Solo;mit Akku;Makpac
Makita|GA5030 Winkelschleifer|Stück|ga5030;makita flex kabel
Makita|DJV182 Akku-Stichsäge|Stück|djv182;makita stichsäge|Solo;mit Akku;Makpac
Makita|DJR186 Akku-Säbelsäge|Stück|djr186;makita säbelsäge;reciprosäge makita|Solo;mit Akku
Makita|DHS680 Akku-Handkreissäge|Stück|dhs680;makita kreissäge|Solo;mit Akku;Makpac
Makita|DTM51 Akku-Multifunktionswerkzeug|Stück|dtm51;makita multitool;makita oszillierer|Solo;mit Akku
Makita|Kreissägeblatt|Stück|makita sägeblatt|165 mm;190 mm;216 mm
Metabo|W 18 L 9-125 Akku-Winkelschleifer|Stück|metabo flex;metabo winkelschleifer|Solo;mit Akku;MetaBOX
Metabo|STA 18 LTX Akku-Stichsäge|Stück|metabo stichsäge;sta 18|Solo;mit Akku
Metabo|KGS 216 M Kappsäge|Stück|kgs 216;metabo kappsäge;gehrungssäge metabo
Festool|TS 55 Tauchsäge|Stück|ts 55;festool tauchsäge;festool säge|Basic;mit Führungsschiene
Festool|HKC 55 Akku-Handkreissäge|Stück|hkc 55;festool kreissäge akku|Basic;mit Akku
Festool|PSC 420 Carvex Akku-Pendelstichsäge|Stück|carvex;psc 420;festool stichsäge|Basic;mit Akku
Festool|Führungsschiene FS|Stück|festool schiene;führungsschiene;fs 1400|800 mm;1400 mm;1900 mm
Festool|Kreissägeblatt|Stück|festool sägeblatt|160 mm;168 mm;190 mm
Hilti|AG 125-A22 Akku-Winkelschleifer|Stück|ag 125;hilti flex;hilti winkelschleifer|Solo;mit Akku
DeWalt|DCG405 Akku-Winkelschleifer|Stück|dcg405;dewalt flex;dewalt winkelschleifer|Solo;mit Akku
DeWalt|DCS334 Akku-Stichsäge|Stück|dcs334;dewalt stichsäge|Solo;mit Akku
DeWalt|DCS367 Akku-Säbelsäge|Stück|dcs367;dewalt säbelsäge|Solo;mit Akku
DeWalt|DCS391 Akku-Handkreissäge|Stück|dcs391;dewalt kreissäge|Solo;mit Akku
DeWalt|DCS356 Akku-Multitool|Stück|dcs356;dewalt multitool;dewalt oszillierer|Solo;mit Akku
Milwaukee|M18 CAG125X Akku-Winkelschleifer|Stück|m18 cag;milwaukee flex;milwaukee winkelschleifer|Solo;mit Akku
Milwaukee|Torch Säbelsägeblatt|Packung|torch;milwaukee säbelsägeblatt;metall säbelsäge|150 mm;230 mm
Milwaukee|Fastback Klappmesser|Stück|fastback;milwaukee messer;klappcutter
Fein|MultiMaster|Stück|fein;multimaster;fein multitool;oszillierer fein|Start;Top;Akku
Fein|E-Cut Sägeblatt Starlock|Stück|e-cut;fein sägeblatt;fein starlock|Standard;Long-Life;Universal
Einhell|Akku-Winkelschleifer TE-AG 18/115 Li|Stück|einhell flex;einhell winkelschleifer|Solo;mit Akku
Einhell|Akku-Stichsäge TE-JS 18 Li|Stück|einhell stichsäge|Solo;mit Akku
Ryobi|ONE+ Akku-Multitool|Stück|ryobi multitool;ryobi oszillierer|Solo;mit Akku
Dremel|3000 Multifunktionswerkzeug|Stück|dremel;dremel 3000;multifunktionswerkzeug;feinbohrschleifer|Basic;Set
Dremel|EZ SpeedClic Trennscheiben|Packung|speedclic;dremel trennscheibe;ez speedclic|Metall;Kunststoff
Proxxon|Industrie-Bohrschleifer|Stück|proxxon;feinbohrschleifer proxxon;ib/e
Bahco|ProfCut Handsäge|Stück|bahco;profcut;bahco säge;fuchsschwanz bahco|475 mm;550 mm
Bahco|Sandflex Metallsägeblatt|Packung|sandflex;bahco sägeblatt;bügelsägeblatt bahco|300 mm
Bahco|Metallbügelsäge|Stück|bahco bügelsäge;eisensäge;metallsäge|300 mm
Irwin|Jack Handsäge|Stück|irwin jack;irwin säge;handsäge irwin|380 mm;500 mm;550 mm
Stanley|FatMax Handsäge|Stück|stanley säge;fatmax säge;fuchsschwanz stanley|380 mm;500 mm
Stanley|Cuttermesser 99E|Stück|stanley 99e;stanley messer;teppichmesser stanley;cutter stanley
Stanley|FatMax Cuttermesser|Stück|stanley fatmax cutter;abbrechmesser stanley|18 mm;25 mm
Stanley|Trapezklingen 1992|Packung|stanley klingen;1992;trapezklinge stanley;ersatzklingen stanley|10 Stück;100 Stück
Stanley|Abbrechklingen|Packung|cutterklingen stanley|9 mm;18 mm;25 mm
Olfa|Cuttermesser|Stück|olfa;olfa cutter;olfa messer|9 mm;18 mm;25 mm
Olfa|Abbrechklingen|Packung|olfa klingen;olfa ersatzklingen|9 mm;18 mm;25 mm
Martor|Secunorm Sicherheitsmesser|Stück|martor;secunorm;sicherheitsmesser;kartonmesser sicher
Martor|Secupro Sicherheitsmesser|Stück|secupro;martor secupro;automatik messer
Gyokucho|Japansäge Ryoba|Stück|gyokucho;ryoba;japansäge;zugsäge japan|210 mm;240 mm;270 mm
Klingspor|Kronenflex Trennscheibe|Stück|klingspor;kronenflex;trennscheibe klingspor|115 mm;125 mm;230 mm
PFERD|Trennscheibe Inox|Stück|pferd;pferd trennscheibe;trennscheibe edelstahl|115 mm;125 mm;230 mm
Tyrolit|Trennscheibe|Stück|tyrolit|115 mm;125 mm;230 mm
Rhodius|Trennscheibe|Stück|rhodius|115 mm;125 mm;230 mm
Wolfcraft|Fliesenschneider|Stück|wolfcraft fliesen;fliesenschneider;fliesenschneidemaschine|430 mm;630 mm
`],
  ['Werkzeug & Verbrauch', 'Schleifen & Bürsten', `
Bosch Professional|GEX 18V-125 Akku-Exzenterschleifer|Stück|gex 18v;bosch exzenter;exzenterschleifer akku|Solo;mit Akku;L-Boxx
Bosch Professional|GEX 125-150 AVE Exzenterschleifer|Stück|gex 125;bosch exzenterschleifer blau
Bosch|PEX 220 A Exzenterschleifer|Stück|pex 220;bosch grün exzenter
Bosch|PMF 220 CE Multifunktionswerkzeug|Stück|pmf 220;bosch multi grün
Makita|DBO180 Akku-Exzenterschleifer|Stück|dbo180;makita exzenter;makita schleifer|Solo;mit Akku
Metabo|SXE 150 Exzenterschleifer|Stück|sxe 150;metabo exzenter;metabo schleifer
Festool|ETS EC 150 Exzenterschleifer|Stück|ets ec;festool exzenter;festool schleifer|3;5
Festool|ETS 150 Exzenterschleifer|Stück|ets 150;festool ets|3;5
Festool|RO 150 Rotex|Stück|rotex;ro 150;festool rotex;getriebeexzenter
Festool|Granat Schleifscheibe|Packung|granat;festool schleifpapier;festool granat|P80;P120;P180;P240
Festool|Granat Net Schleifscheibe|Packung|granat net;netzschleifmittel festool;festool netz|P80;P120;P180;P240
Festool|Rubin 2 Schleifscheibe|Packung|rubin;festool rubin;holz schleifscheibe|P60;P80;P120
Festool|Brilliant 2 Schleifscheibe|Packung|brilliant;festool brilliant;lack schleifen|P180;P240;P400
Mirka|Abranet Schleifscheibe|Packung|mirka;abranet;netzschleifscheibe;schleifnetz|P80;P120;P180;P240
Mirka|Gold Schleifscheibe|Packung|mirka gold;gold schleifpapier|P80;P120;P180;P240
Mirka|Iridium Schleifscheibe|Packung|iridium;mirka iridium|P80;P120;P180
Mirka|Deros Exzenterschleifer|Stück|deros;mirka schleifer;mirka deros
Mirka|Handschleifblock|Stück|mirka schleifklotz;mirka handblock
3M|Cubitron II Fiberscheibe|Packung|cubitron;3m fiberscheibe;3m schleifscheibe|115 mm;125 mm
3M|Softback Schleifschwamm|Packung|softback;3m schleifschwamm;schwamm schleifen 3m|fein;mittel;grob
3M|Scotch-Brite Handpad|Packung|scotch brite;scotch-brite;schleifvlies;vlies pad|fein;mittel;grob
Klingspor|SMT Fächerschleifscheibe|Stück|klingspor fächerscheibe;smt;lamellenscheibe klingspor|115 mm;125 mm
Klingspor|Schleifpapier|Packung|klingspor sandpapier|K 60;K 80;K 120;K 180;K 240
Klingspor|Schleifrolle|Rolle|klingspor rolle;schleifleinen rolle|K 80;K 120;K 180
PFERD|Polifan Fächerschleifscheibe|Stück|polifan;pferd fächerscheibe;fächerschleifer|115 mm;125 mm
PFERD|Drahtbürste|Stück|pferd bürste;stahlbürste pferd
PFERD|Topfbürste gezopft|Stück|pferd topfbürste;zopfbürste pferd|65 mm;75 mm
PFERD|Feile|Stück|flachfeile;halbrundfeile;metallfeile|Flach;Halbrund;Rund
Osborn|Drahtbürste|Stück|osborn;osborn bürste;drahtbürste handbürste
Bosch Professional|Topfbürste|Stück|bosch topfbürste;drahttopfbürste bosch|65 mm;75 mm
Bosch Professional|Schleifscheibe Expert for Wood and Paint|Packung|bosch expert schleifscheibe;bosch klett|125 mm;150 mm
Wolfcraft|Schleifpapier|Packung|wolfcraft sandpapier|K 60;K 80;K 120;K 180
Wolfcraft|Schleifschwamm|Stück|wolfcraft schwamm|fein;mittel;grob
Stanley|Bailey Hobel|Stück|stanley hobel;bailey;handhobel|Nr. 4;Nr. 5
Irwin|Marples Stechbeitel|Stück|marples;irwin stechbeitel;stemmeisen|10 mm;16 mm;20 mm;25 mm
`],
  ['Werkzeug & Verbrauch', 'Kleber & Klebebänder', `
Ponal|Classic Holzleim|Stück|ponal;ponal classic;weißleim ponal;holzleim ponal|120 g;225 g;550 g
Ponal|Super 3 Holzleim|Stück|ponal super 3;wasserfest holzleim;d3 leim|160 g;420 g;760 g
Ponal|Express Holzleim|Stück|ponal express;schnellbinder leim|120 g;225 g;550 g
Pattex|Kraftkleber Classic|Tube|pattex;pattex kraftkleber;kontaktkleber pattex;neoprenkleber|50 g;125 g
Pattex|Kraftkleber Transparent|Tube|pattex transparent;kraftkleber klar|50 g;125 g
Pattex|Montage Kraft-Kleber|Kartusche|pattex montage;montagekleber pattex;baukleber pattex;pl600|370 g
Pattex|One for All|Kartusche|one for all;universal montagekleber;kleb und dicht|390 g
Pattex|Repair Extreme|Tube|repair extreme;pattex repair;reparaturkleber|8 g;20 g
Pattex|Ultra Gel Sekundenkleber|Tube|pattex sekundenkleber;ultra gel;superkleber pattex|3 g;10 g
Pattex|Stabilit Express|Set|stabilit;pattex stabilit;2k kleber pattex|30 g;80 g
Pattex|Power Tape|Rolle|power tape;pattex klebeband;gewebeband pattex|5 m;10 m;25 m
UHU|Alleskleber|Tube|uhu;klebstoff uhu|35 g;60 g;125 g
UHU|Hart Kunststoffkleber|Tube|uhu hart;modellbaukleber;plastikkleber|35 g
UHU|Plus Endfest|Set|uhu plus;endfest;epoxid uhu;2k uhu|33 ml;163 g
UHU|Plus Schnellfest|Set|uhu schnellfest;5 minuten epoxid|35 g
UHU|Sekundenkleber|Tube|uhu super glue;blitzkleber uhu|3 g;7 g
UHU|Max Repair|Tube|max repair;uhu repair;uhu max|8 g;20 g;45 g
UHU|Patafix|Packung|patafix;klebeknete;klebemasse;knetkleber|weiß;gelb
Loctite|Super Glue-3|Tube|loctite;super glue 3;sekundenkleber loctite|3 g;4 g;10 g
Loctite|243 Gewindesicherung|Stück|loctite 243;schraubensicherung mittelfest;gewindesicherung blau|5 ml;10 ml;50 ml
Loctite|270 Gewindesicherung|Stück|loctite 270;schraubensicherung hochfest;gewindesicherung grün|10 ml;50 ml
Würth|Schraubensicherung mittelfest|Stück|würth schraubensicherung;würth gewindesicherung|10 g;25 g
Gorilla|Glue|Stück|gorilla;pu kleber;polyurethan kleber|60 ml;115 ml;250 ml
Gorilla|Tape|Rolle|gewebeband gorilla;panzerband gorilla|schwarz;weiß;transparent
Gorilla|Super Glue|Tube|gorilla sekundenkleber|3 g;15 g
Bison|Kit Kontaktkleber|Dose|bison;bison kit;kontaktkleber bison|250 ml;750 ml
tesa|extra Power Gewebeband|Rolle|tesa gewebeband;extra power;tesa panzerband;duct tape tesa|19 mm;38 mm;50 mm
tesa|Powerbond Montageband|Rolle|powerbond;tesa doppelseitig;montageband tesa;tesa doppelklebeband|19 mm;25 mm
tesa|tesapack Packband|Rolle|tesapack;tesa paketband;packband tesa|braun;transparent
tesa|tesafilm|Rolle|tesafilm;tesa film;klebefilm;durchsichtiges klebeband|15 mm;19 mm
tesa|Aluminium-Klebeband|Rolle|tesa aluband;tesa alu;aluklebeband tesa|50 mm
tesa|Antirutschband|Rolle|tesa antirutsch;rutschfest klebeband;treppe antirutsch|25 mm;50 mm
tesa|Bodenmarkierungsband|Rolle|tesa bodenmarkierung;tesa warnband;gelb-schwarz tesa|50 mm
3M|VHB Klebeband|Rolle|vhb;3m vhb;doppelseitig 3m;hochleistungsklebeband|12 mm;19 mm;25 mm
3M|Scotch Doppelseitiges Klebeband|Rolle|scotch;3m doppelseitig;teppichklebeband|19 mm;50 mm
Steinel|Gluematic Heißklebepistole|Stück|steinel;gluematic;heißklebepistole;klebepistole
Steinel|Heißklebesticks|Packung|steinel klebesticks;klebesticks steinel|7 mm;11 mm
Steinel|HL 2020 E Heißluftgebläse|Stück|heißluftfön;heißluftgebläse;steinel föhn;hl 2020
Bosch|Gluey Heißklebestift|Stück|gluey;bosch heißkleber;klebestift akku
`],
  ['Werkzeug & Verbrauch', 'Öle & Sprays', `
WD-40|Multifunktionsprodukt|Dose|wd40;wd 40;kriechöl;rostlöser;multiöl;wunderspray|200 ml;400 ml;500 ml Smart Straw
WD-40|Specialist Rostlöser|Dose|wd40 rostlöser;specialist;rost lösen|400 ml
WD-40|Specialist Silikonspray|Dose|wd40 silikon;silikonspray wd40;gleitspray|400 ml
WD-40|Specialist Kontaktreiniger|Dose|wd40 kontaktspray;kontaktreiniger wd40;elektronikreiniger|400 ml
WD-40|Specialist Weißes Lithiumsprühfett|Dose|lithiumfett;sprühfett wd40;weißes fett|400 ml
WD-40|Specialist PTFE-Spray|Dose|ptfe;teflonspray;trockenschmierung|400 ml
WD-40|Specialist Kettenspray|Dose|kettenspray;kettenöl spray;fahrradkette|400 ml
Caramba|Super Multifunktionsöl|Dose|caramba;caramba öl;multifunktionsöl;kriechöl caramba|250 ml;500 ml
Caramba|Rasant Rostlöser|Dose|caramba rasant;rostlöser caramba|500 ml
Caramba|Silikonspray|Dose|caramba silikon;gummipflege|500 ml
Ballistol|Universalöl|Stück|ballistol;ballistol öl;waffenöl;universalöl|50 ml;100 ml;500 ml
Ballistol|Universalöl Spray|Dose|ballistol spray;ballistol dose|50 ml;200 ml;400 ml
Ballistol|Silikonspray|Dose|ballistol silikon;silikon spray ballistol|200 ml;400 ml
OKS|Haftschmierstoff|Dose|oks;oks spray;haftschmierstoff oks;kettenspray oks|400 ml
OKS|Silikonspray|Dose|oks silikon;silikonöl oks|400 ml
OKS|Rostlöser|Dose|oks kriechöl|400 ml
Kontakt Chemie|Kontakt 60|Dose|kontakt 60;kontakt chemie;oxidlöser;kontaktreinigung|100 ml;200 ml;400 ml
Kontakt Chemie|Kontakt WL|Dose|kontakt wl;waschspray kontakt;nachreinigung|200 ml;400 ml
Kontakt Chemie|Kontakt 61|Dose|kontakt 61;kontaktschutz;schutzspray kontakt|200 ml;400 ml
Kontakt Chemie|Graphit 33|Dose|graphit 33;graphitspray;leitlack|200 ml;400 ml
Würth|Rost Off Plus|Dose|rost off;würth rostlöser;wuerth rost off|300 ml;400 ml
Würth|HHS 2000|Dose|hhs 2000;hhs;würth haftschmierstoff|150 ml;500 ml
Würth|Silikonspray|Dose|würth silikon;wuerth silikonspray|400 ml
Liqui Moly|LM 40 Multi-Funktions-Spray|Dose|liqui moly;lm 40;lm40;multispray|200 ml;400 ml
Liqui Moly|Silicon-Spray|Dose|liqui moly silikon;silicon spray|300 ml
Brunox|Turbo-Spray|Dose|brunox;turbo spray;brunox spray|100 ml;400 ml
3-IN-ONE|Mehrzwecköl|Stück|3 in one;3-in-one;dreiinone;nähmaschinenöl;feinmechaniköl|100 ml;200 ml
3-IN-ONE|Schlossspray|Dose|3 in one schloss;schlossöl;zylinderspray|100 ml
`],
  ['Werkzeug & Verbrauch', 'Handwerkzeug', `
Knipex|Cobra Wasserpumpenzange|Stück|knipex;cobra;knipex cobra;rohrzange;pumpenzange knipex|125 mm;180 mm;250 mm;300 mm;400 mm
Knipex|Alligator Wasserpumpenzange|Stück|alligator;knipex alligator;wasserpumpenzange|180 mm;250 mm;300 mm
Knipex|Zangenschlüssel|Stück|zangenschlüssel;parallelbacken|125 mm;180 mm;250 mm;300 mm
Knipex|TwinGrip|Stück|twingrip;schraubenentferner zange
Knipex|Kombizange|Stück|knipex zange|160 mm;180 mm;200 mm
Knipex|Seitenschneider|Stück|knipex schneider|140 mm;160 mm;180 mm
Knipex|Kraft-Seitenschneider|Stück|kraftseitenschneider;knipex kraft|160 mm;200 mm
Knipex|Flachrundzange|Stück|spitzzange knipex|160 mm;200 mm
Knipex|Kabelschere|Stück|kabelschneider knipex|160 mm;200 mm
Knipex|MultiStrip 10|Stück|multistrip;knipex abisolierzange;automatische abisolierzange
Knipex|ErgoStrip|Stück|ergostrip;abmantelungswerkzeug;knipex abmanteln
Knipex|PreciForce Crimpzange|Stück|preciforce;crimpzange;aderendhülsen zange
Knipex|Zangen-Set|Set|knipex set;zangenset knipex|3-tlg.;4-tlg.
Gedore|Maulschlüssel-Satz|Set|gedore maulschlüssel;gabelschlüssel gedore|6-tlg.;8-tlg.;12-tlg.
Gedore|Ringmaulschlüssel-Satz|Set|gedore ringmaul;ring maul gedore|8-tlg.;12-tlg.
Gedore|Werkstattwagen|Stück|werkzeugwagen gedore|leer;bestückt
Hazet|Assistent Werkstattwagen|Stück|hazet assistent;hazet wagen;werkzeugwagen hazet|leer;bestückt
Hazet|Ringmaulschlüssel-Satz|Set|hazet ringmaul;hazet schlüssel|8-tlg.;12-tlg.
Bahco|Rollgabelschlüssel|Stück|bahco engländer;bahco rollgabel;verstellbarer schlüssel bahco|150 mm;200 mm;250 mm;300 mm
Bahco|ERGO Schraubendreher-Satz|Set|bahco ergo;bahco schraubendreher|6-tlg.;8-tlg.
Bahco|Rohrzange|Stück|schwedenzange;eckrohrzange|1";1,5";2"
Irwin|Vise-Grip Gripzange|Stück|vise grip;visegrip;gripzange;festhaltezange|175 mm;250 mm
Irwin|Quick-Grip Einhandzwinge|Stück|quick grip;quickgrip;irwin zwinge;einhandzwinge irwin;zwinge|150 mm;300 mm;450 mm;600 mm;900 mm
Irwin|Quick-Grip Spreizer|Stück|quick grip spreizer;spreizzwinge|300 mm;600 mm
Bessey|GZ Ganzstahl-Schraubzwinge|Stück|bessey;bessey gz;schraubzwinge;schraubzwinge stahl;zwinge bessey|120 × 60;200 × 100;300 × 120;400 × 120;600 × 120
Bessey|TG Temperguss-Schraubzwinge|Stück|bessey tg;tempergusszwinge;schraubzwinge temperguss|160 × 80;200 × 100;300 × 140;400 × 175
Bessey|TGK Temperguss-Schraubzwinge|Stück|bessey tgk;schwere schraubzwinge|250 × 120;300 × 120;400 × 120
Bessey|KliKlamp|Stück|kliklamp;schnellspannzwinge;hebelzwinge|110 × 80;200 × 80;400 × 80
Bessey|EZS Einhandzwinge|Stück|bessey ezs;einhandzwinge bessey;one hand clamp|150 × 80;300 × 80;450 × 80;600 × 80
Bessey|KRE Korpuszwinge|Stück|bessey kre;korpuszwinge;revo;leimzwinge|600 mm;1000 mm;1250 mm;1500 mm
Bessey|UniKlamp|Stück|uniklamp;bessey kunststoffzwinge;leichte zwinge|100 × 60;250 × 60
Bessey|Federzwinge|Stück|klemme;federklemme|50 mm;75 mm
Bessey|Bandspanner|Stück|bandzwinge;gurtspanner rahmen|4 m;7 m
Bessey|Winkelspanner|Stück|eckspanner;gehrungszwinge
Piher|Schraubzwinge|Stück|piher;piher zwinge;schraubzwinge piher|150 mm;300 mm;500 mm
Piher|Einhandzwinge|Stück|piher einhand;piher quick;schnellzwinge piher|150 mm;300 mm;600 mm
Piher|Korpuszwinge|Stück|piher korpus;piher leimzwinge|800 mm;1000 mm;1500 mm
Wolfcraft|Einhandzwinge pro|Stück|wolfcraft zwinge;einhandzwinge wolfcraft|150 mm;300 mm;450 mm;600 mm
Wolfcraft|Federzwinge|Packung|federklemme wolfcraft|50 mm;75 mm
Wolfcraft|Bandspanner|Stück|rahmenspanner
Wolfcraft|Saugheber|Stück|saugheber;saugnapf;glasheber;fliesenheber;doppelsaugheber|Einfach;Doppel;Dreifach
Wolfcraft|Master 200 Werkbank|Stück|master 200;wolfcraft werkbank;spanntisch;klappwerkbank
Bohle|Veribor Saugheber|Stück|bohle;veribor;saugheber glas;glassauger;plattenheber|Einfach;Doppel;Dreifach
Bohle|Veribor Pump-Saugheber|Stück|pumpsaugheber;veribor pump;vakuumheber;saugheber mit pumpe|Einfach;Doppel
Bohle|Silberschnitt Glasschneider|Stück|silberschnitt;glasschneider;bohle glasschneider
Silverline|Doppel-Saugheber|Stück|silverline;saugheber silverline;doppelsauger
Schmalz|Vakuum-Spannsystem|Set|schmalz;vakuumspanner;vakuum spannplatte;vakuumsauger werkbank
Kreg|Schnellspannzwinge|Stück|kreg zwinge;face clamp;kreg klemme|75 mm;150 mm
Stanley|FatMax Hammer AntiVibe|Stück|stanley hammer;fatmax hammer;latthammer|450 g;570 g
Stanley|Werkzeugkoffer FatMax|Stück|stanley koffer;werkzeugbox stanley;fatmax box|klein;mittel;groß
Stanley|Handtacker TR150|Stück|stanley tacker;tr150;handtacker stanley
Estwing|Latthammer|Stück|estwing;estwing hammer;stahlhammer|450 g;570 g
Picard|Schlosserhammer|Stück|picard;picard hammer|300 g;500 g;800 g
Halder|Simplex Schonhammer|Stück|halder;simplex;schonhammer;kunststoffhammer|30 mm;40 mm;50 mm
Hultafors|Zimmermannshammer|Stück|hultafors hammer;zimmermannshammer|450 g;600 g
Raaco|Sortimentskasten|Stück|raaco;sortimentskasten;kleinteilekasten;assorter|klein;mittel;groß
COX|Kartuschenpresse|Stück|cox;cox pistole;silikonpistole cox;kartuschenpistole|310 ml;400 ml;600 ml
Würth|Kartuschenpresse|Stück|würth silikonpistole
Kreg|Taschenlochbohrer-Set|Set|kreg bohrer;stufenbohrer kreg
`],
  ['Werkzeug & Verbrauch', 'Messen & Markieren', `
Stabila|Wasserwaage 70|Stück|stabila;stabila 70;wasserwaage stabila;libelle stabila|40 cm;60 cm;80 cm;100 cm;120 cm
Stabila|Wasserwaage 80 AS|Stück|stabila 80;80 as;profiwasserwaage|40 cm;60 cm;100 cm;120 cm;200 cm
Stabila|Wasserwaage 196|Stück|stabila 196;stabila 196-2;massive wasserwaage|40 cm;60 cm;100 cm;200 cm
Stabila|Zollstock Holz|Stück|stabila zollstock;meterstab stabila;gliedermaßstab stabila|2 m;3 m
Stabila|Bandmaß BM 40|Stück|stabila bm 40;stabila maßband;rollmaß stabila|3 m;5 m;8 m
Stabila|LAX 300 Kreuzlinienlaser|Stück|lax 300;stabila laser;kreuzlaser stabila
Kapro|Wasserwaage|Stück|kapro|40 cm;60 cm;100 cm;120 cm
Kapro|Torpedo-Wasserwaage|Stück|kapro torpedo;kleine wasserwaage;magnet wasserwaage|23 cm
Kapro|Kreuzlinienlaser|Stück|kapro laser;linienlaser kapro
Hultafors|Zollstock|Stück|hultafors;meterstab hultafors|2 m
Hultafors|Zimmermannsbleistift|Packung|hultafors bleistift;tischlerstift hultafors
Hultafors|Wasserwaage|Stück||40 cm;60 cm;100 cm
Leica|Disto D2|Stück|leica;disto;disto d2;laserentfernungsmesser;lasermeter
Leica|Disto X3|Stück|disto x3;leica x3;entfernungsmesser outdoor
Leica|Disto D1|Stück|disto d1;leica d1;kleiner laser
Bosch Professional|GLM 50-27 CG Laser-Entfernungsmesser|Stück|glm 50;bosch glm;laser entfernungsmesser bosch;bosch disto
Bosch Professional|GLM 50 C Laser-Entfernungsmesser|Stück|glm 50 c;bosch lasermeter
Bosch Professional|GLL 3-80 Linienlaser|Stück|gll 3-80;bosch linienlaser;360 grad laser
Bosch Professional|GCL 2-15 Kombilaser|Stück|gcl 2-15;bosch kombilaser;punktlaser
Bosch Professional|D-tect 120 Ortungsgerät|Stück|d-tect;dtect 120;wandscanner bosch;ortungsgerät bosch
Bosch Professional|GMS 120 Ortungsgerät|Stück|gms 120;bosch leitungssucher;metallsuchgerät
Bosch|Zamo Laser-Entfernungsmesser|Stück|zamo;bosch zamo;laser messgerät grün
Bosch|PLR 30 C Laser-Entfernungsmesser|Stück|plr 30;bosch plr
Bosch|Atino Linienlaser|Stück|atino;bosch atino;linienlaser bild aufhängen
Bosch|Quigo Kreuzlinienlaser|Stück|quigo;bosch quigo;kreuzlaser grün
Bosch|Truvo Ortungsgerät|Stück|truvo;bosch truvo;leitungssucher bosch
Laserliner|SmartCross-Laser|Stück|laserliner;smartcross;kreuzlaser laserliner
Laserliner|DistanceMaster|Stück|distancemaster;laserliner entfernung;laserliner distance
Laserliner|MultiFinder Plus|Stück|multifinder;laserliner ortungsgerät;wanddetektor
Laserliner|MoistureMaster|Stück|moisturemaster;feuchtemessgerät;feuchtigkeitsmesser;holzfeuchte
Stanley|PowerLock Bandmaß|Stück|powerlock;stanley maßband;stanley rollmaß|3 m;5 m;8 m
Stanley|FatMax Bandmaß|Stück|fatmax maßband;stanley fatmax band|5 m;8 m;10 m
Stanley|FatMax Schlagschnur|Stück|stanley schlagschnur;kreideschnur stanley
Stanley|Wasserwaage|Stück||60 cm;100 cm
BMI|Zollstock|Stück|bmi;bmi meterstab|2 m
Sola|Wasserwaage|Stück|sola|40 cm;60 cm;100 cm
Edding|3000 Permanentmarker|Stück|edding;edding 3000;permanent marker;wasserfester stift|schwarz;rot;blau;grün
Edding|8300 Industry Marker|Stück|edding 8300;industriemarker;markierstift|schwarz;rot;blau
Edding|750 Lackmarker|Stück|edding 750;lackmarker;lackstift|weiß;schwarz;gelb;silber
Staedtler|Lumocolor permanent|Stück|lumocolor;staedtler;staedtler marker;folienstift|S;F;M
Pica|Dry Tieflochmarker|Stück|pica;pica dry;bohrlochmarker;tieflochmarker
Pica|Big Dry Tieflochmarker|Stück|pica big dry;baumarkt marker;pica marker
Pica|Classic Zimmermannsbleistift|Packung|pica bleistift;tischlerbleistift pica|24 cm
Lyra|Zimmermannsbleistift|Packung|lyra;lyra bleistift;zimmermannsstift|24 cm;30 cm
Milwaukee|Inkzall Marker|Stück|inkzall;milwaukee marker;milwaukee stift|schwarz;rot;blau
`],

  // ───────────────────────── Profile & Metall ─────────────────────────
  ['Profile & Metall', 'Metallprofile', `
GAH Alberts|Winkelprofil Aluminium|Stück|alberts;gah;alberts winkel;alu winkel alberts|15 × 15 mm;20 × 20 mm;30 × 30 mm;40 × 40 mm
GAH Alberts|U-Profil Aluminium|Stück|alberts u-profil;u-schiene alberts|10 × 10 mm;15 × 15 mm;20 × 20 mm
GAH Alberts|T-Profil Aluminium|Stück|alberts t-profil;t-schiene alu|20 × 20 mm;30 × 30 mm
GAH Alberts|Flachprofil Aluminium|Stück|alberts flachstange;alu flach alberts|15 × 2 mm;20 × 2 mm;30 × 3 mm
GAH Alberts|Winkelprofil Stahl|Stück|alberts stahlwinkel;stahlwinkel verzinkt|20 × 20 mm;30 × 30 mm;40 × 40 mm
GAH Alberts|Flachstahl verzinkt|Stück|alberts flachstahl;flacheisen alberts|20 × 3 mm;30 × 5 mm
GAH Alberts|Montageschiene|Stück|alberts montageschiene;lochschiene alberts|1 m;2 m
GAH Alberts|Kantenschutzwinkel Aluminium|Stück|alberts kantenschutz;eckschutz alu|20 × 20 mm;30 × 30 mm
Würth|Montageschiene|Stück|würth schiene;varifix|1 m;2 m;3 m
Hilti|MQ Montageschiene|Stück|hilti mq;mq schiene;hilti installationsschiene|MQ-21;MQ-41
`],
  ['Profile & Metall', 'Trockenbauprofile', `
Knauf|CW-Profil|Stück|knauf;knauf cw;ständerprofil;cw profil;trockenbauprofil|50 mm;75 mm;100 mm
Knauf|UW-Profil|Stück|knauf uw;anschlussprofil;uw profil;bodenprofil|50 mm;75 mm;100 mm
Knauf|CD-Profil|Stück|knauf cd;deckenprofil;cd profil;cd 60/27|60/27 mm
Knauf|UD-Profil|Stück|knauf ud;ud profil;deckenanschluss;randprofil|28/27 mm
Knauf|UA-Profil|Stück|knauf ua;aussteifungsprofil;türpfosten profil|50 mm;75 mm;100 mm
Knauf|Direktabhänger|Packung|abhänger;cd abhänger
Knauf|Noniusabhänger|Packung|nonius;noniusabhänger;knauf nonius
Knauf|Schnellabhänger|Packung|federabhänger;abhängedraht
Knauf|CD-Kreuzverbinder|Packung|kreuzverbinder;knauf kreuzverbinder;cd kreuz
Knauf|CD-Längsverbinder|Packung|längsverbinder;knauf längsverbinder;cd verbinder
Knauf|Kantenschutzprofil|Stück|knauf kantenschutz;eckschutzschiene knauf|2,5 m;3 m
Rigips|CW-Profil|Stück|rigips;rigips cw;ständerwerk rigips|50 mm;75 mm;100 mm
Rigips|UW-Profil|Stück|rigips uw;rigips anschlussprofil|50 mm;75 mm;100 mm
Rigips|CD-Profil|Stück|rigips cd;rigips deckenprofil|60/27 mm
Rigips|UD-Profil|Stück|rigips ud;rigips randprofil|28/27 mm
Rigips|Direktabhänger|Packung|rigips abhänger
Siniat|CW-Profil|Stück|siniat;siniat cw;siniat ständer|50 mm;75 mm;100 mm
Siniat|UW-Profil|Stück|siniat uw;siniat anschluss|50 mm;75 mm;100 mm
Siniat|CD-Profil|Stück|siniat cd;siniat decke|60/27 mm
Siniat|UD-Profil|Stück|siniat ud;siniat randprofil|28/27 mm
`],
  ['Profile & Metall', 'Putz- & Kantenprofile', `
Protektor|Kantenschutzprofil|Stück|protektor;kantenschutz;eckschutzschiene;putzeckleiste|2,5 m;2,75 m;3 m
Protektor|Eckschutzschiene|Stück|protektor eckschutz;putzwinkel;eckleiste putz|2,5 m;3 m
Protektor|Putzabschlussprofil|Stück|protektor abschluss;abschlussschiene;putzabschluss|8 mm;10 mm;15 mm
Protektor|Putzleiste|Stück|putzlehre;putzschiene|6 mm;10 mm;16 mm
Protektor|Gewebewinkel|Stück|eckwinkel gewebe;wdvs ecke|2,5 m
Protektor|Sockelprofil WDVS|Stück|protektor sockel;sockelschiene;wdvs sockel|60 mm;80 mm;100 mm;120 mm
Protektor|Dehnfugenprofil|Stück|protektor dehnfuge;bewegungsfuge profil
Protektor|Trockenbau-Kantenprofil|Stück|protektor trockenbau;gk kantenschutz;rigips ecke|2,5 m;3 m
Protektor|Fensteranschlussprofil|Stück|protektor fenster;anputzleiste;apu leiste|6 mm;9 mm
Protektor|Tropfkantenprofil|Stück|protektor tropfkante;tropfleiste;abtropfprofil
`],
  ['Profile & Metall', 'Rohre & Stangen', `
GAH Alberts|Rundrohr Aluminium|Stück|alberts rundrohr;alu rohr alberts|10 mm;16 mm;20 mm;25 mm
GAH Alberts|Vierkantrohr Aluminium|Stück|alberts vierkant alu;quadratrohr alu alberts|15 × 15 mm;20 × 20 mm;30 × 30 mm
GAH Alberts|Vierkantrohr Stahl|Stück|alberts vierkantrohr;stahlrohr eckig alberts|20 × 20 mm;30 × 30 mm;40 × 40 mm
GAH Alberts|Rundstange Aluminium|Stück|alberts alustange;rundstange alu alberts|6 mm;8 mm;10 mm;12 mm
GAH Alberts|Rundstange Stahl|Stück|alberts rundeisen;rundstahl alberts|6 mm;8 mm;10 mm;12 mm
GAH Alberts|Edelstahlrohr|Stück|alberts edelstahl;niro rohr alberts|16 mm;20 mm;25 mm;33,7 mm
GAH Alberts|Gewindestange Edelstahl|Stück|alberts gewindestange edelstahl;gewindestab a2|M6;M8;M10
`],
  ['Profile & Metall', 'Bleche', `
GAH Alberts|Lochblech|Stück|alberts lochblech;gitterblech alberts|0,8 mm;1 mm
GAH Alberts|Riffelblech Aluminium|Stück|alberts riffelblech;tränenblech alberts|1,5 mm;2 mm
GAH Alberts|Glattblech Aluminium|Stück|alberts alublech;blech alberts|0,5 mm;1 mm;1,5 mm
GAH Alberts|Stahlblech verzinkt|Stück|alberts zinkblech;blech verzinkt alberts|0,75 mm;1 mm
GAH Alberts|Streckmetall|Stück|alberts streckmetall;streckgitter alberts
GAH Alberts|Edelstahlblech|Stück|alberts edelstahlblech;niroblech alberts|0,8 mm;1 mm
`],
  ['Profile & Metall', 'Holzverbinder', `
Simpson Strong-Tie|Winkelverbinder ABR|Packung|simpson;strong tie;abr;winkelverbinder simpson;holzverbinder simpson|70 mm;90 mm;105 mm
Simpson Strong-Tie|Balkenschuh|Stück|simpson balkenschuh;balkenträger simpson|60 × 100 mm;80 × 120 mm;100 × 160 mm
Simpson Strong-Tie|Lochband|Rolle|simpson lochband;windrispenband simpson|20 mm;40 mm
Simpson Strong-Tie|Lochplatte|Stück|simpson lochplatte;nagelplatte simpson|40 × 120 mm;60 × 200 mm
Simpson Strong-Tie|Pfostenträger|Stück|simpson pfostenträger;h-anker simpson|71 mm;91 mm;101 mm
Simpson Strong-Tie|Sparrenpfettenanker|Stück|sparrenpfettenanker;spa;simpson spa|links;rechts
Simpson Strong-Tie|Flachverbinder|Packung|simpson flachverbinder;reparaturplatte simpson
GAH Alberts|Winkelverbinder|Stück|alberts winkelverbinder;schwerlastwinkel alberts|70 × 70 mm;90 × 90 mm;105 × 105 mm
GAH Alberts|Balkenschuh|Stück|alberts balkenschuh;balkenträger alberts|60 × 100 mm;80 × 120 mm
GAH Alberts|Pfostenträger|Stück|alberts pfostenträger;h-anker alberts;pfostenanker|71 mm;91 mm;101 mm;121 mm
GAH Alberts|Einschlag-Bodenhülse|Stück|alberts bodenhülse;einschlaghülse;bodenanker alberts|71 mm;91 mm
GAH Alberts|Lochband|Rolle|alberts lochband;montageband alberts|12 mm;20 mm
GAH Alberts|Stuhlwinkel|Packung|alberts stuhlwinkel;möbelwinkel alberts|30 mm;40 mm;50 mm
GAH Alberts|Flachverbinder|Packung|alberts flachverbinder;flachwinkel alberts|60 mm;80 mm;100 mm
GAH Alberts|T-Verbinder|Packung|alberts t-verbinder;t-winkel alberts
GAH Alberts|Lochplatte|Stück|alberts lochplatte;verbindungsplatte alberts|40 × 120 mm;60 × 160 mm
Würth|Winkelverbinder|Stück|würth holzverbinder|70 × 70 mm;90 × 90 mm
Würth|Balkenschuh|Stück|würth balkenträger|60 × 100 mm;80 × 120 mm
Würth|Lochband|Rolle|würth montageband|20 mm;40 mm
BeA|Ankernägel|Packung|bea ankernagel;bea kammnagel;bea rillennagel|4,0 × 40 mm;4,0 × 60 mm
`],
  ['Profile & Metall', 'Ketten, Seile & Draht', `
pewag|Rundstahlkette|m|pewag;pewag kette;kette verzinkt|3 mm;4 mm;5 mm;6 mm
pewag|Kettenschnellverschluss|Stück|pewag schnellglied;notglied pewag|4 mm;5 mm;6 mm
SpanSet|Zurrgurt|Stück|spanset;spanset gurt;ratschengurt;spanngurt|25 mm;35 mm;50 mm
Dolezych|Zurrgurt|Stück|dolezych;dolezych gurt;spannband|25 mm;35 mm;50 mm
GAH Alberts|Drahtseil verzinkt|m|alberts drahtseil;stahlseil alberts|2 mm;3 mm;4 mm
GAH Alberts|Spannschloss|Stück|alberts spannschloss;seilspanner alberts|M6;M8;M10
GAH Alberts|Spanndraht|Rolle|alberts spanndraht;zaundraht alberts|2,5 mm;3,1 mm
GAH Alberts|Bindedraht|Rolle|alberts bindedraht;wickeldraht alberts|0,8 mm;1,4 mm
`],

  // ───────────────────────── Garten & Außen ─────────────────────────
  ['Garten & Außen', 'Winterdienst', `
Fiskars|SnowXpert Schneeschieber|Stück|fiskars;snowxpert;schneeschieber fiskars;schneeschippe|Standard;breit
Fiskars|SnowXpert Schneeschaufel|Stück|snowxpert schaufel;fiskars schneeschaufel
Fiskars|X-Serie Schneeschieber|Stück|fiskars x;schneeräumer fiskars
Gardena|combisystem Schneeschieber|Stück|gardena schneeschieber;gardena schneeschippe|40 cm;50 cm
Gardena|Streuwagen|Stück|gardena streuer|kompakt;groß
Wolf-Garten|Streuwagen|Stück|wolf garten;wolf-garten;wolf streuwagen;wolf streuer
Wolf-Garten|multi-star Schneeschieber|Stück|wolf schneeschieber;multi star schnee
Esco|Streusalz|Sack|esco;esco salz;auftausalz esco;tausalz|10 kg;25 kg
Esco|Axal Pro Auftausalz|Sack|axal;axal pro;streusalz axal|10 kg;25 kg
Kärcher|S 4 Twin Kehrmaschine|Stück|kärcher;kaercher;kehrmaschine;s 4;handkehrmaschine
`],
  ['Garten & Außen', 'Bewässerung', `
Gardena|Classic Schlauch|Stück|gardena;gardena schlauch;gartenschlauch gardena;classic schlauch|1/2" 20 m;1/2" 30 m;3/4" 25 m
Gardena|Comfort FLEX Schlauch|Stück|comfort flex;gardena flex;knickfreier schlauch|1/2" 20 m;1/2" 30 m;5/8" 25 m;3/4" 25 m
Gardena|Comfort HighFLEX Schlauch|Stück|highflex;gardena highflex|1/2" 20 m;1/2" 30 m;3/4" 25 m
Gardena|Liano Textilschlauch|Stück|liano;textilschlauch;gardena liano|10 m;15 m;20 m;30 m
Gardena|Original-System Schlauchstück|Stück|gardena schlauchstück;gardena kupplung;gardena stecker;klick system|13 mm (1/2");19 mm (3/4")
Gardena|Wasserstop|Stück|wasserstop;gardena wasserstopp;schlauchstück wasserstopp|13 mm (1/2");19 mm (3/4")
Gardena|Hahnverbinder|Stück|gardena hahnstück;hahnverbinder;wasserhahn adapter gardena|1/2";3/4";1"
Gardena|Classic Spritzpistole|Stück|gardena spritzpistole;gardenspritze;spritze gardena
Gardena|Premium Gartenbrause|Stück|gardena brause;gießbrause gardena;multibrause
Gardena|AquaZoom Viereckregner|Stück|aquazoom;viereckregner;gardena regner;rasensprenger gardena|S;M;L
Gardena|Kreisregner|Stück|sprinkler gardena
Gardena|AquaRoll Schlauchwagen|Stück|aquaroll;gardena schlauchwagen;schlauchtrommel gardena|S;M;L
Gardena|RollUp Wandschlauchbox|Stück|rollup;gardena schlauchbox;wandschlauchträger|S;M;L;XL
Gardena|CleverRoll Schlauchwagen|Stück|cleverroll;gardena clever roll|S;M;L
Gardena|Bewässerungscomputer Flex|Stück|bewässerungscomputer;gardena timer;wassertimer;bewässerungsuhr
Gardena|Micro-Drip-System Start-Set|Set|micro drip;tropfbewässerung;gardena tropf|Pflanzflächen;Pflanztöpfe
Gardena|Gießkanne|Stück|kanne gardena|5 l;10 l
Kärcher|Gartenschlauch PrimoFlex|Stück|primoflex;kärcher schlauch|1/2" 20 m;3/4" 25 m
`],
  ['Garten & Außen', 'Gartengeräte', `
Fiskars|PowerGear X Gartenschere|Stück|powergear;fiskars gartenschere;rosenschere fiskars;getriebeschere|Bypass;Amboss
Fiskars|PowerGear X Astschere|Stück|fiskars astschere;powergear astschere;getriebe astschere|S;M;L
Fiskars|PowerGear Heckenschere|Stück|fiskars heckenschere;powergear heckenschere
Fiskars|Solid Gartenschere|Stück|fiskars solid;solid schere|Bypass;Amboss
Fiskars|SingleStep Gartenschere|Stück|singlestep;fiskars single step
Fiskars|UPX86 Schneidgiraffe|Stück|upx86;schneidgiraffe;teleskop astschere;hochentaster manuell
Fiskars|Xact Unkrautstecher|Stück|xact;fiskars unkrautstecher;fiskars unkraut
Fiskars|Xact Spaten|Stück|fiskars spaten;xact spaten|spitz;gerade
Fiskars|Xact Schaufel|Stück|fiskars schaufel;xact schaufel
Fiskars|Solid Laubrechen|Stück|fiskars laubrechen;fiskars laubbesen
Fiskars|Solid Gartenrechen|Stück|fiskars rechen;fiskars harke
Fiskars|Ergo Pflanzkelle|Stück|fiskars ergo;pflanzkelle;handschaufel
Fiskars|QuikFit Stiel|Stück|quikfit;quickfit;fiskars stiel;wechselstiel|S;M;L
Fiskars|Spaltaxt X-Serie|Stück|fiskars axt;spaltaxt;x27;x25;x17;holzspalten|X17;X25;X27
Fiskars|Universalaxt X-Serie|Stück|fiskars universalaxt;beil fiskars;x7;x10|X5;X7;X10
Gardena|combisystem Laubbesen|Stück|gardena laubbesen;combisystem;gardena fächerbesen
Gardena|combisystem Rechen|Stück|gardena rechen;gardena harke
Gardena|combisystem Stiel|Stück|gardena stiel;combisystem stiel|130 cm;150 cm;180 cm
Gardena|Gartenschere B/S|Stück|gardena gartenschere;gardena schere|Bypass;Amboss
Gardena|Teleskop-Astschere|Stück|gardena astschere;gardena teleskop
Wolf-Garten|multi-star Laubbesen|Stück|multi-star;multistar;wolf laubbesen;wolf garten rechen
Wolf-Garten|multi-star Stiel|Stück|wolf stiel;multi-star stiel|140 cm;170 cm
Wolf-Garten|multi-star Fugenkratzer|Stück|wolf fugenkratzer;multi-star fugen;fugenreiniger wolf
Wolf-Garten|multi-star Unkrautstecher|Stück|wolf unkrautstecher;wolf unkraut
Bahco|Gartenschere|Stück|bahco schere|Bypass;Amboss
Stihl|Mähfaden|Stück|stihl faden;trimmerfaden stihl|1,6 mm;2,0 mm;2,4 mm;2,7 mm
Stihl|BioPlus Sägekettenhaftöl|Stück|bioplus;kettenöl;sägekettenöl stihl|1 l;5 l
Stihl|MotoMix Kraftstoff|Stück|motomix;stihl sprit;zweitaktgemisch|1 l;5 l
`],
  ['Garten & Außen', 'Gartenmaschinen', `
Kärcher|K 2 Hochdruckreiniger|Stück|kärcher k2;hochdruckreiniger;dampfstrahler;kärchern|Basic;Power Control
Kärcher|K 4 Hochdruckreiniger|Stück|kärcher k4;k 4 hochdruck|Power Control;Full Control
Kärcher|K 5 Hochdruckreiniger|Stück|kärcher k5;k 5 hochdruck|Power Control;Full Control
Kärcher|K 7 Hochdruckreiniger|Stück|kärcher k7;k 7 hochdruck|Premium;Smart Control
Kärcher|T 5 Flächenreiniger|Stück|t 5;t-racer;flächenreiniger;terrassenreiniger kärcher
Kärcher|PCL 4 Terrassenreiniger|Stück|pcl 4;patio cleaner;kärcher pcl
Kärcher|Dreckfräser|Stück|dreckfräser;rotordüse;kärcher fräser
Kärcher|Hochdruck-Verlängerungsschlauch|Stück|kärcher schlauch hochdruck;verlängerung hochdruck|10 m;15 m
Kärcher|Stein- und Fassadenreiniger|Stück|kärcher steinreiniger;fassadenreiniger kärcher|1 l;5 l
Bosch|UniversalAquatak Hochdruckreiniger|Stück|aquatak;bosch hochdruckreiniger;universalaquatak|125;130;135
Bosch|Rotak Rasenmäher|Stück|rotak;bosch rasenmäher|32;37;40
Bosch|Indego Mähroboter|Stück|indego;bosch mähroboter;rasenroboter bosch|S;M;XS
Bosch|UniversalHedgeCut 18V Akku-Heckenschere|Stück|universalhedgecut;bosch heckenschere|Solo;mit Akku
Bosch|EasyGrassCut Rasentrimmer|Stück|easygrasscut;bosch trimmer;rasentrimmer bosch|23;26
Bosch|AXT Häcksler|Stück|axt rapid;axt;bosch häcksler;gartenhäcksler
Bosch|UniversalLeafBlower 18V Akku-Laubbläser|Stück|bosch laubbläser;universalleafblower|Solo;mit Akku
Stihl|MS 170 Motorsäge|Stück|stihl;ms 170;kettensäge stihl;motorsäge
Stihl|MSA 120 C Akku-Motorsäge|Stück|msa 120;stihl akkusäge;akku kettensäge stihl|Solo;mit Akku
Stihl|FS 55 Freischneider|Stück|fs 55;stihl freischneider;motorsense stihl
Stihl|FSA 57 Akku-Motorsense|Stück|fsa 57;stihl akku sense;rasentrimmer stihl|Solo;mit Akku
Stihl|HSA 50 Akku-Heckenschere|Stück|hsa 50;stihl heckenschere|Solo;mit Akku
Stihl|BGA 57 Akku-Blasgerät|Stück|bga 57;stihl laubbläser;stihl bläser|Solo;mit Akku
Stihl|RMA 235 Akku-Rasenmäher|Stück|rma 235;stihl rasenmäher;stihl akku mäher|Solo;mit Akku
Stihl|iMow Mähroboter|Stück|imow;stihl mähroboter;rasenroboter stihl
Stihl|RE 90 Hochdruckreiniger|Stück|re 90;stihl hochdruckreiniger
Husqvarna|Automower Mähroboter|Stück|husqvarna;automower;mähroboter husqvarna|305;315;405X;415X
Husqvarna|Motorsäge 135 Mark II|Stück|husqvarna motorsäge;kettensäge husqvarna;135 mark ii
Husqvarna|Freischneider|Stück|motorsense husqvarna
Husqvarna|Akku-Heckenschere|Stück|husqvarna heckenschere;heckenschere akku husqvarna|Solo;mit Akku
Makita|DUR181 Akku-Rasentrimmer|Stück|dur181;makita trimmer;rasentrimmer makita|Solo;mit Akku
Makita|DUH523 Akku-Heckenschere|Stück|duh523;makita heckenschere|Solo;mit Akku
Makita|DUB185 Akku-Laubbläser|Stück|dub185;makita laubbläser;makita gebläse|Solo;mit Akku
Makita|DLM380 Akku-Rasenmäher|Stück|dlm380;makita rasenmäher|Solo;mit Akku
Gardena|PowerMax Akku-Rasenmäher|Stück|powermax;gardena rasenmäher|Solo;mit Akku
Gardena|Sileno Mähroboter|Stück|sileno;gardena mähroboter;rasenroboter gardena|city;life;minimo
Gardena|ComfortCut Akku-Heckenschere|Stück|comfortcut;gardena heckenschere|Solo;mit Akku
Einhell|Akku-Rasenmäher GE-CM 18/30 Li|Stück|einhell rasenmäher;einhell mäher|Solo;mit Akku
Einhell|Akku-Laubbläser GE-CL 18 Li|Stück|einhell laubbläser;einhell bläser|Solo;mit Akku
Einhell|Akku-Heckenschere GE-CH 1846 Li|Stück|einhell heckenschere|Solo;mit Akku
Einhell|Akku-Rasentrimmer GE-CT 18 Li|Stück|einhell trimmer;einhell rasentrimmer|Solo;mit Akku
Wolf-Garten|Benzin-Rasenmäher|Stück|wolf rasenmäher;wolf garten mäher;benzinmäher
`],
  ['Garten & Außen', 'Erde, Saat & Dünger', `
Compo|Sana Qualitäts-Blumenerde|Sack|compo;compo sana;blumenerde compo;pflanzerde compo|10 l;20 l;40 l;70 l
Compo|Bio Universal-Erde torffrei|Sack|compo bio;torffreie erde;bio erde compo|20 l;40 l
Compo|Floranid Rasendünger|Sack|floranid;compo rasendünger;rasen dünger compo|3 kg;8 kg;20 kg
Compo|Blaukorn|Packung|blaukorn;volldünger|1 kg;2,5 kg;5 kg
Compo|Saat Rasensamen|Packung|compo saat;rasensamen compo;nachsaat compo|0,5 kg;1 kg;2 kg
Compo|Grünpflanzen- und Palmendünger|Stück|compo flüssigdünger;grünpflanzendünger|500 ml;1 l
Substral|Osmocote Pflanzendünger|Packung|osmocote;substral;langzeitdünger;düngerkugeln|750 g;1,5 kg
Substral|Naturen Bio-Rasendünger|Sack|naturen;substral naturen;bio rasendünger|3 kg;7 kg
Substral|Rasen-Dünger|Sack|substral rasen;rasen dünger substral|4 kg;10 kg
Neudorff|Azet RasenDünger|Sack|azet;neudorff;neudorff rasen;bio rasendünger neudorff|5 kg;10 kg;20 kg
Neudorff|Finalsan UnkrautFrei|Stück|finalsan;unkrautvernichter;unkraut ex;neudorff unkraut|1 l;3 l
Neudorff|Finalsan AlgenMoosFrei|Stück|finalsan algen;moosentferner;grünbelag;algenentferner neudorff|1 l
Neudorff|Ferramol Schneckenkorn|Packung|ferramol;schneckenkorn;schnecken;schneckengift bio|500 g;1 kg
Neudorff|Loxiran Ameisenmittel|Packung|loxiran;ameisen;ameisenköder;ameisenmittel|Köderdose;Streumittel
Neudorff|Spruzit Schädlingsfrei|Stück|spruzit;blattläuse;schädlingsspray;läuse|500 ml;1 l
Floragard|Blumenerde|Sack|floragard;floragard erde;blumenerde floragard|20 l;40 l;70 l
Floragard|Rindenmulch|Sack|floragard mulch;rindenmulch floragard|60 l
Floragard|Rasenerde|Sack|rasenerde|40 l
Kiepenkerl|Profi-Line Rasensamen|Packung|kiepenkerl;profi line;rasensaat kiepenkerl|1 kg;2,5 kg;10 kg
Wolf-Garten|Rasensamen|Packung|wolf rasen;wolf garten rasensaat|1 kg;2,5 kg
Wolf-Garten|Rasendünger|Sack|wolf rasendünger;wolf garten dünger|3 kg;7,5 kg
Cuxin|Rasendünger|Sack|cuxin;cuxin dünger;cuxin rasen|5 kg;10 kg
Seramis|Pflanz-Granulat|Packung|seramis;tongranulat;pflanzgranulat|2,5 l;7 l;15 l
`],
  ['Garten & Außen', 'Zaun & Tor', `
GAH Alberts|Doppelstabmatte|Stück|alberts doppelstab;zaunmatte alberts;gittermatte|83 cm;103 cm;123 cm;143 cm;183 cm
GAH Alberts|Zaunpfosten|Stück|alberts zaunpfosten;pfosten doppelstab|1 m;1,2 m;1,5 m;2 m
GAH Alberts|Maschendraht|Rolle|alberts maschendraht;drahtzaun alberts|80 cm;100 cm;125 cm;150 cm
GAH Alberts|Sichtschutzstreifen|Rolle|alberts sichtschutz;zaunblende alberts|19 cm
GAH Alberts|Torriegel|Stück|alberts torriegel;schieberiegel alberts|links;rechts
GAH Alberts|Torband|Stück|alberts torband;torscharnier;gartentor band
GAH Alberts|Kloben|Stück|alberts kloben;torkloben;einschraubkloben|M10;M12
GAH Alberts|Gartentor|Stück|alberts gartentor;tür garten;zauntor|100 × 100 cm;100 × 125 cm;100 × 150 cm
Noor|Sichtschutzgewebe|Rolle|noor;sichtschutz noor;zaunblende gewebe|1 m;1,5 m;1,8 m
`],
  ['Garten & Außen', 'Terrasse & Außenanlage', `
Burg-Wächter|Briefkasten|Stück|burg wächter briefkasten;postkasten burg wächter|edelstahl;anthrazit;weiß
Burg-Wächter|Hausnummer|Stück|burg wächter hausnummer;hausnummernschild|0;1;2;3;4;5;6;7;8;9
Mellerud|Grünbelag Entferner|Stück|mellerud;grünbelagentferner mellerud;moos weg|1 l;2 l;5 l
Mellerud|Unkrautvernichter|Stück|mellerud unkraut;fugen unkraut|1 l
Kärcher|Terrassenreiniger-Konzentrat|Stück|kärcher terrasse;terrassenreinigung kärcher|1 l;5 l
Noor|Gewebeplane|Stück|noor plane;abdeckplane noor;schutzplane|2 × 3 m;3 × 4 m;4 × 6 m
Gardena|Gartenpumpe|Stück|gardena pumpe;gartenpumpe;regenwasserpumpe|3000/4;4000/5
Gardena|Tauchpumpe|Stück|schmutzwasserpumpe gardena;kellerpumpe
`],
];
