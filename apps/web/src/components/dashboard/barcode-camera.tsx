'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

export function BarcodeCamera({ onScan }: { onScan: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const callback = useRef(onScan);
  useEffect(() => { callback.current = onScan; }, [onScan]);

  useEffect(() => {
    if (!open || !video.current) return;
    const element = video.current;
    let stopped = false;
    let stop: (() => void) | undefined;
    setMessage('Point the camera at the barcode.');
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires HTTPS or localhost.');
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      if (stopped) return;
      const controls = await new BrowserMultiFormatReader().decodeFromConstraints({
        video: { facingMode: { ideal: 'environment' } }, audio: false,
      }, element, (result, _error, scanner) => {
        if (!result || stopped) return;
        stopped = true;
        scanner.stop();
        callback.current(result.getText());
        setOpen(false);
      });
      stop = () => controls.stop();
      if (stopped) stop();
    }
    start().catch(() => {
      if (!stopped) setMessage('Camera unavailable. Type the barcode or use a USB or Bluetooth scanner.');
    });
    return () => { stopped = true; stop?.(); };
  }, [open]);

  return <>
    <Button variant="outline" size="sm" onClick={() => setOpen(true)}>Scan barcode</Button>
    {open && <Modal isOpen onClose={() => setOpen(false)} title="Scan barcode" maxWidth="sm">
      <p role="status" className="mb-3 text-sm">{message}</p>
      <video ref={video} muted playsInline className="aspect-video w-full rounded bg-black" />
    </Modal>}
  </>;
}
