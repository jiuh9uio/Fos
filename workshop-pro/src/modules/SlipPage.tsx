import { useEffect } from 'react';
import { usePrinters } from '../print/printers';
import { printApi, setSerialExchange, setSerialSend } from '../print/queue';
import { serialExchange, serialSend } from '../print/serialSend';
import { PageHeader } from '../ui/components';
import { PrintSlips } from './print/PrintSlips';

/** Zettel für den Bondrucker – eigener Bereich, getrennt von den Etiketten. */
export default function SlipPage() {
  useEffect(() => { setSerialSend(serialSend); setSerialExchange(serialExchange); }, []);
  const rawWin = usePrinters().profiles.some((p) => p.adapter.endsWith('-win'));
  useEffect(() => { if (rawWin) void printApi()?.rawWarm?.(); }, [rawWin]);
  return (
    <>
      <PageHeader moduleId="zettel" title="Zettel drucken" subtitle="Notiz, Einkaufszettel, Aufgaben oder Hinweis – auf dem Bondrucker" />
      <PrintSlips />
    </>
  );
}
