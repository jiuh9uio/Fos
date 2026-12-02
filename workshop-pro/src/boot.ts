/** Wird als Erstes geladen: Fehlerprotokoll aktivieren, bevor Datenbereiche eingelesen werden. */
import { installErrorLog } from './store/diag';
import { bootStep } from './ui/bootScreen';

bootStep('Fehlerprotokoll wird eingeschaltet …', 20);
installErrorLog();
