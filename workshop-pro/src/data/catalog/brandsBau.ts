/** Markenprodukte – Zeilenformat: Marke | Produktname | Einheit | Suchbegriffe (;) | Varianten (;) */
import type { Dept } from '../bauCatalog';
export const ROWS: [Dept, string, string][] = [
  // ───────────────────────── Farbe, Putz & Spachtel ─────────────────────────
  ['Farbe, Putz & Spachtel', 'Wandfarben', `
Alpina|Alpinaweiß Das Original|Eimer|alpinaweiss;alpina weiss;wandfarbe weiß;wandfarbe weiss;innenfarbe;deckenfarbe|2,5 l;5 l;10 l;15 l
Alpina|Feine Farben|Eimer|bunte wandfarbe;farbige wandfarbe;edelmatt|1 l;2,5 l
Alpina|Farbrezepte|Eimer|wandfarbe bunt;getönte farbe|1 l;2,5 l
Alpina|Abtönfarbe|Stück|abtönpaste;vollton;abtoenfarbe;volltonfarbe|250 ml;500 ml;750 ml
Alpina|Latexfarbe|Eimer|latex;abwaschbare wandfarbe;scheuerfest|2,5 l;5 l
Alpina|Fassadenfarbe|Eimer|außenfarbe;aussenfarbe;fassade streichen|5 l;10 l
Alpina|Schimmelschutzfarbe|Eimer|anti schimmel;feuchtraumfarbe;badfarbe|2,5 l;5 l
Alpina|Isolierfarbe|Eimer|sperrfarbe;nikotin;wasserflecken;fleckensperre|2,5 l;5 l
Alpina|Küchen- und Badfarbe|Eimer|kuechenfarbe;badfarbe;feuchtraum;spritzwasser|2,5 l
Alpina|Deckenfarbe|Eimer|decke streichen;deckenweiß;deckenweiss|5 l;10 l
Schöner Wohnen|Polarweiß|Eimer|schoener wohnen;polarweiss;wandfarbe weiß;wandfarbe weiss;innenfarbe|2,5 l;5 l;10 l
Schöner Wohnen|Trendfarbe|Eimer|schoener wohnen trendfarbe;bunte wandfarbe;farbige wand|1 l;2,5 l
Schöner Wohnen|Designfarbe|Eimer|schoener wohnen designfarbe;edelmatt;premium wandfarbe|1 l;2,5 l
Schöner Wohnen|Architects' Finest|Eimer|architects finest;premium wandfarbe;edelmatt|1 l;2,5 l
Schöner Wohnen|Küchen- und Badfarbe|Eimer|kuechenfarbe;badfarbe;feuchtraumfarbe|1 l;2,5 l
Schöner Wohnen|Abtönfarbe|Stück|abtönpaste;vollton;abtoenen|250 ml;500 ml
Caparol|Indeko-plus|Eimer|indeko plus;indeko;malerweiß;malerweiss;wandfarbe weiß;tuchmatt|2,5 l;5 l;12,5 l
Caparol|Indeko-W|Eimer|indeko w;wandfarbe innen;matt weiß|5 l;12,5 l
Caparol|CapaMaxx|Eimer|capamaxx;capa maxx;wandfarbe deckend;innenfarbe|5 l;12,5 l
Caparol|Malerit|Eimer|malerit;malerweiß;wandfarbe günstig|5 l;12,5 l
Caparol|Samtex|Eimer|samtex 3;samtex 7;samtex 20;latexfarbe;abwaschbar;seidenmatt|2,5 l;5 l;12,5 l
Caparol|Amphibolin|Eimer|amphibolin;allround farbe;universalfarbe;fassade und innen|2,5 l;5 l;12,5 l
Caparol|Sylitol-Bio-Innenfarbe|Eimer|sylitol;silikatfarbe innen;mineralfarbe|5 l;12,5 l
Caparol|Muresko|Eimer|muresko;fassadenfarbe;außenfarbe;aussenfarbe|5 l;12,5 l
Caparol|ThermoSan|Eimer|thermosan;fassadenfarbe;algenschutz|5 l;12,5 l
Caparol|AmphiSilan|Eimer|amphisilan;siliconharzfarbe;fassadenfarbe|5 l;12,5 l
Caparol|Histolith|Eimer|histolith;kalkfarbe;denkmalpflege;sumpfkalk|5 l;12,5 l
Caparol|Abtönfarbe|Stück|caparol vollton;volltonfarbe;abtoenpaste|250 ml;500 ml
Brillux|Superlux|Eimer|superlux 3000;brillux weiß;wandfarbe;innendispersion|5 l;12,5 l
Brillux|Latexfarbe|Eimer|latex;abwaschbar;scheuerbeständig|5 l;12,5 l
Brillux|Evocryl|Eimer|evocryl;fassadenfarbe;außenfarbe|5 l;12,5 l
Brillux|Silikatfarbe|Eimer|silikat;mineralfarbe;sol-silikat|5 l;12,5 l
Sto|StoColor Rapid|Eimer|stocolor;wandfarbe innen;sto weiß|5 l;15 l
Sto|StoColor Sil In|Eimer|stocolor sil;silikatfarbe;mineralfarbe innen|5 l;15 l
Sto|StoColor Opticryl|Eimer|opticryl;latexfarbe;scheuerfest|5 l;15 l
Sto|StoColor Lotusan|Eimer|lotusan;fassadenfarbe;selbstreinigend;lotuseffekt|5 l;15 l
Sto|StoColor Silco|Eimer|stosilco;siliconharzfarbe;fassade|5 l;15 l
Keim|Ecosil|Eimer|silikatfarbe innen;mineralfarbe|5 l;15 l
Keim|Biosil|Eimer|allergiker farbe;silikatfarbe|5 l;15 l
Keim|Optil|Eimer|sol-silikat;wandfarbe|5 l;15 l
Keim|Soldalit|Eimer|fassadenfarbe;sol-silikat fassade|5 l;15 l
Keim|Granital|Eimer|fassadenfarbe silikat|5 l;15 l
Keim|Concretal|Eimer|betonfarbe;betonlasur|5 l;15 l
Sikkens|Alpha Wandfarbe|Eimer|sikkens alpha;alphatex;wandfarbe innen|5 l;10 l
Düfa|Wandfarbe|Eimer|duefa;dufa;innenfarbe;wandfarbe weiß|5 l;10 l
Düfa|Latexfarbe|Eimer|duefa latex;abwaschbar;latex seidenmatt|2,5 l;5 l
Tikkurila|Wandfarbe|Eimer|tikkurila;innenfarbe;skandinavisch|2,7 l;9 l
Farrow & Ball|Estate Emulsion|Eimer|farrow and ball;farrow ball;edelmatt;designfarbe|2,5 l;5 l
Little Greene|Wandfarbe|Eimer|little green;designfarbe;englische farbe|2,5 l;5 l
Auro|Wandfarbe|Eimer|naturfarbe;ökofarbe;oekofarbe;bio farbe|2,5 l;10 l
Livos|Wandfarbe|Eimer|naturfarbe;ökofarbe;oekofarbe|2,5 l;10 l
Kreidezeit|Kaseinfarbe|Beutel|kreidezeit;naturfarbe;kalkkasein|2,5 kg;5 kg
Remmers|Deckfarbe|Dose|holzfarbe;wetterschutzfarbe|0,75 l;2,5 l;5 l
Disbon|Bodenfarbe|Eimer|disbon;betonfarbe;garagenboden;kellerboden;disboxid|2,5 l;5 l;10 l
Remmers|Betonacryl|Eimer|betonfarbe;bodenfarbe;kellerboden|2,5 l;5 l;10 l
Alpina|Bodenfarbe|Eimer|betonfarbe;garagenboden;kellerfarbe|2,5 l;5 l
Herbol|Zenit|Eimer|premium wandfarbe;innenfarbe|5 l;12,5 l
Meffert|Profitec Wandfarbe|Eimer|meffert profitec;innenfarbe;malerweiß|5 l;12,5 l
Meffert|Dinova|Eimer|wandfarbe;innenfarbe|5 l;10 l
Dulux|Wandfarbe|Eimer|dulux innenfarbe;wandfarbe weiß|2,5 l;5 l
Biopin|Wandfarbe|Eimer|biopin;naturfarbe;ökofarbe|2,5 l;10 l
Schöner Wohnen|Fassadenfarbe|Eimer|schoener wohnen fassade;außenfarbe;aussenfarbe|5 l;10 l
Sto|StoColor Climasan|Eimer|climasan;luftreinigende farbe;wandfarbe|5 l;15 l
`],
  ['Farbe, Putz & Spachtel', 'Lacke & Lasuren', `
Caparol|Capalac Aqua Seidenmattlack|Dose|capalac;lack seidenmatt;wasserbasis;acryllack|0,375 l;0,75 l;2,5 l
Caparol|Capacryl|Dose|capacryl;acryllack;türlack;tuerlack|0,375 l;0,75 l;2,5 l
Caparol|Capalac Vorlack|Dose|capalac vorlack;vorstreicher;grundierlack|0,75 l;2,5 l
Brillux|Lacryl|Dose|lacryl;acryllack;brillux lack|0,375 l;0,75 l;2,5 l
Brillux|Impredur|Dose|impredur;kunstharzlack;hochglanzlack|0,375 l;0,75 l;2,5 l
Sikkens|Rubbol|Dose|rubbol bl;rubbol az;türenlack;fensterlack|0,5 l;1 l;2,5 l
Sikkens|Cetol|Dose|cetol;holzlasur;fensterlasur|1 l;2,5 l
Sikkens|Redox|Dose|redox;rostschutzgrund;metallgrundierung|0,75 l;2,5 l
Alpina|Buntlack|Dose|alpina lack;buntlack;acryllack|375 ml;750 ml;weiß seidenmatt;weiß glänzend;anthrazit
Alpina|Heizkörperlack|Dose|heizkoerperlack;heizungslack;heizkörper weiß|375 ml;750 ml
Schöner Wohnen|Lack seidenmatt|Dose|schoener wohnen lack;buntlack;acryllack|375 ml;750 ml
Schöner Wohnen|Heizkörperlack|Dose|heizkoerperlack;heizungsfarbe|375 ml;750 ml
Hammerite|Metallschutzlack|Dose|hammerite direkt auf rost;rostschutzfarbe;metallfarbe;eisenlack|250 ml;750 ml;2,5 l
Hammerite|Hammerschlag|Dose|hammerschlaglack;hammerschlageffekt;metalllack|250 ml;750 ml
Hammerite|Metallschutz-Spray|Dose|hammerite spray;rostschutzspray;metallspray|400 ml
Hammerite|Heizkörperlack|Dose|hammerite heizkörper;heizkoerperlack;heizungsrohr lack|250 ml;750 ml
Rust-Oleum|Painter's Touch|Dose|rustoleum;rust oleum;sprühlack;spruehlack;lackspray|400 ml
Rust-Oleum|Stops Rust|Dose|rustoleum stops rust;rostschutzspray;rostschutzlack|400 ml;750 ml
Rust-Oleum|Combicolor|Dose|combicolor;multi surface;rostschutz;metalllack|750 ml;2,5 l
Rust-Oleum|Chalky Finish|Dose|kreidefarbe;chalk paint;möbelfarbe;shabby|125 ml;750 ml
Rust-Oleum|Tafelfarbe|Dose|tafellack;kreidetafel;chalkboard|750 ml
Dupli-Color|Lackspray|Dose|duplicolor;dupli color;sprühlack;spraydose|400 ml;weiß;schwarz;silber;klarlack
Dupli-Color|Platinum|Dose|duplicolor platinum;sprühlack premium|400 ml
Dupli-Color|Aqua Lackspray|Dose|dupli color aqua;wasserbasis spray|350 ml
Dupli-Color|Hitzebeständiger Lack|Dose|ofenlack;auspufflack;hitzefest spray|400 ml
Motip|Lackspray|Dose|motip;sprühlack;spraylack|400 ml
Motip|Hitzebeständiger Lack|Dose|motip ofenlack;hitzefest;kaminofen spray|400 ml
Mipa|Sprühlack|Dose|mipa spray;spraylack;lackspray|400 ml
Mipa|Grundierfüller|Dose|mipa füller;spritzfüller;grundierung spray|400 ml
Remmers|Aidol HK-Lasur|Dose|remmers hk lasur;holzschutzlasur;außenlasur|0,75 l;2,5 l;5 l
Remmers|Dickschichtlasur|Dose|remmers lasur;fensterlasur;holzlasur|0,75 l;2,5 l
Remmers|Hartwachs-Öl|Dose|remmers hartwachsöl;hartwachsoel;parkettöl;möbelöl|0,375 l;0,75 l;2,5 l
Remmers|Pflegeöl|Dose|remmers öl;terrassenöl;holzöl außen|0,75 l;2,5 l;5 l
Remmers|Holzschutz-Creme|Dose|remmers creme;holzschutz;zaunlasur|0,75 l;2,5 l
Osmo|Hartwachs-Öl Original|Dose|osmo hartwachsöl;osmo hartwachsoel;polyx;parkettöl;möbelöl|0,125 l;0,375 l;0,75 l;2,5 l
Osmo|Landhausfarbe|Dose|deckfarbe holz;holzfarbe außen|0,75 l;2,5 l
Osmo|Einmal-Lasur HS Plus|Dose|osmo einmal lasur;holzlasur;außenlasur|0,75 l;2,5 l
Osmo|Holzschutz Öl-Lasur|Dose|osmo öllasur;oel lasur;fassadenlasur|0,75 l;2,5 l
Osmo|Terrassen-Öl|Dose|osmo terrassenöl;terrassenoel;dielenöl;bangkirai öl;douglasie öl|0,75 l;2,5 l
Osmo|Dekorwachs|Dose|holzwachs;möbelwachs|0,375 l;0,75 l
Osmo|UV-Schutz-Öl|Dose|osmo uv öl;uv schutz holz;fensteröl|0,75 l;2,5 l
Osmo|Top-Öl|Dose|osmo topöl;arbeitsplattenöl;küchenarbeitsplatte öl|0,5 l;0,75 l
Osmo|Holz-Imprägnierung WR|Dose|osmo wr;holzschutzgrund;imprägnierung holz|0,75 l;2,5 l
Osmo|Wischfix|Dose|bodenpflege;parkettreiniger|1 l
Xyladecor|Holzschutz-Lasur|Dose|xyladekor;xyladecor lasur;holzlasur außen|0,75 l;2,5 l;5 l
Xyladecor|Dauerschutz-Lasur|Dose|xyladecor dauerschutz;dickschichtlasur;fensterlasur|0,75 l;2,5 l
Xyladecor|Holzschutzgrund|Dose|xyladecor grund;bläueschutz;grundierung holz|0,75 l;2,5 l
Bondex|Dauerschutz-Lasur|Dose|bondex lasur;holzlasur;dickschichtlasur|0,75 l;2,5 l;farblos;eiche;teak;kiefer;nussbaum
Bondex|Dauerschutz-Holzfarbe|Dose|bondex holzfarbe;deckfarbe holz;schwedenrot|0,75 l;2,5 l
Bondex|Holzlasur|Dose|bondex holz lasur;lasur außen|0,75 l;2,5 l
Bondex|Teak Öl|Dose|teaköl;teakoel;gartenmöbel öl|0,75 l;2,5 l
Clou|Holzbeize|Dose|clou beize;holzbeize;möbelbeize|250 ml;500 ml
Clou|Schnellschleifgrund|Dose|clou grund;schleifgrund;schnellschleifgrund holz|375 ml;750 ml
Clou|Klarlack|Dose|clou lack;möbellack;holzlack transparent|375 ml;750 ml
Clou|Hartwachs-Öl|Dose|clou öl;clou hartwachsöl;möbelöl|375 ml;750 ml
Adler|Holzlack|Dose|adler lacke;holzlack;tirol lack|0,375 l;0,75 l
Wilckens|Buntlack|Dose|wilckens lack;kunstharzlack|375 ml;750 ml
Jaeger|Lack|Dose|jaeger lacke;buntlack|375 ml;750 ml
Düfa|Heizkörperlack|Dose|duefa heizkörperlack;heizungslack|375 ml;750 ml
Saicos|Hartwachsöl|Dose|saicos premium;hartwachs öl;möbelöl|0,375 l;0,75 l;2,5 l
Saicos|Terrassenöl|Dose|saicos holz öl;terrassenoel;dielenöl|0,75 l;2,5 l
Owatrol|Öl|Dose|owatrol oil;rostschutz öl;kriechöl farbe|0,5 l;1 l
Liberon|Möbelwachs|Dose|liberon wachs;antikwachs;holzwachs|500 ml
Rubio Monocoat|Oil Plus 2C|Set|rubio;monocoat;einschichtöl;holzöl|130 ml;350 ml;1,3 l
Bona|Traffic HD|Set|bona traffic;parkettlack;versiegelung parkett|4,95 l
Bona|Mega|Eimer|parkettlack wasserbasis|5 l
Bona|Parkettreiniger|Stück|bona reiniger;parkettpflege;bodenreiniger holz|1 l
Pallmann|Magic Oil|Eimer|parkettöl|1 l;3 l
Berger-Seidle|Classic Base|Eimer|berger seidle;parkettgrundierung|5 l
Leinos|Leinöl-Firnis|Dose|leinos firnis;leinölfirnis;leinoel|0,75 l;2,5 l
Hammerite|Hammerschlag Spray|Dose|metallspray|400 ml
Osmo|Hartwachs-Öl Farbig|Dose|osmo farbig;osmo weiß;hartwachsöl weiß|0,125 l;0,75 l;2,5 l
Schöner Wohnen|Holzlasur|Dose|schoener wohnen lasur;holzschutzlasur|0,75 l;2,5 l
Alpina|Holzlasur|Dose|alpina lasur;holzschutz|0,75 l;2,5 l
Alpina|Metallschutzlack|Dose|alpina rostschutz;metallfarbe|0,75 l;2,5 l
Bondex|Holzschutzgrund|Dose|bondex grund;bläueschutzgrund|0,75 l;2,5 l
Xyladecor|Holzöl|Dose|xyladecor öl;gartenholzöl;terrassenöl|0,75 l;2,5 l
Wilckens|Heizkörperlack|Dose|wilckens heizkörper;heizungslack|375 ml;750 ml
`],
  ['Farbe, Putz & Spachtel', 'Grundierung', `
Caparol|Haftgrund|Eimer|quarzgrund;putzgrund|5 l;12,5 l
Caparol|CapaGrund Universal|Eimer|capagrund;universalgrund;grundierung pigmentiert|5 l;12,5 l
Caparol|Dupa-grund|Eimer|dupa grund;tiefgrund lösemittel;festiger|2,5 l;10 l
Caparol|Sylitol Konzentrat|Eimer|sylitol konzentrat;silikatgrundierung|5 l;10 l
Caparol|Filtergrund grob|Eimer|filtergrund;struktur grundierung|5 l;12,5 l
Alpina|Tiefgrund|Eimer|tiefengrund;grundierung;tiefgrund lf|1 l;5 l;10 l
Alpina|Sperrgrund|Dose|absperrgrund;isoliergrund;nikotinsperre|0,75 l;2,5 l
Brillux|Tiefgrund|Eimer|brillux tiefengrund;grundierung|5 l;10 l
Knauf|Tiefengrund|Eimer|knauf tiefgrund;grundierung;gipsgrund|1 l;5 l;15 l
Knauf|Putzgrund|Eimer|knauf haftgrund;quarzgrund;haftbrücke|5 kg;20 kg
Sto|StoPrep In|Eimer|stoprep;grundierung innen;sto tiefgrund|5 l;15 l
Sto|StoPrep Miral|Eimer|stoprep miral;haftgrund;putzgrund|5 l;15 l
Baumit|Universalgrund|Eimer|baumit grund;haftgrund;putzgrund|5 kg;25 kg
Remmers|Kiesol|Dose|mauerwerk grundierung;horizontalsperre|1 l;5 l;30 l
Remmers|Funcosil|Dose|funcosil;fassadenimprägnierung;hydrophobierung|1 l;5 l
Pufas|Tiefgrund|Eimer|pufas tiefengrund;grundierung|1 l;5 l;10 l
Ceresit|CT 17 Tiefgrund|Eimer|ceresit ct 17;tiefengrund;grundierung|5 l;10 l
Hammerite|Rostschutzgrundierung|Dose|hammerite grund;rostprimer;metallgrund|250 ml;750 ml
Schöner Wohnen|Tiefgrund|Eimer|schoener wohnen tiefgrund;grundierung|1 l;5 l
`],
  ['Farbe, Putz & Spachtel', 'Spachtel & Putz', `
Knauf|Uniflott|Sack|fugenspachtel;spachtelmasse;gipsspachtel;gk spachtel;rigipsspachtel|5 kg;25 kg
Knauf|Uniflott imprägniert|Sack|fugenspachtel grün;feuchtraum spachtel;uniflott impraegniert|5 kg;25 kg
Knauf|Fugenfüller Leicht|Sack|fugenfüller;fugenfueller;gk fuge;handspachtel|5 kg;25 kg
Knauf|Rotband|Sack|rotband haftputz;gipsputz;haftputz;innenputz;rot band|10 kg;30 kg
Knauf|Goldband|Sack|goldband;fertigputz;gipsputz;wandputz|10 kg;30 kg
Knauf|MP 75|Sack|mp75;maschinenputz;gipsmaschinenputz|30 kg
Knauf|Multi-Finish|Sack|multifinish;flächenspachtel;feinspachtel;q3|10 kg;25 kg
Knauf|Readygips|Eimer|ready gips;fertigspachtel;pastöser spachtel|5 kg;20 kg
Knauf|Fill & Finish Light|Eimer|fill and finish;fertigspachtel leicht;airless spachtel|20 kg
Knauf|Stuckgips|Sack|stuck gips;modellgips;schnellgips|5 kg;25 kg
Knauf|Perlfix|Sack|ansetzbinder;ansetzgips;gipskarton kleben|5 kg;30 kg
Knauf|Rotkalk|Sack|rotkalk;kalkputz;mineralputz|25 kg
Rigips|Vario Fugenspachtel|Sack|vario;fugenspachtel;gipsspachtel;rigips spachtel|5 kg;25 kg
Rigips|ProMix Finish|Eimer|promix;fertigspachtel;flächenspachtel|5 kg;20 kg
Rigips|Rifino Top|Sack|rifino;flächenspachtel;feinspachtel|5 kg;25 kg
Rigips|Rimano|Sack|rimano;glättputz;flächenspachtel|5 kg;30 kg
Molto|Moltofill Innen|Sack|moltofil;molto fill;füllspachtel;lochfüller innen;spachtelmasse|1 kg;5 kg
Molto|Moltofill Außen|Sack|moltofil aussen;außenspachtel;fassadenspachtel|1 kg;5 kg
Molto|Moltofill Holz|Tube|moltofill holzspachtel;holzkitt;holzfüller|200 g;natur;eiche;buche;kiefer
Molto|Moltofill Fertigspachtel|Tube|moltofill fertig;fertigspachtel;spachtel tube|200 g;330 g
Molto|Moltofill Schnell|Sack|moltofill schnellspachtel;schnell spachtel|1 kg
Molto|Moltofill Risse & Löcher|Tube|risse füllen;loecher fuellen;dübellöcher|200 g
Ardex|A 828|Sack|ardex a828;wandspachtel;flächenspachtel;q4|5 kg;25 kg
Ardex|A 46|Sack|ardex a46;außenspachtel;reparaturspachtel außen|25 kg
Sto|StoLevell In|Sack|stolevell;armierungsputz;spachtel innen|25 kg
Baumit|StarContact|Sack|baumit star contact;klebe- und armierungsmörtel;wdvs kleber|25 kg
Baumit|MultiContact|Sack|baumit multi contact;armierung;klebemörtel|25 kg
Baumit|StarTop|Eimer|oberputz;fassadenputz;dekorputz|25 kg
Baumit|SilikonTop|Eimer|silikonputz;fassadenputz|25 kg
Baumit|NanoporTop|Eimer|baumit nanopor;fassadenputz selbstreinigend|25 kg
Baumit|MPI 25|Sack|baumit mpi;maschinenputz;kalkzementputz innen|30 kg
Sakret|Haftputz|Sack|sakret gipsputz;haftputz;innenputz|10 kg;30 kg
Sakret|Kalkzementputz|Sack|sakret kzp;außenputz;kalkputz|25 kg;40 kg
Sakret|Glätt- und Flächenspachtel|Sack|sakret spachtel;flächenspachtel;glättspachtel|5 kg;25 kg
Sakret|Reibeputz|Eimer|sakret strukturputz;scheibenputz;rauputz|25 kg
Pufas|Spachtelmasse|Sack|pufas spachtel;füllspachtel;lochspachtel|1 kg;5 kg
Pufas|Rollputz|Eimer|streichputz;dekorputz|8 kg;16 kg
Caparol|Akkordspachtel|Eimer|akkordspachtel;fertigspachtel;airless spachtel|8 kg;25 kg
Caparol|Capadecor Rollputz|Eimer|capadecor;rollputz;dekorputz|8 kg;25 kg
Brillux|Dispersionsspachtel|Eimer|brillux spachtel;fertigspachtel;flächenspachtel|8 kg;20 kg
Sto|StoSilco Putz|Eimer|stosilco putz;siliconharzputz;fassadenputz|25 kg
Wagner|Flexio Farbsprühsystem|Stück|wagner flexio;farbsprühgerät;sprühpistole farbe;airless|585;590;990
Wagner|Control Pro|Stück|airless gerät;farbsprühgerät|250 M;350 M
`],
  ['Farbe, Putz & Spachtel', 'Malerwerkzeug', `
Storch|Farbroller|Stück|storch rolle;malerrolle;farbrolle;walze|18 cm;25 cm
Storch|Lackrolle|Stück|storch minirolle;schaumstoffrolle;velourrolle|10 cm
Storch|Flachpinsel|Stück|storch pinsel;lackpinsel;malerpinsel|25 mm;40 mm;50 mm;70 mm
Storch|Flächenspachtel|Stück|storch spachtel;breitspachtel;glättspachtel|250 mm;350 mm;450 mm
Storch|Teleskopstange|Stück|storch stiel;verlängerungsstange;teleskopstiel|1–2 m;2–4 m
Nespoli|Farbroller|Stück|nespoli rolle;malerrolle;farbrolle|18 cm;25 cm
Nespoli|Malerpinsel|Stück|nespoli pinsel;flachpinsel|30 mm;50 mm;70 mm
Friess|Farbroller|Stück|friess rolle;malerrolle;walze|18 cm;25 cm
Friess|Heizkörperroller|Stück|friess heizkörper;heizkörperrolle;minirolle|10 cm
Wagner|Farbrollersystem|Set|wagner roller;farbroller set;malerset|18 cm;25 cm
Storch|Farbwanne|Stück|storch wanne;abstreifwanne;rollwanne|18 cm;25 cm
Storch|Abstreifgitter|Stück|storch gitter;farbgitter|18 cm;25 cm
Storch|Deckenbürste|Stück|storch quast;malerbürste;deckenquast
Storch|Heizkörperpinsel|Stück|storch heizkörper;winkelpinsel|50 mm
Nespoli|Farbwanne|Stück|nespoli wanne;rollwanne|18 cm;25 cm
Friess|Flachpinsel|Stück|friess pinsel;lackpinsel|30 mm;50 mm;70 mm
Wistoba|Pinsel|Stück|malerpinsel;lackierpinsel|30 mm;50 mm;70 mm
Wagner|Tapetenablöser|Stück|wagner dampf;dampftapetenlöser;tapete dampfen;steamforce
`],
  ['Farbe, Putz & Spachtel', 'Abdecken & Abkleben', `
tesa|Malerkrepp|Rolle|tesa krepp;kreppband;malerband;abklebeband|19 mm;30 mm;38 mm;50 mm
tesa|Precision Mask|Rolle|tesa precision;präzisionsband;goldband;scharfe kante|25 mm;30 mm;38 mm
tesa|Precision Outdoor|Rolle|tesa outdoor;abklebeband außen;uv beständig|25 mm;38 mm
tesa|Easy Cover|Rolle|abdeckfolie mit klebeband;maskierfolie|1,4 m;2,6 m
tesa|Abdeckfolie|Rolle|tesa folie;malerfolie;schutzfolie|4 × 5 m
tesa|Abdeckvlies|Rolle|tesa vlies;malervlies;bodenschutz|1 × 10 m;1 × 25 m
3M|ScotchBlue Malerband|Rolle|3m blau;scotch blue;blaues kreppband;2090|24 mm;36 mm;48 mm
3M|Scotch Malerkrepp|Rolle|3m krepp;kreppband|25 mm;38 mm;50 mm
Storch|Abdeckvlies|Rolle|storch vlies;malervlies;bodenschutzvlies|1 × 25 m;1 × 50 m
Storch|Malerkrepp|Rolle|storch krepp;malerband|30 mm;50 mm
Storch|Abdeckfolie|Rolle|storch folie;malerfolie|4 × 5 m;4 × 12,5 m
Nespoli|Abdeckfolie|Rolle|nespoli folie;malerfolie|4 × 5 m
tesa|Abdeckpapier|Rolle|tesa papier;malerpapier;bodenschutzpapier|1 × 25 m
`],
  ['Farbe, Putz & Spachtel', 'Tapete', `
Erfurt|Rauhfaser 52|Rolle|erfurt raufaser;raufaser;rauhfaser;tapete weiß;mittlere körnung|10,05 m;17 m;25 m;33,5 m
Erfurt|Rauhfaser 32|Rolle|erfurt fein;raufaser fein;feine körnung|10,05 m;25 m
Erfurt|Rauhfaser 75|Rolle|erfurt grob;raufaser grob;grobe körnung|10,05 m;25 m
Erfurt|Variovlies|Rolle|erfurt vlies;variovlies;malervlies;überstreichbare vliestapete|25 m
Erfurt|MacroVlies|Rolle|strukturvlies;vliestapete|25 m
Erfurt|Ecoprint|Rolle|vliestapete fein|25 m
Marburg|Vliestapete|Rolle|marburger tapete;marburger;designtapete;mustertapete|10,05 m
AS Création|Vliestapete|Rolle|as creation;as-creation;mustertapete;tapete muster|10,05 m
Rasch|Vliestapete|Rolle|rasch tapeten;mustertapete;designtapete|10,05 m
Metylan|Spezial|Packung|tapetenkleister;kleister schwere tapeten|125 g;180 g
Metylan|Normal|Packung|tapetenkleister;raufaser kleister|125 g
Metylan|Vlies|Packung|metylan vlieskleister;vlieskleister;kleister vliestapete|125 g;200 g
Metylan|Tapetenablöser|Packung|metylan ablöser;tapete ablösen;tapetenloeser|500 ml
Pufas|Tapetenkleister|Packung|pufas kleister;kleister;tapetenleim|125 g;200 g
Pufas|Vlieskleister|Packung|pufas vlies;vlies kleister|200 g
Pufas|Tapetenablöser|Packung|pufas ablöser;tapete lösen|500 ml
Ovalit|Tapetenkleister|Packung|ovalit;ovalit t;kleister|200 g
Pufas|Glutolin|Packung|glutolin;tapetenkleister;kleister|125 g;200 g
Erfurt|Rauhfaser Classic|Rolle|erfurt classic;raufaser klassik|17 m;33,5 m
`],

  // ───────────────────────── Dämmung & Dichtung ─────────────────────────
  ['Dämmung & Dichtung', 'Fugen & Dichtstoffe', `
Sika|Sanisil|Kartusche|sanitärsilikon;badsilikon;silicon bad|weiß;transparent;grau;jasmin;manhattan
Sika|Sikasil|Kartusche|sikasil;silikon universal;silicon|weiß;transparent;schwarz
Sika|Sikaflex-11 FC|Kartusche|sikaflex 11;sikaflex;pu dichtstoff;kleb und dicht|weiß;grau;schwarz
Sika|Sikaflex PRO|Kartusche|sikaflex pro;bodenfuge;pu fuge|grau;beige
Sika|Sikacryl|Kartusche|sikacryl;acryl;maleracryl;rissacryl|weiß;grau
Sika|SikaBond|Kartusche|sikabond;montagekleber;baukleber|weiß;beige
Soudal|Silirub|Kartusche|soudal silikon;silirub;sanitärsilikon|weiß;transparent;grau;anthrazit
Soudal|Fix All|Kartusche|fixall;hybridkleber;kleb und dichtstoff;ms polymer|weiß;grau;schwarz;transparent
Soudal|Acryrub|Kartusche|soudal acryl;acryrub;maleracryl|weiß;grau
Soudal|Soudaseal|Kartusche|soudaseal;hybrid dichtstoff;ms polymer|weiß;grau;schwarz
Soudal|Soudaflex|Kartusche|soudaflex;pu dichtstoff;polyurethan|grau;weiß
Soudal|Fugenglätter|Set|soudal glätter;silikonabzieher;fugenabzieher
Ottoseal|S100|Kartusche|otto s100;otto chemie;sanitärsilikon;premium silikon|weiß;transparent;grau;jasmin;manhattan;anthrazit
Ottoseal|S70|Kartusche|otto s70;natursteinsilikon;marmorsilikon|transparent;grau;anthrazit
Ottoseal|S110|Kartusche|otto s110;neutral silikon;bausilikon|weiß;transparent;grau
Otto|Glättmittel|Stück|silikon glätter;fugenglättmittel|1 l
Ottocoll|M500|Kartusche|ottocoll;otto kleber;hybridkleber|weiß;grau;schwarz
Otto|Fugenglätter|Set|otto chemie fugenglätter;fugenabzieher;silikonabzieher
Pattex|Kraft-Mix|Kartusche|pattex kraftmix;montagekleber;baukleber;kraftkleber|weiß
Pattex|One for All|Kartusche|hybridkleber;kleb und dichtstoff|weiß;transparent
Pattex|PL 600|Kartusche|pattex pl600;montagekleber;baukleber|beige
Den Braven|Sanitärsilikon|Kartusche|den braven silikon;badsilikon;silicon|weiß;transparent;grau
Den Braven|Acryl|Kartusche|maleracryl|weiß
Würth|Sanitärsilikon|Kartusche|wuerth silikon;wurth;badsilikon|weiß;transparent;grau
Würth|Maleracryl|Kartusche|wuerth acryl;acryldichtstoff|weiß
Ceresit|CS 25 Sanitärsilikon|Kartusche|ceresit cs 25;sanitärsilikon;fugensilikon|weiß;grau;jasmin;anthrazit
PCI|Silcofug E|Kartusche|pci silcofug;sanitärsilikon;fliesensilikon|weiß;grau;jasmin;anthrazit
Mapei|Mapesil AC|Kartusche|mapesil;mapei silikon;fliesensilikon|weiß;grau;jasmin;anthrazit
Sopro|Silikon|Kartusche|sopro sanitärsilikon;fliesen silikon|weiß;grau;anthrazit
Ardex|Sanitärsilikon|Kartusche|ardex silikon;sanitärsilikon|weiß;grau;anthrazit
Würth|Montagekleber|Kartusche|wuerth kleber;baukleber;montagekleber|weiß
Würth|Rundschnur|Rolle|wuerth hinterfüllschnur;pe rundschnur|6 mm;10 mm;15 mm
illbruck|Rundschnur|Rolle|illbruck hinterfüllmaterial;fugenschnur|6 mm;10 mm;15 mm
Soudal|Hochtemperatursilikon|Kartusche|soudal ofensilikon;hitzebeständig|rot;schwarz
Soudal|Glassilikon|Kartusche|soudal glas;fenstersilikon|transparent
Soudal|Natursteinsilikon|Kartusche|soudal naturstein;marmor silikon|transparent;grau
`],
  ['Dämmung & Dichtung', 'Montageschaum', `
Soudal|Soudafoam|Dose|soudal schaum;bauschaum;pu schaum;montageschaum|Handschaum;Pistolenschaum;2K
Soudal|Schaumreiniger|Dose|soudal cleaner;pu reiniger;pistolenreiniger|500 ml
Sika|Boom|Dose|bauschaum;montageschaum;pu-schaum|Handschaum;Pistolenschaum
Würth|PU-Schaum|Dose|wuerth bauschaum;montageschaum;pu schaum|Handschaum;Pistolenschaum;B1
illbruck|Montageschaum|Dose|illbruck fm;tremco illbruck;fensterschaum;pu schaum|Pistolenschaum
Den Braven|Montageschaum|Dose|den braven schaum;bauschaum|Handschaum;Pistolenschaum
Pattex|Montageschaum|Dose|pattex bauschaum;pu schaum|Handschaum
Ceresit|Montageschaum|Dose|ceresit schaum;bauschaum|Handschaum;Pistolenschaum
Soudal|Brandschutzschaum|Dose|soudal b1;feuerschutzschaum;soudafoam fr|Pistolenschaum
Würth|Schaumreiniger|Dose|wuerth reiniger;pu reiniger|500 ml
Sika|Boom Cleaner|Dose|sika cleaner;schaumreiniger;pistolenreiniger|500 ml
`],
  ['Dämmung & Dichtung', 'Dämmstoffe', `
Isover|Integra ZKF|Packung|isover integra;zwischensparrendämmung;glaswolle;klemmfilz|100 mm;140 mm;160 mm;200 mm
Isover|Akustic|Packung|isover akustik;trennwanddämmung;schalldämmung|40 mm;60 mm;80 mm
Isover|Topdec|Packung|dachbodendämmung;glaswolle rolle|140 mm;200 mm
Isover|Vario KM Duplex|Rolle|isover vario;klimamembran;dampfbremse|1,5 × 40 m
Isover|Vario Multitape|Rolle|vario tape;dampfbremsklebeband;luftdicht|60 mm
Rockwool|Klemmrock|Packung|steinwolle;klemmfilz|60 mm;100 mm;140 mm
Rockwool|Sonorock|Packung|trennwand;schalldämmung steinwolle|40 mm;60 mm;80 mm
Rockwool|Coverrock|Packung|wdvs steinwolle;fassadendämmung|60 mm;100 mm
Rockwool|Floorrock|Packung|trittschall steinwolle;bodendämmung|20 mm;30 mm
Rockwool|Fixrock|Packung|fassadendämmplatte|60 mm;100 mm
URSA|Seco|Rolle|dampfbremse;klimamembran|1,5 × 40 m
URSA|XPS|Platte|perimeterdämmung;hartschaum|30 mm;50 mm;100 mm
URSA|Geo|Packung|mineralwolle;dämmfilz|100 mm;140 mm
Knauf Insulation|Naturoll|Packung|knauf naturoll;mineralwolle;dämmrolle|100 mm;140 mm;200 mm
Knauf Insulation|Unifit|Packung|knauf unifit;klemmfilz;zwischensparren|100 mm;140 mm;160 mm
Knauf Insulation|LDS Dampfbremse|Rolle|knauf lds;dampfbremsfolie;dampfsperre|1,5 × 50 m
Steinbacher|Steinodur|Platte|steinbacher xps;perimeterdämmung|30 mm;50 mm;80 mm
Jackon|Jackodur|Platte|jackodur;xps platte;perimeter|30 mm;50 mm
Austrotherm|XPS|Platte|austrotherm;xps;hartschaumplatte|30 mm;50 mm
Gutex|Thermoflex|Packung|gutex flex;holzfaser;holzfaserdämmung|60 mm;100 mm;140 mm
Gutex|Multitherm|Platte|holzfaserplatte;aufsparrendämmung|60 mm;80 mm;100 mm
Steico|flex|Packung|holzfaser flexibel;holzfaserdämmung|60 mm;100 mm;140 mm
Steico|therm|Platte|holzfaserplatte;innendämmung|40 mm;60 mm;80 mm
Armacell|Armaflex|Stück|armaflex;rohrisolierung kautschuk;kälteisolierung|15 mm;18 mm;22 mm;28 mm
NMC|Climaflex|Stück|climaflex;rohrisolierung pe;heizungsrohr dämmung|15 mm;18 mm;22 mm;28 mm
Kleiber|Heizkörperdämmfolie|Rolle|kleiber folie;reflexionsfolie;heizkörperfolie|0,5 × 5 m
pro clima|Intello|Rolle|proclima intello;intelligente dampfbremse;dampfbremsbahn|1,5 × 50 m
pro clima|Tescon Vana|Rolle|tescon vana;luftdichtband;klebeband dampfbremse|60 mm;75 mm
pro clima|Orcon F|Kartusche|orcon;anschlusskleber;dampfbremse kleber
Siga|Rissan|Rolle|luftdichtband;dampfbremsband|60 mm;75 mm
Siga|Wigluv|Rolle|winddichtband;außenklebeband|60 mm;100 mm
Puren|PIR-Dämmplatte|Platte|puren pir;pur dämmung;aufsparrendämmung|60 mm;100 mm;140 mm
Bauder|PIR-Dämmplatte|Platte|bauder pir;flachdachdämmung|80 mm;120 mm
Kingspan|Kooltherm|Platte|phenolharz;innendämmung|40 mm;60 mm;80 mm
Isolena|Schafwolle|Packung|isolena;schafwolle dämmung;naturdämmung|60 mm;100 mm
Pavatex|Holzfaserplatte|Platte|pavatex;holzfaser;pavatherm|40 mm;60 mm;80 mm
Armacell|Armaflex Kleber 520|Dose|armaflex kleber;kautschukkleber|0,5 l;1 l
tesa|tesamoll Thermo Cover|Set|tesa thermo cover;fensterisolierfolie;wärmeschutzfolie fenster|1,7 × 1,5 m;4 × 1,5 m
Kleiber|Fensterisolierfolie|Set|kleiber isolierfolie;fensterfolie;wärmefolie|1,5 × 1,5 m
`],
  ['Dämmung & Dichtung', 'Dichtungsbänder & Profile', `
tesa|tesamoll Standard|Rolle|tesa moll;tesamoll;fensterdichtung;türdichtung;schaumdichtung|I-Profil;P-Profil;E-Profil
tesa|tesamoll Gummidichtung|Rolle|tesamoll gummi;gummidichtung;türgummi|E-Profil;P-Profil;D-Profil
tesa|tesamoll Türdichtschiene|Stück|tesa türboden;türbodendichtung;zugluft|1 m
tesa|tesamoll Bürstendichtung|Stück|tesa bürste;bürstendichtung tür|1 m
Ellen|Türbodendichtung|Stück|ellen dichtung;türdichtung boden;absenkdichtung;zugluftstopper|90 cm;100 cm
Ellen|Bürstendichtung|Stück|ellen bürste;bürstenleiste;besendichtung|1 m
Schlegel|Bürstendichtung|Stück|schlegel bürste;bürstendichtung;türbürste|1 m;2 m
Schlegel|Türbodendichtung|Stück|schlegel türdichtung;absenkdichtung|90 cm;100 cm
Deventer|Fensterdichtung|Rolle|deventer;dichtungsprofil;fenstergummi|E-Profil;P-Profil
Deventer|Türdichtung|Rolle|zargendichtung|E-Profil;P-Profil
Kleiber|Dichtungsband|Rolle|kleiber dichtung;schaumdichtung;fensterdichtung|E-Profil;P-Profil
illbruck|Kompriband|Rolle|illbruck tp600;quellband;fugendichtband;vorkomprimiertes dichtband|10 mm;15 mm;20 mm
illbruck|Fensterfolie|Rolle|illbruck fensteranschluss;fensterfolie;anschlussfolie|70 mm;100 mm
Sika|MultiSeal|Rolle|bitumenband;alu butylband;dachreparatur|50 mm;100 mm;150 mm
Soudal|Soudaband|Rolle|soudaband;bitumenband;reparaturband dach|50 mm;100 mm
Ceresit|CL 152 Dichtband|Rolle|ceresit dichtband;cl152;abdichtband bad|10 m;50 m
Würth|Kompriband|Rolle|wuerth quellband;fugendichtband|10 mm;15 mm;20 mm
`],
  ['Dämmung & Dichtung', 'Abdichtung', `
Sika|Igolflex|Eimer|bitumendickbeschichtung;kellerabdichtung|12 kg;32 kg
Remmers|MB 2K|Eimer|multi baudicht;kellerabdichtung;mineralische abdichtung|12 kg;24 kg
Remmers|Sulfatexschlämme|Sack|remmers sulfatex;dichtschlämme;kellerabdichtung|25 kg
Ceresit|CR 65 Dichtschlämme|Sack|ceresit cr 65;dichtschlämme;keller abdichten|5 kg;25 kg
Dörken|Delta-MS|Rolle|delta ms;noppenbahn;noppenfolie;kellerwand|1 × 20 m;2 × 20 m
Dörken|Delta-Vent|Rolle|delta vent;unterspannbahn;dachfolie|1,5 × 50 m
Bauder|Bitumenbahn|Rolle|bauder;dachbahn;schweißbahn;dachpappe|5 m;10 m
Icopal|Dachbahn|Rolle|icopal;dachpappe;bitumenbahn|5 m;10 m
Soudal|Dachdicht|Dose|soudal dach;bitumen dichtstoff;dach flüssig|750 ml
Sika|SikaLastic|Eimer|sikalastic;flüssigkunststoff;balkonabdichtung|5 kg;15 kg
Soudal|Fix All Flexi|Kartusche|fix all flexi;dachrinne kleben;abdichten|grau;schwarz
Ceresit|CP 43|Eimer|ceresit cp43;bitumendickbeschichtung;kellerabdichtung|15 kg;30 kg
Isola|Platon|Rolle|noppenbahn;kellerwand schutz|1 × 20 m;2 × 20 m
Remmers|Kiesol MB|Eimer|abdichtung mineralisch|10 kg
`],

  // ───────────────────────── Beton, Mörtel & Steine ─────────────────────────
  ['Beton, Mörtel & Steine', 'Zement & Beton', `
Heidelberg Materials|Zement CEM II|Sack|heidelberger zement;heidelbergcement;portlandzement;cem 2|25 kg
Heidelberg Materials|Zement CEM I|Sack|heidelberger zement cem 1;portlandzement|25 kg
Dyckerhoff|Zement|Sack|dyckerhoff portlandzement;cem|25 kg
Dyckerhoff|Weißzement|Sack|dyckerhoff weiss;weisszement;weißer zement|25 kg
Holcim|Zement|Sack|holcim portlandzement;cem|25 kg
Sakret|Trockenbeton|Sack|sakret beton;fertigbeton;sackbeton;betonmischung|25 kg;40 kg
Sakret|Schnellbeton|Sack|sakret blitzbeton;pfostenbeton;zaunpfosten|25 kg
Sakret|Zementestrich|Sack|sakret estrich;estrichmörtel|40 kg
Sakret|Haftschlämme|Sack|sakret haftbrücke;kontaktschlämme|25 kg
Quick-Mix|Trockenbeton|Sack|quickmix beton;quick mix;sackbeton|25 kg;40 kg
Quick-Mix|Schnellbeton|Sack|quickmix pfostenbeton;blitzbeton|25 kg
Quick-Mix|Estrich|Sack|quickmix estrich;zementestrich|40 kg
Baumit|Schnellbeton|Sack|baumit pfostenbeton;blitzbeton|25 kg
Baumit|Estrich|Sack|baumit zementestrich;estrich|40 kg
Maxit|Trockenbeton|Sack|maxit beton;sackbeton|40 kg
Fixit|Trockenbeton|Sack|fixit beton;fertigbeton|25 kg;40 kg
Knauf|Estrich|Sack|knauf zementestrich;estrich sack|40 kg
weber|weber.floor Estrich|Sack|weber floor;weber estrich;saint gobain weber|25 kg;40 kg
`],
  ['Beton, Mörtel & Steine', 'Mörtel', `
Sakret|Mauermörtel|Sack|sakret mm;mörtel;maurermörtel|25 kg;40 kg
Sakret|Reparaturmörtel|Sack|sakret betonreparatur;betonspachtel|5 kg;25 kg
Sakret|Pflasterfugenmörtel|Eimer|sakret pflasterfuge;fugenmörtel pflaster|15 kg;25 kg
Sakret|Montagemörtel|Eimer|sakret schnellmörtel;blitzmörtel|5 kg
Quick-Mix|Mauermörtel|Sack|quickmix mörtel;mauermoertel|25 kg;40 kg
Quick-Mix|Kalkzementputz|Sack|quickmix putz;außenputz|30 kg
Quick-Mix|Reparaturmörtel|Sack|quickmix betonreparatur|25 kg
Baumit|Mauermörtel|Sack|baumit mörtel;mauermoertel|25 kg;40 kg
Baumit|Blitzzement|Eimer|baumit blitz;schnellzement;montagezement|5 kg
Baumit|Baufix|Sack|universalmörtel;reparaturmörtel|5 kg;25 kg
PCI|Polyfix|Eimer|schnellzement;blitzzement;montagemörtel|1 kg;5 kg;25 kg
PCI|Nanocret|Sack|betoninstandsetzung;reparaturmörtel|5 kg;25 kg
PCI|Repahaft|Sack|haftbrücke;korrosionsschutz|5 kg;20 kg
Ceresit|CX 5 Montagezement|Eimer|ceresit cx5;montagezement;schnellzement|2 kg;6 kg;25 kg
Mapei|Mapegrout|Sack|betonreparatur;instandsetzungsmörtel|25 kg
Ytong|Dünnbettmörtel|Sack|ytong kleber;planblockmörtel;porenbeton kleber|5 kg;25 kg
Knauf|Mauermörtel|Sack|knauf mörtel;maurermörtel|25 kg
weber|weber.rep Reparaturmörtel|Sack|weber rep;betonreparatur|25 kg
Remmers|Betofix|Sack|reparaturmörtel;betonspachtel|5 kg;25 kg
Fixit|Mauermörtel|Sack|fixit mörtel|25 kg
Maxit|Mauermörtel|Sack|maxit mörtel;maxit mur|25 kg;40 kg
Schaefer Kalk|Kalkhydrat|Sack|schaefer weißkalk;kalkhydrat;weisskalk|10 kg;25 kg
Fels|Weißkalk|Sack|fels kalk;kalkhydrat;weisskalk|10 kg;25 kg
Rheinkalk|Kalkhydrat|Sack|rheinkalk;weißkalk|25 kg
Romex|Pflasterfugenmörtel|Eimer|romex;pflasterfuge;fugenmörtel pflaster;romex combi|15 kg;25 kg
GftK|Pflasterfugenmörtel|Eimer|gftk vdw;pflasterfuge|25 kg
`],
  ['Beton, Mörtel & Steine', 'Steine & Platten', `
Ytong|Planblock|Stück|ytong stein;porenbeton;gasbeton;gasbetonstein|10 cm;11,5 cm;17,5 cm;24 cm
Ytong|Planbauplatte|Stück|ytong platte;porenbetonplatte;trennwand|5 cm;7,5 cm;10 cm
Ytong|Sturz|Stück|porenbeton sturz;fenstersturz|1,25 m;1,5 m;1,75 m
Ytong|Multipor|Platte|multipor;mineraldämmplatte;innendämmung|50 mm;80 mm;100 mm
Silka|Kalksandstein|Stück|silka ks;kalksandstein;ks stein;xella|11,5 cm;17,5 cm;24 cm
H+H|Porenbeton|Stück|h und h;h+h celcon;gasbeton|10 cm;17,5 cm;24 cm
Poroton|Ziegel|Stück|wienerberger poroton;planziegel;mauerziegel|11,5 cm;17,5 cm;24 cm
Wienerberger|Klinker|Stück|wienerberger terca;klinkerstein;verblender
Heluz|Planziegel|Stück|heluz ziegel;mauerziegel|11,5 cm;17,5 cm
Kann|Gehwegplatte|Stück|kann platte;betonplatte;terrassenplatte|40 × 40 cm;50 × 50 cm
Kann|Rasenkantenstein|Stück|kann rasenkante;tiefbord;beeteinfassung|100 cm
Kann|Pflasterstein|m²|kann pflaster;verbundpflaster|6 cm;8 cm
Rinn|Pflasterstein|m²|rinn pflaster;betonpflaster|6 cm;8 cm
Seves|Glasbaustein|Stück|seves glassblock;glasstein;glasziegel|19 × 19 cm
Fermacell|Powerpanel HD|Platte|zementplatte außen|15 mm
KLB|Klimaleichtblock|Stück|klb;leichtbeton;bimsstein|17,5 cm;24 cm;30 cm
Liapor|Leichtbetonstein|Stück|liapor stein;blähton stein|17,5 cm;24 cm
Röben|Klinker|Stück|roeben klinker;verblender;klinkerriemchen
Hagemeister|Klinker|Stück|hagemeister;klinkerstein;verblendstein
Ytong|U-Schale|Stück|ytong uschale;ytong schale;ringanker;sturzschale|17,5 cm;24 cm
`],
  ['Beton, Mörtel & Steine', 'Bewehrung & Zubehör', `
Sika|Sika-1|Eimer|sika 1;sperrmittel;wasserdicht beton|1 l;5 l
Fermacell|Fugenkleber|Tube|fermacell kleber;gipsfaser fugenkleber|310 ml
`],

  // ───────────────────────── Boden & Fliesen ─────────────────────────
  ['Boden & Fliesen', 'Fliesen & Fliesenbedarf', `
PCI|Nanolight|Sack|flexkleber;fliesenkleber leicht;dünnbett|5 kg;15 kg
PCI|Flexmörtel S1|Sack|pci flexmörtel;flexmoertel;fliesenkleber flex|5 kg;20 kg
PCI|Flexmörtel S1 Rapid|Sack|pci rapid;schnellkleber;flexkleber schnell|20 kg
PCI|Nanofug|Sack|fugenmörtel;fliesenfuge|4 kg;15 kg;weiß;silbergrau;zementgrau;anthrazit;jasmin;sandgrau
PCI|Nanofug Premium|Sack|fugenmörtel premium|4 kg;15 kg;weiß;silbergrau;anthrazit
PCI|Durapox Premium|Eimer|pci durapox;epoxidfuge;epoxy fugenmörtel|2 kg;4 kg;weiß;silbergrau;anthrazit
PCI|Carrament|Sack|natursteinkleber;marmorkleber|5 kg;25 kg
PCI|Periplan|Sack|ausgleichsmasse;fließspachtel;bodenspachtel|25 kg
PCI|Gisogrund|Eimer|grundierung fliesen;voranstrich|1 l;5 l;10 l
Ceresit|CM 11|Sack|ceresit cm11;fliesenkleber;dünnbettmörtel|5 kg;25 kg
Ceresit|CM 17|Sack|ceresit cm17;flexkleber;fliesenkleber flex|5 kg;25 kg
Ceresit|CM 12|Sack|ceresit cm12;großformat kleber;feinsteinzeug kleber|25 kg
Ceresit|CE 40|Sack|ceresit ce40;fugenmörtel;fugenmasse|2 kg;5 kg;weiß;silbergrau;zementgrau;anthrazit;jasmin;bahama
Ceresit|CE 43|Sack|ceresit ce43;breitfuge;bodenfuge|5 kg;25 kg;grau;anthrazit
Ceresit|CE 89|Eimer|ceresit ce89;epoxidfuge;epoxy|2,5 kg;weiß;grau;anthrazit
Ceresit|CN 69|Sack|ceresit cn69;ausgleichsmasse;bodenspachtel;fließspachtel|25 kg
Ardex|X 77|Sack|ardex x77;flexkleber;fliesenkleber flex|5 kg;25 kg
Ardex|X 7 G|Sack|ardex x7g;fliesenkleber;flexmörtel|5 kg;25 kg
Ardex|X 78|Sack|ardex x78;fließbettmörtel;großformat|25 kg
Ardex|FB 9 L|Sack|ardex fb9l;fließbett;natursteinkleber|25 kg
Ardex|G8S Flex|Sack|ardex g8s;flexfugenmörtel;fugenmörtel|5 kg;25 kg;weiß;silbergrau;zementgrau;anthrazit
Ardex|G10 Flex|Sack|ardex g10;breitfugenmörtel;bodenfuge|25 kg;grau;anthrazit
Ardex|RG 12|Eimer|ardex rg12;epoxidfuge;reaktionsharz|1 kg;6 kg
Ardex|K 15|Sack|ardex k15;ausgleichsmasse;bodenspachtel;fließspachtel|25 kg
Ardex|P 51|Eimer|ardex p51;grundierung;voranstrich|1 kg;5 kg;10 kg
Ardex|P 4|Eimer|ardex p4;schnellgrundierung;haftgrund boden|4 kg;8 kg
Mapei|Keraflex|Sack|flexkleber;fliesenkleber|5 kg;25 kg
Mapei|Keraflex Maxi S1|Sack|mapei keraflex maxi;großformat kleber|25 kg
Mapei|Keraquick|Sack|schnellkleber fliesen|25 kg
Mapei|Ultracolor Plus|Sack|mapei ultracolor;fugenmörtel;fliesenfuge|2 kg;5 kg;weiß;silbergrau;zementgrau;anthrazit;jasmin;manhattan
Mapei|Kerapoxy|Eimer|epoxidfuge|2 kg;5 kg
Mapei|Ultraplan|Sack|ausgleichsmasse;nivelliermasse|23 kg
Mapei|Primer G|Eimer|mapei primer;grundierung|1 kg;5 kg;10 kg
Sopro|FKM|Sack|flexkleber;fliesenkleber flex|5 kg;25 kg
Sopro|DF 10 Designfuge|Sack|sopro df10;designfuge;fugenmörtel|5 kg;15 kg;weiß;silbergrau;zementgrau;anthrazit;jasmin
Sopro|FS 15|Sack|sopro fs15;fließspachtel;ausgleichsmasse|25 kg
Sopro|Grundierung|Eimer|sopro gd;grundierung;haftgrund|1 kg;5 kg;10 kg
Kiesel|Servoflex|Sack|flexkleber;dünnbettmörtel|5 kg;25 kg
Kiesel|Servofix|Sack|fugenmörtel|5 kg;25 kg
Kiesel|Servoplan|Sack|ausgleichsmasse;bodenspachtel|25 kg
Kiesel|Okamul|Eimer|grundierung;voranstrich|1 kg;5 kg;10 kg
Schönox|AP|Sack|schoenox ap;ausgleichsmasse;bodenspachtel|25 kg
Schönox|KH|Eimer|schoenox kh;grundierung;haftgrund|1 kg;5 kg;10 kg
Uzin|NC 170 LevelStar|Sack|uzin nc170;levelstar;ausgleichsmasse;fließspachtel|25 kg
Uzin|PE 360|Eimer|uzin pe360;grundierung;voranstrich boden|1 kg;5 kg;10 kg
Uzin|PE 280|Eimer|uzin pe280;dispersionsgrundierung;grundierung|5 kg;12 kg
weber|weber.xerm Flexkleber|Sack|weber xerm;flexkleber;fliesenkleber|5 kg;25 kg
weber|weber.fug Fugenmörtel|Sack|weber fug;fugenmörtel|5 kg;25 kg;weiß;silbergrau;anthrazit
weber|weber.floor Ausgleichsmasse|Sack|weber floor;ausgleichsmasse;bodenspachtel|25 kg
Sakret|Fliesenkleber flexibel|Sack|sakret flexkleber;fliesenkleber|5 kg;25 kg
Sakret|Fugenmörtel|Sack|sakret fuge;fugenmörtel|5 kg;25 kg;weiß;grau;anthrazit
Sakret|Ausgleichsmasse|Sack|sakret nivelliermasse;bodenausgleich|25 kg
Schlüter-Systems|Schiene|Stück|schlüter schiene;schlueter schiene;fliesenschiene;abschlussprofil fliese|8 mm;10 mm;12,5 mm;Aluminium;Edelstahl;Messing
Schlüter-Systems|Rondec|Stück|schlüter rondec;schlueter rondec;eckprofil rund;fliesenkante rund|8 mm;10 mm;12,5 mm
Schlüter-Systems|Jolly|Stück|schlüter jolly;schlueter jolly;abschlussprofil;fliesenkante|8 mm;10 mm;12,5 mm
Schlüter-Systems|Quadec|Stück|schlüter quadec;schlueter quadec;eckprofil eckig|8 mm;10 mm;12,5 mm
Schlüter-Systems|Dilex|Stück|schlüter dilex;schlueter dilex;bewegungsfuge;dehnungsfuge profil|10 mm;12,5 mm
Schlüter-Systems|Ditra|Rolle|schlüter ditra;schlueter ditra;entkopplungsmatte;entkopplung|5 m²;30 m²
Schlüter-Systems|Kerdi-Board|Platte|schlüter kerdi board;schlueter kerdi;bauplatte;fliesenträger|9 mm;12,5 mm;19 mm;28 mm;50 mm
Schlüter-Systems|Kerdi-Line|Stück|schlüter kerdi line;duschrinne;bodenrinne|70 cm;80 cm;100 cm
Schlüter-Systems|Trep|Stück|schlüter trep;treppenkante;stufenkante fliese|8 mm;10 mm;12,5 mm
Dural|Fliesenabschlussprofil|Stück|dural profil;fliesenschiene;abschlussschiene|8 mm;10 mm;12,5 mm
Villeroy & Boch|Wandfliese|m²|villeroy boch;v&b fliesen;wandfliesen|20 × 40 cm;30 × 60 cm
Villeroy & Boch|Bodenfliese|m²|villeroy boch feinsteinzeug;bodenfliesen|30 × 60 cm;60 × 60 cm
Agrob Buchtal|Fliese|m²|agrob;buchtal;keramik fliesen|30 × 60 cm;60 × 60 cm
Jasba|Mosaikfliese|m²|jasba mosaik;mosaikmatte|2 × 2 cm;5 × 5 cm
Steuler|Fliese|m²|steuler fliesen;design fliesen|30 × 60 cm;60 × 60 cm
Sopro|No.1 Flexkleber|Sack|sopro no 1;sopro nr 1;flexkleber|5 kg;22,5 kg
Sopro|Saphir Fugenmörtel|Sack|sopro saphir;fugenmörtel|5 kg;15 kg;weiß;grau;anthrazit
Mapei|Keracolor|Sack|fugenmörtel|5 kg;25 kg;weiß;grau;anthrazit
Ceresit|CM 16|Sack|ceresit cm16;flexkleber;fliesenkleber flex|25 kg
Knauf|Flexkleber|Sack|knauf fliesenkleber;flexkleber|5 kg;25 kg
Knauf|Fugenmörtel|Sack|knauf fuge;fugenmörtel|5 kg;25 kg
Raimondi|Nivelliersystem|Set|raimondi rls;fliesenlaschen;verlegehilfe;nivellierlaschen
Marazzi|Feinsteinzeug|m²|marazzi fliesen;bodenfliese;feinsteinzeug italien|30 × 60 cm;60 × 60 cm;60 × 120 cm
Grohn|Wandfliese|m²|grohn fliesen;keramik wandfliesen|20 × 25 cm;30 × 60 cm
Meissen Keramik|Wandfliese|m²|meissen fliesen;keramik|25 × 40 cm;30 × 60 cm
`],
  ['Boden & Fliesen', 'Abdichtung Bad', `
PCI|Lastoflex|Eimer|flüssigfolie;abdichtung;verbundabdichtung|5 kg;20 kg
PCI|Seccoral 1K|Eimer|pci seccoral;dichtschlämme;flexschlämme|5 kg;15 kg
PCI|Lastogum|Eimer|flüssigabdichtung;bad abdichten|4 kg;8 kg;16 kg
PCI|Pecitape|Rolle|dichtband;eckdichtband|10 m;50 m
PCI|Pecitape Dichtecke|Packung|pci dichtecke;innenecke;außenecke
Ceresit|CL 51 Express-Flexdicht|Eimer|ceresit cl51;flüssigfolie;abdichtung bad|5 kg;15 kg
Ardex|8+9|Set|ardex 8 9;abdichtung;flexschlämme 2k|8 kg;16 kg
Ardex|Dichtband|Rolle|ardex abdichtband;eckdichtband|10 m;50 m
Mapei|Mapelastic|Set|dichtschlämme 2k;flexibel abdichten|16 kg;32 kg
Mapei|Mapeband|Rolle|mapei dichtband;eckband|10 m;50 m
Sopro|TDS|Sack|dichtschlämme;flexschlämme|5 kg;25 kg
Sopro|Dichtband|Rolle|abdichtband|10 m;50 m
Schlüter-Systems|Kerdi|Rolle|schlüter kerdi;schlueter kerdi;dichtbahn;abdichtbahn|5 m²;30 m²
Schlüter-Systems|Kerdi-Band|Rolle|schlüter kerdi band;schlueter kerdi band;dichtband|12,5 cm;18,5 cm
Schlüter-Systems|Kerdi-Coll|Eimer|schlüter kerdi coll;schlueter kerdi coll;abdichtkleber|4,25 kg;1,75 kg
Kiesel|Servoflex Dichtband|Rolle|kiesel dichtband;abdichtband|10 m;50 m
weber|weber.tec Superflex|Eimer|weber tec;dichtschlämme;flüssigfolie|8 kg;24 kg
Knauf|Flächendicht|Eimer|knauf abdichtung;flüssigfolie;knauf flaechendicht|5 kg;15 kg
Knauf|Dichtband|Rolle|abdichtband|10 m;50 m
Sakret|Dichtschlämme|Sack|flexschlämme|5 kg;25 kg
PCI|Seccoral 2K|Set|dichtschlämme 2k|8 kg;32 kg
Mapei|Mapegum WPS|Eimer|mapei mapegum;flüssigfolie;abdichtung|5 kg;10 kg
`],
  ['Boden & Fliesen', 'Laminat, Vinyl & Teppich', `
Parador|Laminat Classic|m²|parador classic;laminat;klick laminat|7 mm;8 mm
Parador|Laminat Trendtime|m²|parador trendtime;laminat|8 mm
Parador|Vinylboden Basic|m²|parador vinyl;klick vinyl;designboden|4,3 mm;5 mm
Parador|Parkett|m²|fertigparkett|11,5 mm;13 mm
Parador|Sockelleiste|Stück|parador leiste;fußleiste;sockelleiste passend|2,2 m;2,5 m
Haro|Parkett 4000|m²|haro parkett;fertigparkett;eiche parkett|13,5 mm
Haro|Laminat Tritty|m²|haro tritty;laminat|8 mm;10 mm
Haro|Disano|m²|designboden;vinyl alternative|9 mm
Haro|Sockelleiste|Stück|haro leiste;fußleiste|2,2 m;2,5 m
Meister|Laminat|m²|meister lc;meisterwerke;laminat|7 mm;8 mm;9 mm
Meister|Lindura Holzboden|m²|meister lindura;holzboden;parkett|10 mm
Meister|Designboden|m²|meister md;vinyl|6 mm;9 mm
Meister|Paneele|m²|wandpaneele;deckenpaneele|10 mm
Egger|Pro Laminat|m²|egger laminat;klick laminat|7 mm;8 mm;10 mm;12 mm
Egger|Pro Design GreenTec|m²|egger design;greentec;designboden|7,5 mm
Egger|Pro Comfort|m²|egger comfort;korkboden laminat|10 mm
Kaindl|Laminat|m²|kaindl classic touch;laminat|8 mm;10 mm
Kährs|Parkett|m²|kaehrs;kahrs;holzparkett;fertigparkett|14 mm;15 mm
Tarkett|iD Inspiration|m²|tarkett vinyl;designbelag;vinylboden|2,5 mm;4,5 mm
Tarkett|PVC-Belag|m²|tarkett pvc;cv belag;bodenbelag rolle|2 m;4 m
Gerflor|Senso|m²|klebevinyl;selbstklebend vinyl|2 mm
Gerflor|Texline|m²|pvc belag;cv belag|2 m;4 m
wineo|400|m²|designboden;vinyl klick|4,5 mm;5 mm
wineo|600|m²|designboden;vinyl|4,5 mm;5 mm
wineo|800|m²|vinyl klebevariante|2,5 mm;5 mm
wineo|Purline|m²|bioboden;pvc frei|2,5 mm;6 mm
JOKA|Designboden|m²|joka vinyl;designboden klick|4,5 mm;5 mm
JOKA|Teppichboden|m²|joka teppich;auslegware|4 m;5 m
Kronotex|Robusto|m²|laminat|12 mm
Kronotex|Exquisit|m²|laminat|8 mm
Kronotex|Mammut|m²|laminat dick|12 mm
Selit|Trittschalldämmung|m²|selit;selitac;trittschall;unterlage laminat|2 mm;3 mm;5,5 mm
Selit|Selitflex|m²|selitflex;trittschall rolle|2 mm;3 mm
Uzin|KE 2000 S|Eimer|uzin ke 2000;bodenbelagsklebstoff;pvc kleber;vinylkleber|6 kg;14 kg
Uzin|MK 92 S|Eimer|uzin mk92;parkettkleber;parkettklebstoff|8 kg;16 kg
Pattex|Teppichkleber|Eimer|pattex teppich;bodenkleber|1 kg;5 kg
tesa|Verlegeband|Rolle|tesa teppichband;doppelseitiges klebeband teppich|10 m;25 m
Döllken|Sockelleiste|Stück|doellken;sockelleiste kunststoff;fußleiste pvc|2,5 m
Vorwerk|Teppichboden|m²|vorwerk teppich;auslegware|4 m;5 m
Interface|Teppichfliesen|m²|interface teppich;teppichplatten|50 × 50 cm
Quick-Step|Laminat|m²|quickstep;quick step;laminatboden|7 mm;8 mm;9,5 mm
Quick-Step|Vinylboden|m²|quickstep vinyl;quick step livyn;designboden|4,5 mm;5 mm
Pergo|Laminat|m²|pergo laminatboden;klicklaminat|8 mm;9 mm
Classen|Laminat|m²|classen laminatboden;klick laminat|7 mm;8 mm;10 mm
Witex|Laminat|m²|witex laminatboden|8 mm;10 mm
Ter Hürne|Parkett|m²|ter huerne;terhürne;parkett|13 mm
Bauwerk|Parkett|m²|massivparkett|10 mm;15 mm
Boen|Parkett|m²|landhausdiele|14 mm
Weitzer|Parkett|m²|fertigparkett|11 mm;13 mm
Project Floors|Vinylboden|m²|project floors;vinyl klebeboden;designbelag|2,5 mm
Objectflor|Expona|m²|designboden;vinyl|2,5 mm
Forbo|Marmoleum|m²|linoleum;naturboden|2,5 mm
Amtico|Designboden|m²|amtico;vinyl designbelag|2,5 mm
DLW|Linoleum|m²|linoleumbelag|2,5 mm
Gerflor|Creation|m²|designboden;vinyl|2,5 mm;4,5 mm
`],
  ['Boden & Fliesen', 'Übergangsprofile', `
Küberit|Übergangsprofil|Stück|kueberit;übergangsschiene;übergangsleiste|90 cm;100 cm;270 cm
Küberit|Abschlussprofil|Stück|kueberit abschluss;endprofil|90 cm;100 cm
Küberit|Treppenkantenprofil|Stück|kueberit treppe;treppenkante;stufenprofil|100 cm;270 cm
Prinz|Übergangsprofil|Stück|prinz profil;übergangsschiene|90 cm;100 cm
Prinz|Ausgleichsprofil|Stück|prinz anpassung;rampenprofil|90 cm;100 cm
Prinz|Treppenkantenprofil|Stück|prinz treppe;stufenkante|100 cm
Schlüter-Systems|Reno|Stück|schlüter reno;schlueter reno;übergangsprofil fliese;ausgleich|100 cm;250 cm
Parador|Übergangsprofil|Stück|parador profil;übergangsleiste|90 cm;270 cm
Haro|Übergangsprofil|Stück|haro profil;übergangsschiene|90 cm;270 cm
`],
  ['Boden & Fliesen', 'Matten & Rutschschutz', `
3M|Safety-Walk|Rolle|3m safety walk;antirutschband;rutschhemmend;treppenstreifen|25 mm;50 mm
tesa|Antirutschband|Rolle|tesa anti rutsch;rutschstopp;treppenband|25 mm;50 mm
Kleen-Tex|Schmutzfangmatte|Stück|kleentex;kleen tex;türmatte;fußmatte waschbar|60 × 85 cm;85 × 150 cm
Hamat|Sauberlaufmatte|Stück|hamat matte;schmutzfangläufer;eingangsmatte|60 × 80 cm;100 × 150 cm
Emco|Eingangsmatte|Stück|emco matte;sauberlaufzone;schmutzfangmatte|60 × 90 cm;90 × 150 cm
3M|Nomad Schmutzfangmatte|Stück|3m nomad;eingangsmatte;türmatte|60 × 90 cm;90 × 150 cm
`],

  // ───────────────────────── Platten & Holz ─────────────────────────
  ['Platten & Holz', 'Trockenbau', `
Knauf|Bauplatte GKB|Platte|knauf gipskarton;gkb;knauf platte;gk platte|9,5 mm;12,5 mm
Knauf|Imprägnierte Bauplatte GKBI|Platte|knauf grün;gkbi;feuchtraumplatte|12,5 mm
Knauf|Feuerschutzplatte GKF|Platte|knauf rot;gkf;brandschutzplatte|12,5 mm;15 mm;18 mm
Knauf|Diamant|Platte|hartgipsplatte;blaue platte;gkfi|12,5 mm;15 mm
Knauf|Silentboard|Platte|schallschutzplatte|12,5 mm
Knauf|Aquapanel Indoor|Platte|knauf aquapanel;zementbauplatte;nassraumplatte|12,5 mm
Knauf|Aquapanel Outdoor|Platte|aquapanel außen;zementplatte außen|12,5 mm
Knauf|Brio Trockenestrich|Platte|knauf brio;estrichelement;trockenestrich|18 mm;23 mm
Knauf|Vidiwall|Platte|gipsfaserplatte|12,5 mm
Knauf|Cleaneo Akustik|Platte|knauf cleaneo;akustikplatte;lochplatte|12,5 mm
Knauf|Safeboard|Platte|strahlenschutz;röntgenschutz|12,5 mm
Knauf|CW-Profil|Stück|knauf cw;ständerprofil;metallständer|50 mm;75 mm;100 mm
Knauf|UW-Profil|Stück|knauf uw;anschlussprofil;bodenprofil|50 mm;75 mm;100 mm
Knauf|CD-Profil|Stück|knauf cd;deckenprofil;60 27|60 × 27 mm
Knauf|UD-Profil|Stück|knauf ud;randprofil decke|28 × 27 mm
Knauf|Fugendeckstreifen|Rolle|knauf fugenband;fugenstreifen;bewehrungsstreifen|25 m;75 m
Knauf|Revisionsklappe|Stück|knauf revision;revisionsöffnung;wartungsklappe|200 × 200 mm;300 × 300 mm;400 × 400 mm
Knauf|Schnellbauschrauben|Packung|knauf schrauben;gipskartonschrauben;tn schrauben|3,5 × 25 mm;3,5 × 35 mm;3,5 × 45 mm
Rigips|Bauplatte RB|Platte|rigips platte;gipskarton;gkb|9,5 mm;12,5 mm
Rigips|Imprägnierte Bauplatte RBI|Platte|rigips grün;gkbi;feuchtraumplatte|12,5 mm
Rigips|Feuerschutzplatte RF|Platte|rigips rot;gkf;brandschutz|12,5 mm;15 mm
Rigips|Habito|Platte|hochfeste platte;belastbare platte|12,5 mm
Rigips|Die Dicke|Platte|25 mm platte;dicke gipsplatte|25 mm
Rigips|Rigidur|Platte|gipsfaserplatte|10 mm;12,5 mm;15 mm
Rigips|Glasroc X|Platte|rigips glasroc;außenplatte;nassraum|12,5 mm
Rigips|Gyptone Akustik|Platte|rigips gyptone;akustikdecke;lochplatte|12,5 mm
Rigips|Duraline|Platte|hartgips|12,5 mm;15 mm
Siniat|LaDura|Platte|hartgipsplatte;hochfeste platte|12,5 mm;15 mm
Siniat|Bauplatte|Platte|siniat gipskarton;gkb|12,5 mm
Siniat|Feuchtraumplatte|Platte|siniat grün;gkbi|12,5 mm
Fermacell|Gipsfaser-Platte|Platte|fermacell platte;gipsfaserplatte;fermazell|10 mm;12,5 mm;15 mm;18 mm
Fermacell|Powerpanel H2O|Platte|fermacell powerpanel;zementplatte;nassraum|12,5 mm
Fermacell|Estrich-Element|Platte|fermacell estrich;trockenestrich;bodenelement|20 mm;25 mm;30 mm
Fermacell|Schnellbauschrauben|Packung|fermacell schrauben;gipsfaserschrauben|3,9 × 30 mm;3,9 × 40 mm
Fermacell|Fugenspachtel|Sack|fermacell spachtel;gipsfaser spachtel|5 kg;20 kg
Fermacell|Feinspachtel|Eimer|fermacell fein;flächenspachtel|5 kg;20 kg
`],
  ['Platten & Holz', 'Plattenwerkstoffe', `
Egger|Eurospan Spanplatte|Platte|egger spanplatte;eurospan;rohspanplatte|10 mm;16 mm;19 mm;22 mm
Egger|Eurodekor|Platte|egger dekor;melaminplatte;beschichtete spanplatte|16 mm;19 mm;weiß;buche;eiche;grau
Egger|Eurolight|Platte|egger leichtbauplatte;leichtspanplatte|20 mm;38 mm
Egger|OSB 3|Platte|egger osb;osb platte;verlegeplatte|12 mm;15 mm;18 mm;22 mm
Egger|MDF|Platte|faserplatte|8 mm;16 mm;19 mm
Egger|DHF|Platte|diffusionsoffene platte|15 mm
Egger|Arbeitsplatte|Stück|küchenarbeitsplatte|38 mm
Kronospan|OSB/3|Platte|kronospan osb;kronoply;osb platte|12 mm;15 mm;18 mm;22 mm
Kronospan|Spanplatte|Platte|kronospan span;rohspan|16 mm;19 mm
Kronospan|MDF|Platte|faserplatte|6 mm;16 mm;19 mm
Kronospan|Melaminplatte|Platte|kronospan dekor;beschichtet|16 mm;19 mm
Pfleiderer|LivingBoard|Platte|p5 verlegeplatte;dachbodenplatte|19 mm;22 mm
Pfleiderer|Duropal Arbeitsplatte|Stück|duropal;küchenarbeitsplatte;hpl arbeitsplatte|28 mm;38 mm
Pfleiderer|DecoBoard|Platte|pfleiderer dekor;beschichtete spanplatte|16 mm;19 mm
Swiss Krono|OSB/3|Platte|swiss krono osb;swisskrono;osb verlegeplatte|12 mm;15 mm;18 mm;22 mm
Swiss Krono|MDF|Platte|faserplatte|6 mm;16 mm;19 mm
Swiss Krono|MagnumBoard|Platte|magnumboard;osb großformat|25 mm;40 mm
Finsa|MDF|Platte|fibrapan;faserplatte|10 mm;16 mm;19 mm
Finsa|Melaminplatte|Platte|finsa dekor;beschichtete platte|16 mm;19 mm
Sonae Arauco|Innovus|Platte|sonae innovus;dekorplatte;beschichtet|16 mm;19 mm
Sonae Arauco|Spanplatte|Platte|sonae span;rohspan|16 mm;19 mm
Moralt|Tischlerplatte|Platte|moralt;stabplatte;tischler|16 mm;19 mm;22 mm
Wedi|Bauplatte|Platte|wedi platte;fliesenträgerplatte;hartschaum bauplatte;xps bauplatte|10 mm;20 mm;30 mm;50 mm
Wedi|Fundo Duschelement|Stück|wedi fundo;bodengleiche dusche;duschboard|90 × 90 cm;120 × 90 cm
Lux Elements|Bauplatte|Platte|luxelements;fliesenträgerplatte|10 mm;20 mm;30 mm
Sonae Arauco|Agepan DWD|Platte|agepan;dwd platte;unterdeckplatte|16 mm
Fundermax|Max Exterior|Platte|fundermax;max exterior;hpl platte außen|6 mm;8 mm;10 mm
Trespa|Meteon|Platte|hpl fassadenplatte|6 mm;8 mm;10 mm
`],
  ['Platten & Holz', 'Leisten & Profilholz', `
Meister|Sockelleiste|Stück|meister leiste;fußleiste;fussleiste|2,5 m;weiß;eiche;buche
Kährs|Sockelleiste|Stück|kaehrs leiste;fußleiste holz|2,4 m
Egger|Sockelleiste|Stück|egger leiste;fußleiste;sockelleiste laminat|2,4 m
Osmo|Profilbretter|m²|osmo profil;nut und feder;wandverkleidung|12,5 mm;19 mm
Döllken|Kabelkanal-Sockelleiste|Stück|doellken kabelleiste;sockelleiste mit kabelkanal|2,5 m
`],
  ['Platten & Holz', 'Konstruktionsholz', `
Binderholz|KVH|Stück|konstruktionsvollholz;kantholz|60 × 60 mm;80 × 80 mm;100 × 100 mm;60 × 120 mm
Binderholz|BSH|Stück|brettschichtholz;leimbinder|100 × 100 mm;120 × 120 mm;100 × 200 mm
Rettenmeier|Konstruktionsholz|Stück|rettenmeier kvh;kantholz;balken|60 × 80 mm;80 × 80 mm
Steico|LVL|Stück|furnierschichtholz;steico ultralam|45 mm;75 mm
Steico|Joist|Stück|stegträger;i-träger holz|200 mm;240 mm;300 mm
Ponal|Super 3|Stück|holzleim wasserfest;d3 leim|225 g;550 g
Ponal|Classic|Stück|ponal holzleim;weißleim;holzkleber|225 g;550 g
Ponal|Express|Stück|schnellholzleim|225 g
Pollmeier|BauBuche|Stück|buche furnierschichtholz;lvl buche|40 mm;60 mm
Metsä Wood|Kerto LVL|Stück|kerto;furnierschichtholz;lvl|39 mm;45 mm;75 mm
`],
  ['Beton, Mörtel & Steine', 'Sand & Kies', `
Dansand|Fugensand|Sack|dansand;unkrauthemmender sand;fugensand pflaster|20 kg
Sakret|Quarzsand|Sack|sakret sand;quarzsand fein|25 kg
Quick-Mix|Bausand|Sack|quickmix sand;mauersand|25 kg
`],
];
